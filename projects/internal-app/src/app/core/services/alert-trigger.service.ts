import { Injectable, inject } from '@angular/core';
import { Firestore, collection, query, where, getDocs, limit } from '@angular/fire/firestore';
import { NotificationService } from './notification.service';
import { Product } from '../models/product.model';
import { Order } from '../models/order.model';

@Injectable({
    providedIn: 'root'
})
export class AlertTriggerService {
    private firestore = inject(Firestore);
    private notificationService = inject(NotificationService);

    /**
     * Run all system checks. 
     * Best called on Command Center initialization.
     */
    async runChecks() {
        await this.checkLowStock();
        await this.checkNewOrders();
        await this.checkHighValueOrders();
    }

    private async checkLowStock() {
        // 1. Find products with low stock (< 5)
        const productsRef = collection(this.firestore, 'products');
        const q = query(productsRef, where('stockQuantity', '<', 5), where('active', '==', true));

        const snapshot = await getDocs(q);
        const lowStockProducts = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Product));

        for (const product of lowStockProducts) {
            const exists = await this.checkForDuplicate('low_stock', product.id!);
            if (!exists) {
                const prodName = typeof product.name === 'object' ? (product.name.es || product.name.en) : product.name;
                await this.notificationService.createNotification({
                    type: 'warning',
                    title: 'Alerta de Stock Bajo',
                    message: `El producto "${prodName || product.sku}" tiene inventario bajo (${product.stockQuantity} unidades restantes).`,
                    link: `/admin/products/${product.id}/edit`,
                    metadata: { type: 'low_stock', relatedId: product.id }
                });
            }
        }
    }

    private async checkNewOrders() {
        // Find recent pending/paid orders
        const ordersRef = collection(this.firestore, 'orders');
        const q = query(
            ordersRef,
            where('status', 'in', ['pending', 'processing', 'paid']),
            limit(15)
        );

        const snapshot = await getDocs(q);
        const recentOrders = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));

        for (const order of recentOrders) {
            const exists = await this.checkForDuplicate('new_order', order.id!);
            if (!exists) {
                const ordNum = order.orderNumber || order.id?.substring(0, 8);
                const custName = order.customer?.name || (order as any).customerName || 'Cliente';
                const formattedTotal = Number(order.total || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
                await this.notificationService.createNotification({
                    type: 'info',
                    title: 'Nuevo Pedido',
                    message: `Pedido #${ordNum} de ${custName} (${formattedTotal}).`,
                    link: `/operations/orders`,
                    metadata: { type: 'new_order', relatedId: order.id }
                });
            }
        }
    }

    private async checkHighValueOrders() {
        // 1. Find recent high value orders (> $10,000)
        const ordersRef = collection(this.firestore, 'orders');
        const q = query(
            ordersRef,
            where('total', '>', 10000),
            where('status', 'in', ['pending', 'processing', 'paid']),
            limit(10)
        );

        const snapshot = await getDocs(q);
        const highValueOrders = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Order));

        for (const order of highValueOrders) {
            const exists = await this.checkForDuplicate('high_value_order', order.id!);
            if (!exists) {
                const ordNum = order.orderNumber || order.id?.substring(0, 8);
                const formattedTotal = Number(order.total || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
                await this.notificationService.createNotification({
                    type: 'success',
                    title: 'Pedido de Alto Valor',
                    message: `Nuevo pedido de alto valor #${ordNum} recibido (${formattedTotal}).`,
                    link: `/operations/orders`,
                    metadata: { type: 'high_value_order', relatedId: order.id }
                });
            }
        }
    }

    /**
     * Check if an active (unread) notification already exists for this entity
     */
    private async checkForDuplicate(type: string, relatedId: string): Promise<boolean> {
        const notifRef = collection(this.firestore, 'notifications');
        const q = query(
            notifRef,
            where('read', '==', false),
            where('metadata.type', '==', type),
            where('metadata.relatedId', '==', relatedId)
        );
        const snapshot = await getDocs(q);
        return !snapshot.empty;
    }
}
