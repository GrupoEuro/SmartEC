import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NgxExtendedPdfViewerModule, pdfDefaultOptions } from 'ngx-extended-pdf-viewer';

pdfDefaultOptions.assetsFolder = 'assets/pdfjs';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { OrderService } from '../../../core/services/order.service';
import { Order, OrderStatus, OrderItem, OrderActor } from '../../../core/models/order.model';
import { ToastService } from '../../../core/services/toast.service';
import { AdminPageHeaderComponent } from '../../admin/shared/admin-page-header/admin-page-header.component';
import { OrderAssignmentComponent } from '../../../shared/components/order-assignment/order-assignment.component';
import { OrderNotesComponent } from '../../../shared/components/order-notes/order-notes.component';
import { OrderPriorityComponent } from '../../../shared/components/order-priority/order-priority.component';
import { PdfGenerationService } from '../../../core/services/pdf-generation.service';
import { HelpContextButtonComponent } from '../../../shared/components/help-context-button/help-context-button.component';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { SkydropxService, ShippingRate, TrackingResult } from '../../../core/services/skydropx.service';
import { MeliSyncService } from '../../../core/services/meli-sync.service';
import { AuthService } from '../../../core/services/auth.service';
import { ReturnService } from '../../../core/services/return.service';
import { PaymentLinkService } from '../../../core/services/payment-link.service';
import { ReturnRequest, ReturnReason } from '../../../core/models/return.model';

@Component({
    selector: 'app-order-fulfillment',
    standalone: true,
    imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule, TranslateModule, AdminPageHeaderComponent, OrderAssignmentComponent, OrderNotesComponent, OrderPriorityComponent, HelpContextButtonComponent, AppIconComponent, NgxExtendedPdfViewerModule],
    templateUrl: './order-fulfillment.component.html',
    styleUrls: ['./order-fulfillment.component.css']
})
export class OrderFulfillmentComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private orderService = inject(OrderService);
    private toast = inject(ToastService);
    private fb = inject(FormBuilder);
    private pdfService = inject(PdfGenerationService);
    private skydropx = inject(SkydropxService);
    meliSync = inject(MeliSyncService);
    private authService = inject(AuthService);
    private returnService = inject(ReturnService);
    private paymentLinkService = inject(PaymentLinkService);
    private sanitizer = inject(DomSanitizer);

    order = signal<Order | undefined>(undefined);
    isLoading = signal(true);
    isUpdating = signal(false);
    pickedItems = signal<Set<string>>(new Set());
    showManagementDrawer = signal(false);
    selectedManagementTab = signal<'assignment' | 'priority' | 'notes' | 'channel'>('assignment');

    /** Return / RMA states */
    activeReturnRequest = signal<ReturnRequest | null>(null);
    showReturnModal = signal(false);
    returnReason = signal<ReturnReason>('WRONG_ITEM');
    returnNotes = signal('');
    returnShippingMethod = signal<'carrier_return' | 'store_dropoff'>('store_dropoff');
    returnBranchId = signal('SLP-01');
    isSubmittingReturn = signal(false);

    /** Refund action states */
    isApprovingRefund = signal(false);
    isRejectingRefund = signal(false);

    /** Staff cancel flow */
    showStaffCancelModal = signal(false);
    staffCancelReason = signal('');
    isCancellingOrder = signal(false);

    /** Remove item (trash can) flow */
    showRemoveItemModal = signal(false);
    itemToRemove = signal<OrderItem | null>(null);
    removeItemQuantity = signal<number>(1);
    removeItemReason = signal('');
    isRemovingItem = signal(false);

    isRemovingLastOrderItem = computed<boolean>(() => {
        const o = this.order();
        const item = this.itemToRemove();
        if (!o || !item) return false;
        return (o.items?.length || 0) === 1 && this.removeItemQuantity() >= item.quantity;
    });

    /** MeLi Classic workflow action states */
    isAcknowledging = signal(false);
    isDownloadingLabel = signal(false);
    isConfirmingDropOff = signal(false);

    // ── Channel-aware workflow signals ───────────────────────────────────────

    /** Which guided workflow layout to render */
    workflowMode = computed<'meli_full' | 'meli_classic' | 'web' | 'on_behalf'>(() => {
        const o = this.order();
        if (!o) return 'web';
        if (o.sourceChannel === 'mercadolibre' && o.fulfillmentType === 'platform') return 'meli_full';
        if (o.sourceChannel === 'mercadolibre') return 'meli_classic';
        if (o.sourceChannel === 'on_behalf') return 'on_behalf';
        return 'web';
    });

    /** Formatted agent and origin details for ON_BEHALF orders */
    onBehalfMetadata = computed(() => {
        const o = this.order();
        if (!o || o.sourceChannel !== 'on_behalf') return null;
        const meta = o.metadata || {};
        const source = (meta.source || 'PHONE').toUpperCase();
        
        let sourceLabel = 'Teléfono';
        let sourceIcon = 'phone';
        let badgeBg = 'bg-indigo-900/40 text-indigo-300 border-indigo-700/50';

        switch (source) {
            case 'WHATSAPP':
                sourceLabel = 'WhatsApp Directo';
                sourceIcon = 'message-circle';
                badgeBg = 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50';
                break;
            case 'INSTAGRAM':
                sourceLabel = 'Instagram DM';
                sourceIcon = 'instagram';
                badgeBg = 'bg-pink-900/40 text-pink-300 border-pink-700/50';
                break;
            case 'FACEBOOK':
                sourceLabel = 'Facebook Messenger';
                sourceIcon = 'facebook';
                badgeBg = 'bg-blue-900/40 text-blue-300 border-blue-700/50';
                break;
            case 'TIKTOK':
                sourceLabel = 'TikTok Shop/DM';
                sourceIcon = 'video';
                badgeBg = 'bg-purple-900/40 text-purple-300 border-purple-700/50';
                break;
            case 'B2B':
                sourceLabel = 'Ventas B2B / Flotillas';
                sourceIcon = 'briefcase';
                badgeBg = 'bg-cyan-900/40 text-cyan-300 border-cyan-700/50';
                break;
            case 'WALK_IN':
                sourceLabel = 'Venta en Mostrador';
                sourceIcon = 'shopping-bag';
                badgeBg = 'bg-amber-900/40 text-amber-300 border-amber-700/50';
                break;
            case 'EMAIL':
                sourceLabel = 'Correo Electrónico';
                sourceIcon = 'mail';
                badgeBg = 'bg-sky-900/40 text-sky-300 border-sky-700/50';
                break;
        }

        return {
            enteredByName: meta.enteredByName || meta.enteredBy || 'Agente de Ventas',
            enteredAt: meta.enteredAt,
            source,
            sourceLabel,
            sourceIcon,
            badgeBg,
            sourceNote: meta.sourceNote || null
        };
    });

    /**
     * On-Behalf order step 1-5 progress:
     * 1=Captura/Agente  2=Pago/Confirmación  3=Picking  4=Guía/Despacho  5=Entregado
     */
    onBehalfStep = computed<1 | 2 | 3 | 4 | 5>(() => {
        const o = this.order();
        if (!o) return 1;
        if (o.status === 'delivered') return 5;
        if (o.status === 'shipped') return 4;
        if (o.status === 'processing') return 3;
        if (o.paymentStatus === 'paid' || o.paymentStatus === 'approved') return 2;
        return 1;
    });

    /** Google Maps directions URL for shipping address */
    getGoogleMapsUrl(addr: any): string {
        if (!addr) return '#';
        const queryStr = encodeURIComponent(`${addr.street || ''} ${addr.exteriorNumber || ''}, ${addr.colonia || ''}, ${addr.city || ''}, ${addr.state || ''}, ${addr.zipCode || ''}, Mexico`);
        return `https://www.google.com/maps/search/?api=1&query=${queryStr}`;
    }

    /** Copy full shipping address to clipboard */
    copyAddressToClipboard() {
        const o = this.order();
        if (!o?.shippingAddress) return;
        const a = o.shippingAddress;
        const fullAddr = `${a.street} ${a.exteriorNumber}${a.interiorNumber ? ' Int ' + a.interiorNumber : ''}, ${a.colonia ? a.colonia + ', ' : ''}${a.city}, ${a.state}, CP ${a.zipCode}`;
        this.copyToClipboard(fullAddr);
        this.toast.success('Dirección copiada al portapapeles');
    }

    /** Returns milliseconds until nativeSla deadline (negative = past) */
    slaTimeMs = computed<number>(() => {
        const o = this.order() as any;
        if (!o?.nativeSla) return Infinity;
        const slaDate = o.nativeSla instanceof Date ? o.nativeSla : (o.nativeSla?.toDate?.() ?? new Date(o.nativeSla));
        return slaDate.getTime() - Date.now();
    });

    /** Color-coded urgency level for SLA banner */
    slaUrgency = computed<'ok' | 'warning' | 'critical' | 'overdue'>(() => {
        const ms = this.slaTimeMs();
        if (ms === Infinity) return 'ok';
        if (ms < 0)                       return 'overdue';
        if (ms < 2 * 60 * 60 * 1000)     return 'critical';  // < 2h
        if (ms < 6 * 60 * 60 * 1000)     return 'warning';   // < 6h
        return 'ok';
    });

    getHumanPaymentStatus(status?: string): string {
        if (!status) return 'Pendiente';
        const s = status.toLowerCase();
        if (s === 'paid' || s === 'approved' || s === 'completed') return 'Pagado';
        if (s.includes('pending')) return 'Pago Pendiente';
        if (s.includes('refund') || s.includes('failed') || s.includes('cancelled')) return 'Reembolsado / Cancelado';
        return status;
    }

    getPaymentStatusClass(status?: string): string {
        if (!status) return 'badge-amber';
        const s = status.toLowerCase();
        if (s === 'paid' || s === 'approved' || s === 'completed') return 'badge-emerald';
        if (s.includes('pending')) return 'badge-amber';
        if (s.includes('refund') || s.includes('failed') || s.includes('cancelled')) return 'badge-rose';
        return 'badge-zinc';
    }

    getHumanFulfillmentStatus(status?: string, meliShipStatus?: string | null): string {
        if (!status) return 'Por Enviar';
        const s = status.toLowerCase();
        if (s === 'delivered' || s === 'completed') return 'Entregado';
        // An order with internal status='shipped' but meliShipStatus='ready_to_ship' or
        // 'ready_for_pickup' means the carrier hasn't picked it up yet — show correctly
        if (s === 'shipped') {
            if (meliShipStatus === 'ready_to_ship') return 'Listo para Recolección';
            if (meliShipStatus === 'ready_for_pickup') return 'Listo para Recolección';
            return 'En Ruta / Enviado';
        }
        if (s === 'in_transit') return 'En Ruta / Enviado';
        if (s === 'processing') {
            if (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup') return 'Listo para Recolección';
            return 'En Proceso';
        }
        if (s === 'pending' || s === 'unfulfilled') return 'Por Enviar';
        if (s === 'not_delivered') return 'No Entregado';
        if (s === 'cancelled') return 'Cancelado';
        if (s === 'refunded') return 'Reembolsado';
        if (s === 'returned') return 'Devuelto';
        return status;
    }

    getFulfillmentStatusClass(status?: string, meliShipStatus?: string | null): string {
        if (!status) return 'badge-amber';
        const s = status.toLowerCase();
        if (s === 'delivered' || s === 'completed') return 'badge-emerald';
        if (s === 'shipped') {
            if (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup') return 'badge-sky';
            return 'badge-purple';
        }
        if (s === 'in_transit') return 'badge-purple';
        if (s === 'processing') {
            if (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup') return 'badge-sky';
            return 'badge-blue';
        }
        if (s === 'pending' || s === 'unfulfilled') return 'badge-amber';
        if (s === 'not_delivered') return 'badge-rose';
        if (s === 'cancelled') return 'badge-rose';
        return 'badge-zinc';
    }

    /** Human-readable countdown string */
    slaLabel = computed<string>(() => {
        const ms = this.slaTimeMs();
        if (ms === Infinity) return 'Sin fecha límite';
        if (ms < 0) return 'FUERA DE TIEMPO';
        const h = Math.floor(ms / (1000 * 60 * 60));
        const m = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
        if (h > 24) return `${Math.floor(h / 24)}d ${h % 24}h restantes`;
        if (h > 0)  return `${h}h ${m}m restantes`;
        return `${m}m restantes`;
    });

    /** SLA deadline formatted date string */
    slaDeadlineFormatted = computed<string>(() => {
        const o = this.order() as any;
        if (!o?.nativeSla) return '';
        const d = o.nativeSla instanceof Date ? o.nativeSla : (o.nativeSla?.toDate?.() ?? new Date(o.nativeSla));
        return d.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    });

    /** Whether staff has taken ownership of this MeLi Classic order */
    isAcknowledged = computed(() => !!(this.order() as any)?.acknowledgedAt);

    /** Mercado Pago payment transaction ID or fallback */
    paymentTransactionId = computed<string | null>(() => {
        const o = this.order() as any;
        return o?.paymentId ? String(o.paymentId) : (o?.mpOrderId ? String(o.mpOrderId) : null);
    });

    /** Number of installments if paying with credit card MSI */
    orderInstallments = computed<number | null>(() => {
        const o = this.order() as any;
        return typeof o?.installments === 'number' ? o.installments : null;
    });

    /** Whether the MeLi label has been downloaded */
    isLabelDownloaded = computed(() => !!(this.order() as any)?.labelDownloadedAt);

    /**
     * MeLi Classic step progress:
     * 1 = Not acknowledged
     * 2 = Acknowledged (ready to print label)
     * 3 = Label downloaded / ready_to_ship (still with seller)
     * 4 = Carrier has the package (in transit)
     * 5 = DELIVERED to customer
     */
    meliStep = computed<1 | 2 | 3 | 4 | 5>(() => {
        const o = this.order();
        if (!o) return 1;
        const meliShipStatus = (o as any).meliShipStatus as string | null;
        const meliSubstatus = (o as any).meliSubstatus as string | null;
        // Step 5: Delivered to customer
        if (o.status === 'delivered' || meliShipStatus === 'delivered') return 5;
        // Step 4: Carrier has the package (shipped, in transit)
        const isReallyShipped = (o.status === 'shipped')
            && meliShipStatus !== 'ready_to_ship'
            && meliShipStatus !== 'ready_for_pickup';
        if (isReallyShipped) return 4;
        // Step 3: Label downloaded OR already printed in MeLi (waiting for pickup)
        if ((o as any).labelDownloadedAt || meliSubstatus === 'printed' || meliShipStatus === 'ready_for_pickup') return 3;
        // Step 2: Acknowledged (or ready_to_ship waiting to print label)
        if ((o as any).acknowledgedAt || meliShipStatus === 'ready_to_ship') return 2;
        return 1;
    });

    /** Re-sync this order from MeLi API (source of truth) via meliCheckOrders Cloud Function */
    isResyncing = signal(false);

    async resyncFromMeli() {
        const order = this.order();
        if (!order?.id) return;
        this.isResyncing.set(true);
        try {
            const { getFunctions, httpsCallable } = await import('@angular/fire/functions');
            const functions = getFunctions();
            // Use meliSyncOrders fast-path: pass firestoreOrderId to sync just this order
            const fn = httpsCallable<{ firestoreOrderId: string }, {
                success: boolean; newStatus: string; previousStatus: string;
                meliOrderStatus: string; shipStatus: string | null; shipSubstatus: string | null;
            }>(functions, 'meliSyncOrders');
            const result = await fn({ firestoreOrderId: order.id });
            const d = result.data as any;
            console.log('[ResyncMeLi] Raw result.data:', JSON.stringify(d));
            // Reload first, then build toast from fresh Firestore data
            await this.loadOrder(order.id);
            const updated = this.order();
            const meliStatus  = d?.meliOrderStatus ?? '?';
            const envioStatus = d?.shipStatus ?? 'N/A';
            const internalSt  = updated?.status ?? d?.newStatus ?? '?';
            this.toast.success(
                `Sincronizado con MercadoLibre — Estado interno: ${internalSt} | MeLi envío: ${envioStatus}`
            );
        } catch (err: any) {
            const code: string = err?.code ?? 'unknown';
            const msg: string  = err?.message ?? err?.details?.message ?? 'Error desconocido';
            console.error('[ResyncMeLi] Error:', { code, msg, full: err });
            this.toast.error(`❌ [${code}] ${msg}`);
        } finally {
            this.isResyncing.set(false);
        }
    }

    /** Whether all picking checkboxes are checked (Web orders) */
    pickingComplete = computed(() => {
        const o = this.order();
        if (!o) return false;
        return o.items.every(item => this.pickedItems().has(item.productId));
    });

    /**
     * Web order step 1-5 progress:
     * 1=Pago  2=Picking  3=Guía  4=Envío  5=Entrega
     */
    webStep = computed<1 | 2 | 3 | 4 | 5>(() => {
        const o = this.order();
        if (!o) return 1;
        if (o.status === 'delivered') return 5;
        if (o.status === 'shipped') return 4;
        if (o.shippingLabelUrl || o.trackingNumber) return 3;
        return 2;
    });

    statusForm: FormGroup;

    // Available status transitions based on current status
    availableStatuses = signal<OrderStatus[]>([]);

    // Enhanced status card
    showShippingForm = false;

    // Popular carriers in Mexico for quick chip selection
    popularCarriers: string[] = ['Estafeta', 'DHL', 'FedEx', 'Paquetexpress', 'Redpack', 'Castores', '99 Minutos', 'Entrega Local'];

    // Tracking editor states
    showEditTracking = signal(false);
    isSavingTracking = signal(false);
    editTrackingCarrier = signal('');
    editTrackingNumber = signal('');
    editTrackingNotes = signal('');

    // Manual status change drawer/panel
    showManualStatusChange = signal(false);
    manualSelectedStatus = signal<OrderStatus>('processing');
    manualStatusNotes = signal('');
    manualStatuses: { value: OrderStatus; label: string }[] = [
        { value: 'pending', label: 'Pendiente' },
        { value: 'paid', label: 'Pagado' },
        { value: 'processing', label: 'En Proceso' },
        { value: 'shipped', label: 'Enviado' },
        { value: 'delivered', label: 'Entregado' },
        { value: 'cancelled', label: 'Cancelado' },
        { value: 'refunded', label: 'Reembolsado' },
        { value: 'returned', label: 'Devuelto' },
    ];

    // ── Mercado Pago Payment & Operator Feedback Signals ────────────────────────
    isRefreshingPayment = signal(false);
    isGeneratingPaymentLink = signal(false);
    showStatusConfirmModal = signal(false);
    targetStatusToConfirm = signal<OrderStatus | null>(null);
    statusConfirmNotes = signal('');

    /** Current MercadoPago Payment Link URL if stored on order */
    orderPaymentLinkUrl = computed<string | null>(() => {
        const o = this.order() as any;
        return o?.paymentUrl ? String(o.paymentUrl) : null;
    });

    /** QR code URL for the stored payment link */
    orderPaymentQrUrl = computed<string | null>(() => {
        const url = this.orderPaymentLinkUrl();
        if (!url) return null;
        return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(url)}`;
    });

    /** Computed check whether payment is confirmed / approved in Mercado Pago or Firestore */
    isPaymentApproved = computed<boolean>(() => {
        const o = this.order() as any;
        if (!o) return false;
        const pStatus = (o.paymentStatus || '').toLowerCase();
        return pStatus === 'approved' || pStatus === 'paid' || pStatus === 'accredited' || o.status === 'paid';
    });

    /** Computed check whether payment is awaiting accreditation in Mercado Pago */
    isPaymentPending = computed<boolean>(() => {
        const o = this.order() as any;
        if (!o) return false;
        if (this.isPaymentApproved()) return false;
        const pStatus = (o.paymentStatus || '').toLowerCase();
        return ['pending', 'in_process', 'pending_payment', 'pending_link', 'pending_3ds'].includes(pStatus) || o.status === 'pending';
    });

    // Print mode
    isPrintMode = signal(false);

    // ── SkyDropX Shipping Panel ────────────────────────────────────────────────
    showShippingPanel = signal(false);
    isLoadingRates = signal(false);
    isGeneratingLabel = signal(false);
    isLoadingTracking = signal(false);
    rates = signal<ShippingRate[]>([]);
    selectedRateId = signal<string | null>(null);
    quotationId = signal<string | null>(null);
    trackingResult = signal<TrackingResult | null>(null);

    // Parcel dimensions (defaults for a real motorcycle tire package: 45x45x10 cm, 4 kg)
    parcelWeight = 4;
    parcelHeight = 45;
    parcelWidth = 45;
    parcelLength = 10;

    parcelPresets = [
        { label: '1 Llanta Moto', weight: 4, height: 45, width: 45, length: 10, icon: 'disc' },
        { label: 'Par Llantas Moto', weight: 8, height: 45, width: 45, length: 20, icon: 'layers' },
        { label: '1 Llanta Auto', weight: 9, height: 60, width: 60, length: 20, icon: 'circle' },
        { label: 'Caja Refacciones', weight: 3, height: 25, width: 30, length: 20, icon: 'box' },
    ];

    selectedRate = computed<ShippingRate | undefined>(() => {
        const id = this.selectedRateId();
        return this.rates().find(r => r.rateId === id);
    });

    applyParcelPreset(preset: { weight: number; height: number; width: number; length: number }) {
        this.parcelWeight = preset.weight;
        this.parcelHeight = preset.height;
        this.parcelWidth = preset.width;
        this.parcelLength = preset.length;
        this.getRates();
    }

    /** Resolved actor for the current staff member — passed to every updateStatus call */
    get currentActor(): OrderActor {
        const user = this.authService.currentUser();
        return {
            uid:         user?.uid         ?? 'unknown',
            displayName: user?.displayName ?? user?.email ?? 'Staff',
            role:        'OPERATIONS',
        };
    }

    constructor() {
        this.statusForm = this.fb.group({
            status: ['', Validators.required],
            trackingNumber: [''],
            carrier: [''],
            notes: ['']
        });
    }

    ngOnInit() {
        const id = this.route.snapshot.paramMap.get('id');
        if (id) {
            this.loadOrder(id);
        } else {
            this.router.navigate(['/operations/orders']);
        }
    }

    loadOrder(id: string) {
        this.isLoading.set(true);
        this.orderService.getOrderById(id).subscribe({
            next: (order) => {
                if (order) {
                    this.order.set(order);
                    this.statusForm.patchValue({
                        status: order.status,
                        trackingNumber: order.trackingNumber || '',
                        carrier: order.carrier || ''
                    });
                    this.updateAvailableStatuses(order.status);

                    // Auto-calculate parcel dimensions from order items if available
                    if (order.items && order.items.length > 0) {
                        const itemWithDims = order.items.find((i: any) => i.dimensions?.width || i.dimensions?.height);
                        if (itemWithDims?.dimensions) {
                            this.parcelWidth = itemWithDims.dimensions.width || 40;
                            this.parcelHeight = itemWithDims.dimensions.height || 30;
                            this.parcelLength = itemWithDims.dimensions.length || 20;
                        }
                        const totalWeight = order.items.reduce((acc: number, item: any) => acc + ((item.weight || 5) * (item.quantity || 1)), 0);
                        if (totalWeight > 0) this.parcelWeight = totalWeight;
                    }

                    // Fetch any linked return request
                    this.returnService.getReturnForOrder(id).then(ret => {
                        this.activeReturnRequest.set(ret);
                    }).catch(err => console.error('Error fetching return for order:', err));
                } else {
                    this.toast.error('Order not found');
                    this.router.navigate(['/operations/orders']);
                }
                this.isLoading.set(false);
            },
            error: () => {
                this.toast.error('Error loading order details');
                this.isLoading.set(false);
            }
        });
    }

    updateAvailableStatuses(currentStatus: OrderStatus) {
        // Define allowed status transitions
        const transitions: Record<OrderStatus, OrderStatus[]> = {
            'pending':         ['processing', 'cancelled'],
            'processing':      ['shipped', 'paid', 'pending', 'cancelled'],
            'shipped':         ['delivered', 'processing'],
            'delivered':       ['returned'],
            'cancelled':       ['pending', 'paid'],
            'refunded':        [],
            'returned':        [],
            // Delivery failure — staff can attempt re-delivery (→ shipped) or cancel
            'not_delivered':   ['shipped', 'cancelled'],
            // Web checkout statuses — managed by Cloud Functions, not manual fulfillment
            'pending_payment': ['paid', 'cancelled'],
            'paid':            ['processing', 'cancelled'],
            'payment_failed':  ['pending_payment'],
            'refund_pending':  ['paid', 'refunded'],
        };

        this.availableStatuses.set(transitions[currentStatus] || []);
        if (currentStatus) {
            this.manualSelectedStatus.set(currentStatus);
        }
    }

    openCreateReturnModal() {
        this.showReturnModal.set(true);
    }

    closeCreateReturnModal() {
        if (!this.isSubmittingReturn()) {
            this.showReturnModal.set(false);
        }
    }

    async submitOnBehalfReturn() {
        const o = this.order();
        if (!o || !o.id) return;

        this.isSubmittingReturn.set(true);
        try {
            const items = (o.items || []).map(item => ({
                productId: item.productId,
                productName: item.productName || item.sku,
                sku: item.sku,
                measure: (item as any).measure || '',
                quantity: item.quantity,
                unitPrice: item.price,
                reason: this.returnReason(),
                notes: this.returnNotes(),
            }));

            const res = await this.returnService.createOnBehalfReturn({
                orderId: o.id,
                items,
                photos: [],
                reason: this.returnReason(),
                shippingMethod: this.returnShippingMethod(),
                branchId: this.returnBranchId(),
                notes: this.returnNotes() || 'Devolución iniciada por asesor en Operations',
            });

            this.toast.success(res.message);
            this.showReturnModal.set(false);
            this.loadOrder(o.id);
        } catch (err: any) {
            console.error('Error creating on-behalf return:', err);
            this.toast.error(err?.message || 'Error al crear solicitud de devolución');
        } finally {
            this.isSubmittingReturn.set(false);
        }
    }

    // Item picking
    toggleItemPicked(productId: string) {
        const picked = new Set(this.pickedItems());
        if (picked.has(productId)) {
            picked.delete(productId);
        } else {
            picked.add(productId);
        }
        this.pickedItems.set(picked);
    }

    isItemPicked(productId: string): boolean {
        return this.pickedItems().has(productId);
    }

    allItemsPicked(): boolean {
        const order = this.order();
        if (!order) return false;
        return order.items.every(item => this.pickedItems().has(item.productId));
    }

    /** Whether items can be removed/modified (non-MeLi orders prior to shipment) */
    canModifyOrderItems(): boolean {
        const o = this.order();
        if (!o) return false;
        if (o.sourceChannel === 'mercadolibre') return false;
        return ['pending', 'pending_payment', 'paid', 'processing'].includes(o.status);
    }

    openRemoveItemModal(item: OrderItem) {
        if (!this.canModifyOrderItems() || this.isRemovingItem()) return;
        this.itemToRemove.set(item);
        this.removeItemQuantity.set(item.quantity);
        this.removeItemReason.set('');
        this.showRemoveItemModal.set(true);
    }

    closeRemoveItemModal() {
        if (this.isRemovingItem()) return;
        this.showRemoveItemModal.set(false);
        this.itemToRemove.set(null);
    }

    setRemoveQuantity(qty: number) {
        const item = this.itemToRemove();
        if (!item) return;
        const clamped = Math.max(1, Math.min(item.quantity, Number(qty) || 1));
        this.removeItemQuantity.set(clamped);
    }

    async confirmRemoveOrderItem() {
        const o = this.order();
        const item = this.itemToRemove();
        if (!o?.id || !item || this.isRemovingItem()) return;

        this.isRemovingItem.set(true);
        try {
            const qty = this.removeItemQuantity();
            const reason = this.removeItemReason().trim() || 'El cliente ya no requiere este artículo';
            const result = await this.orderService.removeOrderItem(
                o.id,
                item.productId,
                qty,
                reason,
                this.currentActor
            );

            // Clean up pickedItems state if full line was removed
            if (qty >= item.quantity) {
                const picked = new Set(this.pickedItems());
                picked.delete(item.productId);
                this.pickedItems.set(picked);
            }

            this.showRemoveItemModal.set(false);
            this.itemToRemove.set(null);
            this.removeItemReason.set('');

            if (result.cancelledOrder) {
                if (result.newStatus === 'refund_pending') {
                    this.toast.success('Última llanta eliminada — Orden marcada en Reembolso Pendiente');
                } else {
                    this.toast.success('Última llanta eliminada — Pedido cancelado y stock liberado');
                }
            } else {
                this.toast.success('Artículo eliminado del pedido y total actualizado');
                // If order uses MercadoPago payment link and is still unpaid, auto-regenerate link with updated total
                const isUnpaidLink = !this.isPaymentApproved() && (
                    (o.paymentMethod as string) === 'mercadopago_link' || !!(o as any).paymentUrl
                );
                if (isUnpaidLink) {
                    setTimeout(() => this.generateOrderPaymentLink(), 350);
                }
            }

            this.loadOrder(o.id);
        } catch (err: any) {
            console.error('Error removing order item:', err);
            this.toast.error(err?.message || 'No se pudo eliminar el artículo del pedido');
        } finally {
            this.isRemovingItem.set(false);
        }
    }

    // Status update
    async updateStatus() {
        const order = this.order();
        if (!order || !order.id || this.statusForm.invalid) return;

        const newStatus = this.statusForm.value.status;
        const trackingNumber = this.statusForm.value.trackingNumber;
        const carrier = this.statusForm.value.carrier;
        const notes = this.statusForm.value.notes;

        // Validation for shipped status
        if (newStatus === 'shipped' && (!trackingNumber || !carrier)) {
            this.toast.error('Tracking number and carrier are required for shipped status');
            return;
        }

        this.isUpdating.set(true);

        try {
            await this.orderService.updateStatus(
                order.id,
                newStatus,
                notes,
                { carrier, trackingNumber },
                this.currentActor
            );

            this.toast.success('Order status updated successfully');
            this.statusForm.patchValue({ notes: '' }); // Clear notes field
            this.showShippingForm = false; // Hide shipping form
            this.loadOrder(order.id); // Reload to get updated data
        } catch (error) {
            this.toast.error('Error updating order status');
        } finally {
            this.isUpdating.set(false);
        }
    }

    // Quick status update (for action buttons)
    async quickUpdateStatus(newStatus: OrderStatus) {
        const order = this.order();
        if (!order || !order.id) return;

        // For shipped status, show the shipping form instead
        if (newStatus === 'shipped') {
            this.showShippingForm = true;
            this.statusForm.patchValue({ status: 'shipped' });
            return;
        }

        // For cancel on a paid web order → open the staff cancel modal (triggers refund flow)
        if (newStatus === 'cancelled') {
            const isPaid = ['approved', 'paid'].includes((order as any).paymentStatus ?? '');
            const isWebOrder = (order as any).sourceChannel === 'storefront';
            if (isPaid && isWebOrder) {
                this.showStaffCancelModal.set(true);
                return;
            }
        }

        this.isUpdating.set(true);

        try {
            await this.orderService.updateStatus(
                order.id,
                newStatus,
                this.statusForm.value.notes || '',
                undefined,
                this.currentActor
            );

            this.toast.success(`Estado actualizado a ${newStatus}`);
            this.statusForm.patchValue({ notes: '' });
            this.loadOrder(order.id);
        } catch (error) {
            this.toast.error('Error al actualizar estado del pedido');
        } finally {
            this.isUpdating.set(false);
        }
    }

    /** Interactive Stepper click handler — opens confirmation modal for total certainty */
    async onStepperStepClick(step: 'pending' | 'processing' | 'shipped' | 'delivered') {
        const order = this.order();
        if (!order || !order.id || this.isUpdating()) return;

        // Clicking on current state does nothing
        if (order.status === step || (order.status === 'paid' && step === 'pending')) {
            return;
        }

        this.openStatusConfirmation(step);
    }

    /** Open the confirmation modal with detailed operator context */
    openStatusConfirmation(targetStatus: OrderStatus) {
        const order = this.order();
        if (!order || !order.id || this.isUpdating()) return;

        // If target is shipped, show shipping tracking form instead
        if (targetStatus === 'shipped') {
            this.showShippingForm = true;
            this.statusForm.patchValue({ status: 'shipped' });
            return;
        }

        // If cancelling a paid web order, route to refund-aware staff cancel modal
        if (targetStatus === 'cancelled') {
            const isPaid = ['approved', 'paid'].includes((order as any).paymentStatus ?? '');
            const isWebOrder = (order as any).sourceChannel === 'storefront';
            if (isPaid && isWebOrder) {
                this.showStaffCancelModal.set(true);
                return;
            }
        }

        this.targetStatusToConfirm.set(targetStatus);
        this.statusConfirmNotes.set('');
        this.showStatusConfirmModal.set(true);
    }

    closeStatusConfirmation() {
        this.showStatusConfirmModal.set(false);
        this.targetStatusToConfirm.set(null);
    }

    getStatusTransitionTitle(targetStatus: OrderStatus | null): string {
        switch (targetStatus) {
            case 'processing': return 'Iniciar Preparación en Bodega';
            case 'shipped': return 'Confirmar Envío y Despacho';
            case 'delivered': return 'Confirmar Entrega al Cliente';
            case 'paid': return 'Marcar como Pagado';
            case 'pending': return 'Regresar a Pendiente';
            case 'cancelled': return 'Cancelar Pedido';
            default: return 'Actualizar Estado del Pedido';
        }
    }

    getStatusTransitionDescription(targetStatus: OrderStatus | null): string {
        switch (targetStatus) {
            case 'processing':
                return 'El pedido avanzará a "En Proceso". El equipo de almacén iniciará el surtido físico (picking), verificación de medidas y empaque de las llantas.';
            case 'delivered':
                return 'Se confirmará que la paquetería entregó las llantas al cliente final. Se cierra el ciclo operativo del pedido.';
            case 'pending':
                return 'El pedido regresará al estado "Pendiente" a la espera de confirmación previa.';
            case 'cancelled':
                return 'El pedido será cancelado en el sistema.';
            case 'paid':
                return 'Se confirma la recepción y acreditación de los fondos del cliente.';
            default:
                return 'El estado del pedido será actualizado y registrado en la línea de tiempo de auditoría.';
        }
    }

    async executeConfirmedStatusTransition() {
        const order = this.order();
        const target = this.targetStatusToConfirm();
        if (!order || !order.id || !target || this.isUpdating()) return;

        this.isUpdating.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                target,
                this.statusConfirmNotes().trim() || `Estado cambiado a ${target} desde confirmación del operador`,
                undefined,
                this.currentActor
            );
            this.toast.success(`Estado del pedido actualizado a ${target.toUpperCase()}`);
            this.closeStatusConfirmation();
            this.loadOrder(order.id);
        } catch (error) {
            this.toast.error('Error al actualizar el estado del pedido');
        } finally {
            this.isUpdating.set(false);
        }
    }

    /** Mercado Pago information and refresh helpers */
    getMercadoPagoStatusLabel(status?: string): string {
        const s = (status || (this.order() as any)?.paymentStatus || '').toLowerCase();
        if (s === 'approved' || s === 'paid' || s === 'accredited') return 'Aprobado y Acreditado';
        if (s === 'pending_3ds') return 'Esperando Validación 3D-Secure';
        if (s === 'pending_link') return 'Esperando Pago vía Link';
        if (s === 'pending' || s === 'in_process' || s === 'pending_payment') return 'Pendiente de Acreditación (OXXO/SPEI)';
        if (s === 'rejected' || s === 'failed' || s === 'payment_failed') return 'Rechazado por Mercado Pago';
        if (s === 'refunded') return 'Reembolsado';
        if (s === 'cancelled') return 'Cancelado';
        return status ? status.toUpperCase() : 'Pendiente';
    }

    getPaymentMethodInfo(method?: string): { name: string; icon: string; detail?: string } {
        const m = (method || (this.order() as any)?.paymentMethod || '').toLowerCase();
        if (m.includes('visa')) return { name: 'Tarjeta Visa', icon: 'credit-card', detail: 'Crédito o Débito' };
        if (m.includes('master')) return { name: 'Tarjeta Mastercard', icon: 'credit-card', detail: 'Crédito o Débito' };
        if (m.includes('amex')) return { name: 'American Express', icon: 'credit-card', detail: 'Crédito' };
        if (m.includes('oxxo')) return { name: 'OXXO Pay (Efectivo)', icon: 'shopping-bag', detail: 'Pago en tienda de conveniencia' };
        if (m.includes('spei') || m.includes('bank_transfer') || m.includes('transfer')) return { name: 'Transferencia SPEI', icon: 'send', detail: 'Depósito interbancario' };
        if (m.includes('link')) return { name: 'Link de Pago Mercado Pago', icon: 'link', detail: 'Checkout Pro / Link' };
        if (m.includes('account_money') || m.includes('wallet')) return { name: 'Dinero en Cuenta Mercado Pago', icon: 'wallet', detail: 'Saldo digital MP' };
        return { name: method ? method.toUpperCase() : 'Mercado Pago Checkout', icon: 'credit-card', detail: 'Pasarela digital' };
    }

    async refreshPaymentDetails() {
        const o = this.order();
        if (!o?.id) return;
        this.isRefreshingPayment.set(true);
        try {
            const verifyRes = await this.paymentLinkService.verifyOrderPayment(o.id);
            await this.loadOrder(o.id);
            if (verifyRes.approved) {
                this.toast.success(verifyRes.message || '¡Pago confirmado y acreditado en Mercado Pago!');
            } else {
                this.toast.info(verifyRes.message || 'Estado de pago verificado en Mercado Pago');
            }
        } catch {
            this.toast.error('No se pudo actualizar el estado de pago');
        } finally {
            this.isRefreshingPayment.set(false);
        }
    }

    async generateOrderPaymentLink() {
        const o = this.order();
        if (!o?.id || this.isGeneratingPaymentLink()) return;

        this.isGeneratingPaymentLink.set(true);
        this.paymentLinkService.generatePaymentLink({
            orderId: o.id,
            amount: o.total,
            description: `Pedido Eurollantas ${o.orderNumber}`,
            payerEmail: o.customer?.email || '',
            items: o.items || [],
            externalReference: o.id,
        }).subscribe({
            next: (res) => {
                this.isGeneratingPaymentLink.set(false);
                this.order.update(curr => curr ? ({
                    ...curr,
                    paymentMethod: 'mercadopago_link',
                    paymentStatus: 'pending_link',
                    paymentUrl: res.paymentUrl,
                    mpPreferenceId: res.preferenceId,
                } as any) : curr);
                this.toast.success('Link de Pago MercadoPago generado y guardado en el pedido');
            },
            error: (err) => {
                this.isGeneratingPaymentLink.set(false);
                this.toast.error(err?.message || 'Error al generar el Link de Pago');
            }
        });
    }

    async copyOrderPaymentLink() {
        const url = this.orderPaymentLinkUrl();
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
            this.toast.success('Link de Pago copiado al portapapeles');
        } catch {
            this.toast.error('No se pudo copiar el Link de Pago');
        }
    }

    sendOrderPaymentLinkWhatsApp() {
        const o = this.order();
        const url = this.orderPaymentLinkUrl();
        if (!o || !url) return;

        const rawPhone = o.customer?.phone ? o.customer.phone.replace(/[^0-9]/g, '') : '';
        const phoneWithCountry = rawPhone.length === 10 ? `52${rawPhone}` : rawPhone;
        const totalFormatted = Number(o.total || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

        const message = `Hola ${o.customer?.name || 'Estimado Cliente'}! 👋\nTe compartimos tu *Link de Pago de Eurollantas* (${o.orderNumber}) por un total de *${totalFormatted}*:\n\n👉 ${url}\n\nPuedes pagar de forma segura con Tarjeta de Crédito/Débito, Meses Sin Intereses, SPEI o Efectivo en MercadoPago.\n¡Muchas gracias por tu compra! 🚗💨`;

        const waUrl = phoneWithCountry
            ? `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(message)}`
            : `https://wa.me/?text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
    }

    async copyPaymentId(id?: string) {
        const payId = id || (this.order() as any)?.paymentId || (this.order() as any)?.mpOrderId || '';
        if (!payId) return;
        try {
            await navigator.clipboard.writeText(String(payId));
            this.toast.success('ID de Mercado Pago copiado al portapapeles');
        } catch {
            this.toast.error('No se pudo copiar el ID');
        }
    }

    /** Tracking management helpers */
    openEditTracking() {
        const o = this.order();
        this.editTrackingCarrier.set(o?.carrier || '');
        this.editTrackingNumber.set(o?.trackingNumber || '');
        this.editTrackingNotes.set('');
        this.showEditTracking.set(true);
    }

    closeEditTracking() {
        this.showEditTracking.set(false);
    }

    selectCarrier(carrier: string) {
        this.statusForm.patchValue({ carrier });
        this.editTrackingCarrier.set(carrier);
    }

    async copyTrackingNumber(trackingNumber?: string) {
        const trk = (trackingNumber || this.order()?.trackingNumber || '').trim();
        if (!trk) return;
        try {
            await navigator.clipboard.writeText(trk);
            this.toast.success('Número de guía copiado al portapapeles');
        } catch {
            this.toast.error('No se pudo copiar el número');
        }
    }

    getCarrierTrackingUrl(carrier?: string, trackingNumber?: string): string | null {
        const trk = (trackingNumber || this.order()?.trackingNumber || '').trim();
        if (!trk) return null;
        const c = (carrier || this.order()?.carrier || '').toLowerCase();
        const encoded = encodeURIComponent(trk);

        if (c.includes('dhl')) {
            return `https://www.dhl.com/mx-es/home/tracking/tracking-express.html?submit=1&tracking-id=${encoded}`;
        }
        if (c.includes('fedex')) {
            return `https://www.fedex.com/fedextrack/?trknbr=${encoded}`;
        }
        if (c.includes('estafeta')) {
            return `https://www.estafeta.com/Herramientas/Rastreo?wayBill=${encoded}`;
        }
        if (c.includes('paquetexpress')) {
            return `https://www.paquetexpress.com.mx/rastreo-de-envios?tracking=${encoded}`;
        }
        if (c.includes('redpack')) {
            return `https://www.redpack.com.mx/rastreo-de-envios/?guia=${encoded}`;
        }
        if (c.includes('castores')) {
            return `https://www.castores.com.mx/rastreo?talon=${encoded}`;
        }
        if (c.includes('99') || c.includes('minutos')) {
            return `https://tracking.99minutos.com/search?tracking_number=${encoded}`;
        }
        if (c.includes('skydropx')) {
            return `https://app.skydropx.com/tracking?tracking_number=${encoded}`;
        }
        return `https://www.google.com/search?q=${encodeURIComponent((carrier ? carrier + ' ' : '') + 'rastreo ' + trk)}`;
    }

    async saveTrackingOnly() {
        const order = this.order();
        if (!order || !order.id) return;

        const carrier = (this.editTrackingCarrier() || this.statusForm.value.carrier || '').trim();
        const trackingNumber = (this.editTrackingNumber() || this.statusForm.value.trackingNumber || '').trim();
        const notes = this.editTrackingNotes().trim();

        if (!carrier || !trackingNumber) {
            this.toast.error('Por favor ingresa la paquetería y el número de guía');
            return;
        }

        this.isSavingTracking.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                order.status,
                notes || `Información de rastreo actualizada: ${carrier} - ${trackingNumber}`,
                { carrier, trackingNumber },
                this.currentActor
            );
            this.toast.success('Información de rastreo guardada correctamente');
            this.showEditTracking.set(false);
            this.editTrackingNotes.set('');
            this.loadOrder(order.id);
        } catch (error) {
            this.toast.error('Error al guardar información de rastreo');
        } finally {
            this.isSavingTracking.set(false);
        }
    }

    async confirmShipmentWithTracking() {
        const order = this.order();
        if (!order || !order.id) return;

        const carrier = (this.statusForm.value.carrier || this.editTrackingCarrier() || '').trim();
        const trackingNumber = (this.statusForm.value.trackingNumber || this.editTrackingNumber() || '').trim();
        const notes = (this.statusForm.value.notes || this.editTrackingNotes() || '').trim();

        if (!carrier || !trackingNumber) {
            this.toast.error('Paquetería y número de guía son requeridos para enviar');
            return;
        }

        this.isUpdating.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                'shipped',
                notes || `Pedido enviado mediante ${carrier} (${trackingNumber})`,
                { carrier, trackingNumber },
                this.currentActor
            );
            this.toast.success('Pedido marcado como Enviado ✓');
            this.showShippingForm = false;
            this.statusForm.patchValue({ notes: '' });
            this.loadOrder(order.id);
        } catch (error) {
            this.toast.error('Error al actualizar estado a Enviado');
        } finally {
            this.isUpdating.set(false);
        }
    }

    async applyManualStatusChange() {
        const order = this.order();
        if (!order || !order.id) return;
        const targetStatus = this.manualSelectedStatus();
        const notes = this.manualStatusNotes().trim();
        const carrier = (this.statusForm.value.carrier || order.carrier || '').trim();
        const trackingNumber = (this.statusForm.value.trackingNumber || order.trackingNumber || '').trim();

        if (targetStatus === 'shipped' && (!carrier || !trackingNumber)) {
            this.toast.error('Paquetería y número de guía son requeridos para marcar como Enviado');
            return;
        }

        this.isUpdating.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                targetStatus,
                notes || `Estado actualizado manualmente a ${targetStatus}`,
                (carrier || trackingNumber) ? { carrier, trackingNumber } : undefined,
                this.currentActor
            );
            this.toast.success(`Estado actualizado a ${targetStatus}`);
            this.manualStatusNotes.set('');
            this.showManualStatusChange.set(false);
            this.loadOrder(order.id);
        } catch (error) {
            this.toast.error('Error al actualizar estado');
        } finally {
            this.isUpdating.set(false);
        }
    }

    /** Staff cancel a paid web order — sets refund_pending for manual MP refund review */
    async confirmStaffCancel() {
        const order = this.order();
        if (!order?.id) return;
        this.isCancellingOrder.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                'refund_pending',
                `Staff cancel — Motivo: ${this.staffCancelReason() || 'No especificado'}`,
                undefined,
                { ...this.currentActor, role: 'OPERATIONS' }
            );
            // Also stamp cancelledBy + cancelReason on the order doc
            const { getFirestore, doc, updateDoc, serverTimestamp } = await import('@angular/fire/firestore');
            const db = getFirestore();
            await updateDoc(doc(db, 'orders', order.id), {
                cancelledBy: 'staff',
                cancelledByUid: this.currentActor.uid,
                cancelReason: this.staffCancelReason() || 'No especificado',
                cancelledAt: serverTimestamp(),
            });
            this.toast.success('Orden marcada para reembolso. Página de aprobación lista.');
            this.showStaffCancelModal.set(false);
            this.staffCancelReason.set('');
            this.loadOrder(order.id);
        } catch (err: any) {
            this.toast.error(err?.message ?? 'Error al cancelar la orden');
        } finally {
            this.isCancellingOrder.set(false);
        }
    }

    // ── Refund Approval Actions ───────────────────────────────────────────────

    /** Staff approves the refund — calls the refundOrder Cloud Function */
    async approveRefund() {
        const order = this.order();
        if (!order?.id || !order.paymentId) {
            this.toast.error('No se puede procesar el reembolso: falta el ID de pago.');
            return;
        }
        this.isApprovingRefund.set(true);
        try {
            const { getFunctions, httpsCallable } = await import('@angular/fire/functions');
            const functions = getFunctions();
            const refundOrder = httpsCallable(functions, 'refundOrder');
            await refundOrder({ orderId: order.id, reason: 'Reembolso aprobado por staff' });
            this.toast.success('✅ Reembolso procesado correctamente');
            this.loadOrder(order.id);
        } catch (err: any) {
            console.error('Refund error:', err);
            this.toast.error(err?.message ?? 'Error al procesar el reembolso');
        } finally {
            this.isApprovingRefund.set(false);
        }
    }

    /** Staff rejects the refund — reverts order to paid */
    async rejectRefund() {
        const order = this.order();
        if (!order?.id) return;
        this.isRejectingRefund.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                'paid',
                'Reembolso rechazado por staff — orden restaurada a pagado',
                undefined,
                { ...this.currentActor, role: 'OPERATIONS' }
            );
            this.toast.success('Reembolso rechazado. La orden vuelve a estado Pagado.');
            this.loadOrder(order.id);
        } catch (err) {
            this.toast.error('Error al rechazar el reembolso');
        } finally {
            this.isRejectingRefund.set(false);
        }
    }

    // Check if a status has been completed (for progress timeline)
    isStatusCompleted(status: OrderStatus): boolean {
        const order = this.order();
        if (!order) return false;

        const current = order.status;
        if (status === 'pending') {
            return ['paid', 'processing', 'shipped', 'delivered'].includes(current);
        }
        if (status === 'processing') {
            return ['shipped', 'delivered'].includes(current);
        }
        if (status === 'shipped') {
            return current === 'delivered';
        }
        if (status === 'delivered') {
            return current === 'delivered';
        }
        return false;
    }

    isStatusActive(status: OrderStatus): boolean {
        const order = this.order();
        if (!order) return false;

        const current = order.status;
        if (status === 'pending') {
            return ['pending', 'pending_payment'].includes(current);
        }
        if (status === 'processing') {
            return current === 'processing' || current === 'paid';
        }
        if (status === 'shipped') {
            return current === 'shipped';
        }
        if (status === 'delivered') {
            return current === 'delivered';
        }
        return false;
    }

    getOrderStatusProgressPercentage(): number {
        const order = this.order();
        if (!order) return 0;
        switch (order.status) {
            case 'delivered':
                return 100;
            case 'shipped':
                return 66;
            case 'processing':
                return 33;
            case 'paid':
                return 18;
            case 'pending':
            case 'pending_payment':
                return 0;
            default:
                return 0;
        }
    }

    // Get the timestamp for a specific status from history
    getStatusDate(status: OrderStatus): Date | null {
        const order = this.order();
        if (!order || !order.history) return null;

        let entry = order.history.find(h => h.status === status);
        if (!entry && status === 'pending') {
            entry = order.history.find(h => h.status === 'paid' || h.status === 'pending_payment');
        }
        if (!entry || !entry.timestamp) return null;

        return entry.timestamp instanceof Date ? entry.timestamp : (entry.timestamp as any).toDate?.() || new Date(entry.timestamp as any);
    }




    // Print functionality
    printPackingSlip() {
        const order = this.order();
        if (!order) {
            this.toast.error('Order not found');
            return;
        }

        // MeLi Classic: use the official MercadoLibre shipping label if available/consultable
        if (order.sourceChannel === 'mercadolibre' && order.fulfillmentType !== 'platform' && this.canConsultMeliGuia()) {
            this.getMeliLabel();
            return;
        }

        // All other channels (or historical shipped/delivered MeLi orders without archived label): generate our own packing slip PDF
        try {
            const pdf = this.pdfService.generatePackingSlip(order);
            this.pdfService.printPdf(pdf);
            this.toast.success('Packing slip sent to printer');
        } catch (error) {
            console.error('Packing slip error:', error);
            this.toast.error('Failed to generate packing slip');
        }
    }

    // Embedded Shipping Label Modal State for Order Fulfillment
    activeLabelModal = signal<{
        orderNumber: string;
        shippingId: string;
        base64Src: string | null;
        blobUrl: string | null;
        safeBlobUrl: SafeResourceUrl | null;
        zplText: string | null;
        format: 'pdf' | 'zpl2';
        fromCache?: boolean;
    } | null>(null);
    isLoadingModalLabel = signal<boolean>(false);
    useNativePdfIframe = signal<boolean>(false);

    onPdfLoaded(event: any) {
        console.log('[OrderFulfillment PDF] Loaded successfully:', event);
    }

    onPdfLoadingFailed(error: any) {
        console.warn('[OrderFulfillment PDF] pdfLoadingFailed, switching to native iframe fallback:', error);
        this.useNativePdfIframe.set(true);
    }

    private createPdfBlobUrls(base64: string): { blobUrl: string; safeBlobUrl: SafeResourceUrl } {
        const bytes = atob(base64);
        const arr = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i++) {
            arr[i] = bytes.charCodeAt(i);
        }
        const blob = new Blob([arr], { type: 'application/pdf' });
        const blobUrl = URL.createObjectURL(blob);
        const safeBlobUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
        return { blobUrl, safeBlobUrl };
    }

    getMeliLabel() {
        this.downloadMeliLabel('pdf');
    }

    /** True when this is a MeLi Classic (merchant-fulfilled) order */
    isMeliClassic(): boolean {
        const o = this.order();
        return o?.sourceChannel === 'mercadolibre' && o?.fulfillmentType !== 'platform';
    }

    /** Indica si la orden de MeLi Classic ya cuenta con su guía respaldada en Firebase Storage */
    isMeliLabelCached(): boolean {
        const o = this.order() as any;
        return !!(o?.meliLabelCached || o?.labelAutoFetchedAt);
    }

    /**
     * Indica si la guía de Mercado Libre Classic está disponible para consulta/impresión:
     * - Siempre disponible si ya fue respaldada en Firebase Storage (meliLabelCached), incluso en pedidos enviados o entregados.
     * - Para pedidos anteriores sin respaldo en Storage, solo mientras el envío siga activo.
     */
    canConsultMeliGuia(): boolean {
        const o = this.order() as any;
        if (!o || o.sourceChannel !== 'mercadolibre' || o.fulfillmentType === 'platform') return false;
        const hasShippingId = !!(o.shippingId || o.meliShipmentId || o.shipmentId || o.shipping?.id);
        if (!hasShippingId) return false;
        if (o.meliLabelCached || o.labelAutoFetchedAt) return true;
        const s = (o.status || '').toLowerCase();
        const ms = (o.meliShipStatus || '').toLowerCase();
        const sub = (o.meliSubstatus || '').toLowerCase();
        if (s === 'shipped' || s === 'delivered' || s === 'cancelled') return false;
        if (ms === 'shipped' || ms === 'delivered' || ms === 'cancelled') return false;
        if (sub === 'picked_up' || sub === 'in_hub' || sub === 'out_for_delivery') return false;
        return true;
    }

    /** True when this is a MeLi Full (platform-fulfilled) order */
    isMeliFull(): boolean {
        const o = this.order();
        return o?.sourceChannel === 'mercadolibre' && o?.fulfillmentType === 'platform';
    }

    /** External MercadoLibre order URL */
    getMeliOrderUrl(): string {
        const o = this.order();
        return o?.externalOrderId ? `https://www.mercadolibre.com.mx/ventas/${o.externalOrderId}/detalle` : '';
    }

    /** MeLi tracking URL using shippingId */
    getMeliTrackingUrl(): string {
        const o = this.order();
        return o?.shippingId ? `https://www.mercadolibre.com.mx/envios/${o.shippingId}` : '';
    }

    // ── MeLi Classic Workflow Actions ─────────────────────────────────────────

    /** Step 1 — Staff takes ownership of this order (internal stamp, no MeLi API call) */
    async acknowledgeOrder() {
        const order = this.order();
        if (!order?.id) return;
        this.isAcknowledging.set(true);
        try {
            await this.meliSync.acknowledgeOrder(order.id, this.currentActor.displayName);
            this.toast.success('✅ Orden tomada — puedes descargar la guía ahora');
            this.loadOrder(order.id);
        } catch (err: any) {
            this.toast.error(err?.message ?? 'Error al confirmar la orden');
        } finally {
            this.isAcknowledging.set(false);
        }
    }

    selectedLabelFormat = signal<'pdf' | 'zpl2'>('pdf');

    /** Step 2 — Open & Download MeLi shipping label (PDF or ZPL2) in embedded Modal, then stamp labelDownloadedAt */
    async downloadMeliLabel(format: 'pdf' | 'zpl2' = this.selectedLabelFormat()) {
        const order = this.order();
        if (!order) return;
        const shippingId = (order as any)?.shippingId || (order as any)?.meliShipmentId || (order as any)?.shipmentId || (order as any)?.shipping?.id;
        if (!shippingId) {
            this.toast.error('No hay ID de envío disponible aún. Sincroniza la orden.');
            return;
        }

        const prev = this.activeLabelModal()?.blobUrl;
        if (prev) URL.revokeObjectURL(prev);
        this.useNativePdfIframe.set(false);
        const cachedInStorage = this.isMeliLabelCached();

        this.activeLabelModal.set({
            orderNumber: order.orderNumber,
            shippingId: String(shippingId),
            base64Src: null,
            blobUrl: null,
            safeBlobUrl: null,
            zplText: null,
            format,
            fromCache: cachedInStorage
        });
        this.isLoadingModalLabel.set(true);
        this.isDownloadingLabel.set(true);

        this.meliSync.getShippingLabel(String(shippingId), format).subscribe({
            next: async (result) => {
                let blobUrl: string | null = null;
                let safeBlobUrl: SafeResourceUrl | null = null;
                if (format === 'pdf' && result.pdfBase64) {
                    const urls = this.createPdfBlobUrls(result.pdfBase64);
                    blobUrl = urls.blobUrl;
                    safeBlobUrl = urls.safeBlobUrl;
                }

                const servedFromCache = result.fromCache ?? cachedInStorage;
                this.activeLabelModal.set({
                    orderNumber: order.orderNumber,
                    shippingId: String(shippingId),
                    base64Src: result.pdfBase64 || null,
                    blobUrl,
                    safeBlobUrl,
                    zplText: result.zplText || null,
                    format,
                    fromCache: servedFromCache
                });
                this.isLoadingModalLabel.set(false);

                try {
                    if (order.id && order.status !== 'delivered' && order.status !== 'shipped') {
                        await this.meliSync.stampLabelDownloaded(order.id, this.currentActor.uid);
                        this.loadOrder(order.id);
                    }
                    if (servedFromCache) {
                        this.toast.success(`⚡ Guía recuperada de caché interna (${format.toUpperCase()}) — lista para imprimir`);
                    } else {
                        this.toast.success(`📄 Guía generada en formato ${format.toUpperCase()} — lista para imprimir`);
                    }
                } catch { /* stamp failure is non-critical */ }
            },
            error: (err) => {
                this.isLoadingModalLabel.set(false);
                this.closeLabelModal();
                console.error('MeLi label error:', err);
                const msg = err?.message || '';
                const isAlreadyDelivered = order.status === 'delivered' || (order as any)?.meliShipStatus === 'delivered' || msg.includes('status is delivered');
                if (msg.includes('GUIA_BLOQUEADA_CFDI')) {
                    this.toast.error('⚠️ Guía bloqueada: Mercado Libre requiere cargar la factura CFDI primero.');
                } else if (isAlreadyDelivered) {
                    this.toast.warning('📦 Este pedido ya fue ENTREGADO anteriormente y Mercado Libre cerró la descarga de la guía (pedido previo al sistema de archivo automático).');
                    if (order.id) this.loadOrder(order.id);
                } else if (msg.includes('GUIA_YA_ENVIADA') || msg.includes('status is shipped')) {
                    this.toast.warning('🚚 Este pedido ya fue entregado al transportista en Mercado Libre. Estado actualizado automáticamente a ENVIADO.');
                    if (order.id) this.loadOrder(order.id);
                } else if (msg.includes('GUIA_EN_PREPARACION') || msg.includes('status is handling') || msg.includes('status is pending')) {
                    this.toast.warning('⏳ Mercado Libre aún está generando o liberando la guía para este envío (En preparación).');
                } else {
                    this.toast.error('Error al descargar la guía de MercadoLibre: ' + msg);
                }
            },
            complete: () => this.isDownloadingLabel.set(false)
        });
    }

    switchModalFormat(format: 'pdf' | 'zpl2') {
        this.selectedLabelFormat.set(format);
        this.downloadMeliLabel(format);
    }

    printModalPdf() {
        const current = this.activeLabelModal();
        if (!current?.blobUrl) return;
        try {
            const iframeEl = document.getElementById('fulfillment-meli-label-iframe') as HTMLIFrameElement | null;
            if (iframeEl?.contentWindow) {
                iframeEl.contentWindow.focus();
                iframeEl.contentWindow.print();
                this.toast.success('🖨 Diálogo de impresión enviado');
                return;
            }
        } catch (err) {
            console.warn('[Print] Direct iframe print fallback:', err);
        }
        const win = window.open(current.blobUrl, '_blank');
        if (win) win.onload = () => win.print();
    }

    openPdfInNewTab() {
        const current = this.activeLabelModal();
        if (!current?.blobUrl) return;
        window.open(current.blobUrl, '_blank');
    }

    getModalDownloadFilename(ext: 'pdf' | 'zpl' = 'pdf'): string {
        const current = this.activeLabelModal();
        const rawFolio = current?.orderNumber || this.order()?.orderNumber || current?.shippingId || 'guia';
        const folio = String(rawFolio).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        return `${folio}_guia.${ext}`;
    }

    downloadModalFile() {
        const current = this.activeLabelModal();
        if (!current) return;
        if (current.format === 'pdf' && current.blobUrl) {
            const filename = this.getModalDownloadFilename('pdf');
            const link = document.createElement('a');
            link.href = current.blobUrl;
            link.download = filename;
            link.click();
            this.toast.success(`📄 Guía descargada: ${filename}`);
        } else if (current.format === 'zpl2' && current.zplText) {
            const filename = this.getModalDownloadFilename('zpl');
            const blob = new Blob([current.zplText], { type: 'text/plain;charset=utf-8' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = filename;
            link.click();
            this.toast.success(`📄 Guía descargada: ${filename}`);
        }
    }

    async copyZplToClipboard() {
        const zpl = this.activeLabelModal()?.zplText;
        if (!zpl) return;
        try {
            await navigator.clipboard.writeText(zpl);
            this.toast.success('📋 Código ZPL2 copiado al portapapeles');
        } catch {
            this.toast.error('No se pudo copiar al portapapeles');
        }
    }

    closeLabelModal() {
        const prev = this.activeLabelModal()?.blobUrl;
        if (prev) URL.revokeObjectURL(prev);
        this.activeLabelModal.set(null);
        this.isLoadingModalLabel.set(false);
    }

    /** Step 4 — Staff confirms physical drop-off at MeLi carrier point */
    async confirmMeliDropOff() {
        const order = this.order();
        if (!order?.id) return;
        this.isConfirmingDropOff.set(true);
        try {
            await this.orderService.updateStatus(
                order.id,
                'shipped',
                'Entregado al punto de recolecta MercadoLibre',
                undefined,
                this.currentActor
            );
            // Stamp dropOffAt
            const { getFirestore, doc, updateDoc, serverTimestamp } = await import('@angular/fire/firestore');
            await updateDoc(doc(getFirestore(), 'orders', order.id), { dropOffAt: serverTimestamp() });
            this.toast.success('✅ Orden entregada al transportista — MeLi actualizará el seguimiento');
            this.loadOrder(order.id);
        } catch (err: any) {
            this.toast.error(err?.message ?? 'Error al confirmar entrega');
        } finally {
            this.isConfirmingDropOff.set(false);
        }
    }

    printInvoice() {
        const order = this.order();
        if (!order) {
            this.toast.error('Order not found');
            return;
        }

        try {
            const pdf = this.pdfService.generateInvoice(order);
            this.pdfService.printPdf(pdf);
            this.toast.success('Invoice sent to printer');
        } catch (error) {
            this.toast.error('Failed to generate invoice');
        }
    }

    // Navigation
    goBack() {
        this.router.navigate(['/operations/orders']);
    }

    // ── SkyDropX Methods ──────────────────────────────────────────────────────

    getRates() {
        const order = this.order();
        if (!order?.id) return;

        // Extract destination zip from the order's shipping address
        const zipTo: string | undefined = (order as any).shippingAddress?.zipCode;
        if (!zipTo) {
            this.toast.error('This order has no shipping address zip code. Cannot fetch rates.');
            return;
        }

        this.isLoadingRates.set(true);
        this.rates.set([]);
        this.selectedRateId.set(null);

        this.skydropx.getRates({
            zipTo,
            parcel: {
                weight: this.parcelWeight,
                height: this.parcelHeight,
                width: this.parcelWidth,
                length: this.parcelLength,
            }
        }).subscribe({
            next: (result) => {
                this.quotationId.set(result.quotationId);
                this.rates.set(result.rates);
                if (result.rates.length === 0) {
                    this.toast.error('No rates available for this destination. Check the shipping address.');
                } else {
                    this.selectedRateId.set(result.rates[0].rateId); // pre-select cheapest
                    this.toast.success(`${result.rates.length} shipping rates found`);
                }
                this.isLoadingRates.set(false);
            },
            error: (err) => {
                console.error('SkyDropX rates error', err);
                this.toast.error('Could not fetch rates. Check that the SkyDropX API key is configured.');
                this.isLoadingRates.set(false);
            }
        });
    }

    generateLabel() {
        const order = this.order();
        const rateId = this.selectedRateId();
        if (!order?.id || !rateId) return;

        this.isGeneratingLabel.set(true);

        this.skydropx.createLabel(order.id, rateId).subscribe({
            next: (result) => {
                this.toast.success(`Guía generada ✓ — Tracking: ${result.trackingNumber}`);
                this.isGeneratingLabel.set(false);
                this.showShippingPanel.set(false);
                this.loadOrder(order.id!); // reload to show updated status + tracking
            },
            error: (err) => {
                console.error('SkyDropX label error', err);
                this.toast.error('Label generation failed. See console for details.');
                this.isGeneratingLabel.set(false);
            }
        });
    }

    viewLiveTracking() {
        const order = this.order();
        if (!order?.trackingNumber) return;

        this.isLoadingTracking.set(true);
        this.skydropx.getTracking(order.trackingNumber).subscribe({
            next: (result) => {
                this.trackingResult.set(result);
                this.isLoadingTracking.set(false);
            },
            error: () => {
                this.toast.error('Could not load tracking information.');
                this.isLoadingTracking.set(false);
            }
        });
    }

    getCarrierColor(carrier: string): string {
        return this.skydropx.getCarrierColor(carrier);
    }

    // Utilities
    getStatusBadgeClass(status: OrderStatus): string {
        const classes: Record<OrderStatus, string> = {
            'pending':         'status-pending',
            'processing':      'status-processing',
            'shipped':         'status-shipped',
            'delivered':       'status-delivered',
            'cancelled':       'status-cancelled',
            'refunded':        'status-refunded',
            'returned':        'bg-red-900/30 text-red-400 border-red-800/50',
            'not_delivered':   'bg-rose-900/40 text-rose-300 border-rose-700/60',
            // Web checkout statuses
            'pending_payment': 'status-pending_payment',
            'paid':            'status-paid',
            'payment_failed':  'status-payment_failed',
            'refund_pending':  'status-refund_pending',
        };
        return classes[status] || '';
    }

    formatDate(date: any): string {
        if (!date) return '';
        const d = date.toDate ? date.toDate() : new Date(date);
        return d.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    formatShortDate(date: any): string {
        if (!date) return '';
        const d = date.toDate ? date.toDate() : new Date(date);
        return d.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(amount);
    }

    getProgressPercentage(): number {
        const order = this.order();
        if (!order || order.items.length === 0) return 0;
        return Math.round((this.pickedItems().size / order.items.length) * 100);
    }

    getChannelBadgeConfig(channel: string): { label: string, icon: string, class: string } {
        const configs: Record<string, { label: string, icon: string, class: string }> = {
            'WEB':          { label: 'WEB', icon: 'globe', class: 'channel-web' },
            'POS':          { label: 'POS', icon: 'credit-card', class: 'channel-pos' },
            'ON_BEHALF':    { label: 'PHONE', icon: 'phone', class: 'channel-on-behalf' },
            'AMAZON_MFN':   { label: 'AMZ', icon: 'package', class: 'channel-amazon' },
            'MELI_CLASSIC': { label: 'ML CLASSIC', icon: 'truck', class: 'channel-meli-classic' },
            'AMAZON_FBA':   { label: 'FBA', icon: 'box', class: 'channel-amazon' },
            'MELI_FULL':    { label: '⚡ FULL', icon: 'zap', class: 'channel-meli-full' }
        };
        return configs[channel] || { label: channel, icon: 'help-circle', class: 'channel-web' };
    }

    getFulfillmentLocation(): string {
        const order = this.order();
        if (!order) return 'MAIN';

        // Determine fulfillment location based on channel
        if (order.sourceChannel === 'amazon' && order.fulfillmentType === 'platform') return 'AMAZON_FBA';
        if (order.sourceChannel === 'mercadolibre' && order.fulfillmentType === 'platform') return 'MELI_FULL';
        return 'MAIN';
    }

    getLegacyChannel(order: Order): string {
        if (!order.sourceChannel) return 'WEB';
        if (order.sourceChannel === 'storefront') return 'WEB';
        if (order.sourceChannel === 'pos') return 'POS';
        if (order.sourceChannel === 'on_behalf') return 'ON_BEHALF';
        if (order.sourceChannel === 'amazon') return order.fulfillmentType === 'platform' ? 'AMAZON_FBA' : 'AMAZON_MFN';
        if (order.sourceChannel === 'mercadolibre') return order.fulfillmentType === 'platform' ? 'MELI_FULL' : 'MELI_CLASSIC';
        return 'WEB';
    }

    // Get company info for print
    getCompanyInfo() {
        return {
            name: 'Importadora Euro',
            address: 'Av. Salvador Nava No.704-1, Col. Nuevo Paseo',
            city: 'San Luis Potosí, S.L.P',
            phone: 'Tel: (444) 123-4567',
            email: 'contacto@importadoraeuro.com'
        };
    }

    /** Copy text to clipboard with a toast confirmation */
    copyToClipboard(text: string | undefined) {
        if (!text) return;
        navigator.clipboard.writeText(text).then(() => {
            this.toast.success('Copiado al portapapeles');
        }).catch(() => {
            this.toast.error('No se pudo copiar');
        });
    }
}
