import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { UserProfile } from '../../../core/models/user.model';
import { Order } from '../../../core/models/order.model';
import { UserManagementService } from '../../../core/services/user-management.service';
import { OrderService } from '../../../core/services/order.service';
import { AppIconComponent } from '../app-icon/app-icon.component';

@Component({
    selector: 'app-customer-detail-panel',
    standalone: true,
    imports: [CommonModule, TranslateModule, AppIconComponent],
    templateUrl: './customer-detail-panel.component.html',
    styleUrls: ['./customer-detail-panel.component.css']
})
export class CustomerDetailPanelComponent implements OnInit, OnChanges {
    private userService = inject(UserManagementService);
    private orderService = inject(OrderService);
    private router = inject(Router);

    @Input() customerId: string = '';
    @Input() isOpen: boolean = false;
    @Output() closePanel = new EventEmitter<void>();
    @Output() viewFullDetails = new EventEmitter<string>();

    customer: UserProfile | null = null;
    recentOrders: Order[] = [];
    isLoading = true;
    error: string | null = null;

    ngOnInit() {
        if (this.customerId && this.isOpen) {
            this.loadCustomerData();
        }
    }

    ngOnChanges(changes: SimpleChanges) {
        if (this.customerId && this.isOpen && (changes['customerId'] || changes['isOpen'])) {
            this.loadCustomerData();
        }
    }

    loadCustomerData() {
        if (!this.customerId) return;
        this.isLoading = true;
        this.error = null;

        this.userService.getUserById(this.customerId).subscribe({
            next: (cust: UserProfile | undefined) => {
                if (!cust) {
                    this.customer = null;
                    this.isLoading = false;
                    return;
                }

                this.customer = cust;
                const email = (cust.email || '').toLowerCase().trim();
                const uid = cust.uid || this.customerId;

                // Load all orders matching email or UID
                this.orderService.getOrders().subscribe({
                    next: (allOrders: Order[]) => {
                        const matchedOrders = allOrders.filter((o: Order) => {
                            const oEmail = (o.customer?.email || '').toLowerCase().trim();
                            const matchesEmail = email && oEmail === email;
                            const matchesUid = uid && (
                                o.customer?.id === uid ||
                                (o as any).customerId === uid ||
                                (o as any).userId === uid ||
                                (o as any).customerUid === uid
                            );
                            return matchesEmail || matchesUid;
                        });

                        const parseMs = (v: any) => v?.toMillis ? v.toMillis() : (v?.seconds ? v.seconds * 1000 : new Date(v).getTime());
                        const sorted = [...matchedOrders].sort((a: Order, b: Order) => parseMs(b.createdAt) - parseMs(a.createdAt));

                        this.recentOrders = sorted.slice(0, 5);

                        // Compute valid orders stats
                        const validOrders = sorted.filter((o: Order) =>
                            !['payment_failed', 'pending_payment', 'cancelled'].includes(o.status as string)
                        );

                        const totalOrders = validOrders.length;
                        const totalSpend = validOrders.reduce((sum: number, o: Order) => sum + (o.total || 0), 0);
                        const averageOrderValue = totalOrders > 0 ? totalSpend / totalOrders : 0;

                        // Check phone fallback
                        let phone = cust.phone;
                        if (!phone) {
                            for (const o of matchedOrders) {
                                const orderPhone = o.customer?.phone || (o.shippingAddress as any)?.phone;
                                if (orderPhone) {
                                    phone = orderPhone;
                                    break;
                                }
                            }
                        }

                        this.customer = {
                            ...cust,
                            phone,
                            stats: {
                                totalOrders,
                                totalSpend,
                                averageOrderValue,
                                lastOrderDate: validOrders.length ? validOrders[0].createdAt : null,
                                pendingBalance: cust.stats?.pendingBalance || 0
                            }
                        };

                        this.isLoading = false;
                    },
                    error: (err: any) => {
                        console.error('[CustomerDetailPanel] Error loading orders:', err);
                        this.isLoading = false;
                    }
                });
            },
            error: (err: any) => {
                console.error('[CustomerDetailPanel] Error loading customer:', err);
                this.error = 'No se pudo cargar la información del cliente';
                this.isLoading = false;
            }
        });
    }

    close() {
        this.closePanel.emit();
    }

    viewFull() {
        this.viewFullDetails.emit(this.customerId);
        this.router.navigate(['/operations/customers', this.customerId]);
        this.close();
    }

    viewOrder(orderId: string) {
        this.router.navigate(['/operations/orders', orderId]);
        this.close();
    }

    getStatusBadgeClass(status: string): string {
        const classes: { [key: string]: string } = {
            'pending': 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
            'processing': 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
            'shipped': 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30',
            'delivered': 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
            'cancelled': 'bg-zinc-700/50 text-zinc-400 border border-zinc-600/30',
            'payment_failed': 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
        };
        return classes[status] || 'bg-zinc-800 text-zinc-300 border border-zinc-700';
    }

    formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(amount);
    }

    formatDate(timestamp: any): string {
        if (!timestamp) return '-';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return date.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }
}
