import { Injectable, inject, NgZone } from '@angular/core';
import {
    Firestore,
    collection,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    Timestamp,
    collectionData
} from '@angular/fire/firestore';
import { Observable, from as fromPromise, map, shareReplay, ReplaySubject, Subscription } from 'rxjs';
import { Order } from '../models/order.model';

/** Width of the live-tail window in hours. 48h covers overnight orders safely. */
const TAIL_HOURS = 48;

@Injectable({
    providedIn: 'root'
})
export class GlobalOrderCacheService {
    private fs = inject(Firestore);
    private ngZone = inject(NgZone);

    // One-shot cache keyed by YYYY-MM-DD_YYYY-MM-DD
    private cache = new Map<string, Observable<Order[]>>();

    // Completed historical calendar-month cache (e.g. '2026-01' .. '2026-10')
    // Survives timeframe toggles so switching MTD <-> PM <-> YTD does not re-download past months
    private completedMonthCache = new Map<string, Promise<Order[]>>();

    // Hybrid cache
    private hybridCache = new Map<string, {
        subject: ReplaySubject<Order[]>;
        tailSub: Subscription;
    }>();

    // Legacy live cache
    private liveCache = new Map<string, Observable<Order[]>>();

    /**
     * One-shot getDocs (or parallel monthly slices for multi-month ranges like YTD).
     */
    get(startDate: Date, endDate: Date): Observable<Order[]> {
        const key = this.buildKey(startDate, endDate);

        if (!this.cache.has(key)) {
            const shared$ = fromPromise(this.fetchRangeChunked(startDate, endDate)).pipe(
                shareReplay(1)
            );
            this.cache.set(key, shared$);
        }

        return this.cache.get(key)!;
    }

    /**
     * Hybrid read:
     *   Phase 1 — Fetches the full window (splitting multi-month ranges like YTD into
     *             parallel calendar-month queries so 8,700+ orders load fast without truncation).
     *   Phase 2 — Narrow 48h onSnapshot tail merged in-memory AFTER Phase 1 completes
     *             (prevents premature emission of only the 48h tail orders).
     */
    getHybrid(startDate: Date, endDate: Date): Observable<Order[]> {
        const key = this.buildKey(startDate, endDate);

        if (!this.hybridCache.has(key)) {
            const subject = new ReplaySubject<Order[]>(1);
            let fullSet: Order[] = [];
            let latestTail: Order[] = [];
            let fullLoaded = false;

            // Phase 1: Full date range (parallel monthly slices if > 35 days)
            this.fetchRangeChunked(startDate, endDate)
                .then((orders) => {
                    fullLoaded = true;
                    fullSet = this.mergeTail(orders, latestTail);
                    console.log(`[GlobalOrderCache] Hybrid full range ready: ${fullSet.length} orders (key=${key})`);
                    this.ngZone.run(() => subject.next(fullSet));
                })
                .catch((err: any) => {
                    console.error('[GlobalOrderCache] Hybrid full range failed:', err);
                    fullLoaded = true;
                    this.ngZone.run(() => subject.next(latestTail));
                });

            // Phase 2: Narrow 48h tail onSnapshot
            const tailRawStart = new Date(Date.now() - TAIL_HOURS * 60 * 60 * 1000);
            const tailStart = tailRawStart > this.startOfDay(startDate)
                ? tailRawStart
                : this.startOfDay(startDate);

            const tailQ = query(
                collection(this.fs, 'orders'),
                where('createdAt', '>=', Timestamp.fromDate(tailStart)),
                where('createdAt', '<=', Timestamp.fromDate(this.endOfDay(endDate))),
                orderBy('createdAt', 'desc')
            );

            const tailSub = (collectionData(tailQ, { idField: 'id' }) as Observable<any[]>).subscribe({
                next: (tailDocs) => {
                    const periodEnd = this.endOfDay(endDate);
                    const tail = tailDocs
                        .map((d: any) => this.mapRaw(d))
                        .filter((o: Order) => {
                            const t = o.createdAt instanceof Date
                                ? o.createdAt
                                : new Date((o.createdAt as any) ?? 0);
                            return t >= tailStart && t <= periodEnd;
                        });

                    latestTail = tail;

                    // Only emit tail updates AFTER Phase 1 (full range) has loaded!
                    // Emitting before Phase 1 completes caused YTD to flash only the last 48h of orders.
                    if (fullLoaded) {
                        fullSet = this.mergeTail(fullSet, latestTail);
                        this.ngZone.run(() => subject.next(fullSet));
                    }
                },
                error: (err: any) => {
                    console.warn('[GlobalOrderCache] Hybrid tail failed (non-critical):', err);
                }
            });

            this.hybridCache.set(key, { subject, tailSub });
        }

        return this.hybridCache.get(key)!.subject.asObservable();
    }

    /**
     * Full-range onSnapshot — kept for components needing direct live updates.
     */
    getLive(startDate: Date, endDate: Date): Observable<Order[]> {
        const key = this.buildKey(startDate, endDate);

        if (!this.liveCache.has(key)) {
            const q = query(
                collection(this.fs, 'orders'),
                where('createdAt', '>=', Timestamp.fromDate(this.startOfDay(startDate))),
                where('createdAt', '<=', Timestamp.fromDate(this.endOfDay(endDate))),
                orderBy('createdAt', 'desc')
            );

            const live$ = (collectionData(q, { idField: 'id' }) as Observable<any[]>).pipe(
                map((docs: any[]) => {
                    return docs.map((d: any) => this.mapRaw(d));
                }),
                shareReplay({ bufferSize: 1, refCount: true })
            );

            this.liveCache.set(key, live$);
        }

        return this.liveCache.get(key)!;
    }

    /**
     * Splits date ranges > 35 days (such as YTD) into parallel calendar-month queries
     * so large datasets (8,000+ orders) load in parallel without hitting single-query bottlenecks.
     */
    private async fetchRangeChunked(startDate: Date, endDate: Date): Promise<Order[]> {
        const start = this.startOfDay(startDate);
        const end = this.endOfDay(endDate);
        const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);

        if (diffDays <= 35) {
            return this.fetchSingleSlice(start, end);
        }

        const now = new Date();
        const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        // Build calendar-month slices from start to end
        const slices: Array<{ sliceStart: Date; sliceEnd: Date; monthKey: string; isCompletedPastMonth: boolean }> = [];
        let cursor = new Date(start.getFullYear(), start.getMonth(), 1);

        while (cursor <= end) {
            const y = cursor.getFullYear();
            const m = cursor.getMonth();
            const monthStart = new Date(y, m, 1, 0, 0, 0, 0);
            const monthEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);

            const sliceStart = monthStart < start ? start : monthStart;
            const sliceEnd = monthEnd > end ? end : monthEnd;
            const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
            const isFullCalendarMonth = sliceStart.getTime() === monthStart.getTime() && sliceEnd.getTime() === monthEnd.getTime();
            const isCompletedPastMonth = isFullCalendarMonth && monthKey < currentYearMonth;

            slices.push({ sliceStart, sliceEnd, monthKey, isCompletedPastMonth });
            cursor = new Date(y, m + 1, 1);
        }

        const sliceResults = await Promise.all(
            slices.map(({ sliceStart, sliceEnd, monthKey, isCompletedPastMonth }) => {
                if (isCompletedPastMonth) {
                    if (!this.completedMonthCache.has(monthKey)) {
                        this.completedMonthCache.set(monthKey, this.fetchSingleSlice(sliceStart, sliceEnd));
                    }
                    return this.completedMonthCache.get(monthKey)!;
                }
                return this.fetchSingleSlice(sliceStart, sliceEnd);
            })
        );

        // Flatten and sort newest-first (matching orderBy('createdAt', 'desc'))
        const allOrders = sliceResults.flat();
        allOrders.sort((a, b) => {
            const tA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
            const tB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
            return tB - tA;
        });

        return allOrders;
    }

    private async fetchSingleSlice(start: Date, end: Date): Promise<Order[]> {
        const q = query(
            collection(this.fs, 'orders'),
            where('createdAt', '>=', Timestamp.fromDate(start)),
            where('createdAt', '<=', Timestamp.fromDate(end)),
            orderBy('createdAt', 'desc'),
            limit(3000)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d: any) => this.mapDoc(d));
    }

    // --- INVALIDATION ---

    invalidate(): void {
        this.cache.clear();
        this.completedMonthCache.clear();
    }

    invalidateHybrid(): void {
        this.hybridCache.forEach(({ tailSub }) => tailSub.unsubscribe());
        this.hybridCache.clear();
    }

    invalidateLive(): void {
        this.liveCache.clear();
    }

    invalidateAll(): void {
        this.invalidate();
        this.invalidateHybrid();
        this.invalidateLive();
    }

    // --- HELPERS ---

    private mergeTail(fullSet: Order[], tail: Order[]): Order[] {
        if (tail.length === 0) return fullSet;

        const tailMap = new Map(tail.map(o => [o.id!, o]));
        const updated = fullSet.map(o => tailMap.has(o.id!) ? tailMap.get(o.id!)! : o);
        const existingIds = new Set(fullSet.map(o => o.id));
        const newOnes = tail.filter(o => !existingIds.has(o.id));
        return [...newOnes, ...updated];
    }

    private mapDoc(d: any): Order {
        const data = d.data();
        return this.mapRaw({ id: d.id, ...data });
    }

    private mapRaw(data: any): Order {
        const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt ?? 0);
        const updatedAt = data.updatedAt?.toDate ? data.updatedAt.toDate() : createdAt;
        return { ...data, createdAt, updatedAt } as Order;
    }

    private buildKey(startDate: Date, endDate: Date): string {
        return `${this.toDateStr(startDate)}_${this.toDateStr(endDate)}`;
    }

    private toDateStr(d: Date): string {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    private startOfDay(d: Date): Date {
        const r = new Date(d);
        r.setHours(0, 0, 0, 0);
        return r;
    }

    private endOfDay(d: Date): Date {
        const r = new Date(d);
        r.setHours(23, 59, 59, 999);
        return r;
    }
}
