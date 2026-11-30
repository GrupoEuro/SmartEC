import { Injectable, inject } from '@angular/core';
import {
    Firestore, collection, query, where,
    orderBy, getDocs, Timestamp, limit
} from '@angular/fire/firestore';
import { isRevenueOrder } from '../../../core/models/order.model';

export interface WaClick {
    id:           string;
    clickedAt:    Date;
    page:         string;
    sessionId?:   string;
    userId?:      string;
    cartValue?:   number;
    cartItems?:   number;
    device?:      { mobile?: boolean; userAgent?: string; timezone?: string };
    geo?:         { city?: string; region?: string; country?: string; ip?: string };
    utm?:         { source?: string; medium?: string; campaign?: string };
    campaignId?:  string;
    campaignName?:string;
    referrer?:    string;
    converted?:   boolean;
}

export interface WaPageBreakdown {
    page:    string;
    label:   string;
    clicks:  number;
    pct:     number;
}

export interface WaUtmBreakdown {
    source:  string;
    clicks:  number;
    pct:     number;
}

export interface WaSummary {
    totalClicks:      number;
    uniqueSessions:   number;
    authenticatedPct: number;   // % of clicks with a userId
    mobileClicks:     number;
    mobilePct:        number;
    withCartClicks:   number;
    withCartPct:      number;
    avgCartValue:     number;
    totalCartAtClick: number;
    assistedOrders:   number;
    assistedRevenue:  number;
    topPages:         WaPageBreakdown[];
    topSources:       WaUtmBreakdown[];
    recentClicks:     WaClick[];
}

@Injectable({ providedIn: 'root' })
export class WhatsappEngagementService {
    private fs = inject(Firestore);

    async loadReport(from: Date, to: Date): Promise<WaSummary> {
        const fromTs = Timestamp.fromDate(from);
        const toTs   = Timestamp.fromDate(to);

        const emptySnap = { docs: [] as any[] };
        const [snap, ordersSnap] = await Promise.all([
            getDocs(query(
                collection(this.fs, 'whatsappClicks'),
                where('clickedAt', '>=', fromTs),
                where('clickedAt', '<=', toTs),
                orderBy('clickedAt', 'desc'),
                limit(2000)
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'orders'),
                where('createdAt', '>=', fromTs),
                where('createdAt', '<=', toTs),
                orderBy('createdAt', 'desc'),
                limit(2000)
            )).catch(() => emptySnap),
        ]);

        const clicks: WaClick[] = snap.docs.map(d => {
            const data = d.data();
            return {
                id:          d.id,
                clickedAt:   data['clickedAt']?.toDate?.() ?? new Date(0),
                page:        data['page'] ?? '/',
                sessionId:   data['sessionId'],
                userId:      data['userId'],
                cartValue:   data['cartValue'],
                cartItems:   data['cartItems'],
                device:      data['device'],
                geo:         data['geo'],
                utm:         data['utm'],
                campaignId:  data['campaignId'],
                campaignName:data['campaignName'],
                referrer:    data['referrer'],
            } as WaClick;
        });

        const waSessionIds = new Set(clicks.map(c => c.sessionId).filter(Boolean));
        const waUserIds    = new Set(clicks.map(c => c.userId).filter(Boolean));
        const convertedSessions = new Set<string>();
        const convertedUsers    = new Set<string>();
        let assistedOrders  = 0;
        let assistedRevenue = 0;

        for (const doc of ordersSnap.docs) {
            const d = doc.data() as any;
            if (!isRevenueOrder(d.status)) continue;
            const sid = d.sessionId || d.attribution?.sessionId;
            const uid = d.userId || d.uid;
            const isWaOnBehalf = d.sourceChannel === 'on_behalf' && (d.metadata?.source ?? '').toUpperCase() === 'WHATSAPP';
            const isWaUtm = (d.attribution?.utm?.utm_source ?? '').toLowerCase().includes('whatsapp');
            const isMatchedClick = (sid && waSessionIds.has(sid)) || (uid && waUserIds.has(uid));

            if (isWaOnBehalf || isWaUtm || isMatchedClick) {
                assistedOrders++;
                assistedRevenue += Number(d.total ?? d.totalAmount ?? 0);
                if (sid) convertedSessions.add(sid);
                if (uid) convertedUsers.add(uid);
            }
        }

        for (const c of clicks) {
            if ((c.sessionId && convertedSessions.has(c.sessionId)) || (c.userId && convertedUsers.has(c.userId))) {
                c.converted = true;
            }
        }

        return this.aggregate(clicks, assistedOrders, assistedRevenue);
    }

    private aggregate(clicks: WaClick[], assistedOrders: number, assistedRevenue: number): WaSummary {
        const total          = clicks.length;
        const sessions       = new Set(clicks.map(c => c.sessionId).filter(Boolean)).size;
        const authenticated  = clicks.filter(c => c.userId).length;
        const mobile         = clicks.filter(c => c.device?.mobile === true).length;
        const withCart       = clicks.filter(c => (c.cartValue ?? 0) > 0).length;
        const cartValues     = clicks.filter(c => (c.cartValue ?? 0) > 0).map(c => c.cartValue ?? 0);
        const totalCartAtClick = cartValues.reduce((a, b) => a + b, 0);
        const avgCart        = cartValues.length > 0
            ? totalCartAtClick / cartValues.length
            : 0;

        // Page breakdown — normalize path label
        const pageMap = new Map<string, number>();
        for (const c of clicks) {
            const label = this.pageLabel(c.page);
            pageMap.set(label, (pageMap.get(label) ?? 0) + 1);
        }
        const topPages: WaPageBreakdown[] = [...pageMap.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([label, count]) => ({
                page: label,
                label,
                clicks: count,
                pct: total > 0 ? (count / total) * 100 : 0,
            }));

        // UTM source breakdown
        const srcMap = new Map<string, number>();
        for (const c of clicks) {
            const src = c.utm?.source || c.referrer || 'Directo';
            srcMap.set(src, (srcMap.get(src) ?? 0) + 1);
        }
        const topSources: WaUtmBreakdown[] = [...srcMap.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([source, count]) => ({
                source,
                clicks: count,
                pct: total > 0 ? (count / total) * 100 : 0,
            }));

        return {
            totalClicks:      total,
            uniqueSessions:   sessions,
            authenticatedPct: total > 0 ? (authenticated / total) * 100 : 0,
            mobileClicks:     mobile,
            mobilePct:        total > 0 ? (mobile / total) * 100 : 0,
            withCartClicks:   withCart,
            withCartPct:      total > 0 ? (withCart / total) * 100 : 0,
            avgCartValue:     avgCart,
            totalCartAtClick,
            assistedOrders,
            assistedRevenue,
            topPages,
            topSources,
            recentClicks:     clicks.slice(0, 50),
        };
    }

    private pageLabel(page: string): string {
        if (!page || page === '/') return 'Inicio';
        if (page.includes('/product/')) return 'Ficha de Producto';
        if (page.includes('/catalog'))  return 'Catálogo';
        if (page.includes('/checkout')) return 'Checkout';
        if (page.includes('/cart'))     return 'Carrito';
        if (page.includes('/account'))  return 'Mi Cuenta';
        if (page.includes('/blog'))     return 'Blog';
        return page.split('?')[0].slice(0, 30);
    }
}
