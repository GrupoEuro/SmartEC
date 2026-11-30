import { Component, OnInit, inject, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { AccountService, AuthService } from '@lib/core';
import { OrderSummary } from '@lib/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'app-order-history',
    standalone: true,
    imports: [
        CommonModule,
        RouterModule,
        MatButtonModule,
        MatIconModule,
        MatTableModule,
        MatProgressSpinnerModule,
        MatChipsModule,
        TranslateModule
    ],
    templateUrl: './order-history.component.html',
    styles: [`
        .order-history-container {
            padding: 32px 24px;
            max-width: 1100px;
            margin: 0 auto;
            color: #ffffff;
        }

        /* Header */
        .header {
            margin-bottom: 36px;
        }
        .header-title-row {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 8px;
        }
        .title-badge {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 6px 14px;
            background: rgba(0, 172, 216, 0.12);
            border: 1px solid rgba(0, 172, 216, 0.3);
            border-radius: 20px;
            color: #00acd8;
            font-size: 0.85rem;
            font-weight: 600;
            width: fit-content;
        }
        h1 {
            font-size: 2rem;
            font-weight: 700;
            margin: 0;
            color: #ffffff;
            letter-spacing: -0.5px;
        }
        .subtitle {
            color: #94a3b8;
            font-size: 1rem;
            margin: 0;
            line-height: 1.5;
        }

        /* Loading & Empty */
        .loading-state {
            display: flex;
            justify-content: center;
            padding: 64px 0;
        }
        .spinner-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 16px;
            color: #94a3b8;
        }
        .empty-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 64px 24px;
            background: rgba(255, 255, 255, 0.02);
            border: 1px dashed rgba(255, 255, 255, 0.12);
            border-radius: 20px;
            text-align: center;
            gap: 16px;
        }
        .empty-icon-wrapper {
            width: 96px;
            height: 96px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.04);
            display: flex;
            align-items: center;
            justify-content: center;
            color: #64748b;
        }
        .empty-state h3 {
            font-size: 1.25rem;
            font-weight: 600;
            margin: 0;
            color: #ffffff;
        }
        .empty-state p {
            color: #94a3b8;
            max-width: 420px;
            margin: 0;
        }
        .shop-btn {
            background: linear-gradient(135deg, #00acd8, #0088cc);
            color: #ffffff;
            padding: 12px 28px;
            border-radius: 30px;
            font-weight: 600;
            text-decoration: none;
            transition: all 0.25s ease;
            box-shadow: 0 4px 20px rgba(0, 172, 216, 0.3);
        }
        .shop-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 8px 28px rgba(0, 172, 216, 0.5);
        }

        /* Orders List & Cards */
        .orders-list {
            display: flex;
            flex-direction: column;
            gap: 20px;
        }
        .order-card {
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 18px;
            padding: 24px;
            transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
        }
        .order-card:hover {
            transform: translateY(-3px);
            border-color: rgba(0, 172, 216, 0.35);
            box-shadow: 0 12px 36px rgba(0, 172, 216, 0.15);
        }

        /* Order Header */
        .order-card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 16px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.06);
            margin-bottom: 20px;
            flex-wrap: wrap;
            gap: 12px;
        }
        .date-chip {
            display: flex;
            align-items: center;
            gap: 8px;
            color: #cbd5e1;
            font-size: 0.95rem;
            font-weight: 500;
        }
        .date-chip svg {
            color: #00acd8;
        }
        .order-number-pill {
            background: rgba(0, 172, 216, 0.1);
            color: #38bdf8;
            border: 1px solid rgba(0, 172, 216, 0.25);
            padding: 5px 14px;
            border-radius: 8px;
            font-family: monospace;
            font-size: 0.9rem;
            font-weight: 600;
            letter-spacing: 0.5px;
        }

        /* Order Body */
        .order-card-body {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            flex-wrap: wrap;
            gap: 20px;
        }
        .order-info-group {
            display: flex;
            align-items: center;
            gap: 32px;
            flex-wrap: wrap;
        }
        .items-preview {
            display: flex;
            align-items: center;
            gap: 8px;
            color: #94a3b8;
            font-size: 0.95rem;
            background: rgba(255, 255, 255, 0.03);
            padding: 8px 16px;
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .items-preview svg {
            color: #00acd8;
        }
        .order-total-block {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        .detail-label {
            font-size: 0.8rem;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #64748b;
            font-weight: 600;
        }
        .order-total {
            font-size: 1.4rem;
            font-weight: 700;
            color: #ffffff;
        }

        /* Status Badges */
        .status-badge {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 7px 16px;
            border-radius: 20px;
            font-size: 0.85rem;
            font-weight: 600;
            letter-spacing: 0.3px;
        }
        .status-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            display: inline-block;
        }
        .status-delivered, .status-completed {
            background: rgba(147, 213, 0, 0.12);
            color: #93d500;
            border: 1px solid rgba(147, 213, 0, 0.3);
        }
        .status-delivered .status-dot, .status-completed .status-dot {
            background: #93d500;
            box-shadow: 0 0 8px #93d500;
        }
        .status-cancelled, .status-failed {
            background: rgba(255, 68, 68, 0.12);
            color: #ff4444;
            border: 1px solid rgba(255, 68, 68, 0.3);
        }
        .status-cancelled .status-dot, .status-failed .status-dot {
            background: #ff4444;
            box-shadow: 0 0 8px #ff4444;
        }
        .status-processing, .status-pending {
            background: rgba(255, 215, 0, 0.12);
            color: #ffd700;
            border: 1px solid rgba(255, 215, 0, 0.3);
        }
        .status-processing .status-dot, .status-pending .status-dot {
            background: #ffd700;
            box-shadow: 0 0 8px #ffd700;
        }
        .status-shipped {
            background: rgba(0, 172, 216, 0.12);
            color: #00acd8;
            border: 1px solid rgba(0, 172, 216, 0.3);
        }
        .status-shipped .status-dot {
            background: #00acd8;
            box-shadow: 0 0 8px #00acd8;
        }

        /* Order Footer & Actions */
        .order-card-footer {
            display: flex;
            justify-content: flex-end;
            padding-top: 16px;
            border-top: 1px solid rgba(255, 255, 255, 0.05);
        }
        .view-details-btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: linear-gradient(135deg, rgba(0, 172, 216, 0.15), rgba(0, 136, 204, 0.25));
            border: 1px solid rgba(0, 172, 216, 0.35);
            color: #38bdf8;
            padding: 9px 20px;
            border-radius: 12px;
            font-size: 0.9rem;
            font-weight: 600;
            text-decoration: none;
            transition: all 0.25s ease;
        }
        .view-details-btn:hover {
            background: linear-gradient(135deg, rgba(0, 172, 216, 0.3), rgba(0, 136, 204, 0.45));
            border-color: #00acd8;
            color: #ffffff;
            transform: translateX(3px);
            box-shadow: 0 4px 16px rgba(0, 172, 216, 0.25);
        }
    `]
})
export class OrderHistoryComponent implements OnInit {
    accountService = inject(AccountService);
    authService = inject(AuthService);
    private cdr = inject(ChangeDetectorRef);

    orders: OrderSummary[] = [];
    loading = true;
    displayedColumns: string[] = ['orderNumber', 'date', 'status', 'total', 'actions'];

    constructor() {
        effect(async () => {
            const p = this.authService.currentProfile();
            const u = this.authService.currentUser();
            if (p || u || this.authService.isImpersonating) {
                await this.loadOrders();
            }
        }, { allowSignalWrites: true });
    }

    ngOnInit() {
        this.loadOrders();
    }

    async loadOrders() {
        this.loading = true;
        try {
            const rawOrders = await this.accountService.getOrders();
            console.log('[OrderHistory] Raw fetched orders:', rawOrders);

            const parseDate = (d: any): number => {
                if (!d) return 0;
                if (d instanceof Date) return d.getTime();
                if (typeof d.toDate === 'function') return d.toDate().getTime();
                if (typeof d._seconds === 'number') return d._seconds * 1000;
                const p = new Date(d);
                return isNaN(p.getTime()) ? 0 : p.getTime();
            };

            this.orders = (rawOrders || []).sort((a, b) => parseDate(b.date) - parseDate(a.date));
        } catch (error: any) {
            console.error('[OrderHistory] Error loading orders:', error);
        } finally {
            this.loading = false;
            this.cdr.markForCheck();
            this.cdr.detectChanges();
        }
    }

    parseDateVal(date: any): Date {
        if (!date) return new Date();
        if (date instanceof Date) return date;
        if (typeof date.toDate === 'function') return date.toDate();
        if (typeof date._seconds === 'number') return new Date(date._seconds * 1000);
        const p = new Date(date);
        return isNaN(p.getTime()) ? new Date() : p;
    }

    getStatusClass(status: string): string {
        const s = (status || '').toLowerCase();
        if (s.includes('deliv') || s.includes('complet')) return 'delivered';
        if (s.includes('cancel') || s.includes('fail')) return 'cancelled';
        if (s.includes('ship')) return 'shipped';
        return 'processing';
    }

    getStatusLabel(status: string): string {
        const s = (status || '').toLowerCase();
        if (s.includes('deliv') || s.includes('complet')) return 'Entregado';
        if (s.includes('cancel')) return 'Cancelado';
        if (s.includes('fail') || s.includes('payment_failed')) return 'Pago No Exitoso';
        if (s.includes('ship')) return 'Enviado';
        if (s.includes('paid')) return 'Pagado';
        if (s.includes('pending')) return 'Pendiente de Pago';
        return 'En Proceso';
    }
}
