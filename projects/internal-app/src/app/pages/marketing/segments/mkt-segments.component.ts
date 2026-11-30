import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
    Firestore, collection, query,
    where, orderBy, limit, Timestamp, getDocs
} from '@angular/fire/firestore';
import { isRevenueOrder } from '../../../core/models/order.model';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface RfmCustomer {
    userId:        string;
    email:         string;
    phone?:        string;
    name:          string;
    channel:       string;
    orders:        number;
    revenue:       number;
    aov:           number;
    lastOrderDate: Date;
    R: number; F: number; M: number;
    rfmScore: number;
    segment:  RfmSegment;
}

export type RfmSegment =
    'champions' | 'loyal' | 'at_risk' | 'lost' | 'new' | 'potential' | 'promising';

export type RfmTimeframe = 'mtd' | 'past_month' | 'ytd' | '6m' | '12m' | 'all';

export interface CohortRow {
    cohortMonth:  string;
    newCustomers: number;
    m1Pct:        number;
    m2Pct:        number;
    m3Pct:        number;
    repeatPct:    number;
    cohortLtv:    number;
}

function resolveChannelLabel(d: any): string {
    const sc = (d.sourceChannel || d.salesChannel || d.channel || '').toString().toLowerCase();
    const logistic = (d.meliLogisticType || d.shipping?.logisticType || '').toString().toLowerCase();
    if (sc === 'meli_full' || (sc.includes('mercadolibre') && logistic === 'fulfillment')) return 'MercadoLibre Full';
    if (sc === 'meli_classic' || sc.includes('mercadolibre') || sc.includes('meli')) return 'MercadoLibre Clásica';
    if (sc.includes('amazon')) return 'Amazon';
    if (sc === 'pos') return 'POS';
    if (sc === 'on_behalf') return d.metadata?.source || 'WhatsApp';
    return 'Web';
}

const SEGMENT_META: Record<RfmSegment, { labelKey: string; descKey: string; color: string; bg: string; criteria: string }> = {
    champions: {
        labelKey: 'MARKETING.SEGMENTS.META.champions.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.champions.DESC',
        color: '#4ade80', bg: 'rgba(74,222,128,.12)',
        criteria: 'R ≥ 4 · F ≥ 4 · M ≥ 4',
    },
    loyal: {
        labelKey: 'MARKETING.SEGMENTS.META.loyal.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.loyal.DESC',
        color: '#a5b4fb', bg: 'rgba(165,180,251,.1)',
        criteria: 'R ≥ 3 · F ≥ 3',
    },
    at_risk: {
        labelKey: 'MARKETING.SEGMENTS.META.at_risk.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.at_risk.DESC',
        color: '#fb923c', bg: 'rgba(251,146,60,.1)',
        criteria: 'R ≤ 2 · F ≥ 3',
    },
    lost: {
        labelKey: 'MARKETING.SEGMENTS.META.lost.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.lost.DESC',
        color: '#f87171', bg: 'rgba(248,113,113,.1)',
        criteria: 'R ≤ 2 · F ≤ 2',
    },
    new: {
        labelKey: 'MARKETING.SEGMENTS.META.new.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.new.DESC',
        color: '#34d399', bg: 'rgba(52,211,153,.1)',
        criteria: 'R ≥ 4 · F ≤ 2',
    },
    potential: {
        labelKey: 'MARKETING.SEGMENTS.META.potential.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.potential.DESC',
        color: '#c4b5fd', bg: 'rgba(196,181,253,.1)',
        criteria: 'R ≥ 3 · F ≥ 2 · M ≥ 3',
    },
    promising: {
        labelKey: 'MARKETING.SEGMENTS.META.promising.LABEL',
        descKey:  'MARKETING.SEGMENTS.META.promising.DESC',
        color: '#fbbf24', bg: 'rgba(251,191,36,.1)',
        criteria: 'R ≥ 3 · F ≤ 2',
    },
};

const TF_OPTIONS: { value: RfmTimeframe; labelKey: string }[] = [
    { value: 'mtd',        labelKey: 'MARKETING.SEGMENTS.TF.MTD'        },
    { value: 'past_month', labelKey: 'MARKETING.SEGMENTS.TF.PAST_MONTH' },
    { value: 'ytd',        labelKey: 'MARKETING.SEGMENTS.TF.YTD'        },
    { value: '6m',         labelKey: 'MARKETING.SEGMENTS.TF.6M'         },
    { value: '12m',        labelKey: 'MARKETING.SEGMENTS.TF.12M'        },
    { value: 'all',        labelKey: 'MARKETING.SEGMENTS.TF.ALL'        },
];

function getDateRange(tf: RfmTimeframe): Date {
    const now = new Date();
    switch (tf) {
        case 'mtd': {
            // Start of current month
            return new Date(now.getFullYear(), now.getMonth(), 1);
        }
        case 'past_month': {
            // Start of previous month
            return new Date(now.getFullYear(), now.getMonth() - 1, 1);
        }
        case 'ytd': {
            // Jan 1 of current year
            return new Date(now.getFullYear(), 0, 1);
        }
        case '6m': {
            const d = new Date(now);
            d.setMonth(d.getMonth() - 6);
            return d;
        }
        case '12m': {
            const d = new Date(now);
            d.setFullYear(d.getFullYear() - 1);
            return d;
        }
        case 'all':
        default:
            return new Date(0); // epoch — no filter
    }
}

/** End date: for 'past_month' we cap at end of that month, otherwise now */
function getEndDate(tf: RfmTimeframe): Date | null {
    if (tf !== 'past_month') return null; // null = no upper bound
    const now = new Date();
    // Last day of previous month
    return new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
}

function classifyRFM(R: number, F: number, M: number): RfmSegment {
    if (R >= 4 && F >= 4 && M >= 4) return 'champions';
    if (R >= 3 && F >= 3)           return 'loyal';
    if (R >= 4 && F <= 2)           return 'new';
    if (R >= 3 && F >= 2 && M >= 3) return 'potential';
    if (R >= 3 && F <= 2)           return 'promising';
    if (R <= 2 && F >= 3)           return 'at_risk';
    return 'lost';
}

// ── Component ─────────────────────────────────────────────────────────────────

@Component({
    selector: 'app-mkt-segments',
    standalone: true,
    imports: [CommonModule, RouterModule, TranslateModule],
    templateUrl: './mkt-segments.component.html',
    styleUrls: ['./mkt-segments.component.css'],
})
export class MktSegmentsComponent implements OnInit {
    private firestore = inject(Firestore);
    private router    = inject(Router);

    // ── State ──────────────────────────────────────────────────────────────────

    isLoading            = signal(true);
    customers            = signal<RfmCustomer[]>([]);
    cohortRows           = signal<CohortRow[]>([]);
    avgReplenishmentDays = signal(0);
    activeSegment        = signal<RfmSegment | 'all'>('all');
    searchQuery          = signal('');
    error                = signal<string | null>(null);
    timeframe            = signal<RfmTimeframe>('mtd'); // fast default: current month
    docsRead             = signal(0);                    // transparency: show how many docs were read
    page                 = signal(0);
    readonly pageSize    = 50;

    readonly segmentMeta = SEGMENT_META;
    readonly segmentKeys = Object.keys(SEGMENT_META) as RfmSegment[];
    readonly tfOptions   = TF_OPTIONS;

    // ── Computed ───────────────────────────────────────────────────────────────

    readonly segmentCounts = computed(() => {
        const counts: Record<string, number> = {};
        for (const c of this.customers()) {
            counts[c.segment] = (counts[c.segment] || 0) + 1;
        }
        return counts;
    });

    readonly filtered = computed(() => {
        const seg = this.activeSegment();
        const q   = this.searchQuery().toLowerCase().trim();
        let list  = seg === 'all' ? this.customers() : this.customers().filter(c => c.segment === seg);
        if (q) {
            list = list.filter(c =>
                c.name.toLowerCase().includes(q) ||
                c.email.toLowerCase().includes(q) ||
                (c.phone ?? '').toLowerCase().includes(q)
            );
        }
        return list;
    });

    readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
    readonly pagedCustomers = computed(() => {
        const p = Math.min(this.page(), this.totalPages() - 1);
        const start = Math.max(0, p) * this.pageSize;
        return this.filtered().slice(start, start + this.pageSize);
    });

    readonly totalCustomers = computed(() => this.customers().length);
    readonly totalRevenue   = computed(() => this.customers().reduce((s, c) => s + c.revenue, 0));
    readonly avgOrderValue  = computed(() => {
        const t = this.customers().reduce((s, c) => s + c.orders, 0);
        return t > 0 ? this.totalRevenue() / t : 0;
    });
    readonly repeatRate = computed(() => {
        const total = this.customers().length;
        if (total === 0) return 0;
        const repeaters = this.customers().filter(c => c.orders > 1).length;
        return Math.round((repeaters / total) * 1000) / 10;
    });

    readonly segmentChart = computed(() => {
        const counts = this.segmentCounts();
        const total  = this.customers().length || 1;
        return this.segmentKeys.map(seg => ({
            seg,
            labelKey: SEGMENT_META[seg].labelKey,
            color: SEGMENT_META[seg].color,
            bg:    SEGMENT_META[seg].bg,
            count: counts[seg] ?? 0,
            pct:   Math.round(((counts[seg] ?? 0) / total) * 100),
        })).sort((a, b) => b.count - a.count);
    });

    getMeta(seg: RfmSegment | 'all') {
        if (seg === 'all') return null;
        return SEGMENT_META[seg];
    }

    // ── Lifecycle ──────────────────────────────────────────────────────────────

    ngOnInit() {
        // Initial load with default timeframe
        this.load(this.timeframe());
    }

    // ── Public actions ─────────────────────────────────────────────────────────

    setTimeframe(tf: RfmTimeframe) {
        if (tf === this.timeframe()) return;
        this.timeframe.set(tf);
        this.activeSegment.set('all');
        this.page.set(0);
        this.load(tf);
    }

    setSegment(seg: RfmSegment | 'all') {
        this.activeSegment.set(seg);
        this.page.set(0);
    }

    onSearch(q: string) {
        this.searchQuery.set(q);
        this.page.set(0);
    }

    // ── RFM engine ─────────────────────────────────────────────────────────────

    private async load(tf: RfmTimeframe) {
        this.isLoading.set(true);
        this.error.set(null);
        this.customers.set([]);

        try {
            await this.buildRFM(tf);
        } catch (e: any) {
            this.error.set(e?.message ?? 'Failed to load segments');
        } finally {
            this.isLoading.set(false);
        }
    }

    private async buildRFM(tf: RfmTimeframe) {
        const startDate  = getDateRange(tf);
        const endDate    = getEndDate(tf);
        const startTs    = Timestamp.fromDate(startDate);

        // Build query — only read orders within the selected timeframe
        const constraints: any[] = [
            where('createdAt', '>=', startTs),
            orderBy('createdAt', 'desc'),
        ];

        if (endDate) {
            constraints.push(where('createdAt', '<=', Timestamp.fromDate(endDate)));
        }
        // Cap query size so large historical windows (8,500+ docs) never stall Firestore WebChannel
        const maxDocs = (tf === 'mtd' || tf === 'past_month') ? 800 : 1500;
        constraints.push(limit(maxDocs));

        const snap = await getDocs(
            query(collection(this.firestore, 'orders'), ...constraints)
        );

        let validDocs = 0;

        // Aggregate per customer (unifying across userId, email, buyer.id, phone)
        const map = new Map<string, { email: string; phone?: string; name: string; channel: string; orders: any[] }>();
        snap.forEach(doc => {
            const d = doc.data() as any;
            if (!isRevenueOrder(d.status)) return;
            validDocs++;

            const email = String(d.customer?.email || d.customerEmail || d.email || d.buyer?.email || '').trim().toLowerCase();
            const phone = String(d.customer?.phone || d.customerPhone || d.shippingAddress?.phone || d.phone || '').trim();
            const uid   = String(d.userId || d.uid || email || (d.buyer?.id ? `meli_${d.buyer.id}` : '') || phone || d.guestId || doc.id);
            const name  = String(
                d.customer?.name ||
                d.customerName ||
                d.shippingAddress?.name ||
                d.buyer?.nickname ||
                (d.buyer?.first_name ? `${d.buyer.first_name} ${d.buyer.last_name || ''}`.trim() : '') ||
                d.name ||
                email ||
                `#${uid.slice(-6)}`
            );
            const channel = resolveChannelLabel(d);

            if (!map.has(uid)) {
                map.set(uid, { email, phone: phone || undefined, name, channel, orders: [] });
            } else {
                const entry = map.get(uid)!;
                if (!entry.email && email) entry.email = email;
                if (!entry.phone && phone) entry.phone = phone;
                if ((entry.name.startsWith('#') || entry.name === entry.email) && name && !name.startsWith('#')) {
                    entry.name = name;
                }
            }
            map.get(uid)!.orders.push(d);
        });

        this.docsRead.set(validDocs);

        if (map.size === 0) {
            this.customers.set([]);
            this.cohortRows.set([]);
            this.avgReplenishmentDays.set(0);
            return;
        }

        // Compute RFM vectors + replenishment intervals + cohort retention
        const now = Date.now();
        const allRecencies: number[] = [];
        const allFreqs:     number[] = [];
        const allRevenues:  number[] = [];
        const replenishmentGaps: number[] = [];

        const cohortMap = new Map<string, {
            customers: number;
            m1: number;
            m2: number;
            m3: number;
            repeaters: number;
            totalRev: number;
        }>();

        const toOrderDate = (ts: any): Date =>
            ts instanceof Timestamp
                ? ts.toDate()
                : new Date((ts?.seconds ?? 0) * 1000 || now);

        const ymKey = (dt: Date): string =>
            `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;

        const addMonths = (ym: string, delta: number): string => {
            const [y, m] = ym.split('-').map(Number);
            const d = new Date(y, m - 1 + delta, 1);
            return ymKey(d);
        };

        const raw: {
            uid: string; email: string; phone?: string; name: string; channel: string;
            recency: number; freq: number; rev: number; lastDate: Date;
        }[] = [];

        map.forEach((val, uid) => {
            const freq = val.orders.length;
            const rev  = val.orders.reduce((s: number, o: any) => s + (o.total || o.totalAmount || 0), 0);
            const datesAsc = val.orders.map((o: any) => toOrderDate(o.createdAt)).sort((a, b) => a.getTime() - b.getTime());
            const firstDate = datesAsc[0] ?? new Date(now);
            const lastDate  = datesAsc[datesAsc.length - 1] ?? new Date(now);
            const recency   = Math.floor((now - lastDate.getTime()) / 86400000);

            // Compute time between purchases for repeat buyers
            if (datesAsc.length > 1) {
                for (let i = 1; i < datesAsc.length; i++) {
                    const gapDays = (datesAsc[i].getTime() - datesAsc[i - 1].getTime()) / 86400000;
                    if (gapDays >= 1) replenishmentGaps.push(gapDays);
                }
            }

            // Cohort retention tracking by first order month
            const cohortYm = ymKey(firstDate);
            const activeMonths = new Set(datesAsc.map(d => ymKey(d)));
            const cEntry = cohortMap.get(cohortYm) ?? { customers: 0, m1: 0, m2: 0, m3: 0, repeaters: 0, totalRev: 0 };
            cEntry.customers++;
            cEntry.totalRev += rev;
            if (freq > 1) cEntry.repeaters++;
            if (activeMonths.has(addMonths(cohortYm, 1))) cEntry.m1++;
            if (activeMonths.has(addMonths(cohortYm, 2))) cEntry.m2++;
            if (activeMonths.has(addMonths(cohortYm, 3))) cEntry.m3++;
            cohortMap.set(cohortYm, cEntry);

            allRecencies.push(recency);
            allFreqs.push(freq);
            allRevenues.push(rev);
            raw.push({ uid, email: val.email, phone: val.phone, name: val.name, channel: val.channel, recency, freq, rev, lastDate });
        });

        this.avgReplenishmentDays.set(
            replenishmentGaps.length > 0
                ? Math.round(replenishmentGaps.reduce((a, b) => a + b, 0) / replenishmentGaps.length)
                : 0
        );

        const builtCohorts: CohortRow[] = Array.from(cohortMap.entries())
            .sort((a, b) => b[0].localeCompare(a[0]))
            .slice(0, 6)
            .map(([cohortMonth, c]) => ({
                cohortMonth,
                newCustomers: c.customers,
                m1Pct:        c.customers > 0 ? Math.round((c.m1 / c.customers) * 100) : 0,
                m2Pct:        c.customers > 0 ? Math.round((c.m2 / c.customers) * 100) : 0,
                m3Pct:        c.customers > 0 ? Math.round((c.m3 / c.customers) * 100) : 0,
                repeatPct:    c.customers > 0 ? Math.round((c.repeaters / c.customers) * 100) : 0,
                cohortLtv:    c.customers > 0 ? c.totalRev / c.customers : 0,
            }));
        this.cohortRows.set(builtCohorts);

        // Pre-sort arrays ONCE (O(N log N)) instead of inside raw.map() (which was O(N^2 log N)!)
        const sortedRecencies = [...allRecencies].sort((a, b) => a - b);
        const sortedFreqs     = [...allFreqs].sort((a, b) => a - b);
        const sortedRevenues  = [...allRevenues].sort((a, b) => a - b);

        // Fast binary search for first index where sorted[idx] >= val
        const scoreSorted = (val: number, sorted: number[], invert = false): number => {
            let lo = 0, hi = sorted.length - 1, idx = sorted.length - 1;
            while (lo <= hi) {
                const mid = (lo + hi) >>> 1;
                if (sorted[mid] >= val) {
                    idx = mid;
                    hi = mid - 1;
                } else {
                    lo = mid + 1;
                }
            }
            const pct = (sorted.length > 1 ? idx / (sorted.length - 1) : 0);
            const q = Math.ceil(pct * 4) + 1;
            return invert ? (6 - q) : q;
        };

        const result: RfmCustomer[] = raw.map(r => {
            const R = scoreSorted(r.recency, sortedRecencies, true);
            const F = scoreSorted(r.freq,    sortedFreqs);
            const M = scoreSorted(r.rev,     sortedRevenues);
            const segment = classifyRFM(R, F, M);
            return {
                userId: r.uid, email: r.email, phone: r.phone, name: r.name, channel: r.channel,
                orders: r.freq, revenue: r.rev, aov: r.freq > 0 ? r.rev / r.freq : 0,
                lastOrderDate: r.lastDate,
                R, F, M, rfmScore: R + F + M, segment,
            };
        });

        result.sort((a, b) => b.rfmScore - a.rfmScore || b.revenue - a.revenue);
        this.customers.set(result);
    }

    // ── Formatters ─────────────────────────────────────────────────────────────

    fmtMXN(v: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency', currency: 'MXN', maximumFractionDigits: 0,
        }).format(v);
    }

    daysAgoCount(d: Date): number {
        return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
    }

    /** Navigate to campaign builder pre-filled with the active segment */
    createCampaignForSegment() {
        const seg  = this.activeSegment();
        this.router.navigate(['/marketing/campaigns/new'], {
            queryParams: { segment: seg, audience: seg }
        });
    }

    /** Export currently filtered segment as CSV */
    exportCsv() {
        const rows = this.filtered();
        if (!rows.length) return;
        const seg   = this.activeSegment();
        const date  = new Date().toISOString().slice(0, 10);

        const headers = ['Name', 'Email', 'Phone', 'Channel', 'Segment', 'Orders', 'Revenue (MXN)', 'AOV (MXN)', 'Last Order', 'R', 'F', 'M', 'RFM Score'];
        const csvRows = rows.map(c => [
            `"${c.name.replace(/"/g, '""')}"`,
            `"${c.email.replace(/"/g, '""')}"`,
            `"${(c.phone ?? '').replace(/"/g, '""')}"`,
            `"${c.channel}"`,
            `"${c.segment}"`,
            c.orders,
            c.revenue.toFixed(2),
            c.aov.toFixed(2),
            c.lastOrderDate.toISOString().slice(0, 10),
            c.R, c.F, c.M, c.rfmScore,
        ]);

        // BOM so Excel opens UTF-8 correctly
        const bom = '\uFEFF';
        const csv = bom + [headers.join(','), ...csvRows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url;
        a.download = `rfm-${seg}-${date}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }
}
