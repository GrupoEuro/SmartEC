import { Component, inject, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { NgxExtendedPdfViewerModule, NgxExtendedPdfViewerService, pdfDefaultOptions } from 'ngx-extended-pdf-viewer';

// Configure pdfjs to find its assets at the correct same-origin path.
// angular.json copies ngx-extended-pdf-viewer assets to /assets/pdfjs/
// This must be set BEFORE the viewer component initializes.
pdfDefaultOptions.assetsFolder = 'assets/pdfjs';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { OrderService } from '../../../core/services/order.service';
import { GlobalOrderCacheService } from '../../../core/services/global-order-cache.service';
import { Order, OrderStatus } from '../../../core/models/order.model';
import { OrderAssignmentService } from '../../../core/services/order-assignment.service';
import { OrderAssignment } from '../../../core/models/order-assignment.model';
import { OrderPriorityService } from '../../../core/services/order-priority.service';
import { UserProfile } from '../../../core/models/user.model';
import { Subject, interval } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, takeUntil, startWith } from 'rxjs';
import { PaginationComponent, PaginationConfig } from '../../admin/shared/pagination/pagination.component';
import { AdminPageHeaderComponent } from '../../admin/shared/admin-page-header/admin-page-header.component';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { Firestore, collection, query, where, getDocs, doc, updateDoc, serverTimestamp, arrayUnion } from '@angular/fire/firestore';
import { PdfGenerationService } from '../../../core/services/pdf-generation.service';
import { MeliSyncService } from '../../../core/services/meli-sync.service';

import { TableDataSource } from '../../../core/utils/table-data-source';
import { HelpContextButtonComponent } from '../../../shared/components/help-context-button/help-context-button.component';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { DATE_RANGES, DateRange, MetricsAnalyticsService } from '../metrics/services/metrics-analytics.service';
import { MetricsTimeframeService } from '../metrics/services/metrics-timeframe.service';
import { Subscription } from 'rxjs';

type SortField = 'orderNumber' | 'date' | 'customer' | 'total';
type SortDirection = 'asc' | 'desc';

@Component({
    selector: 'app-order-queue',
    standalone: true,
    imports: [CommonModule, RouterModule, ReactiveFormsModule, FormsModule, TranslateModule, PaginationComponent, AdminPageHeaderComponent, HelpContextButtonComponent, AppIconComponent, NgxExtendedPdfViewerModule],
    templateUrl: './order-queue.component.html',
    styleUrls: ['./order-queue.component.css']
})
export class OrderQueueComponent implements OnInit, OnDestroy {
    private orderService = inject(OrderService);
    private globalOrderCache = inject(GlobalOrderCacheService);
    private assignmentService = inject(OrderAssignmentService);
    private priorityService = inject(OrderPriorityService);
    private authService = inject(AuthService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private fb = inject(FormBuilder);
    private confirmDialog = inject(ConfirmDialogService);
    private toast = inject(ToastService);
    private firestore = inject(Firestore);
    private pdfService = inject(PdfGenerationService);
    private meliSync = inject(MeliSyncService);
    private analyticsSvc = inject(MetricsAnalyticsService);
    private tf = inject(MetricsTimeframeService);
    private pdfViewerService = inject(NgxExtendedPdfViewerService);
    private sanitizer = inject(DomSanitizer);

    readonly dateRanges = DATE_RANGES;
    readonly selectedRange = this.tf.selected;

    orders = signal<Order[]>([]);

    // UI State
    isLoading = signal(true);
    selectedOrders = signal<Set<string>>(new Set());
    selectAll = false;
    isPrintingBulkLabels = signal(false);

    // Table Data Source
    dataSource = new TableDataSource<Order>([], 10);

    // Filter state
    statusFilter = signal<OrderStatus | 'all' | 'ghost' | 'paid' | 'refund_pending'>('all');
    searchControl = this.fb.control('');
    selectedPaymentStatus = '';
    selectedFulfillmentStatus = '';

    // New Phase 2B filters
    assignmentFilter = signal<'all' | 'assigned' | 'unassigned' | 'my-orders'>('all');
    priorityFilter = signal<'all' | 'standard' | 'express' | 'rush'>('all');
    slaFilter = signal<'all' | 'on-time' | 'approaching' | 'overdue'>('all');
    channelFilter = signal<'all' | 'WEB' | 'POS' | 'ON_BEHALF' | 'AMAZON_MFN' | 'MELI_CLASSIC' | 'AMAZON_FBA' | 'MELI_FULL'>('all');

    // Staff for bulk assignment
    availableStaff = signal<UserProfile[]>([]);
    bulkAssignTo = signal<string>('');

    // Pagination
    // Pagination (Delegated to dataSource)

    // Assignment state
    currentUserId = signal<string | null>(null);
    currentUserName = signal<string>('');
    orderAssignments = signal<Map<string, OrderAssignment>>(new Map());
    showMyOrdersOnly = signal(false);

    // ── Fulfillment Pipeline ──────────────────────────────────────────────────
    // Pipeline tab that sits ABOVE the order table
    // 'queue'   = normal operations order queue (existing table)
    // 'envios'  = Almacén view — ALL orders ready to pack & ship
    pipelineTab = signal<'queue' | 'envios'>('queue');

    /**
     * Returns true when a given order physically needs to be packed/shipped BY US.
     * Covers all channels. EXCLUDES platform-fulfilled (MeLi Full, Amazon FBA).
     *
     * MeLi Status Reference (from meli-shared.ts / meli-webhook.ts):
     *   meliShipStatus: 'pending' | 'handling' | 'ready_to_ship' | 'shipped' | 'delivered' | 'not_delivered' | 'cancelled'
     *   meliSubstatus:  'ready_to_print' | 'printed' | 'in_hub' | 'out_for_delivery' | 'returning_to_sender' | 'back_in_stock'
     *
     *   MeLi maps:
     *     handling / ready_to_ship  → internal 'processing' (WE still have the package)
     *     shipped (carrier picked up) → internal 'shipped' (carrier has it, NOT our problem)
     *     BUT: status='shipped' with meliShipStatus='ready_to_ship' = label printed, NOT dropped off yet
     */
    private getEnvioNeedsAction(o: Order): boolean {
        const meliShipStatus = (o as any).meliShipStatus as string | null;
        const payStatus = (o as any).paymentStatus as string;

        // ― Skip platform-fulfilled (MeLi Full / Amazon FBA) — carrier/warehouse handles these
        if (o.fulfillmentType === 'platform') return false;
        // ― Skip terminal statuses
        if (['delivered', 'cancelled', 'refunded', 'returned', 'not_delivered',
             'pending_payment', 'payment_failed'].includes(o.status)) return false;

        switch (o.sourceChannel) {
            // ―― MeLi Classic (merchant-fulfilled) ──────────────────────────────
            case 'mercadolibre':
                if (o.fulfillmentType !== 'merchant') return false;
                // status=processing → any meliShipStatus (pending | handling | ready_to_ship)
                if (o.status === 'processing' || o.status === 'pending') return true;
                // status=shipped BUT meliShipStatus=ready_to_ship|ready_for_pickup → label printed,
                // carrier has NOT picked it up yet — still in our hands
                if (o.status === 'shipped' &&
                    (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup')) return true;
                return false;

            // ―― Web / Storefront ───────────────────────────────────────────
            // Web checkout: paid → needs picking/packing/shipping
            //               processing → already moving, still needs physical shipment
            case 'storefront':
                return o.status === 'paid' || o.status === 'processing';

            // ―― On Behalf (phone / WhatsApp / walk-in / B2B) ───────────────────
            case 'on_behalf':
                // processing = confirmed & ready to pick/pack/ship
                if (o.status === 'processing') return true;
                // pending with payment confirmed = needs to be moved to processing but still actionable
                if (o.status === 'pending' && (payStatus === 'paid' || payStatus === 'approved')) return true;
                return false;

            // ―― Amazon MFN (merchant-fulfilled, WE ship) ─────────────────────
            case 'amazon':
                if (o.fulfillmentType !== 'merchant') return false;  // FBA = skip
                return o.status === 'processing' || o.status === 'pending';

            // ―― POS (walk-in, already delivered in-store) ──────────────────
            case 'pos':
                return false; // POS = handed to customer at counter, no shipping

            default:
                // Unknown channel: include if in actionable status
                return o.status === 'processing' || o.status === 'paid';
        }
    }

    /**
     * Groups an envio order by channel for section headers in the Envíos Pendientes view.
     * Returns a canonical group key.
     */
    getEnvioChannelGroup(o: Order): 'MELI_CLASSIC' | 'WEB' | 'ON_BEHALF' | 'AMAZON_MFN' | 'OTHER' {
        if (o.sourceChannel === 'mercadolibre' && o.fulfillmentType === 'merchant') return 'MELI_CLASSIC';
        if (o.sourceChannel === 'storefront') return 'WEB';
        if (o.sourceChannel === 'on_behalf') return 'ON_BEHALF';
        if (o.sourceChannel === 'amazon' && o.fulfillmentType === 'merchant') return 'AMAZON_MFN';
        return 'OTHER';
    }

    /**
     * All orders that physically need to be packed and shipped by our team.
     * Sorted: overdue first, then by nativeSla / createdAt.
     */
    pendingShipments = computed(() =>
        this.orders()
            .filter(o => !this.GHOST_STATUSES.includes(o.status) && this.getEnvioNeedsAction(o))
            .sort((a, b) => {
                // Overdue always floats to top
                if (a.isOverdue && !b.isOverdue) return -1;
                if (!a.isOverdue && b.isOverdue) return 1;
                // Then sort by SLA / createdAt
                const aDate = (a as any).nativeSla
                    ? new Date((a as any).nativeSla).getTime()
                    : this.getJsDate(a.createdAt).getTime();
                const bDate = (b as any).nativeSla
                    ? new Date((b as any).nativeSla).getTime()
                    : this.getJsDate(b.createdAt).getTime();
                return aDate - bDate;
            })
    );

    /** Per-channel breakdown counts for the summary bar in Envíos Pendientes. */
    channelGroupCounts = computed(() => {
        const all = this.pendingShipments();
        return {
            MELI_CLASSIC: all.filter(o => this.getEnvioChannelGroup(o) === 'MELI_CLASSIC').length,
            WEB:          all.filter(o => this.getEnvioChannelGroup(o) === 'WEB').length,
            ON_BEHALF:    all.filter(o => this.getEnvioChannelGroup(o) === 'ON_BEHALF').length,
            AMAZON_MFN:   all.filter(o => this.getEnvioChannelGroup(o) === 'AMAZON_MFN').length,
        };
    });

    /** Returns a human-readable label for the raw meliShipStatus field. */
    getMeliShipStatusLabel(meliShipStatus: string | null | undefined): string {
        const map: Record<string, string> = {
            'pending':          'Pendiente MeLi',
            'handling':         'En Preparación',
            'ready_to_ship':    'Guía Lista — Drop Off',
            'ready_for_pickup': 'Listo para Recolección',
            'shipped':          'Recogido por Carrier',
            'delivered':        'Entregado',
            'not_delivered':    'No Entregado',
            'cancelled':        'Cancelado MeLi',
        };
        return meliShipStatus ? (map[meliShipStatus] || meliShipStatus) : '—';
    }

    /** Tracks which orders are currently being confirmed (loading state) */
    isConfirmingDispatch = signal<Set<string>>(new Set());

    /** Mark a MeLi Classic order as shipped — called by Almacén after physical drop-off */
    async confirmDispatch(order: Order) {
        if (!order.id) return;

        // Set loading state
        const loading = new Set(this.isConfirmingDispatch());
        loading.add(order.id);
        this.isConfirmingDispatch.set(loading);

        try {
            const orderRef = doc(this.firestore, 'orders', order.id);
            await updateDoc(orderRef, {
                status: 'shipped',
                shippedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                history: arrayUnion({
                    status: 'shipped',
                    timestamp: new Date(),
                    note: 'Entregado en punto de envío — confirmado por almacén',
                    updatedBy: this.currentUserName() || 'Almacén',
                    action: 'status_change'
                })
            });
            this.toast.success(`✅ Orden ${order.orderNumber} marcada como enviada`);
        } catch (err: any) {
            console.error('[confirmDispatch] Error:', err);
            this.toast.error(`Error al confirmar envío: ${err.message || err}`);
        } finally {
            const done = new Set(this.isConfirmingDispatch());
            done.delete(order.id!);
            this.isConfirmingDispatch.set(done);
        }
    }

    isDispatchConfirming(orderId: string): boolean {
        return this.isConfirmingDispatch().has(orderId);
    }

    // Status tabs with counts
    statusTabs = signal([
        { id: 'all' as const,            label: 'OPERATIONS.ORDERS.STATUS.ALL',              icon: 'clipboard-list', count: 0 },
        { id: 'my-orders' as const,      label: 'OPERATIONS.ORDERS.MY_ORDERS',               icon: 'user',           count: 0 },
        { id: 'unassigned' as const,     label: 'OPERATIONS.ORDERS.UNASSIGNED',              icon: 'pin',            count: 0 }
    ]);


    /** Ghost statuses excluded from queue by default (abandoned checkouts & failed payments) */
    readonly GHOST_STATUSES: OrderStatus[] = ['pending_payment', 'payment_failed'];

    /** Toggle to surface ghost orders for debugging */
    showGhostOrders = signal(false);

    /** For new-order notifications — tracks last-known order set */
    private knownOrderIds = new Set<string>();
    private destroy$ = new Subject<void>();
    /** setInterval handle for 5s polling */
    private pollHandle?: ReturnType<typeof setInterval>;

    ngOnInit() {
        this.loadCurrentUser();
        this.loadOrders();
        this.setupSearch();
        this.loadAvailableStaff();
        this.handleQueryParams();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
        if (this.pollHandle) clearInterval(this.pollHandle);
    }

    private getJsDate(timestamp: any): Date {
        if (!timestamp) return new Date();
        return timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    }

    handleQueryParams() {
        this.route.queryParams.subscribe((params: any) => {
            if (params['status']) {
                const status = params['status'].toLowerCase();
                if (['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned', 'paid', 'refund_pending', 'not_delivered', 'all'].includes(status)) {
                    this.statusFilter.set(status as any);
                } else if (['my-orders', 'unassigned'].includes(status)) {
                    this.setFilter(status as any);
                }
            }
        });
    }


    loadCurrentUser() {
        this.authService.userProfile$.subscribe(user => {
            if (user) {
                this.currentUserId.set(user.uid);
                this.currentUserName.set(user.displayName || user.email || 'User');
            }
        });
    }

    async loadAvailableStaff() {
        try {
            const usersRef = collection(this.firestore, 'users');
            const q = query(
                usersRef,
                where('role', 'in', ['OPERATIONS', 'ADMIN', 'SUPER_ADMIN'])
            );

            const snapshot = await getDocs(q);
            const staff = snapshot.docs
                .map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile))
                .filter(user => user.isActive);

            this.availableStaff.set(staff);
        } catch (error) {
            console.error('Error loading staff:', error);
            this.toast.error('Error loading staff list');
        }
    }

    private ordersSub?: Subscription;

    selectRange(r: DateRange) {
        this.tf.set(r);
        this.loadOrders();
    }

    loadOrders() {
        this.isLoading.set(true);
        const range = this.tf.selected();
        const [startDate, endDate] = this.analyticsSvc.getDateRange(range.type);

        // Stop any existing poll before starting a new one
        if (this.ordersSub) this.ordersSub.unsubscribe();
        if (this.pollHandle) clearInterval(this.pollHandle);

        const fetchOnce = () => {
            this.globalOrderCache.get(startDate, endDate).subscribe({
                next: (orders) => {
                    // ── New-order toast notification ─────────────────────────
                    if (this.knownOrderIds.size > 0) {
                        const newly = orders.filter(
                            o => (o.status === 'paid' || o.status === 'pending') &&
                                 o.id && !this.knownOrderIds.has(o.id)
                        );
                        for (const o of newly) {
                            const ch = (o as any).sourceChannel ?? 'Web';
                            this.toast.success(
                                `🆕 Nueva orden — ${o.orderNumber ?? o.id} (${ch.toUpperCase()})`,
                                8000
                            );
                        }
                    }
                    this.knownOrderIds = new Set(orders.filter(o => !!o.id).map(o => o.id!));
                    // ────────────────────────────────────────────────────────

                    this.orders.set(orders);
                    this.calculateCounts();
                    this.dataSource.setData(orders);
                    this.applyFilters();
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error loading orders:', error);
                    this.toast.error('Error loading orders');
                    this.isLoading.set(false);
                }
            });
        };

        // Initial fetch
        fetchOnce();

        // Poll every 5s — invalidate the one-shot cache each cycle so we get fresh data.
        // Each poll re-reads only the orders in this date range (~100–200 docs max).
        this.pollHandle = setInterval(() => {
            this.globalOrderCache.invalidate();
            fetchOnce();
        }, 5_000);
    }

    setupSearch() {
        this.searchControl.valueChanges.pipe(
            debounceTime(300),
            distinctUntilChanged()
        ).subscribe(() => {
            this.applyFilters();
        });
    }

    setFilter(view: 'all' | 'my-orders' | 'unassigned') {
        // Handle special filters
        if (view === 'my-orders') {
            this.showMyOrdersOnly.set(true);
            this.assignmentFilter.set('my-orders');
        } else if (view === 'unassigned') {
            this.showMyOrdersOnly.set(false);
            this.assignmentFilter.set('unassigned');
        } else {
            this.showMyOrdersOnly.set(false);
            this.assignmentFilter.set('all');
        }
        this.applyFilters();
    }

    onFilterChange() {
        this.applyFilters();
    }

    onSortChange(field: string) {
        // Map string field to keyof Order manually if needed, or cast
        // For simplicity reusing TableDataSource's sorting
        this.dataSource.sort(field as keyof Order);
        // Note: Complex fields like 'customer.name' need custom sort logic in TableDataSource 
        // or we need to flattened the data structure.
        // For now, let's keep the simple refactor. 
        // Actually, TableDataSource default sort might not handle 'customer.name' correctly.
        // Let's customize the sort function if needed or rely on basic props.
    }

    applyFilters() {
        this.dataSource.refresh((order) => {
            const status = this.statusFilter();
            
            // Handle Ghost Orders via Status Dropdown
            if (status === 'ghost') {
                if (!this.GHOST_STATUSES.includes(order.status)) return false;
            } else {
                if (this.GHOST_STATUSES.includes(order.status)) return false;
                
                // Status filter
                if (status !== 'all' && order.status !== status) {
                    return false;
                }
            }

            // Search filter
            const searchTerm = this.searchControl.value?.toLowerCase() || '';
            if (searchTerm) {
                const matchesSearch =
                    (order.orderNumber || '').toLowerCase().includes(searchTerm) ||
                    ((order as any).orderId || '').toLowerCase().includes(searchTerm) ||
                    (order.id || '').toLowerCase().includes(searchTerm) ||
                    (order.customer?.name || '').toLowerCase().includes(searchTerm) ||
                    (order.customer?.email || '').toLowerCase().includes(searchTerm);
                if (!matchesSearch) return false;
            }

            // Assignment filter - handled by tabs via setFilter() method
            // When tab is clicked, it sets assignmentFilter appropriately
            const assignmentFilter = this.assignmentFilter();
            if (assignmentFilter !== 'all') {
                if (assignmentFilter === 'unassigned' && order.assignedTo) return false;
                if (assignmentFilter === 'my-orders' && order.assignedTo !== this.currentUserId()) return false;
            }

            // Priority filter
            const priorityFilter = this.priorityFilter();
            if (priorityFilter !== 'all' && order.priorityLevel !== priorityFilter) {
                return false;
            }

            // SLA filter
            const slaFilter = this.slaFilter();
            if (slaFilter !== 'all') {
                if (slaFilter === 'overdue' && !order.isOverdue) return false;
                if (slaFilter === 'on-time' && order.isOverdue) return false;
                // 'approaching' would need more complex logic with slaDeadline
            }

            // Channel filter
            const channelFilter = this.channelFilter();
            if (channelFilter !== 'all') {
                if (this.getLegacyChannel(order) !== channelFilter) {
                    return false;
                }
            }

            return true;
        });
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

    // Deprecated methods replaced by TableDataSource logic
    // applyFilters, applySorting, applyPagination removed

    // Pagination methods
    onPageChange(page: number) {
        this.dataSource.setPage(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    onItemsPerPageChange(itemsPerPage: number) {
        this.dataSource.setItemsPerPage(itemsPerPage);
        // No manual refresh needed, wrapper handles it
    }

    // Bulk selection
    toggleSelectAll(event: Event) {
        const checked = (event.target as HTMLInputElement).checked;
        this.selectAll = checked;
        const selected = new Set<string>();

        if (checked) {
            this.dataSource.displayedData.forEach(order => {
                if (order.id) selected.add(order.id);
            });
        }

        this.selectedOrders.set(selected);
    }

    toggleSelect(orderId: string) {
        const selected = new Set(this.selectedOrders());
        if (selected.has(orderId)) {
            selected.delete(orderId);
        } else {
            selected.add(orderId);
        }
        this.selectedOrders.set(selected);
        this.selectAll = false;
    }

    isSelected(orderId: string): boolean {
        return this.selectedOrders().has(orderId);
    }

    get selectedCount(): number {
        return this.selectedOrders().size;
    }

    // Bulk actions
    async bulkPrint() {
        const selected = Array.from(this.selectedOrders());
        if (selected.length === 0) return;

        const selectedOrders = this.orders().filter(o => o.id && selected.includes(o.id));
        if (selectedOrders.length === 0) {
            this.toast.error('No se encontraron pedidos seleccionados');
            return;
        }

        // Check if any selected orders are MercadoLibre orders with a shippingId
        const selectedMeliOrders = selectedOrders.filter(o =>
            o.sourceChannel === 'mercadolibre' &&
            o.fulfillmentType !== 'platform' &&
            ((o as any).shippingId || (o as any).meliShipmentId || (o as any).shipmentId || (o as any).shipping?.id)
        );

        // If the selection consists of MercadoLibre Classic orders (or includes them), open the official MeLi Guía viewer!
        if (selectedMeliOrders.length > 0) {
            this.printBulkMeliLabels();
            return;
        }

        // If a single non-MeLi order is selected and already has a shippingLabelUrl (e.g. SkyDropX), open it directly
        if (selectedOrders.length === 1 && selectedOrders[0].shippingLabelUrl) {
            window.open(selectedOrders[0].shippingLabelUrl, '_blank');
            return;
        }

        const confirmed = await this.confirmDialog.confirm({
            title: `¿Imprimir hojas de empaque para ${selectedOrders.length} pedido(s)?`,
            message: 'Se abrirá el diálogo de impresión con las hojas de empaque seleccionadas.',
            confirmText: 'Imprimir',
            type: 'info'
        });

        if (!confirmed) return;

        try {
            const pdf = this.pdfService.generateBulkPackingSlips(selectedOrders);
            this.pdfService.printPdf(pdf);
            this.toast.success(`Imprimiendo ${selectedOrders.length} hoja(s) de empaque`);
        } catch (error) {
            console.error('Error printing packing slips:', error);
            this.toast.error('Error al generar las hojas de empaque');
        }
    }

    async bulkUpdateStatus(newStatus: OrderStatus) {
        const selected = Array.from(this.selectedOrders());
        if (selected.length === 0) return;

        const confirmed = await this.confirmDialog.confirm({
            title: `Update ${selected.length} orders to ${newStatus}?`,
            message: 'This action will update the status of all selected orders.',
            confirmText: 'Update',
            type: 'warning'
        });

        if (!confirmed) return;

        try {
            for (const id of selected) {
                await this.orderService.updateStatus(id, newStatus);
            }
            this.toast.success(`${selected.length} orders updated successfully`);
            this.selectedOrders.set(new Set());
            this.selectAll = false;
            this.loadOrders();
        } catch (error) {
            console.error('Error updating orders:', error);
            this.toast.error('Failed to update orders');
        }
    }

    // Bulk assignment
    async bulkAssign() {
        const selected = Array.from(this.selectedOrders());
        const staffId = this.bulkAssignTo();

        if (selected.length === 0 || !staffId) return;

        const staff = this.availableStaff().find(s => s.uid === staffId);
        if (!staff) return;

        const confirmed = await this.confirmDialog.confirm({
            title: `Assign ${selected.length} orders to ${staff.displayName || staff.email}?`,
            message: 'This will assign all selected orders to the chosen staff member.',
            confirmText: 'Assign',
            type: 'info'
        });

        if (!confirmed) return;

        try {
            const currentUser = this.currentUserId();
            const currentUserName = this.currentUserName();

            for (const orderId of selected) {
                await this.assignmentService.assignOrder(
                    orderId,
                    staffId,
                    staff.displayName || staff.email,
                    currentUser!,
                    currentUserName
                );

                // Update order with assignment info
                await this.orderService.updateOrder(orderId, {
                    assignedTo: staffId,
                    assignedToName: staff.displayName || staff.email
                });
            }

            this.toast.success(`${selected.length} orders assigned to ${staff.displayName || staff.email}`);
            this.selectedOrders.set(new Set());
            this.selectAll = false;
            this.bulkAssignTo.set('');
            this.loadOrders();
        } catch (error) {
            console.error('Error assigning orders:', error);
            this.toast.error('Failed to assign orders');
        }
    }

    // Export to CSV
    handleExport() {
        // Use dataSource.filteredData for export to respect current filters
        const filtered = this.dataSource.filteredData;

        // Use dataSource's sortData logic or just export filtered
        // Ideally we want to export sorted too
        // const sorted = this.dataSource.sortData(filtered); // private method access? 
        // We can just export filteredData as it's already sorted if we applied sort

        this.exportToCSV(filtered);
    }

    exportToCSV(orders: Order[]) {
        const escapeCSVField = (field: string): string => {
            const str = field?.toString() || '';
            if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const headers = ['Order Number', 'Channel', 'Date', 'Customer', 'Email', 'Total', 'Status'];
        const rows = orders.map(o => {
            const date = this.getJsDate(o.createdAt);
            return [
                escapeCSVField(o.orderNumber),
                escapeCSVField(this.getLegacyChannel(o)),
                escapeCSVField(date.toLocaleDateString('es-MX')),
                escapeCSVField(o.customer?.name || ''),
                escapeCSVField(o.customer?.email || ''),
                escapeCSVField(o.total.toString()),
                escapeCSVField(o.status)
            ];
        });

        const BOM = '\uFEFF';
        const csvContent = BOM + [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `orders_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        this.toast.success('Orders exported successfully');
    }

    // Quick actions
    createOrder() {
        this.router.navigate(['/operations/orders/new']);
    }

    viewOrder(orderId: string) {
        // Navigation handled by routerLink
    }

    // Modal state for embedded Shipping Label viewer
    activeLabelModal = signal<{
        orderNumber: string;
        orderNumbers?: string[];
        shippingId: string;
        shippingIds?: string[];
        base64Src: string | null;
        blobUrl: string | null;
        safeBlobUrl: SafeResourceUrl | null;
        zplText: string | null;
        format: 'pdf' | 'zpl2';
        fromCache?: boolean;
    } | null>(null);
    isLoadingModalLabel = signal<boolean>(false);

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

    // ── Activity Timeline (Historial de Eventos) ──────────────────────────────
    /** Which order card has its event history expanded */
    expandedOrderId = signal<string | null>(null);

    toggleOrderHistory(orderId: string) {
        this.expandedOrderId.update(current => current === orderId ? null : orderId);
    }

    /** Returns statusHistory sorted newest-first for display */
    getSortedHistory(order: any): any[] {
        const history: any[] = order?.statusHistory ?? [];
        return [...history].sort((a, b) => {
            const tsA = a.ts?.toMillis?.() ?? (a.ts instanceof Date ? a.ts.getTime() : 0);
            const tsB = b.ts?.toMillis?.() ?? (b.ts instanceof Date ? b.ts.getTime() : 0);
            return tsB - tsA; // newest first
        });
    }

    /** True if this event represents a label printed directly on the MeLi platform */
    isExternalPrintEvent(event: any): boolean {
        return event?.actor === 'meli_platform' &&
               event?.meliSubstatus === 'printed' &&
               (event?.note as string)?.includes('plataforma MeLi');
    }

    /** Maps an event to a Lucide icon name */
    getEventIcon(event: any): string {
        if (this.isExternalPrintEvent(event)) return 'alert-triangle';
        const topic: string = event?.topic ?? '';
        const source: string = event?.source ?? '';
        if (topic === 'label_download' || topic === 'label_print') return 'printer';
        if (topic === 'acknowledged') return 'user-check';
        if (topic === 'orders_v2') return 'shopping-bag';
        if (event?.meliShipStatus === 'delivered') return 'check-circle';
        if (event?.meliShipStatus === 'shipped') return 'truck';
        if (event?.meliShipStatus === 'not_delivered') return 'x-circle';
        if (source === 'meli_api_poll') return 'refresh-cw';
        return 'activity';
    }

    /** Returns a human-readable label for the event source badge */
    getEventSourceLabel(source: string, isExternal: boolean): string {
        if (isExternal) return '⚠ MeLi Platform';
        const map: Record<string, string> = {
            'meli_webhook':  'MeLi Webhook',
            'internal_app':  'App Interna',
            'meli_api_poll': 'Poll 15min',
            'manual':        'Manual',
        };
        return map[source] ?? source;
    }

    /** Formats a Firestore Timestamp or Date to a localized date/time string */
    formatEventTs(ts: any): string {
        if (!ts) return '—';
        const date: Date = ts?.toDate?.() ?? (ts instanceof Date ? ts : new Date(ts));
        if (isNaN(date.getTime())) return '—';
        return date.toLocaleString('es-MX', {
            day: '2-digit', month: 'short',
            hour: '2-digit', minute: '2-digit',
            hour12: true,
        });
    }

    // ── ZPL2 Preview (via Labelary API — ZPL → PNG) ───────────────────────────
    zplPreviewBase64 = signal<string | null>(null);
    isLoadingZplPreview = signal(false);
    zplPreviewError = signal<string | null>(null);

    /** Convert ZPL2 text to a PNG image via the meliRenderZplPreview Cloud Function
     *  (server-side Labelary proxy — avoids browser CSP/CORS restrictions entirely). */
    async renderZplPreview(zplText: string) {
        this.isLoadingZplPreview.set(true);
        this.zplPreviewBase64.set(null);
        this.zplPreviewError.set(null);
        try {
            const base64Png = await this.meliSync.renderZplPreview(zplText);
            this.zplPreviewBase64.set(base64Png);
        } catch (err: any) {
            console.warn('[ZPL Preview] Cloud Function error:', err?.message ?? err);
            this.zplPreviewError.set(err?.message ?? 'Error al renderizar vista previa');
        } finally {
            this.isLoadingZplPreview.set(false);
        }
    }


    // Debug info shown in the modal to diagnose PDF rendering issues
    pdfDebugInfo = signal<{
        b64Length: number;
        headerHex: string;
        headerAscii: string;
        isValidPdf: boolean;
        pdfEvent: string;
        pdfError: string;
        workerUrl: string;
        workerFetch: string;
    } | null>(null);

    useNativePdfIframe = signal<boolean>(false);

    onPdfLoaded(event: any) {
        console.log('[PDF Debug] pdfLoaded event:', event);
        this.pdfDebugInfo.update(d => d ? { ...d, pdfEvent: 'LOADED ✔ — PDF rendered successfully!' } : d);
    }

    onPdfLoadingFailed(error: any) {
        const msg = error?.message || error?.name || JSON.stringify(error) || 'Unknown error';
        console.error('[PDF Debug] pdfLoadingFailed, switching to native iframe fallback:', error);
        this.useNativePdfIframe.set(true);
        this.pdfDebugInfo.update(d => d ? { ...d, pdfEvent: 'FAILED ✘', pdfError: msg } : d);
    }


    /** Open MercadoLibre shipping label in embedded Modal dialog */
    openMeliLabelModal(order: Order, format: 'pdf' | 'zpl2' = 'pdf') {
        const shippingId = (order as any)?.shippingId || (order as any)?.meliShipmentId || (order as any)?.shipmentId || (order as any)?.shipping?.id;
        if (!shippingId) {
            this.toast.error('No hay ID de envío disponible para esta orden.');
            return;
        }

        // Revoke previous blobUrl if any
        const prev = this.activeLabelModal()?.blobUrl;
        if (prev) URL.revokeObjectURL(prev);
        this.useNativePdfIframe.set(false);

        const isCachedInStorage = !!((order as any)?.meliLabelCached || (order as any)?.labelAutoFetchedAt);

        // Show modal immediately with loading state
        this.activeLabelModal.set({
            orderNumber: order.orderNumber,
            orderNumbers: [order.orderNumber],
            shippingId: String(shippingId),
            shippingIds: [String(shippingId)],
            base64Src: null,
            blobUrl: null,
            safeBlobUrl: null,
            zplText: null,
            format: format,
            fromCache: isCachedInStorage
        });
        this.isLoadingModalLabel.set(true);

        this.meliSync.getShippingLabel(String(shippingId), format).subscribe({
            next: (res) => {
                let blobUrl: string | null = null;
                let safeBlobUrl: SafeResourceUrl | null = null;
                if (format === 'pdf' && res.pdfBase64) {
                    try {
                        const urls = this.createPdfBlobUrls(res.pdfBase64);
                        blobUrl = urls.blobUrl;
                        safeBlobUrl = urls.safeBlobUrl;
                    } catch (e) {
                        console.error('[openMeliLabelModal] Error creating blob URL:', e);
                    }
                }

                this.activeLabelModal.set({
                    orderNumber: order.orderNumber,
                    orderNumbers: [order.orderNumber],
                    shippingId: String(shippingId),
                    shippingIds: [String(shippingId)],
                    base64Src: res.pdfBase64 || null,
                    blobUrl,
                    safeBlobUrl,
                    zplText: res.zplText || null,
                    format: format,
                    fromCache: res.fromCache ?? isCachedInStorage
                });
                this.isLoadingModalLabel.set(false);

                if (format === 'zpl2' && res.zplText) {
                    this.renderZplPreview(res.zplText);
                }

                if (order.id && this.currentUserId()) {
                    this.meliSync.stampLabelDownloaded(order.id, this.currentUserId()!).catch(() => {});
                }
            },
            error: (err) => {
                this.isLoadingModalLabel.set(false);
                this.closeLabelModal();
                console.error('Single MeLi label error:', err);
                const msg = err?.message || '';
                const isAlreadyDelivered = order.status === 'delivered' || (order as any)?.meliShipStatus === 'delivered' || msg.includes('status is delivered');
                if (msg.includes('GUIA_BLOQUEADA_CFDI')) {
                    this.toast.error('⚠️ Guía bloqueada: Mercado Libre requiere cargar la factura CFDI primero.');
                } else if (isAlreadyDelivered) {
                    this.toast.warning('📦 Este pedido ya fue ENTREGADO anteriormente y Mercado Libre cerró la descarga de la guía (pedido previo al sistema de archivo automático).');
                    this.loadOrders();
                } else if (msg.includes('GUIA_YA_ENVIADA') || msg.includes('status is shipped')) {
                    this.toast.warning('🚚 Este pedido ya fue entregado al transportista en Mercado Libre. Estado actualizado automáticamente a ENVIADO.');
                    this.loadOrders();
                } else if (msg.includes('GUIA_EN_PREPARACION') || msg.includes('status is handling') || msg.includes('status is pending')) {
                    this.toast.warning('⏳ Mercado Libre aún está generando o liberando la guía para este envío (En preparación).');
                } else {
                    this.toast.error('Error al obtener la guía de Mercado Libre: ' + msg);
                }
            }
        });
    }

    openPdfInNewTab() {
        const current = this.activeLabelModal();
        if (!current) return;

        if (current.blobUrl) {
            const win = window.open(current.blobUrl, '_blank');
            if (!win) {
                this.toast.error('El navegador bloqueó la ventana emergente. Permite popups para este sitio.');
            }
            return;
        }

        if (!current.base64Src) return;
        const { blobUrl } = this.createPdfBlobUrls(current.base64Src);
        window.open(blobUrl, '_blank');
    }

    switchModalFormat(format: 'pdf' | 'zpl2') {
        const current = this.activeLabelModal();
        if (!current) return;

        if (format === 'zpl2') {
            this.zplPreviewBase64.set(null);
            this.zplPreviewError.set(null);
        }

        const shippingIds = current.shippingIds && current.shippingIds.length > 0
            ? current.shippingIds
            : [current.shippingId];

        this.activeLabelModal.update(m => m ? { ...m, format } : m);
        this.isLoadingModalLabel.set(true);

        this.meliSync.getShippingLabel(shippingIds, format).subscribe({
            next: (res) => {
                let blobUrl: string | null = null;
                let safeBlobUrl: SafeResourceUrl | null = null;
                if (format === 'pdf' && res.pdfBase64) {
                    try {
                        const urls = this.createPdfBlobUrls(res.pdfBase64);
                        blobUrl = urls.blobUrl;
                        safeBlobUrl = urls.safeBlobUrl;
                    } catch (e) {
                        console.error('[switchModalFormat] Error creating blob URL:', e);
                    }
                }

                this.activeLabelModal.set({
                    orderNumber: current.orderNumber,
                    orderNumbers: current.orderNumbers,
                    shippingId: current.shippingId,
                    shippingIds,
                    base64Src: res.pdfBase64 || null,
                    blobUrl,
                    safeBlobUrl,
                    zplText: res.zplText || null,
                    format,
                    fromCache: res.fromCache ?? current.fromCache,
                });
                this.isLoadingModalLabel.set(false);

                if (format === 'zpl2' && res.zplText) {
                    this.renderZplPreview(res.zplText);
                }
            },
            error: (err) => {
                this.isLoadingModalLabel.set(false);
                console.error('[switchModalFormat] label fetch error:', err);
                this.toast.error('Error al cambiar formato de guía');
            }
        });
    }

    /** Copy ZPL2 code to clipboard so it can be sent to a Zebra thermal printer */
    async copyZplToClipboard() {
        const zpl = this.activeLabelModal()?.zplText;
        if (!zpl) return;
        try {
            await navigator.clipboard.writeText(zpl);
            this.toast.success('📋 Código ZPL2 copiado al portapapeles');
        } catch (err) {
            console.error('[copyZpl] Clipboard error:', err);
            this.toast.error('No se pudo copiar al portapapeles. Verifica los permisos del navegador.');
        }
    }

    printModalPdf() {
        const current = this.activeLabelModal();
        if (!current?.base64Src && !current?.blobUrl) {
            this.toast.error('No hay documento PDF disponible para imprimir');
            return;
        }

        // First try printing directly from the embedded native PDF iframe
        try {
            const iframeEl = document.getElementById('meli-label-pdf-iframe') as HTMLIFrameElement | null;
            if (iframeEl?.contentWindow) {
                iframeEl.contentWindow.focus();
                iframeEl.contentWindow.print();
                this.toast.success('🖨 Diálogo de impresión enviado');
                return;
            }
        } catch (err) {
            console.warn('[Print] Direct iframe print fallback:', err);
        }

        // Fallback: open blobUrl in a new tab synchronously and print
        if (current.blobUrl) {
            const win = window.open(current.blobUrl, '_blank');
            if (win) {
                win.onload = () => win.print();
                return;
            }
        }

        try {
            this.pdfViewerService.print();
            this.toast.success('🖨 Diálogo de impresión enviado');
        } catch (e: any) {
            console.error('[Print] NgxExtendedPdfViewerService.print() failed:', e);
            this.toast.error('Error al imprimir. Usa el botón de impresión dentro del visor de PDF.');
        }
    }

    /** Builds the download filename prefixed with the sale folio (orderNumber) */
    getModalDownloadFilename(ext: 'pdf' | 'zpl' = 'pdf'): string {
        const current = this.activeLabelModal();
        if (!current) return `guia_embarque.${ext}`;

        const sanitize = (s: string) => String(s || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');

        if (current.orderNumbers && current.orderNumbers.length > 1) {
            const cleanFolios = current.orderNumbers.map(sanitize).filter(Boolean);
            if (cleanFolios.length <= 3) {
                return `${cleanFolios.join('_')}_guias.${ext}`;
            }
            return `${cleanFolios[0]}_y_${cleanFolios.length - 1}_mas_guias.${ext}`;
        }

        const folio = sanitize(current.orderNumbers?.[0] || current.orderNumber || current.shippingId);
        return `${folio}_guia.${ext}`;
    }

    downloadModalFile() {
        const current = this.activeLabelModal();
        if (!current) return;

        const base64 = current.base64Src;
        if (current.format === 'pdf' && base64) {
            const url = current.blobUrl || this.createPdfBlobUrls(base64).blobUrl;
            const filename = this.getModalDownloadFilename('pdf');
            const link = document.createElement('a');
            link.href = url;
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

    closeLabelModal() {
        const prev = this.activeLabelModal()?.blobUrl;
        if (prev) URL.revokeObjectURL(prev);
        this.useNativePdfIframe.set(false);
        this.activeLabelModal.set(null);
        this.isLoadingModalLabel.set(false);
    }

    getChannelBadgeConfig(channel: string): { label: string, icon: string, class: string } {
        const configs: Record<string, { label: string, icon: string, class: string }> = {
            'WEB':          { label: 'WEB', icon: 'globe', class: 'channel-web' },
            'POS':          { label: 'POS', icon: 'credit-card', class: 'channel-pos' },
            'ON_BEHALF':    { label: 'VENTA ASISTIDA', icon: 'phone', class: 'channel-on-behalf' },
            'AMAZON_MFN':   { label: 'AMAZON MFN', icon: 'package', class: 'channel-amazon' },
            'MELI_CLASSIC': { label: 'MELI CLASSIC', icon: 'truck', class: 'channel-meli-classic' },
            'AMAZON_FBA':   { label: 'AMAZON FBA', icon: 'box', class: 'channel-amazon' },
            'MELI_FULL':    { label: 'MELI FULL', icon: 'zap', class: 'channel-meli-full' }
        };
        return configs[channel] || { label: channel, icon: 'help-circle', class: 'channel-web' };
    }

    printPackingSlip(orderId: string) {
        const order = this.orders().find(o => o.id === orderId);
        if (!order) {
            this.toast.error('Order not found');
            return;
        }

        // If Mercado Libre merchant-fulfilled (Classic/Colecta), open official shipping label modal
        if (order.sourceChannel === 'mercadolibre' && order.fulfillmentType !== 'platform') {
            this.openMeliLabelModal(order, 'pdf');
            return;
        }

        try {
            const pdf = this.pdfService.generatePackingSlip(order);
            this.pdfService.printPdf(pdf);
            this.toast.success('Packing slip sent to printer');
        } catch (error) {
            console.error('Error printing packing slip:', error);
            this.toast.error('Failed to generate packing slip');
        }
    }

    calculateCounts() {
        const orders = this.orders();
        const currentUserId = this.currentUserId();

        const updatedTabs = this.statusTabs().map(tab => {
            let count = 0;

            switch (tab.id) {
                case 'all':
                    count = orders.length;
                    break;
                case 'my-orders':
                    count = orders.filter(o => o.assignedTo === currentUserId).length;
                    break;
                case 'unassigned':
                    count = orders.filter(o => !o.assignedTo).length;
                    break;
            }

            return { ...tab, count };
        });

        this.statusTabs.set(updatedTabs);
    }

    // ── Status Display Utilities ──────────────────────────────────────────────

    /**
     * Determina si el personal de almacén ya abrió o imprimió físicamente la etiqueta.
     * Si la guía fue precargada en automático por el servidor, el subestado 'printed' en MeLi
     * no significa que almacén ya la haya impreso, por lo que validamos labelDownloadedAt.
     */
    isMeliLabelHumanPrinted(order: any): boolean {
        if (!order) return false;
        if (order.labelDownloadedAt || order.labelPrintedExternallyAt) return true;
        // Si la guía fue precargada por el servidor, el cambio a printed no fue hecho por almacén
        if (order.meliLabelCached || order.labelAutoFetchedAt) return false;
        return order.meliSubstatus === 'printed';
    }

    /**
     * Indica si la guía de Mercado Libre Classic está disponible para consulta/impresión:
     * - Siempre disponible si ya fue respaldada en Firebase Storage (meliLabelCached), incluso en pedidos enviados o entregados.
     * - Para pedidos anteriores sin respaldo en Storage, solo mientras el envío siga activo (antes de entregado/enviado).
     */
    canConsultMeliGuia(order: any): boolean {
        if (!order || order.sourceChannel !== 'mercadolibre' || order.fulfillmentType === 'platform') return false;
        const hasShippingId = !!(order.shippingId || order.meliShipmentId || order.shipmentId || order.shipping?.id);
        if (!hasShippingId) return false;
        if (order.meliLabelCached || order.labelAutoFetchedAt) return true;
        const s = (order.status || '').toLowerCase();
        const ms = (order.meliShipStatus || '').toLowerCase();
        const sub = (order.meliSubstatus || '').toLowerCase();
        if (s === 'shipped' || s === 'delivered' || s === 'cancelled') return false;
        if (ms === 'shipped' || ms === 'delivered' || ms === 'cancelled') return false;
        if (sub === 'picked_up' || sub === 'in_hub' || sub === 'out_for_delivery') return false;
        return true;
    }

    getHumanFulfillmentStatus(
        status: string,
        meliShipStatus?: string | null,
        fulfillmentType?: string | null,
        meliSubstatus?: string | null,
        humanPrinted?: boolean
    ): string {
        if (!status) return 'Por Enviar';
        const s = status.toLowerCase();
        const isMeliFull = fulfillmentType === 'platform';

        if (s === 'delivered' || s === 'completed' || meliShipStatus === 'delivered') return 'Entregado';
        if (meliShipStatus === 'shipped' || meliSubstatus === 'picked_up' || meliSubstatus === 'in_hub') return 'En Ruta / Enviado';

        if (s === 'shipped' || s === 'processing') {
            if (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup') {
                if (isMeliFull) return 'Full — En Despacho';
                // If humanPrinted is explicitly passed (from getDisplayStatus), use it to avoid prefetch whiplash
                if (humanPrinted === false) return 'Imprimir Etiqueta';
                if (humanPrinted === true) return 'Listo para Recolección';
                // Fallback when called without order context
                if (meliSubstatus === 'ready_to_print') return 'Imprimir Etiqueta';
                return 'Listo para Recolección';
            }
            if (isMeliFull && meliShipStatus === 'handling') return 'Full — Preparando';
            if (s === 'shipped') return 'En Ruta / Enviado';
            return 'En Proceso';
        }

        if (s === 'in_transit') return 'En Ruta / Enviado';
        if (s === 'pending' || s === 'unfulfilled') return 'Por Enviar';
        if (s === 'not_delivered') return 'No Entregado';
        if (s === 'cancelled') return 'Cancelado';
        if (s === 'refunded') return 'Reembolsado';
        if (s === 'returned') return 'Devuelto';
        if (s === 'paid') return 'Pagado ✓';
        if (s === 'pending_payment') return 'Esperando Pago';
        if (s === 'payment_failed') return 'Pago Fallido';
        if (s === 'refund_pending') return 'Reembolso Pendiente';
        return status;
    }

    /** Convenience wrapper for template bindings — passes all fields including human-printed state. */
    getDisplayStatus(order: Order): string {
        return this.getHumanFulfillmentStatus(
            order.status,
            (order as any).meliShipStatus ?? null,
            order.fulfillmentType ?? null,
            (order as any).meliSubstatus ?? null,
            this.isMeliLabelHumanPrinted(order)
        );
    }

    /**
     * Returns the CSS badge class for the queue table status column.
     *
     * MeLi Classic ready_to_ship:
     *   - Not yet printed by warehouse staff → AMBER (action needed: print label first)
     *   - Printed by warehouse staff → SKY/TEAL (drop off at carrier)
     * MeLi Full ready_to_ship → INDIGO (informational, we do nothing)
     */
    getDisplayStatusClass(order: Order): string {
        const meliShipStatus = (order as any).meliShipStatus as string | null;
        const meliSubstatus = (order as any).meliSubstatus as string | null;
        const s = order.status;
        const isMeliFull = order.fulfillmentType === 'platform';

        if (meliShipStatus === 'delivered') return this.getStatusBadgeClass('delivered');
        if (meliShipStatus === 'shipped' || meliSubstatus === 'picked_up' || meliSubstatus === 'in_hub') {
            return this.getStatusBadgeClass('shipped');
        }

        if (meliShipStatus === 'ready_to_ship' || meliShipStatus === 'ready_for_pickup') {
            if (isMeliFull) return 'bg-indigo-900/30 text-indigo-300 border-indigo-700/50';
            if (!this.isMeliLabelHumanPrinted(order)) {
                return 'bg-amber-900/30 text-amber-300 border-amber-700/50';
            }
            return 'bg-sky-900/30 text-sky-300 border-sky-700/50';
        }
        return this.getStatusBadgeClass(s);
    }


    /**
     * Determines which visual state an Envíos Pendientes card is in:
     *  'overdue'     — past SLA deadline (show red)
     *  'label_ready' — label is printed by warehouse staff (show sky/teal → just drop it off)
     *  'needs_label' — still needs physical print / action (show amber)
     */
    getEnvioCardState(order: Order): 'needs_label' | 'label_ready' | 'overdue' {
        if (order.isOverdue) return 'overdue';

        if (order.sourceChannel === 'mercadolibre') {
            if (this.isMeliLabelHumanPrinted(order)) return 'label_ready';
            return 'needs_label';
        }

        // Web / On Behalf / Amazon MFN: if already has tracking number or shippingLabelUrl → ready
        if (order.trackingNumber || order.shippingLabelUrl) return 'label_ready';
        return 'needs_label';
    }

    getStatusBadgeClass(status: OrderStatus): string {
        const classes: Record<OrderStatus, string> = {
            pending:         'bg-yellow-900/30 text-yellow-400 border-yellow-800/50',
            processing:      'bg-blue-900/30 text-blue-400 border-blue-800/50',
            shipped:         'bg-purple-900/30 text-purple-400 border-purple-800/50',
            delivered:       'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
            cancelled:       'bg-red-900/30 text-red-400 border-red-800/50',
            refunded:        'bg-orange-900/30 text-orange-400 border-orange-800/50',
            returned:        'bg-red-900/30 text-red-400 border-red-800/50',
            not_delivered:   'bg-rose-900/40 text-rose-300 border-rose-700/60',
            // Web checkout statuses
            pending_payment: 'bg-yellow-900/30 text-yellow-400 border-yellow-800/50',
            paid:            'bg-emerald-900/30 text-emerald-400 border-emerald-800/50',
            payment_failed:  'bg-red-900/30 text-red-400 border-red-800/50',
            refund_pending:  'bg-amber-900/30 text-amber-400 border-amber-800/50',
        };
        return classes[status] || '';
    }

    /**
     * Returns a { label, cssClass } config for the MeLi Classic substatus micro-chip.
     * Distinguishes between:
     *  - Server-prefetched Guía waiting for human print ("⚡ Guía Lista · Por Imprimir")
     *  - Human-printed Guía ready for carrier ("✓ Etiqueta OK")
     */
    getMeliSubstatusBadge(order: any): { label: string; cssClass: string } | null {
        const sub: string | null = order?.meliSubstatus ?? null;
        const shipStatus: string | null = order?.meliShipStatus ?? null;

        // Only show for MeLi Classic orders (not Full)
        if (order?.sourceChannel !== 'mercadolibre' || order?.fulfillmentType === 'platform') return null;

        const isCached = !!(order?.meliLabelCached || order?.labelAutoFetchedAt);
        const humanPrinted = this.isMeliLabelHumanPrinted(order);

        if ((shipStatus === 'ready_to_ship' || shipStatus === 'ready_for_pickup') && sub !== 'picked_up' && sub !== 'in_hub') {
            if (humanPrinted) {
                return {
                    label: isCached ? '⚡ Etiqueta OK' : 'Etiqueta OK',
                    cssClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                };
            }
            if (isCached) {
                return {
                    label: '⚡ Guía Lista · Por Imprimir',
                    cssClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                };
            }
            return {
                label: 'Por Imprimir',
                cssClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            };
        }

        // shipped / in-transit / return phase
        const map: Record<string, { label: string; cssClass: string }> = {
            'picked_up':            { label: '🚚 Recolectado', cssClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
            'in_hub':               { label: 'En Hub MeLi',   cssClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
            'out_for_delivery':     { label: 'En Camino',     cssClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
            'returning_to_sender':  { label: '↩ Devolviendo', cssClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
            'back_in_stock':        { label: '↩ Devuelto',    cssClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
        };

        if (sub && map[sub]) return map[sub];

        if (shipStatus === 'handling') return { label: '⏳ Generando Guía', cssClass: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40' };
        if (shipStatus === 'not_delivered') return { label: 'No Entregado', cssClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };

        return null;
    }


    formatDate(date: any): string {
        if (!date) return '';
        const d = this.getJsDate(date);
        return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    /** Returns date + time parts separately for two-line display in the table. */
    formatDateTime(date: any): { date: string; time: string } {
        if (!date) return { date: '—', time: '' };
        const d = this.getJsDate(date);
        return {
            date: d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }),
            time: d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
        };
    }


    formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(amount);
    }

    clearFilters() {
        this.statusFilter.set('all');
        this.searchControl.setValue('');
        this.assignmentFilter.set('all');
        this.showMyOrdersOnly.set(false);
        this.priorityFilter.set('all');
        this.slaFilter.set('all');
        this.channelFilter.set('all');
        this.dataSource.pagination.currentPage = 1;
        this.applyFilters();
    }

    // Template Helpers
    get displayedOrders() {
        return this.dataSource.displayedData;
    }

    get paginationConfig() {
        return this.dataSource.pagination;
    }

    get sortField() {
        return this.dataSource.sortField;
    }

    get sortDirection() {
        return this.dataSource.sortDirection;
    }

    // Check if any filters are active
    hasActiveFilters(): boolean {
        return !!(
            this.searchControl.value ||
            this.statusFilter() !== 'all' ||
            this.priorityFilter() !== 'all' ||
            this.slaFilter() !== 'all' ||
            this.channelFilter() !== 'all' ||
            this.assignmentFilter() !== 'all'
        );
    }

    /** Bulk download PDF shipping labels for selected MercadoLibre orders */
    printBulkMeliLabels() {
        const selectedIds = Array.from(this.selectedOrders());
        const selectedMeliOrders = this.orders().filter(o => 
            selectedIds.includes(o.id!) && 
            o.sourceChannel === 'mercadolibre' && 
            ((o as any).shippingId || (o as any).meliShipmentId || (o as any).shipmentId || (o as any).shipping?.id)
        );

        if (selectedMeliOrders.length === 0) {
            this.toast.warning('No hay órdenes de Mercado Libre seleccionadas que tengan guía disponible.');
            return;
        }

        if (selectedMeliOrders.length === 1) {
            this.openMeliLabelModal(selectedMeliOrders[0], 'pdf');
            return;
        }

        const shippingIds = selectedMeliOrders.map(o => String((o as any).shippingId || (o as any).meliShipmentId || (o as any).shipmentId || (o as any).shipping?.id));
        const orderNumbers = selectedMeliOrders.map(o => String(o.orderNumber || o.id || ''));
        const labelTitle = `${selectedMeliOrders.length} Guías MeLi`;
        const shippingSummary = shippingIds.join(', ');

        const prev = this.activeLabelModal()?.blobUrl;
        if (prev) URL.revokeObjectURL(prev);
        this.useNativePdfIframe.set(false);

        this.activeLabelModal.set({
            orderNumber: labelTitle,
            orderNumbers,
            shippingId: shippingSummary,
            shippingIds,
            base64Src: null,
            blobUrl: null,
            safeBlobUrl: null,
            zplText: null,
            format: 'pdf'
        });
        this.isLoadingModalLabel.set(true);
        this.isPrintingBulkLabels.set(true);

        this.meliSync.getShippingLabel(shippingIds, 'pdf').subscribe({
            next: (res) => {
                let blobUrl: string | null = null;
                let safeBlobUrl: SafeResourceUrl | null = null;
                if (res.pdfBase64) {
                    const urls = this.createPdfBlobUrls(res.pdfBase64);
                    blobUrl = urls.blobUrl;
                    safeBlobUrl = urls.safeBlobUrl;
                }
                this.activeLabelModal.set({
                    orderNumber: labelTitle,
                    orderNumbers,
                    shippingId: shippingSummary,
                    shippingIds,
                    base64Src: res.pdfBase64 || null,
                    blobUrl,
                    safeBlobUrl,
                    zplText: res.zplText || null,
                    format: 'pdf'
                });
                this.isLoadingModalLabel.set(false);
                this.toast.success(`📄 ${shippingIds.length} guías generadas listas para imprimir`);

                if (this.currentUserId()) {
                    for (const o of selectedMeliOrders) {
                        if (o.id) {
                            this.meliSync.stampLabelDownloaded(o.id, this.currentUserId()!).catch(() => {});
                        }
                    }
                }
            },
            error: (err) => {
                this.isLoadingModalLabel.set(false);
                this.closeLabelModal();
                console.error('Bulk MeLi label error:', err);
                const msg = err?.message || '';
                if (msg.includes('GUIA_BLOQUEADA_CFDI')) {
                    this.toast.error('⚠️ Alguna de las guías está bloqueada requiriendo factura CFDI previa en Mercado Libre.');
                } else if (msg.includes('GUIA_YA_ENVIADA') || msg.includes('status is shipped') || msg.includes('status is delivered')) {
                    this.toast.warning('🚚 Los pedidos seleccionados ya fueron entregados al transportista en Mercado Libre. Estado actualizado automáticamente a ENVIADO.');
                    this.loadOrders();
                } else if (msg.includes('GUIA_EN_PREPARACION')) {
                    this.toast.warning('⏳ Mercado Libre aún está generando o liberando la guía para estos envíos.');
                } else {
                    this.toast.error('Error al descargar lote de guías de MercadoLibre: ' + msg);
                }
            },
            complete: () => this.isPrintingBulkLabels.set(false)
        });
    }

}
