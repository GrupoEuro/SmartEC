import { Component, OnInit, inject, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { AccountService, AuthService } from '@lib/core';
import { OrderSummary } from '@lib/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'app-account-overview',
    standalone: true,
    imports: [
        CommonModule,
        RouterModule,
        MatButtonModule,
        MatIconModule,
        MatCardModule,
        MatListModule,
        TranslateModule
    ],
    templateUrl: './account-overview.component.html',
    styleUrls: ['./account-overview.component.css']
})
export class AccountOverviewComponent implements OnInit {
    accountService = inject(AccountService);
    authService = inject(AuthService);
    private cdr = inject(ChangeDetectorRef);

    recentOrders: OrderSummary[] = [];
    userName: string = 'Cliente';
    totalOrdersCount = 0;
    totalSpentAmount = 0;
    latestOrderSummary = 'Sin pedidos registrados';
    addressCount = 0;
    primaryCityState = 'México';
    userEmail = '';

    constructor() {
        effect(async () => {
            const p = this.authService.currentProfile();
            const u = this.authService.currentUser();
            const isImp = this.authService.isImpersonating;
            await this.loadDashboardData();
        }, { allowSignalWrites: true });
    }

    ngOnInit() {
        this.loadDashboardData();
    }

    async loadDashboardData() {
        try {
            let p = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();
            let u = this.authService.currentUser();

            if (p) {
                this.userName = p.displayName || (p as any).name || p.email || 'Cliente';
                this.userEmail = p.email || '';
            } else if (u) {
                this.userName = u.displayName || u.email || 'Cliente';
                this.userEmail = u.email || '';
            } else if (typeof window !== 'undefined' && sessionStorage.getItem('euro_god_mode_target_name')) {
                this.userName = sessionStorage.getItem('euro_god_mode_target_name') || 'Alberto Núñez Mora Moreno';
                this.userEmail = sessionStorage.getItem('euro_god_mode_target_email') || 'numma94@gmail.com';
            }

            const rawOrders = await this.accountService.getOrders();
            const parseDate = (d: any): number => {
                if (!d) return 0;
                if (d instanceof Date) return d.getTime();
                if (typeof d.toDate === 'function') return d.toDate().getTime();
                if (typeof d._seconds === 'number') return d._seconds * 1000;
                const parsed = new Date(d);
                return isNaN(parsed.getTime()) ? 0 : parsed.getTime();
            };

            const sorted = (rawOrders || []).sort((a, b) => parseDate(b.date) - parseDate(a.date));
            this.recentOrders = sorted.slice(0, 3);
            this.totalOrdersCount = sorted.length;

            this.totalSpentAmount = sorted
                .filter(o => {
                    const s = (o.status || '').toLowerCase();
                    return !s.includes('cancel') && !s.includes('fail');
                })
                .reduce((sum, o) => sum + (o.total || 0), 0);

            if (sorted.length > 0) {
                const latest = sorted[0];
                const label = this.getStatusLabel(latest.status);
                this.latestOrderSummary = `Último: ${latest.orderNumber || latest.id.substring(0, 8)} • ${label}`;
            } else {
                this.latestOrderSummary = 'Sin pedidos registrados';
            }

            try {
                const addresses = await this.accountService.getAddresses();
                this.addressCount = addresses?.length || 0;
                if (addresses && addresses.length > 0) {
                    const primary = addresses.find((a: any) => a.isDefault) || addresses[0];
                    this.primaryCityState = `${primary.city || 'Ciudad'}, ${primary.state || 'Estado'}`;
                } else {
                    this.primaryCityState = 'Sin dirección principal';
                }
            } catch (e) {
                this.primaryCityState = 'Gestionar ubicaciones';
            }
        } catch (error) {
            console.error('[AccountOverview] Error loading dashboard:', error);
        } finally {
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

    formatOrderNum(num?: string, id?: string): string {
        const val = (num || id || '').trim();
        if (!val) return '#ORD-000';
        if (val.startsWith('#')) return val;
        return '#' + val;
    }
}
