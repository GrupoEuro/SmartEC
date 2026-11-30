import { Injectable, inject } from '@angular/core';
import {
    Firestore, collection, query,
    where, getDocs, orderBy, limit, Timestamp,
} from '@angular/fire/firestore';
import { isRevenueOrder } from '../../../core/models/order.model';

// ─── Types ────────────────────────────────────────────────────────────────────

export type AttributionModel = 'last_touch' | 'first_touch' | 'assisted';

export interface AttributionRow {
    channel:          string;   // resolved channel label
    medium:           string;   // utm_medium (empty for non-UTM channels)
    campaign:         string;   // utm_campaign
    sessions:         number;   // unique sessions from sessionEvents + cartSnapshots + whatsappClicks + orders
    productViews:     number;   // product_view + search result clicks
    searches:         number;   // storefront search queries
    cartAdds:         number;   // item_added / add_to_cart events
    checkoutsStarted: number;   // checkout_started events
    abandonedCarts:   number;   // abandoned_detected events
    whatsappClicks:   number;   // whatsappClicks attributed to this channel
    microConversions: number;   // user_identified + ai_visit + leads
    orders:           number;
    revenue:          number;
    conversionRate:   number;   // orders / sessions (0 for channels with no web funnel)
    avgOrderValue:    number;
    hasWebFunnel:     boolean;  // false for ML/POS/On-Behalf
}

export interface StorefrontEventsBreakdown {
    totalEvents:       number;
    sessionStarts:     number;
    aiVisits:          number;
    userIdentified:    number;
    productViews:      number;
    searchQueries:     number;
    searchClicks:      number;
    cartAdds:          number;
    cartUpdates:       number;
    checkoutsStarted:  number;
    abandonedCarts:    number;
    whatsappClicks:    number;
    pdfDownloads:      number;
    b2bLeads:          number;
    newsletterSignups: number;
}

export interface AttributionSummary {
    rows:               AttributionRow[];
    totalSessions:      number;
    totalOrders:        number;
    webOrders:          number;
    meliFullOrders:     number;
    meliClassicOrders:  number;
    amazonOrders:       number;
    posOrders:          number;
    onBehalfOrders:     number;
    directSalesOrders:  number;
    totalRevenue:       number;
    webRevenue:         number;
    meliFullRevenue:    number;
    meliClassicRevenue: number;
    amazonRevenue:      number;
    posRevenue:         number;
    onBehalfRevenue:    number;
    marketplaceRevenue: number;
    directSalesRevenue: number;
    totalAov:           number;
    topSource:          string;
    storefrontEvents:   StorefrontEventsBreakdown;
    dateRangeLabel?:    string;
}

// ─── Internal Firestore doc shapes ───────────────────────────────────────────

interface OrderDoc {
    status?:          string;
    total?:           number;
    totalAmount?:     number;
    createdAt?:       Timestamp;
    sessionId?:       string;
    couponCode?:      string;
    appliedCoupon?:   string;
    sourceChannel?:   'storefront' | 'mercadolibre' | 'amazon' | 'pos' | 'on_behalf' | string;
    fulfillmentType?: 'merchant' | 'platform' | 'flex' | string;
    metadata?:        { source?: string; sourceNote?: string };
    attribution?: {
        utm?:            { utm_source?: string; utm_medium?: string; utm_campaign?: string };
        referrerDomain?: string;
        aiSource?:       string;
        landingPath?:    string;
        capturedAt?:     Timestamp;
    };
    firstAttribution?: {
        utm?:            { utm_source?: string; utm_medium?: string; utm_campaign?: string };
        referrerDomain?: string;
    };
}

interface CartSnapshotDoc {
    event:       string;
    sessionId?:  string;
    cartValue?:  number;
    attribution?: {
        utm?:            { utm_source?: string; utm_medium?: string; utm_campaign?: string };
        referrerDomain?: string;
        aiSource?:       string;
    };
    createdAt?: Timestamp;
}

// ─── Channels that never have a web funnel (session/cartAdd N/A) ──────────────
const NO_FUNNEL_PREFIXES = ['mercadolibre', 'pos', 'on_behalf', 'amazon'];

function isWebFunnelChannel(channel: string): boolean {
    const c = channel.toLowerCase();
    return !NO_FUNNEL_PREFIXES.some(p => c.startsWith(p));
}

/**
 * Normalises a raw referrer domain into a clean, business-meaningful label.
 * Exported as a standalone function so both AttributionReportService and
 * MarketingDashboardComponent use identical logic (no drift).
 */
export function normalizeReferrerDomain(raw: string): string {
    if (!raw) return 'direct';
    const d = raw.toLowerCase().trim();

    if (d.endsWith('.safeframe.googlesyndication.com') ||
        d === 'safeframe.googlesyndication.com' ||
        d.includes('googlesyndication')) return 'Google Display Ads';

    if (d === 'www.google.com' || d === 'google.com' ||
        d.startsWith('www.google.') || d.startsWith('google.') ||
        d.endsWith('.google.com')) return 'Google Organic';

    if (d.endsWith('.taboola.com') || d.endsWith('.taboolanews.com') ||
        d === 'taboola.com') return 'Taboola';

    if (d.endsWith('.facebook.com') || d === 'facebook.com' ||
        d === 'l.facebook.com' || d.endsWith('.fb.com')) return 'Facebook';

    if (d.endsWith('.instagram.com') || d === 'instagram.com') return 'Instagram';
    if (d.endsWith('.tiktok.com')    || d === 'tiktok.com')    return 'TikTok';
    if (d.endsWith('.bing.com')      || d === 'bing.com')      return 'Bing';
    if (d.endsWith('.yahoo.com')     || d === 'yahoo.com')     return 'Yahoo';
    if (d.includes('chatgpt.com') || d.includes('openai.com'))  return 'ChatGPT (AI)';
    if (d.includes('perplexity.ai'))                            return 'Perplexity (AI)';
    if (d.includes('claude.ai'))                                return 'Claude (AI)';
    if (d.includes('gemini.google.com'))                        return 'Gemini (AI)';

    // Strip common subdomains -> registrable domain
    return d.replace(/^(www|m|news|blog|amp|mobile|es|en)[.]/i, '');
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class AttributionReportService {
    private fs = inject(Firestore);

    /**
     * Load full storefront + omnichannel attribution summary for a given date range.
     * Queries all storefront telemetry collections in parallel (bounded with limit() for speed):
     *  - sessionEvents (session_start, ai_visit, user_identified, product_view, checkout_started, search)
     *  - cartSnapshots (item_added, cart_updated, checkout_started, abandoned_detected, order_completed)
     *  - search_events (query, click)
     *  - whatsappClicks (product, floating, Support, B2B)
     *  - pdf_downloads, distributors, newsletter
     *  - orders
     */
    async loadReport(from: Date, to: Date, model: AttributionModel = 'last_touch'): Promise<AttributionSummary> {
        const fromTs = Timestamp.fromDate(from);
        const toTs   = Timestamp.fromDate(to);
        const fromDateKey = from.toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });
        const toDateKey   = to.toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });

        const emptySnap = { docs: [] as any[] };
        const [
            sessionEventsSnap,
            snapshotsSnap,
            searchEventsSnap,
            waClicksSnap,
            pdfSnap,
            distributorsSnap,
            newsletterSnap,
            ordersSnap,
            dailyAnalyticsSnap,
        ] = await Promise.all([
            getDocs(query(
                collection(this.fs, 'sessionEvents'),
                where('timestamp', '>=', fromTs),
                where('timestamp', '<=', toTs),
                orderBy('timestamp', 'desc'),
                limit(1200),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'cartSnapshots'),
                where('createdAt', '>=', fromTs),
                where('createdAt', '<=', toTs),
                orderBy('createdAt', 'desc'),
                limit(1200),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'search_events'),
                where('timestamp', '>=', fromTs),
                where('timestamp', '<=', toTs),
                orderBy('timestamp', 'desc'),
                limit(1000),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'whatsappClicks'),
                where('clickedAt', '>=', fromTs),
                where('clickedAt', '<=', toTs),
                orderBy('clickedAt', 'desc'),
                limit(800),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'pdf_downloads'),
                where('downloadedAt', '>=', fromTs),
                where('downloadedAt', '<=', toTs),
                limit(500),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'distributors'),
                where('createdAt', '>=', fromTs),
                where('createdAt', '<=', toTs),
                limit(300),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'newsletter'),
                where('subscribedAt', '>=', fromTs),
                where('subscribedAt', '<=', toTs),
                limit(300),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'orders'),
                where('createdAt', '>=', fromTs),
                where('createdAt', '<=', toTs),
                orderBy('createdAt', 'desc'),
                limit(1500),
            )).catch(() => emptySnap),
            getDocs(query(
                collection(this.fs, 'analytics_daily'),
                where('date', '>=', fromDateKey),
                where('date', '<=', toDateKey),
                limit(400),
            )).catch(() => emptySnap),
        ]);

        // ── Per-channel aggregation maps ──────────────────────────────────────
        const sessionMap          = new Map<string, Set<string>>();
        const productViewMap      = new Map<string, number>();
        const searchMap           = new Map<string, number>();
        const cartAddMap          = new Map<string, number>();
        const checkoutMap         = new Map<string, number>();
        const abandonedMap        = new Map<string, number>();
        const waClickMap          = new Map<string, number>();
        const microConvMap        = new Map<string, number>();
        const channelMeta         = new Map<string, { medium: string; campaign: string }>();
        const firstTouchBySession = new Map<string, any>();
        const touchCountBySession = new Map<string, number>();
        const sessionChannelMap   = new Map<string, string>();

        const ensureMeta = (key: string, attr?: any) => {
            const medium   = attr?.utm?.utm_medium   ?? '';
            const campaign = attr?.utm?.utm_campaign ?? '';
            const existing = channelMeta.get(key);
            if (!existing || (!existing.medium && medium) || (!existing.campaign && campaign)) {
                channelMeta.set(key, {
                    medium:   existing?.medium   || medium,
                    campaign: existing?.campaign || campaign,
                });
            }
        };

        const addSession = (key: string, sid: string) => {
            if (!sid) return;
            if (!sessionMap.has(key)) sessionMap.set(key, new Set());
            sessionMap.get(key)!.add(sid);
            if (!sessionChannelMap.has(sid) || sessionChannelMap.get(sid) === 'direct') {
                sessionChannelMap.set(sid, key);
            }
        };

        // ── 1. Process sessionEvents ──────────────────────────────────────────
        let sessionStarts = 0;
        let aiVisits = 0;
        let userIdentified = 0;
        let productViewsTotal = 0;
        let checkoutsFromEvents = 0;
        let cartAddsFromEvents = 0;

        for (const docSnap of sessionEventsSnap.docs) {
            const d = docSnap.data() as any;
            const attr = d.attribution ?? {
                utm: d.utm,
                referrerDomain: d.referrerDomain,
                aiSource: d.aiSource,
            };
            const normalisedAttr = this.normaliseAttr(attr);
            const key = this.channelKey({ attribution: normalisedAttr });
            const sid = d.sessionId || docSnap.id;

            ensureMeta(key, normalisedAttr);
            addSession(key, sid);

            if (normalisedAttr) firstTouchBySession.set(sid, normalisedAttr);
            touchCountBySession.set(sid, (touchCountBySession.get(sid) ?? 0) + 1);

            const ev = d.event;
            if (ev === 'session_start') {
                sessionStarts++;
            } else if (ev === 'ai_visit') {
                aiVisits++;
                microConvMap.set(key, (microConvMap.get(key) ?? 0) + 1);
            } else if (ev === 'user_identified') {
                userIdentified++;
                microConvMap.set(key, (microConvMap.get(key) ?? 0) + 1);
            } else if (ev === 'product_view') {
                productViewsTotal++;
                productViewMap.set(key, (productViewMap.get(key) ?? 0) + 1);
            } else if (ev === 'add_to_cart') {
                cartAddsFromEvents++;
                cartAddMap.set(key, (cartAddMap.get(key) ?? 0) + 1);
            } else if (ev === 'checkout_started') {
                checkoutsFromEvents++;
                checkoutMap.set(key, (checkoutMap.get(key) ?? 0) + 1);
            } else if (ev === 'search') {
                searchMap.set(key, (searchMap.get(key) ?? 0) + 1);
            }
        }

        // ── 2. Process cartSnapshots ──────────────────────────────────────────
        let cartAddsTotal = 0;
        let cartUpdatesTotal = 0;
        let checkoutsTotal = 0;
        let abandonedTotal = 0;

        for (const docSnap of snapshotsSnap.docs) {
            const d = docSnap.data() as CartSnapshotDoc;
            const normalisedAttr = this.normaliseAttr(d.attribution);
            const key = this.channelKey({ attribution: normalisedAttr });

            ensureMeta(key, normalisedAttr);

            if (d.sessionId) {
                addSession(key, d.sessionId);
                if (normalisedAttr) {
                    firstTouchBySession.set(d.sessionId, normalisedAttr);
                }
                touchCountBySession.set(d.sessionId, (touchCountBySession.get(d.sessionId) ?? 0) + 1);
            }

            if (d.event === 'item_added') {
                cartAddsTotal++;
                cartAddMap.set(key, (cartAddMap.get(key) ?? 0) + 1);
            } else if (d.event === 'cart_updated' || d.event === 'qty_changed' || d.event === 'item_removed') {
                cartUpdatesTotal++;
            } else if (d.event === 'checkout_started') {
                checkoutsTotal++;
                checkoutMap.set(key, (checkoutMap.get(key) ?? 0) + 1);
            } else if (d.event === 'abandoned_detected') {
                abandonedTotal++;
                abandonedMap.set(key, (abandonedMap.get(key) ?? 0) + 1);
            }
        }

        // ── 3. Process search_events ──────────────────────────────────────────
        let searchQueriesTotal = 0;
        let searchClicksTotal  = 0;

        for (const docSnap of searchEventsSnap.docs) {
            const d = docSnap.data() as any;
            const sid = d.sessionId || '';
            const key = (sid && sessionChannelMap.get(sid)) || 'direct';
            if (sid) addSession(key, sid);

            if (d.type === 'click') {
                searchClicksTotal++;
                productViewMap.set(key, (productViewMap.get(key) ?? 0) + 1);
            } else {
                searchQueriesTotal++;
                searchMap.set(key, (searchMap.get(key) ?? 0) + 1);
            }
        }

        // ── 4. Process whatsappClicks ─────────────────────────────────────────
        let waClicksTotal = 0;
        for (const docSnap of waClicksSnap.docs) {
            const d = docSnap.data() as any;
            waClicksTotal++;
            const normalisedAttr = this.normaliseAttr(d.attribution);
            const key = this.channelKey({ attribution: normalisedAttr });
            ensureMeta(key, normalisedAttr);
            const sid = d.sessionId || d.attribution?.sessionId || docSnap.id;
            addSession(key, sid);
            waClickMap.set(key, (waClickMap.get(key) ?? 0) + 1);
            microConvMap.set(key, (microConvMap.get(key) ?? 0) + 1);
        }

        // ── 5. Process PDF Downloads, B2B Distributor Leads, Newsletter ───────
        const pdfDownloadsTotal      = pdfSnap.docs.length;
        const b2bLeadsTotal          = distributorsSnap.docs.length;
        const newsletterSignupsTotal = newsletterSnap.docs.length;
        if (pdfDownloadsTotal + b2bLeadsTotal + newsletterSignupsTotal > 0) {
            microConvMap.set('direct', (microConvMap.get('direct') ?? 0) + pdfDownloadsTotal + b2bLeadsTotal + newsletterSignupsTotal);
        }

        // ── 6. Aggregate revenue from orders ──────────────────────────────────
        const orderMap = new Map<string, {
            count: number; revenue: number;
            medium: string; campaign: string;
        }>();

        for (const docSnap of ordersSnap.docs) {
            const d = docSnap.data() as OrderDoc;
            if (!isRevenueOrder(d.status as any)) continue;

            const coupon = (d.couponCode || d.appliedCoupon || '').trim();
            const sessionTouches = d.sessionId ? (touchCountBySession.get(d.sessionId) ?? 0) : 0;
            const isAssistedOrder =
                Boolean(coupon) ||
                d.sourceChannel === 'on_behalf' ||
                sessionTouches > 1 ||
                Boolean(d.attribution?.utm?.utm_source && d.attribution?.referrerDomain);

            if (model === 'assisted' && !isAssistedOrder) {
                continue;
            }

            let effectiveDoc: OrderDoc = d;
            if (model === 'first_touch' && (!d.sourceChannel || d.sourceChannel === 'storefront')) {
                const earliestAttr = d.firstAttribution
                    ?? (d.sessionId ? firstTouchBySession.get(d.sessionId) : undefined)
                    ?? d.attribution;
                effectiveDoc = { ...d, attribution: earliestAttr };
            }

            let key = this.channelKey(effectiveDoc);
            if (model === 'assisted' && coupon && key === 'direct') {
                key = `Cupón (${coupon.toUpperCase()})`;
            }
            const rev = d.total ?? d.totalAmount ?? 0;

            const medium   = effectiveDoc.attribution?.utm?.utm_medium   ?? (coupon ? 'coupon' : '');
            const campaign = effectiveDoc.attribution?.utm?.utm_campaign ?? (coupon ? coupon.toUpperCase() : '');

            const cur = orderMap.get(key) ?? { count: 0, revenue: 0, medium, campaign };
            orderMap.set(key, {
                count:    cur.count + 1,
                revenue:  cur.revenue + rev,
                medium:   cur.medium || medium,
                campaign: cur.campaign || campaign,
            });

            if (isWebFunnelChannel(key)) {
                const sid = d.sessionId || (d.attribution as any)?.sessionId || docSnap.id;
                addSession(key, sid);
            }
        }

        // ── 6b. Reconcile uncapped external channel totals from analytics_daily ─
        if (model !== 'assisted' && dailyAnalyticsSnap.docs.length > 0) {
            const dailyChMap = new Map<string, { orders: number; revenue: number }>();
            for (const docSnap of dailyAnalyticsSnap.docs) {
                const d = docSnap.data() as any;
                const byCh = d.byChannel ?? {};
                for (const [rawCh, stats] of Object.entries(byCh) as [string, any][]) {
                    let mappedKey: string | null = null;
                    if (rawCh === 'MELI_FULL') mappedKey = 'MercadoLibre Full';
                    else if (rawCh === 'MELI_CLASSIC') mappedKey = 'MercadoLibre Classic';
                    else if (rawCh === 'AMAZON_FBA' || rawCh === 'AMAZON_MFN' || rawCh === 'AMAZON') mappedKey = 'Amazon';
                    else if (rawCh === 'POS') mappedKey = 'POS';
                    else if (rawCh === 'ON_BEHALF') mappedKey = 'On-Behalf';

                    if (mappedKey) {
                        const prev = dailyChMap.get(mappedKey) ?? { orders: 0, revenue: 0 };
                        dailyChMap.set(mappedKey, {
                            orders:  prev.orders  + (Number(stats?.orders)  || 0),
                            revenue: prev.revenue + (Number(stats?.revenue) || 0),
                        });
                    }
                }
            }

            for (const [chKey, dailyStats] of dailyChMap.entries()) {
                const cur = orderMap.get(chKey) ?? { count: 0, revenue: 0, medium: '', campaign: '' };
                if (dailyStats.orders > cur.count || dailyStats.revenue > cur.revenue) {
                    orderMap.set(chKey, {
                        count:    Math.max(cur.count, dailyStats.orders),
                        revenue:  Math.max(cur.revenue, dailyStats.revenue),
                        medium:   cur.medium,
                        campaign: cur.campaign,
                    });
                }
            }
        }

        // ── Build rows (seed core omnichannel channels so none are missing) ────
        const allKeys = new Set([
            'direct',
            'MercadoLibre Full',
            'MercadoLibre Classic',
            'Amazon',
            'POS',
            'On-Behalf',
            ...sessionMap.keys(),
            ...orderMap.keys(),
            ...waClickMap.keys(),
            ...cartAddMap.keys(),
        ]);
        const rows: AttributionRow[] = [];

        for (const key of allKeys) {
            const sessions         = sessionMap.get(key)?.size ?? 0;
            const productViews     = productViewMap.get(key)   ?? 0;
            const searches         = searchMap.get(key)        ?? 0;
            const cartAdds         = cartAddMap.get(key)       ?? 0;
            const checkoutsStarted = checkoutMap.get(key)      ?? 0;
            const abandonedCarts   = abandonedMap.get(key)     ?? 0;
            const whatsappClicks   = waClickMap.get(key)       ?? 0;
            const microConversions = microConvMap.get(key)     ?? 0;
            const ord              = orderMap.get(key) ?? { count: 0, revenue: 0, medium: '', campaign: '' };
            const meta             = { ...channelMeta.get(key), ...ord };
            const funnel           = isWebFunnelChannel(key);

            rows.push({
                channel:          key,
                medium:           meta.medium    ?? '',
                campaign:         meta.campaign  ?? '',
                sessions,
                productViews,
                searches,
                cartAdds,
                checkoutsStarted,
                abandonedCarts,
                whatsappClicks,
                microConversions,
                orders:           ord.count,
                revenue:          ord.revenue,
                conversionRate:   sessions > 0 ? ord.count / sessions : 0,
                avgOrderValue:    ord.count > 0 ? ord.revenue / ord.count : 0,
                hasWebFunnel:     funnel,
            });
        }

        rows.sort((a, b) => b.revenue - a.revenue || b.orders - a.orders || b.sessions - a.sessions);

        const totalSessions      = rows.reduce((s, r) => s + r.sessions, 0);
        const totalOrders        = rows.reduce((s, r) => s + r.orders,   0);
        const webOrders          = rows.filter(r => r.hasWebFunnel).reduce((s, r) => s + r.orders, 0);
        const totalRevenue       = rows.reduce((s, r) => s + r.revenue,  0);
        const webRevenue         = rows.filter(r => r.hasWebFunnel).reduce((s, r) => s + r.revenue, 0);

        const meliFullRows       = rows.filter(r => r.channel.toLowerCase() === 'mercadolibre full');
        const meliClassicRows    = rows.filter(r => {
            const c = r.channel.toLowerCase();
            return c.startsWith('mercadolibre') && c !== 'mercadolibre full';
        });
        const amazonRows         = rows.filter(r => r.channel.toLowerCase().startsWith('amazon'));
        const posRows            = rows.filter(r => r.channel.toLowerCase() === 'pos');
        const onBehalfRows       = rows.filter(r => {
            const c = r.channel.toLowerCase();
            return !r.hasWebFunnel && !c.startsWith('mercadolibre') && !c.startsWith('amazon') && c !== 'pos';
        });

        const meliFullRevenue    = meliFullRows.reduce((s, r) => s + r.revenue, 0);
        const meliFullOrders     = meliFullRows.reduce((s, r) => s + r.orders,  0);
        const meliClassicRevenue = meliClassicRows.reduce((s, r) => s + r.revenue, 0);
        const meliClassicOrders  = meliClassicRows.reduce((s, r) => s + r.orders,  0);
        const amazonRevenue      = amazonRows.reduce((s, r) => s + r.revenue, 0);
        const amazonOrders       = amazonRows.reduce((s, r) => s + r.orders,  0);
        const posRevenue         = posRows.reduce((s, r) => s + r.revenue, 0);
        const posOrders          = posRows.reduce((s, r) => s + r.orders,  0);
        const onBehalfRevenue    = onBehalfRows.reduce((s, r) => s + r.revenue, 0);
        const onBehalfOrders     = onBehalfRows.reduce((s, r) => s + r.orders,  0);

        const marketplaceRevenue = meliFullRevenue + meliClassicRevenue + amazonRevenue;
        const directSalesRevenue = posRevenue + onBehalfRevenue;
        const directSalesOrders  = posOrders  + onBehalfOrders;
        const totalAov           = totalOrders > 0 ? totalRevenue / totalOrders : 0;
        const topSource          = rows.find(r => r.revenue > 0 || r.orders > 0)?.channel ?? rows[0]?.channel ?? '—';

        const effectiveCartAdds  = cartAddsTotal + cartAddsFromEvents;
        const effectiveCheckouts = checkoutsTotal + checkoutsFromEvents;
        const effectiveViews     = productViewsTotal + searchClicksTotal;
        const totalEvents =
            sessionEventsSnap.docs.length +
            snapshotsSnap.docs.length +
            searchEventsSnap.docs.length +
            waClicksSnap.docs.length +
            pdfDownloadsTotal +
            b2bLeadsTotal +
            newsletterSignupsTotal;

        return {
            rows,
            totalSessions,
            totalOrders,
            webOrders,
            meliFullOrders,
            meliClassicOrders,
            amazonOrders,
            posOrders,
            onBehalfOrders,
            directSalesOrders,
            totalRevenue,
            webRevenue,
            meliFullRevenue,
            meliClassicRevenue,
            amazonRevenue,
            posRevenue,
            onBehalfRevenue,
            marketplaceRevenue,
            directSalesRevenue,
            totalAov,
            topSource,
            storefrontEvents: {
                totalEvents,
                sessionStarts:     Math.max(sessionStarts, totalSessions),
                aiVisits,
                userIdentified,
                productViews:      effectiveViews,
                searchQueries:     searchQueriesTotal,
                searchClicks:      searchClicksTotal,
                cartAdds:          effectiveCartAdds,
                cartUpdates:       cartUpdatesTotal,
                checkoutsStarted:  effectiveCheckouts,
                abandonedCarts:    abandonedTotal,
                whatsappClicks:    waClicksTotal,
                pdfDownloads:      pdfDownloadsTotal,
                b2bLeads:          b2bLeadsTotal,
                newsletterSignups: newsletterSignupsTotal,
            },
        };
    }

    private normaliseAttr(attr?: any) {
        if (!attr) return undefined;
        return {
            ...attr,
            referrerDomain: attr.referrerDomain
                ? this.normalizeReferrerDomain(attr.referrerDomain)
                : undefined,
        };
    }

    // ── Channel resolver ──────────────────────────────────────────────────────

    private channelKey(doc: Pick<OrderDoc, 'sourceChannel' | 'fulfillmentType' | 'metadata' | 'attribution'>): string {
        const scRaw = (doc.sourceChannel || (doc as any).channel || '').toString().trim();
        const sc = scRaw.toLowerCase();
        const ft = (doc.fulfillmentType || (doc as any).fulfillment_type || '').toString().toLowerCase();
        const shipMode = ((doc as any).meliShipMode || '').toString().toLowerCase();

        if (sc === 'mercadolibre' || sc === 'meli' || sc === 'meli_classic' || sc === 'meli_full') {
            if (sc === 'meli_full' || ft === 'platform' || ft === 'fulfillment' || ft === 'full' || shipMode === 'fulfillment') {
                return 'MercadoLibre Full';
            }
            if (ft === 'flex' || shipMode === 'flex') {
                return 'MercadoLibre Flex';
            }
            return 'MercadoLibre Classic';
        }

        if (sc === 'amazon' || sc === 'amazon_fba' || sc === 'amazon_mfn') {
            return 'Amazon';
        }

        if (sc === 'on_behalf') {
            const social = doc.metadata?.source;
            if (social) {
                return this.normalizeSocialSource(social);
            }
            return 'On-Behalf';
        }

        if (sc === 'pos') return 'POS';

        const aiSource = (doc.attribution as any)?.aiSource;
        if (aiSource) {
            return `${aiSource.charAt(0).toUpperCase() + aiSource.slice(1)} (AI)`;
        }

        const utm = doc.attribution?.utm;
        if (utm?.utm_source) return utm.utm_source;
        if (doc.attribution?.referrerDomain) {
            return this.normalizeReferrerDomain(doc.attribution.referrerDomain);
        }

        return 'direct';
    }

    normalizeReferrerDomain(raw: string): string {
        return normalizeReferrerDomain(raw);
    }

    private normalizeSocialSource(raw: string): string {
        const map: Record<string, string> = {
            WHATSAPP:  'WhatsApp',
            INSTAGRAM: 'Instagram',
            FACEBOOK:  'Facebook',
            TIKTOK:    'TikTok',
            PHONE:     'Phone',
            EMAIL:     'Email',
            B2B:       'B2B',
            WALK_IN:   'Walk-In',
            OTHER:     'Other',
        };
        return map[raw.toUpperCase()] ?? raw;
    }
}
