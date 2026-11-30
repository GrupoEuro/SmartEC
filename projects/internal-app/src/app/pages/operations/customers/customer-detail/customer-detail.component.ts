import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule, FormControl, FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { map } from 'rxjs/operators';

import { UserProfile, CustomerNote } from '../../../../core/models/user.model';
import { Order } from '../../../../core/models/order.model';
import { UserManagementService } from '../../../../core/services/user-management.service';
import { OrderService } from '../../../../core/services/order.service';
import { AuthService } from '../../../../core/services/auth.service';
import { AdminPageHeaderComponent } from '../../../admin/shared/admin-page-header/admin-page-header.component';
import { PaginationComponent } from '../../../admin/shared/pagination/pagination.component';
import { TableDataSource } from '../../../../core/utils/table-data-source';
import { ToastService } from '../../../../core/services/toast.service';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';

type TabType = 'overview' | 'orders' | 'fiscal' | 'balance' | 'notes' | 'addresses';

@Component({
    selector: 'app-customer-detail',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule, TranslateModule, AdminPageHeaderComponent, PaginationComponent, AppIconComponent],
    templateUrl: './customer-detail.component.html',
    styleUrls: ['./customer-detail.component.css']
})
export class CustomerDetailComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private userService = inject(UserManagementService);
    private orderService = inject(OrderService);
    private authService = inject(AuthService);
    private toast = inject(ToastService);

    customerId = '';
    customer = signal<UserProfile | null>(null);
    isLoading = signal(true);
    error = signal<string | null>(null);

    // Current Staff (for authoring notes)
    currentStaff: { uid: string; name: string } | null = null;

    // Tabs
    activeTab = signal<TabType>('overview');

    // Orders tab
    ordersDataSource = new TableDataSource<Order>([], 10);

    // Notes tab
    notes = signal<CustomerNote[]>([]);
    isLoadingNotes = signal(false);
    newNoteText = signal('');

    // Fiscal Data State
    fiscalForm = signal<{
        rfc: string;
        legalName: string;
        fiscalRegime: string;
        fiscalZip: string;
        cfdiUse: string;
        email: string;
    }>({
        rfc: '',
        legalName: '',
        fiscalRegime: '601',
        fiscalZip: '',
        cfdiUse: 'G03',
        email: ''
    });

    isSavingFiscal = signal(false);
    isUploadingCsf = signal(false);

    taxRegimesList = [
        { code: '601', label: '601 - General de Ley Personas Morales' },
        { code: '603', label: '603 - Personas Morales con Fines no Lucrativos' },
        { code: '605', label: '605 - Sueldos y Salarios e Ingresos por Prestación de Servicios' },
        { code: '606', label: '606 - Arrendamiento' },
        { code: '612', label: '612 - Personas Físicas con Actividades Empresariales y Profesionales' },
        { code: '616', label: '616 - Sin obligaciones fiscales (Público en General / Sueldos)' },
        { code: '621', label: '621 - Incorporación Fiscal' },
        { code: '626', label: '626 - Régimen Simplificado de Confianza (RESICO)' }
    ];

    cfdiUseList = [
        { code: 'G01', label: 'G01 - Adquisición de mercancías' },
        { code: 'G03', label: 'G03 - Gastos en general' },
        { code: 'S01', label: 'S01 - Sin efectos fiscales' },
        { code: 'CP01', label: 'CP01 - Pagos' },
        { code: 'I01', label: 'I01 - Construcciones' },
        { code: 'I02', label: 'I02 - Mobiliario y equipo de oficina por inversiones' },
        { code: 'I04', label: 'I04 - Equipo de cómputo y accesorios' }
    ];

    openGodMode() {
        const uid = this.customerId;
        if (uid) {
            window.open(`http://localhost:4300/?godModeUid=${uid}`, '_blank');
        }
    }

    ngOnInit() {
        // Track current staff member for CRM notes
        this.authService.userProfile$.subscribe(p => {
            if (p) this.currentStaff = { uid: p.uid, name: p.displayName || p.email || 'Staff' };
        });

        this.customerId = this.route.snapshot.paramMap.get('id') || '';
        if (this.customerId) {
            this.loadCustomerData();
        } else {
            this.error.set('Customer ID not found');
            this.isLoading.set(false);
        }
    }

    loadCustomerData() {
        this.isLoading.set(true);
        this.error.set(null);

        // Load customer profile
        this.userService.getUserById(this.customerId).subscribe({
            next: (customer: UserProfile | undefined) => {
                if (customer) {
                    this.customer.set(customer);
                    this.initFiscalForm(customer);
                    this.loadOrders();
                } else {
                    this.error.set('Customer not found');
                    this.isLoading.set(false);
                }
            },
            error: () => {
                this.error.set('Failed to load customer data');
                this.isLoading.set(false);
            }
        });
    }

    initFiscalForm(cust: UserProfile) {
        const tax = cust.taxInfo || {} as any;
        this.fiscalForm.set({
            rfc: (tax.rfc || '').toUpperCase().trim(),
            legalName: tax.legalName || tax.nombre || cust.displayName || '',
            fiscalRegime: (tax.fiscalRegime || tax.regimenFiscal || '601').toString(),
            fiscalZip: (tax.fiscalZip || tax.codigoPostal || '').toString(),
            cfdiUse: (tax.cfdiUse || tax.usoCfdi || 'G03').toString(),
            email: tax.email || cust.email || ''
        });
    }

    updateFiscalField(field: 'rfc' | 'legalName' | 'fiscalRegime' | 'fiscalZip' | 'cfdiUse' | 'email', value: string) {
        this.fiscalForm.update(v => ({
            ...v,
            [field]: field === 'rfc' ? value.toUpperCase().trim() : value
        }));
    }

    saveCustomerFiscalData() {
        const f = this.fiscalForm();
        if (!f.rfc || !f.legalName || !f.fiscalZip) {
            this.toast.error('RFC, Nombre/Razón Social y Código Postal son obligatorios.');
            return;
        }

        this.isSavingFiscal.set(true);
        const currentCust = this.customer();
        const existingTax = currentCust?.taxInfo || {};

        const updatedTax = {
            ...existingTax,
            rfc: f.rfc,
            legalName: f.legalName,
            fiscalRegime: f.fiscalRegime,
            fiscalZip: f.fiscalZip,
            cfdiUse: f.cfdiUse,
            email: f.email,
            updatedAt: new Date()
        };

        this.userService.updateCustomerTaxInfo(this.customerId, updatedTax).subscribe({
            next: () => {
                this.toast.success('Datos fiscales guardados exitosamente.');
                this.isSavingFiscal.set(false);
                if (currentCust) {
                    this.customer.set({
                        ...currentCust,
                        taxInfo: updatedTax
                    });
                }
            },
            error: (err) => {
                console.error('Save fiscal error:', err);
                this.toast.error('Error guardando datos fiscales.');
                this.isSavingFiscal.set(false);
            }
        });
    }

    async onCsfFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        if (!input.files || input.files.length === 0) return;

        const file = input.files[0];
        if (file.type !== 'application/pdf') {
            this.toast.error('Solamente se permiten archivos PDF de la Constancia de Situación Fiscal (SAT).');
            return;
        }

        this.isUploadingCsf.set(true);
        try {
            const url = await this.userService.uploadCustomerCsfFile(this.customerId, file);
            this.toast.success('Constancia de Situación Fiscal (SAT) subida exitosamente.');
            const currentCust = this.customer();
            if (currentCust) {
                const updatedTax = {
                    ...(currentCust.taxInfo || { rfc: '', legalName: '', fiscalRegime: '601', fiscalZip: '', cfdiUse: 'G03' }),
                    csfUrl: url,
                    csfFileName: file.name,
                    csfUploadedAt: new Date()
                };
                this.customer.set({
                    ...currentCust,
                    taxInfo: updatedTax
                });
            }
        } catch (err: any) {
            console.error('CSF upload error:', err);
            this.toast.error(`Error subiendo Constancia SAT: ${err.message}`);
        } finally {
            this.isUploadingCsf.set(false);
        }
    }

    // Real orders array signal
    customerOrders = signal<Order[]>([]);

    // Valid completed orders (excluding payment_failed, pending_payment, cancelled)
    validOrders = computed(() => this.customerOrders().filter((o: Order) =>
        !['payment_failed', 'pending_payment', 'cancelled'].includes(o.status as string)
    ));

    totalOrdersCount = computed(() => this.validOrders().length);
    totalSpendAmount = computed(() => this.validOrders().reduce((sum: number, o: Order) => sum + (o.total || 0), 0));
    averageOrderVal  = computed(() => this.totalOrdersCount() > 0 ? this.totalSpendAmount() / this.totalOrdersCount() : 0);
    lastOrderDate    = computed(() => {
        const orders = this.validOrders();
        if (!orders.length) return null;
        const parseMs = (v: any) => v?.toMillis ? v.toMillis() : (v?.seconds ? v.seconds * 1000 : new Date(v).getTime());
        const sorted = [...orders].sort((a: Order, b: Order) => parseMs(b.createdAt) - parseMs(a.createdAt));
        return sorted[0].createdAt;
    });

    // Extract best shipping address (from customer profile or latest order)
    resolvedShippingAddress = computed(() => {
        const cust = this.customer();
        if (cust?.shippingAddress && (cust.shippingAddress.street || cust.shippingAddress.zipCode)) {
            return cust.shippingAddress;
        }
        // Fallback: check latest order's shipping address
        const orders = this.customerOrders();
        for (const o of orders) {
            if (o.shippingAddress && (o.shippingAddress.street || o.shippingAddress.zipCode)) {
                return {
                    street: o.shippingAddress.street || '',
                    exteriorNumber: (o.shippingAddress as any).exterior || (o.shippingAddress as any).exteriorNumber || '',
                    interiorNumber: (o.shippingAddress as any).interior || (o.shippingAddress as any).interiorNumber || '',
                    colonia: (o.shippingAddress as any).colonia || (o.shippingAddress as any).neighborhood || '',
                    city: o.shippingAddress.city || '',
                    state: o.shippingAddress.state || '',
                    zipCode: o.shippingAddress.zipCode || (o.shippingAddress as any).zip || '',
                    references: o.shippingAddress.references || ''
                };
            }
        }
        return null;
    });

    loadOrders() {
        const cust = this.customer();
        const email = (cust?.email || '').toLowerCase().trim();
        const uid = cust?.uid || this.customerId;

        this.orderService.getOrders().pipe(
            map((orders: Order[]) => orders.filter((o: Order) => {
                const oEmail = (o.customer?.email || '').toLowerCase().trim();
                const matchesEmail = email && oEmail === email;
                const matchesUid = uid && (
                    o.customer?.id === uid ||
                    (o as any).customerId === uid ||
                    (o as any).userId === uid ||
                    (o as any).customerUid === uid
                );
                return matchesEmail || matchesUid;
            }))
        ).subscribe({
            next: (orders: Order[]) => {
                const parseMs = (v: any) => v?.toMillis ? v.toMillis() : (v?.seconds ? v.seconds * 1000 : new Date(v).getTime());
                const sorted = [...orders].sort((a: Order, b: Order) => parseMs(b.createdAt) - parseMs(a.createdAt));
                this.customerOrders.set(sorted);
                this.ordersDataSource.setData(sorted);
                this.isLoading.set(false);
            },
            error: () => {
                this.toast.error('Error cargando órdenes del cliente');
                this.isLoading.set(false);
            }
        });
    }

    loadNotes() {
        this.isLoadingNotes.set(true);
        this.userService.getCustomerNotes(this.customerId).subscribe({
            next: (notes) => {
                this.notes.set(notes);
                this.isLoadingNotes.set(false);
            },
            error: (err) => {
                console.error("Firestore getCustomerNotes error:", err);
                this.toast.error('Failed to load customer notes');
                this.isLoadingNotes.set(false);
            }
        });
    }

    submitNote() {
        const text = this.newNoteText().trim();
        if (!text) return;
        if (!this.currentStaff) {
            this.toast.error('You must be logged in to add a note.');
            return;
        }

        this.userService.addCustomerNote(this.customerId, text, this.currentStaff.uid, this.currentStaff.name).subscribe({
            next: () => {
                this.toast.success('Note added to customer profile');
                this.newNoteText.set('');
                this.loadNotes(); // Reload timeline
            },
            error: () => this.toast.error('Failed to save note')
        });
    }

    setTab(tab: string) {
        this.activeTab.set(tab as TabType);
        // Lazy load notes when the tab is first opened
        if (tab === 'notes' && this.notes().length === 0) {
            this.loadNotes();
        }
    }

    goBack() {
        this.router.navigate(['/operations/customers']);
    }

    viewOrder(orderId: string) {
        this.router.navigate(['/operations/orders', orderId]);
    }

    createOnBehalfOrder() {
        this.router.navigate(['/operations/orders/new'], {
            queryParams: { customerId: this.customerId }
        });
    }

    getStatusBadgeClass(status: string): string {
        const classes: { [key: string]: string } = {
            'pending': 'badge-warning',
            'processing': 'badge-info',
            'shipped': 'badge-primary',
            'delivered': 'badge-success',
            'cancelled': 'badge-danger',
            'refunded': 'badge-secondary'
        };
        return classes[status] || 'badge-neutral';
    }

    formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency',
            currency: 'MXN'
        }).format(amount);
    }

    formatDate(timestamp: any): string {
        if (!timestamp) return '-';
        const date = (timestamp as any).toDate ? (timestamp as any).toDate() : new Date(timestamp);
        return date.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    getAverageOrderValue(): number {
        const customer = this.customer();
        if (!customer?.stats?.totalOrders || !customer?.stats?.totalSpend) return 0;
        return customer.stats.totalSpend / customer.stats.totalOrders;
    }
}
