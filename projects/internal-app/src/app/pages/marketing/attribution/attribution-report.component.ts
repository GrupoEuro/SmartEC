import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AttributionReportService, AttributionSummary, AttributionRow, AttributionModel } from './attribution-report.service';

type SortCol = 'sessions' | 'productViews' | 'cartAdds' | 'checkoutsStarted' | 'whatsappClicks' | 'orders' | 'revenue' | 'conversionRate' | 'avgOrderValue';
type SortDir = 'asc' | 'desc';
export type AttrTimeframe = 'MTD' | 'PAST_MONTH' | 'YTD' | 'L6M' | 'L12M' | 'ALL';
export type ChannelFilter = 'all' | 'web' | 'external';

export interface FunnelStage {
    id: string;
    label: string;
    sublabel: string;
    tooltipTitle: string;
    tooltipBody: string;
    count: number;
    pctOfTop: number;
    stepRate: number | null;
    color: string;
    badge?: string;
    badgeTone?: 'warn' | 'info' | 'success';
}

@Component({
    selector: 'app-attribution-report',
    standalone: true,
    imports: [CommonModule, RouterModule, TranslateModule],
    templateUrl: './attribution-report.component.html',
    styleUrls: ['./attribution-report.component.css'],
})
export class AttributionReportComponent implements OnInit {
    private svc = inject(AttributionReportService);

    // ── State ────────────────────────────────────────────────────────────────
    isLoading      = signal(true);
    summary        = signal<AttributionSummary | null>(null);
    sortCol        = signal<SortCol>('revenue');
    sortDir        = signal<SortDir>('desc');
    timeframe      = signal<AttrTimeframe>('MTD');
    attrModel      = signal<AttributionModel>('last_touch');
    channelFilter  = signal<ChannelFilter>('all');
    searchQuery    = signal<string>('');
    showHowItWorks = signal<boolean>(false);

    readonly timeframes: { value: AttrTimeframe; labelKey: string; tipTitle: string; tipBody: string }[] = [
        {
            value: 'MTD',
            labelKey: 'ATTRIBUTION.TF.MTD',
            tipTitle: 'Mes Actual (Month-to-Date)',
            tipBody: 'Datos acumulados desde el día 1 del mes en curso hasta este momento.',
        },
        {
            value: 'PAST_MONTH',
            labelKey: 'ATTRIBUTION.TF.PAST_MONTH',
            tipTitle: 'Mes Anterior Completo',
            tipBody: 'Datos del mes calendario inmediato anterior de principio a fin.',
        },
        {
            value: 'YTD',
            labelKey: 'ATTRIBUTION.TF.YTD',
            tipTitle: 'Año Actual (Year-to-Date)',
            tipBody: 'Acumulado desde el 1 de enero del año en curso hasta hoy.',
        },
        {
            value: 'L6M',
            labelKey: 'ATTRIBUTION.TF.L6M',
            tipTitle: 'Últimos 6 Meses',
            tipBody: 'Ventana móvil de los últimos 180 días hasta hoy.',
        },
        {
            value: 'L12M',
            labelKey: 'ATTRIBUTION.TF.L12M',
            tipTitle: 'Últimos 12 Meses',
            tipBody: 'Ventana móvil de los últimos 365 días para comparar estacionalidad anual.',
        },
        {
            value: 'ALL',
            labelKey: 'ATTRIBUTION.TF.ALL',
            tipTitle: 'Histórico Completo',
            tipBody: 'Todos los registros disponibles en la base de datos sin filtro de fecha.',
        },
    ];

    readonly models: { value: AttributionModel; labelKey: string; tipTitle: string; tipBody: string }[] = [
        {
            value: 'last_touch',
            labelKey: 'ATTRIBUTION.MODEL.LAST_TOUCH',
            tipTitle: 'Último Toque (Last-Touch)',
            tipBody: 'Asigna el 100% del crédito de la compra al último canal o campaña que trajo al cliente antes de pagar. Ideal para medir qué canal cierra ventas.',
        },
        {
            value: 'first_touch',
            labelKey: 'ATTRIBUTION.MODEL.FIRST_TOUCH',
            tipTitle: 'Primer Toque (First-Touch)',
            tipBody: 'Asigna el 100% del crédito al primer canal por el cual el cliente descubrió la tienda por primera vez. Ideal para evaluar campañas de descubrimiento.',
        },
        {
            value: 'assisted',
            labelKey: 'ATTRIBUTION.MODEL.ASSISTED',
            tipTitle: 'Ventas Asistidas (Multi-Toque / Cupón / Asesor)',
            tipBody: 'Muestra solo pedidos donde intervino un cupón promocional, múltiples visitas previas o captura asistida por un vendedor (WhatsApp / On-Behalf).',
        },
    ];

    // ── Computed ─────────────────────────────────────────────────────────────
    readonly webChannelCount = computed(() => {
        const s = this.summary();
        return s ? s.rows.filter(r => r.hasWebFunnel).length : 0;
    });

    readonly externalChannelCount = computed(() => {
        const s = this.summary();
        return s ? s.rows.filter(r => !r.hasWebFunnel).length : 0;
    });

    readonly funnelStages = computed<FunnelStage[]>(() => {
        const s = this.summary();
        if (!s) return [];
        const ev = s.storefrontEvents;
        const sessions = Math.max(ev.sessionStarts, s.totalSessions, 1);
        const discovery = ev.productViews + ev.searchQueries;
        const carts = ev.cartAdds;
        const checkouts = ev.checkoutsStarted;
        const orders = s.webOrders;

        const maxVal = Math.max(sessions, discovery, carts, checkouts, orders, 1);

        return [
            {
                id: 'sessions',
                label: 'Sesiones en Tienda Web',
                sublabel: 'Visitantes únicos con atribución registrada',
                tooltipTitle: '1. Sesiones Iniciadas (session_start)',
                tooltipBody: 'Cada vez que un visitante entra a la tienda web se guarda su origen (UTM, buscador, red social, IA o directo). Es la base (100%) del embudo web.',
                count: ev.sessionStarts,
                pctOfTop: Math.max(8, Math.round((ev.sessionStarts / maxVal) * 100)),
                stepRate: null,
                color: '#6366f1',
                badge: `${s.rows.filter(r => r.hasWebFunnel).length} fuentes web`,
                badgeTone: 'info',
            },
            {
                id: 'discovery',
                label: 'Exploración de Catálogo',
                sublabel: `${ev.productViews} vistas de producto · ${ev.searchQueries} búsquedas (${ev.searchClicks} clics)`,
                tooltipTitle: '2. Exploración (Vistas y Búsquedas)',
                tooltipBody: 'Suma de fichas de producto vistas (product_view) y búsquedas en el catálogo por medida o marca (search_events). Mide el interés activo en el inventario.',
                count: discovery,
                pctOfTop: discovery > 0 ? Math.max(8, Math.round((discovery / maxVal) * 100)) : 4,
                stepRate: ev.sessionStarts > 0 ? Math.min(1, discovery / ev.sessionStarts) : 0,
                color: '#38bdf8',
            },
            {
                id: 'cart',
                label: 'Intención (Agregar al Carrito)',
                sublabel: ev.cartUpdates > 0 ? `${ev.cartAdds} adiciones · +${ev.cartUpdates} ajustes de cantidad` : 'Productos agregados al carrito activo',
                tooltipTitle: '3. Agregar al Carrito (add_to_cart)',
                tooltipBody: 'Veces que un visitante agregó llantas a su carrito. Un porcentaje bajo aquí suele indicar dudas de precio, disponibilidad o compatibilidad de medida.',
                count: carts,
                pctOfTop: carts > 0 ? Math.max(8, Math.round((carts / maxVal) * 100)) : 4,
                stepRate: ev.sessionStarts > 0 ? Math.min(1, carts / ev.sessionStarts) : 0,
                color: '#f59e0b',
            },
            {
                id: 'checkout',
                label: 'Checkout Iniciado',
                sublabel: 'Clientes que ingresaron al flujo de pago y envío',
                tooltipTitle: '4. Inicio de Pago (checkout_started)',
                tooltipBody: 'Clientes que avanzaron del carrito a capturar dirección de envío y método de pago. Quienes salen sin pagar se contabilizan como Carritos Abandonados.',
                count: checkouts,
                pctOfTop: checkouts > 0 ? Math.max(8, Math.round((checkouts / maxVal) * 100)) : 4,
                stepRate: carts > 0 ? Math.min(1, checkouts / carts) : 0,
                color: '#a855f7',
                badge: ev.abandonedCarts > 0 ? `${ev.abandonedCarts} abandonados` : undefined,
                badgeTone: 'warn',
            },
            {
                id: 'orders',
                label: 'Órdenes Web Completadas',
                sublabel: `Compras pagadas en Storefront (${this.fmtMXN(s.webRevenue)})`,
                tooltipTitle: '5. Compra Pagada (Storefront Order)',
                tooltipBody: 'Pedidos completados y pagados exitosamente en la tienda en línea. El porcentaje indica qué proporción de los checkouts (o sesiones) finalizaron la compra.',
                count: orders,
                pctOfTop: orders > 0 ? Math.max(8, Math.round((orders / maxVal) * 100)) : 4,
                stepRate: checkouts > 0 ? Math.min(1, orders / checkouts) : (ev.sessionStarts > 0 ? orders / ev.sessionStarts : 0),
                color: '#10b981',
                badge: this.fmtMXN(s.webRevenue),
                badgeTone: 'success',
            },
        ];
    });

    readonly sortedRows = computed<AttributionRow[]>(() => {
        const s = this.summary();
        if (!s) return [];
        const col = this.sortCol();
        const dir = this.sortDir() === 'asc' ? 1 : -1;
        const filter = this.channelFilter();
        const q = this.searchQuery().trim().toLowerCase();

        let filtered = s.rows;
        if (filter === 'web') {
            filtered = filtered.filter(r => r.hasWebFunnel);
        } else if (filter === 'external') {
            filtered = filtered.filter(r => !r.hasWebFunnel);
        }

        if (q) {
            filtered = filtered.filter(r =>
                r.channel.toLowerCase().includes(q) ||
                r.medium.toLowerCase().includes(q) ||
                r.campaign.toLowerCase().includes(q)
            );
        }

        const funnelOnlyCols: SortCol[] = ['sessions', 'productViews', 'cartAdds', 'checkoutsStarted', 'whatsappClicks', 'conversionRate'];

        return [...filtered].sort((a, b) => {
            if (funnelOnlyCols.includes(col)) {
                if (!a.hasWebFunnel && b.hasWebFunnel)  return 1;
                if (a.hasWebFunnel  && !b.hasWebFunnel) return -1;
            }
            if (col === 'productViews') {
                return ((a.productViews + a.searches) - (b.productViews + b.searches)) * dir;
            }
            return (a[col] - b[col]) * dir;
        });
    });

    readonly totalConvRate = computed(() => {
        const s = this.summary();
        if (!s || s.totalSessions === 0) return 0;
        return Math.min(1, s.webOrders / s.totalSessions);
    });

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    ngOnInit() { this.load(); }

    // ── Actions ───────────────────────────────────────────────────────────────
    setTimeframe(tf: AttrTimeframe) {
        if (this.timeframe() === tf) return;
        this.timeframe.set(tf);
        this.load();
    }

    setModel(m: AttributionModel) {
        if (this.attrModel() === m) return;
        this.attrModel.set(m);
        this.load();
    }

    setChannelFilter(f: ChannelFilter) {
        this.channelFilter.set(f);
    }

    onSearchInput(event: Event) {
        const val = (event.target as HTMLInputElement)?.value ?? '';
        this.searchQuery.set(val);
    }

    sortBy(col: SortCol) {
        if (this.sortCol() === col) {
            this.sortDir.update(d => d === 'desc' ? 'asc' : 'desc');
        } else {
            this.sortCol.set(col);
            this.sortDir.set('desc');
        }
    }

    async load() {
        this.isLoading.set(true);
        const [from, to] = this.getDateRange();
        try {
            const result = await this.svc.loadReport(from, to, this.attrModel());
            this.summary.set(result);
        } catch (e) {
            console.error('[AttributionReport] Load error:', e);
        } finally {
            this.isLoading.set(false);
        }
    }

    private getDateRange(): [Date, Date] {
        const now = new Date();
        const y   = now.getFullYear();
        const m   = now.getMonth();
        switch (this.timeframe()) {
            case 'MTD':        return [new Date(y, m, 1), now];
            case 'PAST_MONTH': return [new Date(y, m - 1, 1), new Date(y, m, 0, 23, 59, 59)];
            case 'YTD':        return [new Date(y, 0, 1), now];
            case 'L6M':        { const d = new Date(now); d.setMonth(d.getMonth() - 6);  return [d, now]; }
            case 'L12M':       { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); return [d, now]; }
            case 'ALL':        return [new Date(0), now];
        }
    }

    // ── CSV Export ────────────────────────────────────────────────────────────
    exportCsv() {
        const rows = this.sortedRows();
        if (!rows.length) return;
        const s = this.summary()!;
        const headers = [
            'Canal', 'Medio', 'Campaña', 'Sesiones', 'Vistas / Búsq.', 'Carritos',
            'Checkouts', 'Abandonados', 'WhatsApp Clicks', 'Micro-Conv.',
            'Órdenes', 'Ingresos (MXN)', 'AOV (MXN)', 'Conv. Rate', '% Ingresos'
        ];
        const lines = rows.map(r => [
            `"${r.channel}"`,
            `"${r.medium}"`,
            `"${r.campaign}"`,
            r.hasWebFunnel ? r.sessions : '',
            r.hasWebFunnel ? (r.productViews + r.searches) : '',
            r.hasWebFunnel ? r.cartAdds : '',
            r.hasWebFunnel ? r.checkoutsStarted : '',
            r.hasWebFunnel ? r.abandonedCarts : '',
            r.hasWebFunnel ? r.whatsappClicks : '',
            r.hasWebFunnel ? r.microConversions : '',
            r.orders,
            r.revenue.toFixed(2),
            r.avgOrderValue.toFixed(2),
            r.hasWebFunnel ? this.fmtPct(r.conversionRate) : 'N/A',
            s.totalRevenue > 0 ? ((r.revenue / s.totalRevenue) * 100).toFixed(1) + '%' : '0%',
        ].join(','));
        const tf   = this.timeframe();
        const date = new Date().toISOString().slice(0, 10);
        const bom  = '\uFEFF';
        const csv  = bom + [headers.join(','), ...lines].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url;
        a.download = `attribution-${tf}-${date}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // ── Formatters & Channel Explanations ─────────────────────────────────────
    fmtMXN(v: number): string {
        return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(v);
    }

    fmtPct(v: number): string {
        return `${(v * 100).toFixed(1)}%`;
    }

    channelTooltip(channel: string): string {
        const c = channel.toLowerCase();
        if (c === 'direct') {
            return 'Tráfico Directo: Usuarios que escribieron importadoraeuro.com en el navegador, usaron un marcador guardado o abrieron un enlace desde WhatsApp/apps sin etiquetas UTM.';
        }
        if (c.includes('mercadolibre full')) {
            return 'MercadoLibre Full: Ventas cuyo inventario está almacenado y es despachado directamente por las bodegas de MercadoLibre.';
        }
        if (c.includes('mercadolibre flex')) {
            return 'MercadoLibre Flex: Ventas en MercadoLibre entregadas el mismo día o al día siguiente con logística propia.';
        }
        if (c.includes('mercadolibre')) {
            return 'MercadoLibre Classic: Ventas en MercadoLibre enviadas desde nuestro propio almacén mediante paquetería asignada.';
        }
        if (c.includes('amazon')) {
            return 'Amazon (FBA / MFN): Ventas realizadas en el marketplace de Amazon México, tanto enviadas desde bodegas de Amazon (FBA) como desde nuestro almacén (MFN).';
        }
        if (c === 'pos') {
            return 'POS (Punto de Venta): Ventas cobradas directamente en mostrador o sucursal física.';
        }
        if (c.includes('on-behalf') || c === 'on_behalf') {
            return 'On-Behalf (Venta Asistida): Pedidos levantados manualmente por un asesor en el sistema a nombre del cliente.';
        }
        if (c === 'google organic') {
            return 'Google Orgánico (SEO): Visitantes que llegaron gratis desde el buscador de Google sin hacer clic en anuncios pagados.';
        }
        if (c === 'google display ads' || c.includes('google')) {
            return 'Google Ads / Red de Display: Visitantes provenientes de anuncios patrocinados en Google o banners en sitios asociados.';
        }
        if (c.includes('(ai)') || c.includes('chatgpt') || c.includes('perplexity') || c.includes('gemini') || c.includes('claude')) {
            return 'Referencia de IA: Visitantes que hicieron clic en una recomendación generada por un asistente de Inteligencia Artificial.';
        }
        if (c.includes('whatsapp') || c.includes('wa')) {
            return 'WhatsApp: Tráfico o pedidos originados por conversaciones y enlaces compartidos en WhatsApp.';
        }
        if (c.includes('facebook') || c.includes('instagram') || c.includes('tiktok')) {
            return 'Redes Sociales: Visitantes que llegaron desde publicaciones orgánicas o anuncios en Meta (Facebook/Instagram) o TikTok.';
        }
        if (c.includes('cupón') || c.includes('coupon')) {
            return 'Venta con Cupón: Orden atribuida por el uso de un código promocional o QR en el checkout.';
        }
        return `Canal de adquisición "${channel}": agrupa las sesiones y compras que comparten esta fuente de origen.`;
    }

    channelIcon(channel: string): string {
        const c = channel.toLowerCase();
        if (c === 'direct')                                       return 'bookmark';
        if (c.includes('mercadolibre'))                           return 'shopping-bag';
        if (c === 'pos')                                          return 'store';
        if (c.includes('on-behalf') || c === 'on_behalf')         return 'user-check';
        if (c === 'amazon')                                       return 'package';
        if (c === 'google display ads')                           return 'monitor';
        if (c === 'google organic' || c.includes('google'))       return 'search';
        if (c === 'taboola')                                      return 'rss';
        if (c === 'bing')                                         return 'search';
        if (c === 'yahoo')                                        return 'search';
        if (c.includes('facebook') || c.includes('fb') || c.includes('instagram') || c.includes('ig')) return 'social';
        if (c.includes('whatsapp') || c.includes('wa'))           return 'whatsapp';
        if (c.includes('tiktok'))                                 return 'social';
        if (c.includes('email') || c.includes('mail'))            return 'mail';
        if (c.includes('qr')   || c.includes('coupon') || c.includes('cupón')) return 'qr';
        if (c.includes('b2b'))                                    return 'briefcase';
        if (c.includes('walk'))                                   return 'user';
        return 'link';
    }
}
