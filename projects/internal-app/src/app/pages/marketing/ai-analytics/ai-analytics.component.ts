import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
    Firestore, collection, query, where,
    orderBy, getDocs, Timestamp, limit,
} from '@angular/fire/firestore';
import { isRevenueOrder } from '../../../core/models/order.model';

// ─── Types ────────────────────────────────────────────────────────────────────

export type AiTimeframe = 'MTD' | 'PAST_MONTH' | 'YTD';

export interface AiSession {
    sessionId:    string;
    source:       string;
    landingPath:  string;
    landingUrl:   string;
    // geo
    city:         string;
    region:       string;  // state / province
    country:      string;
    isp:          string;  // org / ISP
    // device
    mobile:       boolean;
    platform:     string;  // 'Windows', 'macOS', 'iPhone', 'Android', etc.
    language:     string;  // 'es-MX', 'en-US', etc.
    connection:   string;
    screenWidth:  number;
    userAgent:    string;
    // referrer
    referrer:     string;  // full referrer URL
    referrerDomain: string;
    // campaign
    campaignName: string;
    // utm
    utmSource:    string;
    utmMedium:    string;
    utmCampaign:  string;
    // meta
    timestamp:    Date;
    converted:    boolean;
    hasCart?:     boolean;
    cartValue?:   number;
    hasOrder?:    boolean;
}

interface DayBucket {
    date:    string;          // 'YYYY-MM-DD'
    sources: Record<string, number>;
    total:   number;
}

interface SourceRow {
    source:   string;
    count:    number;
    pct:      number;
    color:    string;
    prevCount: number;
    delta:    number | null;
}

interface LandingRow {
    path:     string;
    count:    number;
    sources:  string[];
    topSrc:   string;
}

interface GeoRow {
    label:   string;
    count:   number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

export const AI_COLORS: Record<string, string> = {
    chatgpt:    '#10a37f',
    perplexity: '#1fb8cd',
    gemini:     '#4285f4',
    copilot:    '#0078d4',
    claude:     '#d97706',
    'meta-ai':  '#0082fb',
    you:        '#8b5cf6',
    poe:        '#ec4899',
    kagi:       '#f59e0b',
    phind:      '#22c55e',
    mistral:    '#e11d48',
};

const ALL_SOURCES = Object.keys(AI_COLORS);

/**
 * UTM-based AI source detection — mirrors AttributionService.detectAiFromUtm.
 * ChatGPT automatically appends ?utm_source=chatgpt.com (with .com domain suffix),
 * so we check against the AI_REFERRER_MAP first before the canonical name list.
 */
const UTM_AI_DOMAIN_MAP: Record<string, string> = {
    'chatgpt.com': 'chatgpt', 'chat.openai.com': 'chatgpt',
    'perplexity.ai': 'perplexity', 'www.perplexity.ai': 'perplexity',
    'claude.ai': 'claude', 'gemini.google.com': 'gemini',
    'copilot.microsoft.com': 'copilot', 'www.bing.com': 'copilot',
    'meta.ai': 'meta-ai', 'www.meta.ai': 'meta-ai',
    'you.com': 'you', 'poe.com': 'poe', 'mistral.ai': 'mistral',
    'chat.mistral.ai': 'mistral', 'phind.com': 'phind', 'kagi.com': 'kagi',
};
const UTM_AI_CANONICAL = ['chatgpt','perplexity','claude','gemini','copilot','meta-ai','you','poe','kagi','phind','mistral'];

function detectAiFromUtm(utm: any): string | undefined {
    const src = utm?.utm_source?.toLowerCase();
    if (!src) return undefined;
    // Domain-format (e.g. 'chatgpt.com' as sent by ChatGPT's auto-UTM)
    if (UTM_AI_DOMAIN_MAP[src]) return UTM_AI_DOMAIN_MAP[src];
    // Canonical name (e.g. 'chatgpt')
    if (UTM_AI_CANONICAL.includes(src)) return src;
    // utm_medium signal
    const med = utm?.utm_medium?.toLowerCase();
    if (med === 'ai' || med === 'llm') return src;
    return undefined;
}

// ─── Component ────────────────────────────────────────────────────────────────

@Component({
    selector: 'app-ai-analytics',
    standalone: true,
    imports: [CommonModule, RouterModule, TranslateModule],
    templateUrl: './ai-analytics.component.html',
    styleUrls: ['./ai-analytics.component.css'],
})
export class AiAnalyticsComponent implements OnInit {
    private fs = inject(Firestore);

    // ── State ──────────────────────────────────────────────────────────────────
    isLoading   = signal(true);
    hasError    = signal(false);
    timeframe   = signal<AiTimeframe>('MTD');

    // KPI signals
    totalSessions   = signal(0);
    totalStorefront = signal(0);  // all session_starts in period (for % calc)
    conversionCount = signal(0);
    aiCartCount     = signal(0);
    aiCartValue     = signal(0);
    aiOrderCount    = signal(0);
    aiRevenue       = signal(0);
    topSource       = signal('—');

    // Chart data
    days       = signal<DayBucket[]>([]);
    sourceRows = signal<SourceRow[]>([]);

    // Tables
    landingRows = signal<LandingRow[]>([]);
    geoRows     = signal<GeoRow[]>([]);

    // Device
    mobilePct  = signal(0);
    desktopPct = signal(0);
    connectionMap = signal<{ label: string; pct: number }[]>([]);

    // Session log
    sessions      = signal<AiSession[]>([]);
    logPage       = signal(0);
    expandedRow   = signal<string | null>(null);  // sessionId of expanded row
    readonly PAGE_SIZE = 15;

    // Computed
    aiPct = computed(() => {
        const s = this.totalStorefront();
        const a = this.totalSessions();
        return s > 0 ? Math.round((a / s) * 100) : 0;
    });

    convRate = computed(() => {
        const s = this.totalSessions();
        const c = this.conversionCount();
        return s > 0 ? ((c / s) * 100).toFixed(1) : '0';
    });

    logSlice = computed(() => {
        const page = this.logPage();
        return this.sessions().slice(page * this.PAGE_SIZE, (page + 1) * this.PAGE_SIZE);
    });

    logPageCount = computed(() =>
        Math.max(1, Math.ceil(this.sessions().length / this.PAGE_SIZE))
    );

    // SVG chart helpers
    chartSources = computed(() => {
        const rows = this.sourceRows();
        return rows.filter(r => r.count > 0).map(r => r.source);
    });

    readonly timeframes: { value: AiTimeframe; labelKey: string }[] = [
        { value: 'MTD',        labelKey: 'MARKETING.AI_ANALYTICS.TF.MTD' },
        { value: 'PAST_MONTH', labelKey: 'MARKETING.AI_ANALYTICS.TF.PAST_MONTH' },
        { value: 'YTD',        labelKey: 'MARKETING.AI_ANALYTICS.TF.YTD' },
    ];

    ngOnInit() { this.load(); }

    setTimeframe(tf: AiTimeframe) {
        if (this.timeframe() === tf) return;
        this.timeframe.set(tf);
        this.logPage.set(0);
        this.load();
    }

    // ── Date range helpers ─────────────────────────────────────────────────────

    private getDateRange(): [Date, Date] {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth();
        switch (this.timeframe()) {
            case 'MTD':        return [new Date(y, m, 1), now];
            case 'PAST_MONTH': return [new Date(y, m - 1, 1), new Date(y, m, 0, 23, 59, 59, 999)];
            case 'YTD':        return [new Date(y, 0, 1), now];
        }
    }

    private getPrevDateRange(): [Date, Date] {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth();
        const d = now.getDate();
        switch (this.timeframe()) {
            case 'MTD':        return [new Date(y, m - 1, 1), new Date(y, m - 1, d, 23, 59, 59)];
            case 'PAST_MONTH': return [new Date(y, m - 2, 1), new Date(y, m - 1, 0, 23, 59, 59)];
            case 'YTD':        return [new Date(y - 1, 0, 1), new Date(y - 1, m, d, 23, 59, 59)];
        }
    }

    // ── Main data load ─────────────────────────────────────────────────────────

    async load() {
        this.isLoading.set(true);
        this.hasError.set(false);

        const [from, to]         = this.getDateRange();
        const [prevFrom, prevTo] = this.getPrevDateRange();
        const fromTs    = Timestamp.fromDate(from);
        const toTs      = Timestamp.fromDate(to);
        const prevFromTs = Timestamp.fromDate(prevFrom);
        const prevToTs   = Timestamp.fromDate(prevTo);

        try {
            const emptySnap = { docs: [] as any[] };
            const [curEventsSnap, prevEventsSnap, cartSnap, orderSnap] = await Promise.all([
                // Current period sessionEvents — single-field timestamp index (no composite index required)
                getDocs(query(
                    collection(this.fs, 'sessionEvents'),
                    where('timestamp', '>=', fromTs),
                    where('timestamp', '<=', toTs),
                    orderBy('timestamp', 'desc'),
                    limit(1000),
                )).catch(() => emptySnap),
                // Prev period sessionEvents (for deltas)
                getDocs(query(
                    collection(this.fs, 'sessionEvents'),
                    where('timestamp', '>=', prevFromTs),
                    where('timestamp', '<=', prevToTs),
                    orderBy('timestamp', 'desc'),
                    limit(1000),
                )).catch(() => emptySnap),
                // Cart snapshots in period (for AI cart adds)
                getDocs(query(
                    collection(this.fs, 'cartSnapshots'),
                    where('createdAt', '>=', fromTs),
                    where('createdAt', '<=', toTs),
                    orderBy('createdAt', 'desc'),
                    limit(800),
                )).catch(() => emptySnap),
                // Orders in period (for AI attributed revenue)
                getDocs(query(
                    collection(this.fs, 'orders'),
                    where('createdAt', '>=', fromTs),
                    where('createdAt', '<=', toTs),
                    orderBy('createdAt', 'desc'),
                    limit(800),
                )).catch(() => emptySnap),
            ]);

            const curSnapDocs   = curEventsSnap.docs.filter((d: any) => d.data()?.event === 'session_start');
            const idSnapDocs    = curEventsSnap.docs.filter((d: any) => d.data()?.event === 'user_identified');
            const curAiSnapDocs = curEventsSnap.docs.filter((d: any) => d.data()?.event === 'ai_visit');
            const prevSnapDocs   = prevEventsSnap.docs.filter((d: any) => d.data()?.event === 'session_start');
            const prevAiSnapDocs = prevEventsSnap.docs.filter((d: any) => d.data()?.event === 'ai_visit');

            // Build set of sessionIds that converted
            const convertedSessions = new Set<string>();
            for (const doc of idSnapDocs) {
                const d = doc.data() as any;
                if (d.sessionId) convertedSessions.add(d.sessionId);
            }

            // ── Process current period ──────────────────────────────────────────
            // Build unified session map: ai_visit takes precedence over session_start
            let storeFrontTotal = 0;
            const storefrontSessIds = new Set<string>();
            const aiDocs: AiSession[] = [];
            const sourceMap        = new Map<string, number>();
            const landingMap       = new Map<string, { count: number; sources: Set<string> }>();
            const geoMap           = new Map<string, number>();
            const connectionCounts = new Map<string, number>();
            const dayMap           = new Map<string, Record<string, number>>();
            let mobileCount = 0;

            const sessionDocMap = new Map<string, { d: any; ts: Date; isAiVisit: boolean }>();

            // Pass 1: session_starts (legacy — lower priority)
            for (const snap of curSnapDocs) {
                const d = snap.data() as any;
                storeFrontTotal++;
                if (d.sessionId) storefrontSessIds.add(d.sessionId);
                const src = (d.attribution?.aiSource as string | undefined)
                    ?? detectAiFromUtm(d.attribution?.utm);
                if (!src) continue;
                const sessionId = d.sessionId ?? snap.id;
                const ts = d.timestamp?.toDate ? d.timestamp.toDate() : new Date();
                if (!sessionDocMap.has(sessionId)) {
                    sessionDocMap.set(sessionId, { d, ts, isAiVisit: false });
                }
            }

            // Pass 2: ai_visit events (new — override session_start for same sessionId)
            for (const snap of curAiSnapDocs) {
                const d = snap.data() as any;
                const sessionId = d.sessionId ?? snap.id;
                if (d.sessionId) storefrontSessIds.add(d.sessionId);
                const ts = d.timestamp?.toDate ? d.timestamp.toDate() : new Date();
                sessionDocMap.set(sessionId, { d, ts, isAiVisit: true });
            }

            // Pass 3: Fallback — also extract storefront sessions & AI attribution from cartSnapshots & orders
            for (const snap of cartSnap.docs) {
                const d = snap.data() as any;
                if (d.sessionId) storefrontSessIds.add(d.sessionId);
                const refDom = (d.attribution?.referrerDomain ?? '').toLowerCase();
                const src = (d.attribution?.aiSource as string | undefined)
                    ?? detectAiFromUtm(d.attribution?.utm)
                    ?? UTM_AI_DOMAIN_MAP[refDom];
                if (!src) continue;
                const sessionId = d.sessionId ?? snap.id;
                const ts = d.createdAt?.toDate ? d.createdAt.toDate() : new Date();
                if (!sessionDocMap.has(sessionId)) {
                    sessionDocMap.set(sessionId, {
                        d: { ...d, attribution: { ...d.attribution, aiSource: src } },
                        ts,
                        isAiVisit: false,
                    });
                }
            }

            for (const snap of orderSnap.docs) {
                const d = snap.data() as any;
                if (!isRevenueOrder(d.status)) continue;
                const sid = d.sessionId || d.attribution?.sessionId || snap.id;
                if (!d.sourceChannel || d.sourceChannel === 'storefront') {
                    storefrontSessIds.add(sid);
                }
                const refDom = (d.attribution?.referrerDomain ?? '').toLowerCase();
                const src = (d.attribution?.aiSource as string | undefined)
                    ?? detectAiFromUtm(d.attribution?.utm)
                    ?? UTM_AI_DOMAIN_MAP[refDom];
                if (!src) continue;
                const ts = d.createdAt?.toDate ? d.createdAt.toDate() : (d.createdAt instanceof Date ? d.createdAt : new Date());
                convertedSessions.add(sid);
                if (!sessionDocMap.has(sid)) {
                    sessionDocMap.set(sid, {
                        d: { ...d, attribution: { ...d.attribution, aiSource: src } },
                        ts,
                        isAiVisit: false,
                    });
                }
            }

            storeFrontTotal = Math.max(storeFrontTotal, storefrontSessIds.size);

            // ── Process unified map ────────────────────────────────────────────────
            for (const [sessionId, { d, ts, isAiVisit }] of sessionDocMap) {
                const src = isAiVisit
                    ? (d.aiSource as string)
                    : ((d.attribution?.aiSource as string) ?? detectAiFromUtm(d.attribution?.utm));

                const path    = isAiVisit ? (d.landingPath ?? '/') : (d.attribution?.landingPath ?? '/');
                const city    = isAiVisit ? (d.geo?.city    ?? '') : (d.attribution?.geo?.city    ?? '');
                const country = isAiVisit ? (d.geo?.country ?? '') : (d.attribution?.geo?.country ?? '');
                const mobile  = isAiVisit ? (d.device?.mobile ?? false) : (d.attribution?.device?.mobile ?? false);
                const conn    = isAiVisit ? (d.device?.connection ?? '') : (d.attribution?.device?.connection ?? '');
                const dateKey = ts.toISOString().slice(0, 10);

                sourceMap.set(src, (sourceMap.get(src) ?? 0) + 1);

                if (!dayMap.has(dateKey)) dayMap.set(dateKey, {});
                const bucket = dayMap.get(dateKey)!;
                bucket[src] = (bucket[src] ?? 0) + 1;

                if (!landingMap.has(path)) landingMap.set(path, { count: 0, sources: new Set() });
                const lp = landingMap.get(path)!;
                lp.count++;
                lp.sources.add(src);

                const geoKey = city ? `${city}, ${country}` : (country || 'Unknown');
                geoMap.set(geoKey, (geoMap.get(geoKey) ?? 0) + 1);

                if (mobile) mobileCount++;
                if (conn) connectionCounts.set(conn, (connectionCounts.get(conn) ?? 0) + 1);

                aiDocs.push({
                    sessionId,
                    source:       src,
                    landingPath:  path,
                    landingUrl:   isAiVisit ? (d.landingUrl ?? '') : (d.attribution?.landingUrl ?? ''),
                    city,
                    region:       isAiVisit ? (d.geo?.region  ?? '') : (d.attribution?.geo?.region  ?? ''),
                    country,
                    isp:          isAiVisit ? (d.geo?.org     ?? '') : (d.attribution?.geo?.org      ?? ''),
                    mobile,
                    platform:     isAiVisit ? (d.device?.platform  ?? '') : (d.attribution?.device?.platform  ?? ''),
                    language:     isAiVisit ? (d.device?.language  ?? '') : (d.attribution?.device?.language  ?? ''),
                    connection:   conn,
                    screenWidth:  isAiVisit ? (d.device?.screenWidth ?? 0) : (d.attribution?.device?.screenWidth ?? 0),
                    userAgent:    isAiVisit ? (d.device?.userAgent  ?? '') : (d.attribution?.device?.userAgent  ?? ''),
                    referrer:     isAiVisit ? (d.referrer ?? '') : (d.attribution?.referrer ?? ''),
                    referrerDomain: isAiVisit ? (d.referrerDomain ?? '') : (d.attribution?.referrerDomain ?? ''),
                    campaignName: isAiVisit ? (d.campaignName ?? '') : (d.attribution?.campaignName ?? ''),
                    utmSource:    isAiVisit ? (d.utm?.utm_source  ?? '') : (d.attribution?.utm?.utm_source   ?? ''),
                    utmMedium:    isAiVisit ? (d.utm?.utm_medium  ?? '') : (d.attribution?.utm?.utm_medium   ?? ''),
                    utmCampaign:  isAiVisit ? (d.utm?.utm_campaign ?? '') : (d.attribution?.utm?.utm_campaign ?? ''),
                    timestamp:    ts,
                    converted:    convertedSessions.has(sessionId),
                });
            }

            const aiTotal = aiDocs.length;

            // ── Process prev period for deltas (session_starts + ai_visits) ──────────────────
            const prevSourceMap = new Map<string, number>();
            const prevSeen = new Set<string>();
            for (const snap of prevSnapDocs) {
                const d = snap.data() as any;
                const src = (d.attribution?.aiSource as string | undefined)
                    ?? detectAiFromUtm(d.attribution?.utm);
                const sid = d.sessionId ?? snap.id;
                if (src && !prevSeen.has(sid)) { prevSeen.add(sid); prevSourceMap.set(src, (prevSourceMap.get(src) ?? 0) + 1); }
            }
            for (const snap of prevAiSnapDocs) {
                const d = snap.data() as any;
                const src = d.aiSource as string;
                const sid = d.sessionId ?? snap.id;
                if (src && !prevSeen.has(sid)) { prevSeen.add(sid); prevSourceMap.set(src, (prevSourceMap.get(src) ?? 0) + 1); }
                else if (src && prevSeen.has(sid)) { /* already counted */ }
            }

            // ── Build sourceRows ───────────────────────────────────────────────
            const allSrcKeys = new Set([...sourceMap.keys(), ...prevSourceMap.keys()]);
            const sRows: SourceRow[] = [...allSrcKeys]
                .map(src => {
                    const count     = sourceMap.get(src)     ?? 0;
                    const prevCount = prevSourceMap.get(src) ?? 0;
                    const delta     = prevCount === 0 ? null : Math.round(((count - prevCount) / prevCount) * 100);
                    return {
                        source: src,
                        count,
                        prevCount,
                        pct:   aiTotal > 0 ? Math.round((count / aiTotal) * 100) : 0,
                        color: AI_COLORS[src] ?? '#8b5cf6',
                        delta,
                    };
                })
                .sort((a, b) => b.count - a.count);

            // ── Build day buckets for SVG chart ────────────────────────────────
            const sortedDays = [...dayMap.entries()]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([date, sources]) => ({
                    date,
                    sources,
                    total: Object.values(sources).reduce((s, n) => s + n, 0),
                }));

            // ── Landing rows ───────────────────────────────────────────────────
            const lRows: LandingRow[] = [...landingMap.entries()]
                .sort((a, b) => b[1].count - a[1].count)
                .slice(0, 15)
                .map(([path, { count, sources }]) => {
                    const srcArr = [...sources];
                    const topSrc = srcArr.reduce((best, s) =>
                        (sourceMap.get(s) ?? 0) > (sourceMap.get(best) ?? 0) ? s : best
                    , srcArr[0] ?? '');
                    return { path, count, sources: srcArr, topSrc };
                });

            // ── Geo rows ───────────────────────────────────────────────────────
            const gRows: GeoRow[] = [...geoMap.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .map(([label, count]) => ({ label, count }));

            // ── Device ─────────────────────────────────────────────────────────
            const mobPct  = aiTotal > 0 ? Math.round((mobileCount / aiTotal) * 100) : 0;
            const connTotal = [...connectionCounts.values()].reduce((s, n) => s + n, 0);
            const connRows = [...connectionCounts.entries()]
                .sort((a, b) => b[1] - a[1])
                .map(([label, n]) => ({ label: label || 'unknown', pct: connTotal > 0 ? Math.round((n / connTotal) * 100) : 0 }));

            // ── Top source ─────────────────────────────────────────────────────
            const topSrc = sRows[0]?.source ?? '—';

            // ── Conversions & Cart / Order Attribution ─────────────────────────
            const aiSessionIdSet = new Set(aiDocs.map(a => a.sessionId));
            const aiCartSessionVal = new Map<string, number>();

            for (const doc of cartSnap.docs) {
                const d = doc.data() as any;
                const sid = d.sessionId;
                const isAiAttr = !!(d.attribution?.aiSource || detectAiFromUtm(d.attribution?.utm) || UTM_AI_DOMAIN_MAP[(d.attribution?.referrerDomain ?? '').toLowerCase()]);
                if ((sid && aiSessionIdSet.has(sid)) || isAiAttr) {
                    if (sid) {
                        const prevVal = aiCartSessionVal.get(sid) ?? 0;
                        aiCartSessionVal.set(sid, Math.max(prevVal, Number(d.cartValue ?? 0)));
                    }
                }
            }

            let aiOrdCount = 0;
            let aiOrdRev   = 0;
            const aiOrderSessionSet = new Set<string>();
            for (const doc of orderSnap.docs) {
                const d = doc.data() as any;
                if (!isRevenueOrder(d.status)) continue;
                const sid = d.sessionId || d.attribution?.sessionId;
                const refDom = (d.attribution?.referrerDomain ?? '').toLowerCase();
                const isAiAttr = !!(d.attribution?.aiSource || detectAiFromUtm(d.attribution?.utm) || UTM_AI_DOMAIN_MAP[refDom]);
                if ((sid && aiSessionIdSet.has(sid)) || isAiAttr) {
                    aiOrdCount++;
                    aiOrdRev += Number(d.total ?? d.totalAmount ?? 0);
                    if (sid) aiOrderSessionSet.add(sid);
                }
            }

            for (const s of aiDocs) {
                if (aiCartSessionVal.has(s.sessionId)) {
                    s.hasCart   = true;
                    s.cartValue = aiCartSessionVal.get(s.sessionId) ?? 0;
                }
                if (aiOrderSessionSet.has(s.sessionId)) {
                    s.hasOrder  = true;
                    s.converted = true;
                }
            }

            const convCount   = aiDocs.filter(s => s.converted).length;
            const cartCount   = aiCartSessionVal.size;
            const cartValTotal = [...aiCartSessionVal.values()].reduce((sum, v) => sum + v, 0);

            // ── Commit ─────────────────────────────────────────────────────────
            this.totalStorefront.set(storeFrontTotal);
            this.totalSessions.set(aiTotal);
            this.conversionCount.set(convCount);
            this.aiCartCount.set(cartCount);
            this.aiCartValue.set(cartValTotal);
            this.aiOrderCount.set(aiOrdCount);
            this.aiRevenue.set(aiOrdRev);
            this.topSource.set(topSrc);
            this.sourceRows.set(sRows);
            this.days.set(sortedDays);
            this.landingRows.set(lRows);
            this.geoRows.set(gRows);
            this.mobilePct.set(mobPct);
            this.desktopPct.set(100 - mobPct);
            this.connectionMap.set(connRows);
            this.sessions.set(aiDocs);

        } catch (e) {
            console.error('[AiAnalytics] load error:', e);
            this.hasError.set(true);
        } finally {
            this.isLoading.set(false);
        }
    }

    // ── Log pagination + row expand ────────────────────────────────────────────
    prevPage() { if (this.logPage() > 0) this.logPage.update(p => p - 1); }
    nextPage() { if (this.logPage() < this.logPageCount() - 1) this.logPage.update(p => p + 1); }
    toggleRow(id: string) {
        this.expandedRow.update(cur => cur === id ? null : id);
    }

    // ── SVG trend chart ────────────────────────────────────────────────────────

    /** Build a polyline points string for a given source across day buckets */
    svgPoints(source: string, width: number, height: number, padding: number): string {
        const buckets = this.days();
        if (buckets.length < 2) return '';
        const maxVal = Math.max(...buckets.map(b => b.sources[source] ?? 0), 1);
        const w = width - padding * 2;
        const h = height - padding * 2;
        return buckets.map((b, i) => {
            const x = padding + (i / (buckets.length - 1)) * w;
            const y = padding + h - ((b.sources[source] ?? 0) / maxVal) * h;
            return `${x},${y}`;
        }).join(' ');
    }

    /** Max value across ALL sources for a shared Y-axis */
    svgMaxY(): number {
        return Math.max(...this.days().map(b => b.total), 1);
    }

    /** X labels: first, mid, last day */
    svgXLabels(): { x: number; label: string }[] {
        const buckets = this.days();
        if (!buckets.length) return [];
        const w = 560;
        const pad = 24;
        const points = [0, Math.floor(buckets.length / 2), buckets.length - 1]
            .filter((i, idx, arr) => arr.indexOf(i) === idx && buckets[i]);
        return points.map(i => ({
            x: pad + (i / Math.max(buckets.length - 1, 1)) * (w - pad * 2),
            label: buckets[i].date.slice(5),   // 'MM-DD'
        }));
    }

    // ── Utilities ──────────────────────────────────────────────────────────────
    color(src: string): string { return AI_COLORS[src] ?? '#8b5cf6'; }
    colorBg(src: string): string { return (AI_COLORS[src] ?? '#8b5cf6') + '22'; }
    srcLabel(src: string): string {
        const labels: Record<string, string> = {
            chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini',
            copilot: 'Copilot', claude: 'Claude', 'meta-ai': 'Meta AI',
            you: 'You.com', poe: 'Poe', kagi: 'Kagi', phind: 'Phind', mistral: 'Mistral',
        };
        return labels[src] ?? src;
    }

    fmtPath(path: string): string {
        if (!path || path === '/') return 'Home';
        return path.length > 40 ? path.slice(0, 38) + '…' : path;
    }

    fmtDate(d: Date): string {
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    fmtFullLocation(s: AiSession): string {
        return [s.city, s.region, s.country].filter(x => !!x).join(', ') || '—';
    }

    fmtPlatform(s: AiSession): string {
        if (!s.platform && !s.userAgent) return '—';
        const ua = s.userAgent;
        if (s.platform) {
            const p = s.platform.toLowerCase();
            if (p.includes('iphone') || p.includes('ios')) return '🍎 iOS';
            if (p.includes('ipad'))   return '🍎 iPadOS';
            if (p.includes('android')) return '🤖 Android';
            if (p.includes('mac'))    return '🍎 macOS';
            if (p.includes('win'))    return '🪟 Windows';
            if (p.includes('linux'))  return '🐧 Linux';
        }
        // Fallback: parse UA string
        if (/iPhone/i.test(ua))  return '🍎 iOS';
        if (/iPad/i.test(ua))    return '🍎 iPadOS';
        if (/Android/i.test(ua)) return '🤖 Android';
        if (/Macintosh/i.test(ua)) return '🍎 macOS';
        if (/Windows/i.test(ua))  return '🪟 Windows';
        if (/Linux/i.test(ua))    return '🐧 Linux';
        return s.platform || '—';
    }

    fmtBrowser(ua: string): string {
        if (!ua) return '—';
        if (/Edg\//i.test(ua))    return 'Edge';
        if (/OPR\//i.test(ua))    return 'Opera';
        if (/Firefox\//i.test(ua)) return 'Firefox';
        if (/Chrome\//i.test(ua)) return 'Chrome';
        if (/Safari\//i.test(ua)) return 'Safari';
        return 'Other';
    }

    fmtReferrer(url: string): string {
        if (!url) return '—';
        try {
            const u = new URL(url);
            const path = u.pathname.length > 1 ? u.pathname.slice(0, 40) : '';
            return u.hostname + path;
        } catch { return url.slice(0, 50); }
    }

    fmtLang(lang: string): string {
        if (!lang) return '—';
        const labels: Record<string, string> = {
            'es': 'Spanish', 'es-MX': 'Spanish (MX)', 'es-419': 'Spanish (LA)',
            'en': 'English', 'en-US': 'English (US)', 'en-GB': 'English (UK)',
            'pt': 'Portuguese', 'pt-BR': 'Portuguese (BR)',
            'fr': 'French', 'de': 'German',
        };
        return labels[lang] || lang;
    }

    fmtScreen(w: number): string {
        if (!w) return '—';
        if (w < 480)  return `${w}px (XS)`;
        if (w < 768)  return `${w}px (Mobile)`;
        if (w < 1024) return `${w}px (Tablet)`;
        if (w < 1440) return `${w}px (Desktop)`;
        return `${w}px (Large)`;
    }

    deltaClass(delta: number | null): string {
        if (delta === null) return 'delta-neutral';
        return delta > 0 ? 'delta-up' : delta < 0 ? 'delta-down' : 'delta-neutral';
    }

    deltaLabel(delta: number | null): string {
        if (delta === null) return 'New';
        return (delta > 0 ? '↑' : delta < 0 ? '↓' : '—') + ' ' + Math.abs(delta) + '%';
    }
}
