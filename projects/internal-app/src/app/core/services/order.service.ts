import { Injectable, inject, signal } from '@angular/core';
import {
    Firestore,
    collection,
    collectionData,
    doc,
    getDoc,
    addDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    getDocs,
    query,
    where,
    orderBy,
    limit,
    Timestamp,
    increment,
    DocumentReference
} from '@angular/fire/firestore';

import { Observable, map, from, tap } from 'rxjs';
import { Order, OrderStatus } from '../models/order.model';
import { StateRegistryService } from './state-registry.service';
import { InventoryLedgerService } from './inventory-ledger.service';
import { EmailCommunicationService } from './email-communication.service';

@Injectable({
    providedIn: 'root'
})
export class OrderService {
    private firestore = inject(Firestore);
    private stateRegistry = inject(StateRegistryService);
    private ledgerService = inject(InventoryLedgerService);
    private emailService = inject(EmailCommunicationService);

    // Inspector State
    private _ordersState = signal<Order[]>([]);

    constructor() {
        this.stateRegistry.register({
            name: 'OrderService',
            get: () => ({
                totalOrders: this._ordersState().length,
                lastUpdated: new Date(),
                orders: this._ordersState()
            })
        });
    }

    private get ordersCollection() {
        return collection(this.firestore, 'orders');
    }

    /**
     * Get all orders (ordered by date desc)
     */
    getOrders(): Observable<Order[]> {
        const q = query(this.ordersCollection, orderBy('createdAt', 'desc'));
        return collectionData(q, { idField: 'id' }).pipe(
            map((orders: any[]) => {
                console.log(`[OrderService] Fetched ${orders.length} orders from Firestore`);
                return orders.map(order => this.convertTimestamps(order));
            }),
            tap(orders => this._ordersState.set(orders))
        );
    }

    /**
     * Get orders by date range (optimized for dashboard — one-shot fetch, not real-time).
     * Using getDocs instead of collectionData prevents the SLA/stats functions from
     * re-running on every background order document write.
     */
    getOrdersByDateRange(startDate: Date, endDate: Date): Observable<Order[]> {
        const q = query(
            this.ordersCollection,
            where('createdAt', '>=', Timestamp.fromDate(startDate)),
            where('createdAt', '<=', Timestamp.fromDate(endDate)),
            orderBy('createdAt', 'desc')
        );
        return from(getDocs(q)).pipe(
            map((snapshot) => {
                const orders = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
                console.log(`[OrderService] Fetched ${orders.length} orders for date range ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`);
                return orders.map((order: any) => this.convertTimestamps(order));
            })
        );
    }

    /**
     * Real-time live stream of orders in a date range.
     * Uses collectionData so Firestore push updates are reflected automatically
     * when webhook-created orders land. Use this for the Operations Dashboard.
     * NOTE: produces one emission per Firestore write — the component must
     * debounce chart re-renders to avoid thrashing.
     */
    getOrdersByDateRangeLive(startDate: Date, endDate: Date): Observable<Order[]> {
        const q = query(
            this.ordersCollection,
            where('createdAt', '>=', Timestamp.fromDate(startDate)),
            where('createdAt', '<=', Timestamp.fromDate(endDate)),
            orderBy('createdAt', 'desc')
        );
        return collectionData(q, { idField: 'id' }).pipe(
            map((orders: any[]) => {
                console.log(`[OrderService] Live update: ${orders.length} orders`);
                return orders.map((order: any) => this.convertTimestamps(order));
            })
        );
    }

    /**
     * Get orders by status
     */
    getOrdersByStatus(status: OrderStatus): Observable<Order[]> {
        const q = query(
            this.ordersCollection,
            where('status', '==', status),
            orderBy('createdAt', 'desc')
        );
        return collectionData(q, { idField: 'id' }).pipe(
            map((orders: any[]) => orders.map(order => this.convertTimestamps(order)))
        );
    }

    /**
     * Get order by ID — real-time reactive observable
     */
    getOrderById(id: string): Observable<Order | undefined> {
        const q = query(this.ordersCollection, where('__name__', '==', id));
        return collectionData(q, { idField: 'id' }).pipe(
            map((orders: any[]) => {
                if (orders.length === 0) return undefined;
                return this.convertTimestamps(orders[0]);
            })
        );
    }

    /**
     * Get orders by customer ID
     */
    getOrdersByCustomer(customerId: string, limitCount?: number): Observable<Order[]> {
        // Query without orderBy to avoid composite index requirement
        const q = query(
            this.ordersCollection,
            where('customer.id', '==', customerId)
        );

        return collectionData(q, { idField: 'id' }).pipe(
            map((orders: any[]) => {
                // Convert timestamps first (this ensures all dates are Date objects)
                const convertedOrders = orders.map(order => this.convertTimestamps(order));

                // Sort by createdAt descending (newest first)
                // After convertTimestamps, createdAt is guaranteed to be a Date
                const sortedOrders = convertedOrders.sort((a, b) => {
                    const timeA = (a.createdAt as Date).getTime();
                    const timeB = (b.createdAt as Date).getTime();
                    return timeB - timeA;
                });

                // Apply limit after sorting if specified
                return limitCount ? sortedOrders.slice(0, limitCount) : sortedOrders;
            })
        );
    }

    /**
     * Create a new order with STOCK RESERVATION logic
     */
    async createOrder(order: Omit<Order, 'id'>): Promise<string> {
        // Track reserved items for rollback
        const reservedLog: { productId: string; quantity: number }[] = [];

        try {
            // 1. RESERVE STOCK FOR EACH ITEM
            for (const item of order.items) {
                // Fetch product to check for Kit
                const productRef = doc(this.firestore, `products/${item.productId}`);
                const productSnap = await getDocs(query(collection(this.firestore, 'products'), where('__name__', '==', item.productId))); // Cleaner way? 
                // Actually getDoc is better but I need to make sure I import it if not available or use getDocs with ID.
                // existing code uses getDocs for ID lookup sometimes. Let's use getDoc if imported, otherwise getDocs.
                // imports: getDocs, query, collection, where...

                if (productSnap.empty) throw new Error(`Product ${item.productId} not found`);
                const productData = productSnap.docs[0].data() as any; // Cast to Product

                if (productData.type === 'kit' && productData.kitComponents) {
                    // KIT LOGIC: Reserve Components
                    for (const component of productData.kitComponents) {
                        const neededQty = item.quantity * component.quantity;
                        await this.ledgerService.reserveStock(component.productId, neededQty, 'PENDING_ORDER', `Reservation for Kit ${productData.sku}`);
                        reservedLog.push({ productId: component.productId, quantity: neededQty });
                    }
                } else {
                    // SIMPLE PRODUCT LOGIC
                    await this.ledgerService.reserveStock(item.productId, item.quantity, 'PENDING_ORDER', `Reservation for Order`);
                    reservedLog.push({ productId: item.productId, quantity: item.quantity });
                }
            }

            // Helper to recursively strip undefined properties for Firestore
            const sanitizeForFirestore = (obj: any): any => {
                if (obj === null || obj === undefined) return null;
                if (typeof obj !== 'object') return obj;
                if (obj instanceof Date || obj instanceof Timestamp) return obj;
                if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);

                const clean: any = {};
                for (const key of Object.keys(obj)) {
                    const value = obj[key];
                    if (value !== undefined) {
                        clean[key] = sanitizeForFirestore(value);
                    }
                }
                return clean;
            };

            // 2. CREATE ORDER
            const rawOrderData = {
                ...order,
                createdAt: Timestamp.now(),
                updatedAt: Timestamp.now(),
                status: 'pending' as OrderStatus,
                history: [
                    {
                        status: 'pending' as OrderStatus,
                        timestamp: Timestamp.now(),
                        note: 'Order created'
                    }
                ]
            };

            const orderData = sanitizeForFirestore(rawOrderData);

            const docRef = await addDoc(this.ordersCollection, orderData);

            // 3. Rollup: persist this order into the monthly_stats aggregate (1 write, 0 reads)
            await this.updateMonthlyRollup(order, +1);

            // 4. Trigger Transactional Email Notification
            try {
                const isOnBehalf = (order as any).origin === 'on_behalf' || (order as any).createdOnBehalf || (order as any).source === 'counter';
                const trigger = isOnBehalf ? 'onbehalf_order_created' : 'web_order_created';
                this.emailService.triggerOrderNotification({
                    ...order,
                    id: docRef.id,
                    orderNumber: (order as any).orderNumber || docRef.id.slice(0, 8).toUpperCase()
                } as Order, trigger);
            } catch (emailErr) {
                console.error('[OrderService] Email notification dispatch failed silently:', emailErr);
            }

            // 5. Create notification for bell
            try {
                const notifRef = collection(this.firestore, 'notifications');
                const orderNum = (order as any).orderNumber || docRef.id.slice(0, 8).toUpperCase();
                const custName = order.customer?.name || (order as any).customerName || 'Cliente';
                const formattedTotal = Number(order.total || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
                await addDoc(notifRef, {
                    type: 'info',
                    title: (order as any).origin === 'on_behalf' ? 'Nuevo Pedido Asistido (B2B)' : 'Nuevo Pedido',
                    message: `Pedido #${orderNum} de ${custName} (${formattedTotal})`,
                    link: `/operations/orders`,
                    read: false,
                    timestamp: Timestamp.now(),
                    createdBy: 'internal-app',
                    metadata: { type: 'new_order', relatedId: docRef.id }
                });
            } catch (notifErr) {
                console.warn('[OrderService] Could not write notification doc:', notifErr);
            }

            return docRef.id;


        } catch (error) {
            console.error('Error creating order (Rolling back reservations):', error);

            // ROLLBACK RESERVATIONS
            for (const reserved of reservedLog) {
                try {
                    await this.ledgerService.releaseStock(reserved.productId, reserved.quantity, 'ROLLBACK', 'Order Creation Failed');
                } catch (rollbackError) {
                    console.error('Critical: Failed to rollback reservation', rollbackError);
                }
            }
            throw error;
        }
    }

    /**
     * Update an order
     */
    async updateOrder(id: string, data: Partial<Order>): Promise<void> {
        try {
            const orderDoc = doc(this.firestore, `orders/${id}`);
            const updateData = {
                ...data,
                updatedAt: Timestamp.now()
            };
            await updateDoc(orderDoc, updateData);
        } catch (error) {
            console.error('Error updating order:', error);
            throw error;
        }
    }

    /**
     * Update order status
     * @param id        Firestore order document ID
     * @param status    New status
     * @param note      Optional human-readable note logged in timeline
     * @param updates   Optional carrier / trackingNumber fields
     * @param actor     Who is making this change — defaults to SYSTEM if omitted
     */
    async updateStatus(
        id: string,
        status: OrderStatus,
        note?: string,
        updates?: { carrier?: string, trackingNumber?: string },
        actor?: { uid: string; displayName: string; role: string }
    ): Promise<void> {
        try {
            const orderDoc = doc(this.firestore, `orders/${id}`);

            // First get the current order to append history
            const currentOrderSnap = await getDocs(query(this.ordersCollection, where('__name__', '==', id)));
            if (currentOrderSnap.empty) throw new Error('Order not found');

            const currentOrder = currentOrderSnap.docs[0].data() as Order;
            const history = currentOrder.history || [];
            const previousStatus = currentOrder.status;

            // INVENTORY LOGIC: Handle Stock Deduction/Restock
            if (previousStatus !== status) {
                // 1. SHIPMENT (Deduct Stock)
                if (status === 'shipped' && previousStatus !== 'shipped') {
                    for (const item of currentOrder.items) {
                        try {
                            await this.ledgerService.logTransaction(
                                item.productId,
                                'SALE',
                                -item.quantity, // Negative for OUT
                                0, // Unit Cost (Ledger uses AvgCost)
                                id,
                                'ORDER',
                                `Order Shipped: ${id}`
                            );
                        } catch (err) {
                            console.error(`Failed to deduct stock for ${item.productId}:`, err);
                        }
                    }
                }
                // 2. RETURN/CANCELLATION (Restock if it was previously shipped or delivered)
                else if ((status === 'cancelled' || status === 'refunded' || status === 'returned') && (previousStatus === 'shipped' || previousStatus === 'delivered')) {
                    for (const item of currentOrder.items) {
                        try {
                            await this.ledgerService.logTransaction(
                                item.productId,
                                'RETURN_IN', // Restock
                                item.quantity, // Positive for IN
                                0, // Use current avg cost
                                id,
                                'RETURN',
                                `Order ${status}: ${id}`
                            );
                        } catch (err) {
                            console.error(`Failed to restock ${item.productId}:`, err);
                        }
                    }
                }
                // 3. CANCELLATION BEFORE SHIPMENT (Release Reserved Stock)
                else if ((status === 'cancelled' || status === 'refunded') && ['pending', 'pending_payment', 'paid', 'processing', 'refund_pending'].includes(previousStatus)) {
                    for (const item of currentOrder.items || []) {
                        try {
                            await this.ledgerService.releaseStock(
                                item.productId,
                                item.quantity,
                                id,
                                `Order ${status} (release reservation): ${id}`
                            );
                        } catch (err) {
                            console.warn(`Failed to release reserved stock for ${item.productId}:`, err);
                        }
                    }
                }
            }

            // Build the resolved actor — defaults to SYSTEM when called without user context
            const resolvedActor = actor ?? { uid: 'system', displayName: 'Sistema', role: 'SYSTEM' };

            const newHistoryItem = {
                status,
                timestamp:       Timestamp.now(),
                note:            note || `Status updated to ${status}`,
                // Legacy field (kept for backward compat)
                updatedBy:       resolvedActor.uid,
                // Structured actor (new — shown in timeline as "by [name]")
                updatedByActor:  resolvedActor,
                action:          'status_change' as const,
                ...(updates?.carrier        && { carrier:        updates.carrier }),
                ...(updates?.trackingNumber && { trackingNumber: updates.trackingNumber }),
            };

            const updateData: any = {
                status,
                updatedAt: Timestamp.now(),
                history: [...history, newHistoryItem]
            };

            // Add extra updates if provided (e.g. tracking info)
            if (updates) {
                if (updates.carrier)        updateData.carrier        = updates.carrier;
                if (updates.trackingNumber) updateData.trackingNumber = updates.trackingNumber;
            }

            await updateDoc(orderDoc, updateData);

            // Monthly rollup: adjust revenue when order enters or leaves a cancelled/refunded state.
            const VOID_STATUSES: OrderStatus[] = ['cancelled', 'refunded', 'returned'];
            const wasVoid  = VOID_STATUSES.includes(previousStatus);
            const isVoid   = VOID_STATUSES.includes(status);
            if (!wasVoid && isVoid) {
                // Order is being cancelled/refunded → subtract its revenue from the rollup
                await this.updateMonthlyRollup(currentOrder, -1);
            } else if (wasVoid && !isVoid) {
                // Order is being restored from cancelled → re-add revenue
                await this.updateMonthlyRollup(currentOrder, +1);
            }

        } catch (error) {

            console.error('Error updating order status:', error);
            throw error;
        }
    }

    /**
     * Remove a product (or reduce its quantity) from an existing order.
     * If removing the last remaining item in the order, automatically cancels the order
     * (or moves a paid web order to `refund_pending`) and releases reserved stock.
     */
    async removeOrderItem(
        id: string,
        productId: string,
        quantityToRemove?: number,
        reason?: string,
        actor?: { uid: string; displayName: string; role: string }
    ): Promise<{ cancelledOrder: boolean; newStatus?: OrderStatus }> {
        const orderDoc = doc(this.firestore, `orders/${id}`);
        const currentOrderSnap = await getDocs(query(this.ordersCollection, where('__name__', '==', id)));
        if (currentOrderSnap.empty) throw new Error('Order not found');

        const currentOrder = currentOrderSnap.docs[0].data() as Order;
        const items = [...(currentOrder.items || [])];
        const idx = items.findIndex(i => i.productId === productId);
        if (idx === -1) throw new Error('Artículo no encontrado en el pedido');

        const targetItem = items[idx];
        const qtyRemoved = quantityToRemove && quantityToRemove > 0
            ? Math.min(quantityToRemove, targetItem.quantity)
            : targetItem.quantity;
        const resolvedActor = actor ?? { uid: 'system', displayName: 'Sistema', role: 'SYSTEM' };
        const cleanReason = (reason || 'El cliente ya no requiere el artículo').trim();

        const isRemovingEntireLine = qtyRemoved >= targetItem.quantity;
        const isLastItemInOrder = isRemovingEntireLine && items.length === 1;

        // Case A: Removing the ONLY item in the order -> Cancel the order
        if (isLastItemInOrder) {
            const isPaid = ['approved', 'paid'].includes((currentOrder as any).paymentStatus ?? '');
            const isWebOrder = (currentOrder as any).sourceChannel === 'storefront';
            const targetCancelStatus: OrderStatus = (isPaid && isWebOrder) ? 'refund_pending' : 'cancelled';
            const cancelNote = `Último artículo eliminado (${qtyRemoved}x ${targetItem.productName} [${targetItem.sku}]) — Pedido cancelado. Motivo: ${cleanReason}`;

            await this.updateStatus(id, targetCancelStatus, cancelNote, undefined, resolvedActor);
            await updateDoc(orderDoc, {
                cancelledBy: 'staff',
                cancelledByUid: resolvedActor.uid,
                cancelReason: cleanReason,
                cancelledAt: Timestamp.now()
            });

            return { cancelledOrder: true, newStatus: targetCancelStatus };
        }

        // Case B: Order still has other items (or remaining quantity on this item)
        // 1. Release reserved stock for the removed quantity (if order hasn't been shipped yet)
        if (['pending', 'pending_payment', 'paid', 'processing'].includes(currentOrder.status)) {
            try {
                await this.ledgerService.releaseStock(
                    productId,
                    qtyRemoved,
                    id,
                    `Artículo eliminado del pedido #${currentOrder.orderNumber || id}: ${cleanReason}`
                );
            } catch (err) {
                console.warn(`Could not release reserved stock for ${productId}:`, err);
            }
        }

        // 2. Update items array
        if (isRemovingEntireLine) {
            items.splice(idx, 1);
        } else {
            const remainingQty = targetItem.quantity - qtyRemoved;
            items[idx] = {
                ...targetItem,
                quantity: remainingQty,
                subtotal: Number((targetItem.price * remainingQty).toFixed(2))
            };
        }

        // 3. Recalculate subtotal, tax, and total (preserving IVA-included vs additive tax mode)
        const oldSubtotal = currentOrder.subtotal || (currentOrder.items || []).reduce((s, i) => s + (i.subtotal || i.price * i.quantity), 0);
        const shippingCost = currentOrder.shippingCost || 0;
        const discount = currentOrder.discount || 0;
        const wasTaxIncluded = Math.abs((oldSubtotal + shippingCost - discount) - (currentOrder.total || 0)) < 1;

        const newSubtotal = Number(items.reduce((s, i) => s + (i.subtotal || i.price * i.quantity), 0).toFixed(2));
        const newTax = wasTaxIncluded
            ? Number((newSubtotal - (newSubtotal / 1.16)).toFixed(2))
            : Number((newSubtotal * 0.16).toFixed(2));
        const newTotal = wasTaxIncluded
            ? Number(Math.max(0, newSubtotal + shippingCost - discount).toFixed(2))
            : Number(Math.max(0, newSubtotal + newTax + shippingCost - discount).toFixed(2));

        const history = currentOrder.history || [];
        const newHistoryItem = {
            status: currentOrder.status,
            timestamp: Timestamp.now(),
            note: `Artículo eliminado: ${qtyRemoved}x ${targetItem.productName} (${targetItem.sku}) — Motivo: ${cleanReason}`,
            updatedBy: resolvedActor.uid,
            updatedByActor: resolvedActor,
            action: 'item_removed' as any
        };

        await updateDoc(orderDoc, {
            items,
            subtotal: newSubtotal,
            tax: newTax,
            total: newTotal,
            updatedAt: Timestamp.now(),
            history: [...history, newHistoryItem]
        });

        // 4. Adjust monthly_stats rollup for the removed revenue & pieces
        try {
            const revenueDelta = (currentOrder.total || 0) - newTotal;
            if (revenueDelta > 0) {
                const createdAt: any = (currentOrder as any).createdAt;
                const date: Date = createdAt instanceof Date ? createdAt : (createdAt?.toDate ? createdAt.toDate() : new Date());
                const yyyyMm = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                const channel = (currentOrder as any).sourceChannel ?? 'storefront';
                const rollupRef = doc(this.firestore, `monthly_stats/${yyyyMm}`);
                await setDoc(rollupRef, {
                    sales: increment(-revenueDelta),
                    pieces: increment(-qtyRemoved),
                    byChannel: { [channel]: increment(-revenueDelta) },
                    updatedAt: Timestamp.now()
                }, { merge: true });
            }
        } catch (err) {
            console.warn('[OrderService] monthly_stats partial item removal rollup failed:', err);
        }

        return { cancelledOrder: false, newStatus: currentOrder.status };
    }

    /**
     * Atomically update the monthly_stats/YYYY-MM rollup document.
     *
     * delta = +1  → add this order's contribution
     * delta = -1  → subtract (cancellation / refund)
     *
     * Uses setDoc({ merge: true }) + increment() so:
     *   • No reads required
     *   • Concurrent writes are safe (Firestore server-side increment)
     *   • Document is auto-created on first use
     */
    private async updateMonthlyRollup(order: Omit<Order, 'id'> | Order, delta: 1 | -1): Promise<void> {
        try {
            // Determine the month from order.createdAt (may be a Date, Timestamp, or null)
            const createdAt: any = (order as any).createdAt;
            let date: Date;
            if (createdAt instanceof Date)       date = createdAt;
            else if (createdAt?.toDate)          date = createdAt.toDate();
            else                                 date = new Date();

            const yyyyMm = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const channel = (order as any).sourceChannel ?? 'storefront';

            // Revenue only counts for non-void orders (the caller controls delta direction)
            const salesDelta = (order.total ?? 0) * delta;
            const piecesDelta = (order.items ?? []).reduce((s: number, i: any) => s + (i.quantity ?? 0), 0) * delta;

            const rollupRef = doc(this.firestore, `monthly_stats/${yyyyMm}`);
            await setDoc(rollupRef, {
                sales:   increment(salesDelta),
                orders:  increment(delta),       // +1 or -1 to total order count
                pieces:  increment(piecesDelta),
                byChannel: {
                    [channel]: increment(salesDelta),
                },
                updatedAt: Timestamp.now(),
            }, { merge: true });
        } catch (err) {
            // Non-critical — log but never throw; the order itself has already been written
            console.warn('[OrderService] monthly_stats rollup write failed (non-critical):', err);
        }
    }

    /**
     * Convert Firestore Timestamps to Date objects and build a unified,
     * merged timeline from both history[] (internal) and statusHistory[] (MeLi webhooks/polls).
     *
     * MercadoLibre is the source of truth for shipment status — any webhook event
     * is merged into the display timeline so the order detail always shows the
     * complete picture regardless of which system originated the change.
     */
    private convertTimestamps(order: any): Order {
        const createdAt = order.createdAt?.toDate ? order.createdAt.toDate() : (order.createdAt ? new Date(order.createdAt) : new Date());
        const updatedAt = order.updatedAt?.toDate ? order.updatedAt.toDate() : (order.updatedAt ? new Date(order.updatedAt) : createdAt);

        // ── 1. Convert internal history[] entries ──────────────────────────────
        let history: any[] = (order.history || []).map((h: any) => ({
            ...h,
            _source: 'internal',
            timestamp: h.timestamp?.toDate ? h.timestamp.toDate() : (h.timestamp ? new Date(h.timestamp) : new Date())
        }));

        // ── 2. Synthesize minimum history for legacy orders with no entries ─────
        if (history.length === 0) {
            history.push({
                status:    'pending',
                timestamp: createdAt,
                note:      'Placed on MercadoLibre',
                updatedBy: 'system',
                updatedByActor: { uid: 'system', displayName: 'Sistema', role: 'SYSTEM' },
                _source:   'internal',
            });
            const terminalStatuses = ['processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned'];
            if (terminalStatuses.includes(order.status) && order.status !== 'pending') {
                history.push({
                    status:    order.status,
                    timestamp: updatedAt,
                    note:      'Payment approved',
                    updatedBy: 'system',
                    updatedByActor: { uid: 'system', displayName: 'Sistema', role: 'SYSTEM' },
                    _source:   'internal',
                });
            }
        }

        // ── 3. Convert statusHistory[] (MeLi webhooks, polls, label downloads) ─
        const meliEvents: any[] = (order.statusHistory || []).map((ev: any) => {
            const ts = ev.ts?.toDate ? ev.ts.toDate() : (ev.ts ? new Date(ev.ts) : new Date());

            // Map MeLi event to an OrderHistory-compatible shape so the template
            // can render it without any changes.
            const meliStatusToOrderStatus: Record<string, string> = {
                'handling':       'processing',
                'ready_to_ship':  'processing',
                'shipped':        'shipped',
                'delivered':      'delivered',
                'not_delivered':  'not_delivered',
                'cancelled':      'cancelled',
            };

            const resolvedStatus =
                ev.internalStatus ||
                (ev.meliShipStatus ? meliStatusToOrderStatus[ev.meliShipStatus] : null) ||
                order.status;

            const sourceLabel: Record<string, string> = {
                'meli_webhook':  'MeLi Webhook',
                'internal_app':  'App Interna',
                'meli_api_poll': 'Poll automático (15min)',
            };

            const actorName = ev.actor === 'meli_platform'
                ? '⚠ MercadoLibre Platform'
                : (sourceLabel[ev.source] ?? ev.source ?? 'Sistema');

            return {
                status:    resolvedStatus,
                timestamp: ts,
                note:      ev.note ?? '',
                updatedBy: ev.actor ?? ev.source ?? 'system',
                updatedByActor: {
                    uid:         ev.actor ?? ev.source ?? 'system',
                    displayName: actorName,
                    role:        ev.actor === 'meli_platform' ? 'MELI_PLATFORM' : 'SYSTEM',
                },
                // Carry forward MeLi-specific fields for richer display
                meliShipStatus: ev.meliShipStatus,
                meliSubstatus:  ev.meliSubstatus,
                isExternalPrint: ev.actor === 'meli_platform' && ev.meliSubstatus === 'printed',
                trackingNumber: ev.trackingNumber,
                _source:        'meli',
            };
        });

        // ── 4. Merge + deduplicate + sort chronologically ─────────────────────
        // Deduplicate by rounding timestamps to the nearest 2s to avoid
        // near-simultaneous double-entries (webhook fires AND history[] written).
        const bucket = (date: Date) => Math.round(date.getTime() / 2000);
        const seen = new Set<string>();
        const merged: any[] = [];

        for (const entry of [...history, ...meliEvents]) {
            const key = `${entry.status ?? ''}-${bucket(entry.timestamp)}`;
            if (!seen.has(key)) {
                seen.add(key);
                merged.push(entry);
            }
        }

        merged.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        return {
            ...order,
            createdAt,
            updatedAt,
            history: merged,
        };
    }
}

