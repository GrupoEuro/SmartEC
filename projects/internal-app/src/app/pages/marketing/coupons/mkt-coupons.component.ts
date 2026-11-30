import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Firestore, collection, getDocs, query, where } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Coupon } from '../../../core/models/coupon.model';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { CouponService } from '../../../core/services/coupon.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { isRevenueOrder } from '../../../core/models/order.model';
import * as QRCode from 'qrcode';

type CouponFilter = 'all' | 'active' | 'inactive' | 'expired' | 'pending';

@Component({
    selector: 'app-mkt-coupons',
    standalone: true,
    imports: [CommonModule, DatePipe, RouterLink, FormsModule, TranslateModule, AppIconComponent],
    templateUrl: './mkt-coupons.component.html',
    styleUrls: ['./mkt-coupons.component.css'],
})
export class MktCouponsComponent implements OnInit, OnDestroy {
    private firestore   = inject(Firestore);
    private couponSvc   = inject(CouponService);
    private auth        = inject(AuthService);
    private toast       = inject(ToastService);

    // ── State ────────────────────────────────────────────────────────────────
    isLoading      = signal(true);
    copiedId       = signal<string | null>(null);
    orderUsageMap  = signal<Map<string, { orders: number; revenue: number; savedAmount: number }>>(new Map());

    private rawCoupons = signal<Coupon[]>([]);
    private sub?: Subscription;

    // ── Filters / Search ─────────────────────────────────────────────────────
    filter = signal<CouponFilter>('all');
    search = signal('');

    readonly filters: { value: CouponFilter; labelKey: string }[] = [
        { value: 'all',      labelKey: 'MARKETING.COUPONS.FILTER_ALL'      },
        { value: 'active',   labelKey: 'MARKETING.COUPONS.FILTER_ACTIVE'   },
        { value: 'inactive', labelKey: 'MARKETING.COUPONS.FILTER_INACTIVE' },
        { value: 'expired',  labelKey: 'MARKETING.COUPONS.FILTER_EXPIRED'  },
        { value: 'pending',  labelKey: 'ADMIN.ORDERS.STATUS.PENDING'       },
    ];

    // ── Sorted & Filtered ─────────────────────────────────────────────────────
    private readonly sortedCoupons = computed<Coupon[]>(() =>
        [...this.rawCoupons()].sort((a, b) => {
            const getTs = (d: any) =>
                d instanceof Date ? d.getTime() :
                d?.toDate?.()?.getTime?.() ?? 0;
            return getTs(b.createdAt) - getTs(a.createdAt);
        })
    );

    readonly coupons = computed(() => {
        const f   = this.filter();
        const q   = this.search().trim().toLowerCase();
        const now = new Date();

        return this.sortedCoupons().filter((c: Coupon) => {
            const isExpired = c.endDate ? this.toDate(c.endDate) < now : false;
            const isPending = c.status === 'pending';
            if (f === 'active'   && (!c.isActive || isExpired || isPending)) return false;
            if (f === 'inactive' && (c.isActive  || isExpired || isPending)) return false;
            if (f === 'expired'  && !isExpired)                              return false;
            if (f === 'pending'  && !isPending)                              return false;
            if (q && !c.code?.toLowerCase().includes(q) &&
                !c.description?.toLowerCase().includes(q)) return false;
            return true;
        });
    });

    // ── KPIs ─────────────────────────────────────────────────────────────────
    readonly totalActive  = computed(() => this.rawCoupons().filter(c => c.isActive && !this.isExpired(c) && c.status !== 'pending').length);
    readonly totalPending = computed(() => this.rawCoupons().filter(c => c.status === 'pending').length);
    readonly totalUses    = computed(() => this.rawCoupons().reduce((s, c) => s + (c.usageCount || 0), 0));
    readonly totalScans   = computed(() => this.rawCoupons().reduce((s, c) => s + (c.scanCount  || 0), 0));
    readonly convRate     = computed(() => {
        const scans = this.totalScans();
        const uses  = this.totalUses();
        return scans > 0 ? Math.round((uses / scans) * 100) : 0;
    });
    readonly totalCouponRevenue = computed(() => {
        let sum = 0;
        for (const v of this.orderUsageMap().values()) sum += v.revenue;
        return sum;
    });
    readonly totalCouponDiscount = computed(() => {
        let sum = 0;
        for (const v of this.orderUsageMap().values()) sum += v.savedAmount;
        return sum;
    });

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    ngOnInit() {
        this.isLoading.set(true);

        // Use CouponService.getAllCoupons() — same tested path as admin list,
        // converts timestamps, guarantees id is set, no orderBy exclusions.
        this.sub = this.couponSvc.getAllCoupons().subscribe({
            next: (coupons) => {
                this.rawCoupons.set(coupons);
                this.isLoading.set(false);
            },
            error: (err) => {
                console.error('[MktCoupons] Firestore error:', err);
                this.isLoading.set(false);
            }
        });

        this.loadOrderUsage();
    }

    ngOnDestroy() {
        this.sub?.unsubscribe();
    }

    private async loadOrderUsage() {
        // Limit to last 12 months to avoid full-collection scans on mature stores
        const from = new Date();
        from.setFullYear(from.getFullYear() - 1);
        const { Timestamp: Ts, orderBy: ob } = await import('@angular/fire/firestore');
        const snap = await getDocs(
            query(
                collection(this.firestore, 'orders'),
                where('couponCode', '!=', null),
                ob('couponCode'),
                where('createdAt', '>=', Ts.fromDate(from)),
                ob('createdAt', 'desc'),
            )
        ).catch(() => null);
        if (!snap) return;
        const map = new Map<string, { orders: number; revenue: number; savedAmount: number }>();
        snap.forEach(doc => {
            const d    = doc.data() as any;
            if (!isRevenueOrder(d.status)) return;
            const code = (d.couponCode || d.appliedCoupon || d.discountCode || '')?.toUpperCase();
            if (!code) return;
            const rev   = d.total ?? d.totalAmount ?? 0;
            const saved = d.discountAmount ?? d.couponDiscount ?? 0;
            const cur   = map.get(code) ?? { orders: 0, revenue: 0, savedAmount: 0 };
            map.set(code, { orders: cur.orders + 1, revenue: cur.revenue + rev, savedAmount: cur.savedAmount + saved });
        });
        this.orderUsageMap.set(map);
    }

    orderUsage(code: string) {
        return this.orderUsageMap().get(code?.toUpperCase()) ?? { orders: 0, revenue: 0, savedAmount: 0 };
    }

    async copyPromoLink(coupon: Coupon) {
        const url = `https://www.importadoraeuro.com/catalogo?coupon=${encodeURIComponent(coupon.code)}`;
        try { await navigator.clipboard.writeText(url); } catch {
            const ta = document.createElement('textarea');
            ta.value = url; document.body.appendChild(ta); ta.select();
            document.execCommand('copy'); document.body.removeChild(ta);
        }
        this.copiedId.set(coupon.id!);
        setTimeout(() => this.copiedId.set(null), 2000);
    }

    // ── Request Modal ─────────────────────────────────────────────────────────
    showModal    = signal(false);
    isSubmitting = signal(false);

    form = signal({
        code:          '',
        type:          'percentage' as 'percentage' | 'fixed_amount',
        value:         10,
        description:   '',
        redirectUrl:   '',
        startDate:     new Date().toISOString().slice(0, 10),
        endDate:       '',
        usageLimit:    0,
        minPurchase:   0,
    });

    patchForm(patch: Partial<ReturnType<typeof this.form>>) {
        this.form.set({ ...this.form(), ...patch });
    }

    openModal()  { this.showModal.set(true); }
    closeModal() { this.showModal.set(false); this.resetForm(); }

    resetForm() {
        this.form.set({
            code: '', type: 'percentage', value: 10, description: '',
            redirectUrl: '', startDate: new Date().toISOString().slice(0, 10),
            endDate: '', usageLimit: 0, minPurchase: 0,
        });
    }

    async submitRequest() {
        const f = this.form();
        if (!f.code.trim()) { this.toast.error('El código es obligatorio'); return; }
        if (!f.value || f.value <= 0) { this.toast.error('El valor debe ser mayor a 0'); return; }

        this.isSubmitting.set(true);
        try {
            const user = this.auth.currentUser();
            await this.couponSvc.requestCoupon(
                {
                    code:              f.code.trim().toUpperCase(),
                    type:              f.type,
                    value:             f.value,
                    description:       f.description || undefined,
                    redirectUrl:       f.redirectUrl || undefined,
                    startDate:         new Date(f.startDate),
                    endDate:           f.endDate ? new Date(f.endDate) : undefined,
                    usageLimit:        f.usageLimit ?? 0,
                    minPurchaseAmount: f.minPurchase > 0 ? f.minPurchase : undefined,
                },
                user?.uid ?? 'marketing',
                user?.displayName ?? user?.email ?? 'Marketing'
            );
            this.toast.success('¡Solicitud enviada! Pendiente de aprobación del Admin.');
            this.closeModal();
        } catch (err: any) {
            this.toast.error(err?.message ?? 'Error al enviar la solicitud');
        } finally {
            this.isSubmitting.set(false);
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    toDate(d: any): Date {
        if (!d) return new Date(0);
        if (d instanceof Date) return d;
        if (typeof d?.toDate === 'function') return d.toDate();
        return new Date(d);
    }

    isExpired(c: Coupon): boolean {
        return c.endDate ? this.toDate(c.endDate) < new Date() : false;
    }

    usagePct(c: Coupon): number {
        if (!c.usageLimit) return 0;
        return Math.min(100, Math.round((c.usageCount / c.usageLimit) * 100));
    }

    statusLabel(c: Coupon): 'active' | 'inactive' | 'expired' | 'pending' | 'rejected' {
        if (c.status === 'pending')  return 'pending';
        if (c.status === 'rejected') return 'rejected';
        if (this.isExpired(c))       return 'expired';
        return c.isActive ? 'active' : 'inactive';
    }

    fmtMXN(v: number): string {
        return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v ?? 0);
    }

    adminEditRoute(id: string): string[] {
        return ['/admin/coupons/edit', id];
    }

    // ── Printable QR Poster / Sticker Generator ──────────────────────────────
    posterCoupon   = signal<Coupon | null>(null);
    posterTheme    = signal<'eurollantas' | 'praxis'>('eurollantas');
    posterFormat   = signal<'poster' | 'sticker'>('poster');
    posterHeadline = signal('');
    posterSubtitle = signal('');
    posterDataUrl  = signal('');

    async openPosterModal(c: Coupon) {
        this.posterCoupon.set(c);
        const defaultHeadline = c.type === 'percentage'
            ? `${c.value}% DESCUENTO`
            : `${this.fmtMXN(c.value)} DESCUENTO`;
        this.posterHeadline.set(defaultHeadline);
        this.posterSubtitle.set(c.description || 'Escanea el código QR y obtén tu beneficio directo en línea');
        await this.renderPosterCanvas();
    }

    closePosterModal() {
        this.posterCoupon.set(null);
        this.posterDataUrl.set('');
    }

    async setPosterTheme(theme: 'eurollantas' | 'praxis') {
        this.posterTheme.set(theme);
        await this.renderPosterCanvas();
    }

    async setPosterFormat(fmt: 'poster' | 'sticker') {
        this.posterFormat.set(fmt);
        await this.renderPosterCanvas();
    }

    async updatePosterText(headline: string, subtitle: string) {
        this.posterHeadline.set(headline);
        this.posterSubtitle.set(subtitle);
        await this.renderPosterCanvas();
    }

    async renderPosterCanvas() {
        const c = this.posterCoupon();
        if (!c) return;

        const isSticker = this.posterFormat() === 'sticker';
        const isPraxis  = this.posterTheme() === 'praxis';
        const width     = 800;
        const height    = isSticker ? 800 : 1080;

        const canvas = document.createElement('canvas');
        canvas.width  = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // 1. Background gradient
        const grad = ctx.createLinearGradient(0, 0, width, height);
        if (isPraxis) {
            grad.addColorStop(0, '#09090b');
            grad.addColorStop(0.5, '#18181b');
            grad.addColorStop(1, '#270909');
        } else {
            grad.addColorStop(0, '#090d16');
            grad.addColorStop(0.5, '#111827');
            grad.addColorStop(1, '#1e1b4b');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // 2. Decorative accent border
        const accentColor = isPraxis ? '#ef4444' : '#6366f1';
        const secondaryAccent = isPraxis ? '#f97316' : '#f59e0b';
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 6;
        ctx.strokeRect(28, 28, width - 56, height - 56);

        // 3. Brand Header
        ctx.fillStyle = secondaryAccent;
        ctx.font = 'bold 26px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isPraxis ? 'PRAXIS MOTO TIRES · PROMO OFICIAL' : 'IMPORTADORA EURO · EUROLLANTAS', width / 2, isSticker ? 90 : 110);

        // 4. Discount Headline
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${isSticker ? '64px' : '76px'} Inter, system-ui, sans-serif`;
        ctx.fillText(this.posterHeadline().toUpperCase(), width / 2, isSticker ? 175 : 215);

        // 5. Subtitle
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '500 24px Inter, system-ui, sans-serif';
        const sub = this.posterSubtitle();
        ctx.fillText(sub.length > 52 ? sub.slice(0, 52) + '…' : sub, width / 2, isSticker ? 225 : 275);

        // 6. Generate QR Code
        const targetUrl = c.redirectUrl?.trim()
            ? c.redirectUrl.trim()
            : `https://www.importadoraeuro.com/catalogo?coupon=${encodeURIComponent(c.code)}&utm_source=qr_${this.posterFormat()}&utm_medium=print&utm_campaign=${encodeURIComponent(c.code)}`;

        const qrSize = isSticker ? 340 : 440;
        const qrDataUrl = await QRCode.toDataURL(targetUrl, {
            width: qrSize,
            margin: 2,
            color: { dark: '#09090b', light: '#ffffff' },
        });

        const qrImg = new Image();
        await new Promise<void>((resolve) => {
            qrImg.onload = () => resolve();
            qrImg.src = qrDataUrl;
        });

        const qrX = (width - qrSize) / 2;
        const qrY = isSticker ? 265 : 330;

        // White rounded card behind QR
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 24);
        ctx.fill();

        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

        // 7. Coupon Code Badge
        const pillY = isSticker ? 655 : 835;
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.roundRect(width / 2 - 210, pillY, 420, 68, 16);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px monospace';
        ctx.fillText(`CÓDIGO: ${c.code}`, width / 2, pillY + 45);

        // 8. Footer / Expiration
        ctx.fillStyle = '#71717a';
        ctx.font = '500 20px Inter, system-ui, sans-serif';
        const expText = c.endDate
            ? `Válido hasta ${this.toDate(c.endDate).toLocaleDateString('es-MX')} · www.importadoraeuro.com`
            : 'Promoción válida en www.importadoraeuro.com';
        ctx.fillText(expText, width / 2, isSticker ? 755 : 980);

        this.posterDataUrl.set(canvas.toDataURL('image/png'));
    }

    downloadPosterPng() {
        const url = this.posterDataUrl();
        const c   = this.posterCoupon();
        if (!url || !c) return;
        const a = document.createElement('a');
        a.href = url;
        a.download = `qr-${this.posterFormat()}-${c.code.toLowerCase()}.png`;
        a.click();
    }

    printPoster() {
        const url = this.posterDataUrl();
        if (!url) return;
        const win = window.open('', '_blank', 'width=850,height=1100');
        if (!win) return;
        win.document.write(`
            <html>
                <head><title>Print QR Poster</title></head>
                <body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff">
                    <img src="${url}" style="max-width:100%;max-height:96vh;object-fit:contain" onload="window.print();window.close()" />
                </body>
            </html>
        `);
        win.document.close();
    }
}
