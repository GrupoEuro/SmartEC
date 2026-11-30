import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AdminPageHeaderComponent } from '../../../admin/shared/admin-page-header/admin-page-header.component';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { Firestore, collection, collectionData, query, orderBy, limit, where, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { ToastService } from '../../../../core/services/toast.service';
import { ExcelExportService } from '../../../../core/services/excel-export.service';

export type InvoicingTab = 'pending' | 'issued' | 'failed';

@Component({
    selector: 'app-invoicing-dashboard',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule, AdminPageHeaderComponent, AppIconComponent],
    templateUrl: './invoicing-dashboard.component.html',
    styleUrl: './invoicing-dashboard.component.css'
})
export class InvoicingDashboardComponent implements OnInit {
    private firestore = inject(Firestore);
    private fns = inject(Functions);
    private toast = inject(ToastService);
    private excelService = inject(ExcelExportService);

    isExporting = signal<boolean>(false);
    activeTab = signal<InvoicingTab>('pending');
    isLoading = signal<boolean>(false);
    expandedOrderId = signal<string | null>(null);
    processingIds = signal<Record<string, boolean>>({});
    isBatchProcessing = signal<boolean>(false);

    // Multi-selection state
    selectedOrderIdsMap = signal<Record<string, boolean>>({});

    // Channel Filter
    selectedChannelFilter = signal<string>('ALL');

    // Search & Pagination
    searchQuery = signal<string>('');
    currentPage = signal<number>(1);
    pageSize = signal<number>(15);
    
    // Raw orders
    private allOrders = signal<any[]>([]);

    // Computed signals based on invoice state
    pendingOrders = computed(() => {
        return this.allOrders().filter(o => 
            !o.invoiceStatus || o.invoiceStatus === 'pending'
        );
    });

    issuedOrders = computed(() => {
        return this.allOrders().filter(o => 
            o.invoiceStatus === 'issued'
        );
    });

    failedOrders = computed(() => {
        return this.allOrders().filter(o => 
            o.invoiceStatus === 'failed'
        );
    });

    private filteredByTab = computed(() => {
        const tab = this.activeTab();
        if (tab === 'pending') return this.pendingOrders();
        if (tab === 'issued') return this.issuedOrders();
        if (tab === 'failed') return this.failedOrders();
        return [];
    });

    filteredOrders = computed(() => {
        const query = this.searchQuery().toLowerCase().trim();
        const chFilter = this.selectedChannelFilter();
        let base = [...this.filteredByTab()];
        
        if (chFilter !== 'ALL') {
            base = base.filter(o => this.getOrderChannelInfo(o).key === chFilter);
        }

        if (query) {
            base = base.filter(o => {
                const idMatch = o.id?.toLowerCase().includes(query) || o.orderNumber?.toLowerCase().includes(query) || o.amazonOrderId?.toLowerCase().includes(query);
                const nameMatch = o.meliInvoice?.name?.toLowerCase().includes(query) || o.customer?.name?.toLowerCase().includes(query);
                const rfcMatch = o.meliInvoice?.rfc?.toLowerCase().includes(query);
                const channelMatch = this.getOrderChannelInfo(o).label.toLowerCase().includes(query);
                return idMatch || nameMatch || rfcMatch || channelMatch;
            });
        }

        base.sort((a, b) => {
            const aValid = this.isInvoiceDataComplete(a).valid ? 1 : 0;
            const bValid = this.isInvoiceDataComplete(b).valid ? 1 : 0;
            if (aValid !== bValid) return bValid - aValid;
            return b.createdAt.getTime() - a.createdAt.getTime();
        });

        return base;
    });

    getOrderChannelInfo(order: any): { key: string; label: string; icon: string; badgeColor: string; isFull: boolean } {
        if (!order) return { key: 'MELI_CLASSIC', label: 'MeLi Classic', icon: 'shopping-bag', badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40', isFull: false };
        
        const src = (order.sourceChannel || order.channel || order.platform || order.source || '').toLowerCase();
        const isFulfillment = order.logisticType === 'fulfillment' || 
                              order.shipping?.logistic_type === 'fulfillment' || 
                              order.fulfillmentType === 'platform' || 
                              order.isFull === true || 
                              order.isFba === true || 
                              src.includes('full') || 
                              src.includes('fba');

        if (src.includes('meli') || src.includes('mercadolibre') || src.includes('mercado_libre') || order.id?.startsWith('mlm-') || order.mlmId) {
            if (isFulfillment) {
                return { key: 'MELI_FULL', label: 'MeLi Full', icon: 'zap', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40', isFull: true };
            } else {
                return { key: 'MELI_CLASSIC', label: 'MeLi Classic', icon: 'shopping-bag', badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40', isFull: false };
            }
        } else if (src.includes('web') || src.includes('storefront') || src.includes('ecommerce')) {
            return { key: 'WEB', label: 'Web Storefront', icon: 'globe', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', isFull: false };
        } else if (src.includes('amazon') || order.amazonOrderId || order.id?.startsWith('amz-')) {
            if (isFulfillment) {
                return { key: 'AMAZON', label: 'Amazon FBA', icon: 'package', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40', isFull: true };
            } else {
                return { key: 'AMAZON', label: 'Amazon MFN', icon: 'package', badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/40', isFull: false };
            }
        } else if (src.includes('pos') || src.includes('direct')) {
            return { key: 'POS', label: 'POS Directo', icon: 'credit-card', badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40', isFull: false };
        }
        
        return { key: 'MELI_CLASSIC', label: 'MeLi Classic', icon: 'shopping-bag', badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40', isFull: false };
    }

    validPendingCount = computed(() => {
        return this.pendingOrders().filter(o => this.isInvoiceDataComplete(o).valid).length;
    });

    selectedCount = computed(() => {
        const map = this.selectedOrderIdsMap();
        return Object.keys(map).filter(k => map[k]).length;
    });

    selectedOrderIds = computed(() => {
        const map = this.selectedOrderIdsMap();
        return Object.keys(map).filter(k => map[k]);
    });

    isAllSelected = computed(() => {
        const displayed = this.displayedOrders();
        if (displayed.length === 0) return false;
        const map = this.selectedOrderIdsMap();
        return displayed.every(o => map[o.id]);
    });

    displayedOrders = computed(() => {
        const filtered = this.filteredOrders();
        const start = (this.currentPage() - 1) * this.pageSize();
        return filtered.slice(start, start + this.pageSize());
    });

    totalPages = computed(() => Math.ceil(this.filteredOrders().length / this.pageSize()));
    
    get paginationText() {
        const total = this.filteredOrders().length;
        if (total === 0) return 'Mostrando 0 - 0 de 0';
        const start = (this.currentPage() - 1) * this.pageSize() + 1;
        const end = Math.min(start + this.pageSize() - 1, total);
        return `Mostrando ${start} - ${end} de ${total}`;
    }

    ngOnInit() {
        this.loadOrders();
    }

    private loadOrders() {
        this.isLoading.set(true);
        const q = query(
            collection(this.firestore, 'orders'),
            orderBy('createdAt', 'desc'),
            limit(50)
        );

        collectionData(q, { idField: 'id' }).subscribe({
            next: (docs: any[]) => {
                const mapped = docs.map(d => ({
                    ...d,
                    createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : (d.createdAt ? new Date(d.createdAt) : new Date()),
                }));
                this.allOrders.set(mapped);
                this.isLoading.set(false);
            },
            error: (err) => {
                console.error('[Invoicing] load error:', err);
                this.toast.error('Error cargando órdenes');
                this.isLoading.set(false);
            }
        });
        this.loadInvoicingConfig();
    }

    // Fiscal & Invoicing Parameters Config Modal
    isConfigModalOpen = signal<boolean>(false);
    isSavingConfig = signal<boolean>(false);

    invoicingConfig = signal<{
        rfcEmisor: string;
        nombreEmisor: string;
        regimenFiscalEmisor: string;
        lugarExpedicion: string;
        genericRfcCustomerNumber: string;
        meliCustomerCardCode: string;
        amazonCustomerCardCode: string;
        webStorefrontCustomerCardCode: string;
        posCustomerCardCode: string;
        token: string;
        apiUrl: string;
        isSandbox: boolean;
    }>({
        rfcEmisor: 'IEU170117L11',
        nombreEmisor: 'IMPORTADORA EURO',
        regimenFiscalEmisor: '601',
        lugarExpedicion: '78310',
        genericRfcCustomerNumber: 'PUBLIC00001',
        meliCustomerCardCode: 'MELI00001',
        amazonCustomerCardCode: 'AMZ00001',
        webStorefrontCustomerCardCode: 'WEB00001',
        posCustomerCardCode: 'POS00001',
        token: '',
        apiUrl: 'https://services.sw.com.mx',
        isSandbox: false
    });

    openConfigModal() {
        this.loadInvoicingConfig();
        this.isConfigModalOpen.set(true);
    }

    closeConfigModal() {
        this.isConfigModalOpen.set(false);
    }

    async loadInvoicingConfig() {
        try {
            const ref = doc(this.firestore, 'config/integrations');
            const snap = await getDoc(ref);
            if (snap.exists()) {
                const data = snap.data();
                const sw = data?.['swsapien'] || {};
                this.invoicingConfig.set({
                    rfcEmisor: sw.rfcEmisor || 'IEU170117L11',
                    nombreEmisor: sw.nombreEmisor || 'IMPORTADORA EURO',
                    regimenFiscalEmisor: sw.regimenFiscalEmisor || '601',
                    lugarExpedicion: sw.lugarExpedicion || '78310',
                    genericRfcCustomerNumber: sw.genericRfcCustomerNumber || 'PUBLIC00001',
                    meliCustomerCardCode: sw.meliCustomerCardCode || 'MELI00001',
                    amazonCustomerCardCode: sw.amazonCustomerCardCode || 'AMZ00001',
                    webStorefrontCustomerCardCode: sw.webStorefrontCustomerCardCode || 'WEB00001',
                    posCustomerCardCode: sw.posCustomerCardCode || 'POS00001',
                    token: sw.token || '',
                    apiUrl: sw.apiUrl || 'https://services.sw.com.mx',
                    isSandbox: Boolean(sw.isSandbox)
                });
            }
        } catch (err) {
            console.error('Error loading invoicing config:', err);
        }
    }

    updateConfigField(field: string, value: any) {
        this.invoicingConfig.update(c => ({
            ...c,
            [field]: value
        }));
    }

    async saveInvoicingConfig() {
        this.isSavingConfig.set(true);
        try {
            const ref = doc(this.firestore, 'config/integrations');
            const cfg = this.invoicingConfig();
            await setDoc(ref, {
                swsapien: {
                    ...cfg,
                    updatedAt: new Date()
                }
            }, { merge: true });
            this.toast.success('Parámetros de facturación guardados exitosamente.');
            this.isConfigModalOpen.set(false);
        } catch (err: any) {
            console.error('Error saving invoicing config:', err);
            this.toast.error(`Error guardando configuración: ${err.message}`);
        } finally {
            this.isSavingConfig.set(false);
        }
    }

    setTab(tab: InvoicingTab) {
        this.activeTab.set(tab);
        this.expandedOrderId.set(null);
        this.currentPage.set(1);
        this.selectedOrderIdsMap.set({});
    }

    onSearch(event: any) {
        this.searchQuery.set(event.target.value);
        this.currentPage.set(1);
        this.expandedOrderId.set(null);
    }

    toggleSelectAll() {
        const currentAll = this.isAllSelected();
        const displayed = this.displayedOrders();
        const updated = { ...this.selectedOrderIdsMap() };
        
        for (const order of displayed) {
            updated[order.id] = !currentAll;
        }
        this.selectedOrderIdsMap.set(updated);
    }

    toggleSelectOrder(orderId: string, event?: Event) {
        if (event) event.stopPropagation();
        const updated = { ...this.selectedOrderIdsMap() };
        updated[orderId] = !updated[orderId];
        this.selectedOrderIdsMap.set(updated);
    }

    prevPage() {
        if (this.currentPage() > 1) {
            this.currentPage.update(p => p - 1);
            this.expandedOrderId.set(null);
        }
    }

    nextPage() {
        if (this.currentPage() < this.totalPages()) {
            this.currentPage.update(p => p + 1);
            this.expandedOrderId.set(null);
        }
    }

    toggleRow(orderId: string) {
        this.expandedOrderId.update(current => current === orderId ? null : orderId);
    }

    isInvoiceDataComplete(order: any): { valid: boolean; missing: string[] } {
        const missing: string[] = [];
        const inv = order.meliInvoice || order.billingInfo;
        
        if (!inv) return { valid: false, missing: ['Sin datos fiscales (Público en General por defecto)'] };

        const rfcRegex = /^[A-Z&Ñ]{3,4}\d{6}[A-V1-9][A-Z1-9][0-9A]$/i;
        
        if (!inv.rfc) {
            missing.push('RFC faltante');
        } else if (!rfcRegex.test(inv.rfc)) {
            missing.push(`RFC inválido (${inv.rfc})`);
        }

        if (!inv.taxpayerType && !inv.taxSystem) {
            missing.push('Régimen Fiscal faltante');
        }

        return { valid: missing.length === 0, missing };
    }

    // Unified Confirmation Modal State
    confirmModal = signal<{
        isOpen: boolean;
        title: string;
        description: string;
        confirmText: string;
        variant: 'emerald' | 'amber' | 'red' | 'sky';
        details?: { label: string; value: string }[];
        onConfirm: () => Promise<void>;
    }>({
        isOpen: false,
        title: '',
        description: '',
        confirmText: 'Confirmar',
        variant: 'emerald',
        details: [],
        onConfirm: async () => {}
    });

    closeConfirmModal() {
        this.confirmModal.update(v => ({ ...v, isOpen: false }));
    }

    async triggerConfirmAction() {
        const action = this.confirmModal().onConfirm;
        this.closeConfirmModal();
        if (action) await action();
    }

    // Mode 1: 1-by-1 Single Invoicing (Nominal or Público en General)
    markAsInvoiced(order: any, forceGeneric: boolean, event: Event) {
        event.stopPropagation();
        
        if (!forceGeneric) {
            const validCheck = this.isInvoiceDataComplete(order);
            if (!validCheck.valid) {
                this.toast.error('No se puede facturar nominal. Faltan datos fiscales.');
                return;
            }
        }

        const orderNum = order.orderNumber || order.id.slice(-6);
        const inv = order.meliInvoice || order.billingInfo || order.customer || {};
        const rfcStr = forceGeneric ? 'XAXX010101000' : (inv.rfc || inv.taxId || 'XAXX010101000');
        const nameStr = forceGeneric ? 'PÚBLICO EN GENERAL' : (inv.name || inv.billingName || order.customer?.name || 'Cliente');

        this.confirmModal.set({
            isOpen: true,
            title: forceGeneric ? 'Confirmar Factura Público en General (1 a 1)' : 'Confirmar Factura Nominal (1 a 1)',
            description: forceGeneric
                ? `¿Está seguro de emitir 1 CFDI individual de Público en General para la orden #${orderNum}?`
                : `¿Está seguro de emitir el CFDI nominal para la orden #${orderNum} a nombre de ${nameStr}?`,
            confirmText: forceGeneric ? 'Sí, Emitir Público General' : 'Sí, Emitir Factura Nominal',
            variant: forceGeneric ? 'sky' : 'emerald',
            details: [
                { label: 'Orden', value: `#${orderNum}` },
                { label: 'Cliente / Razón Social', value: nameStr },
                { label: 'RFC Receptor', value: rfcStr },
                { label: 'Monto Total', value: this.fmtMXN(order.total || order.amount) }
            ],
            onConfirm: async () => {
                this.processingIds.update(v => ({ ...v, [order.id]: true }));
                try {
                    const genInvoice = httpsCallable(this.fns, 'generateInvoice');
                    await genInvoice({ orderId: order.id, forceGeneric });
                    this.toast.success(forceGeneric ? 'CFDI Público en General emitido exitosamente.' : 'CFDI Nominal emitido exitosamente.');
                } catch (error: any) {
                    console.error('Invoice error:', error);
                    this.toast.error(`Error PAC/SAP: ${error.message}`);
                } finally {
                    this.processingIds.update(v => ({ ...v, [order.id]: false }));
                }
            }
        });
    }

    // Mode 2: Batch 1-to-1 Invoicing
    markBatchAsInvoiced() {
        const ids = this.selectedOrderIds();
        if (ids.length === 0) return;

        this.confirmModal.set({
            isOpen: true,
            title: 'Confirmar Facturación en Lote (1 a 1)',
            description: `Se emitirá 1 CFDI individual independiente para cada una de las ${ids.length} órdenes seleccionadas.`,
            confirmText: `Sí, Emitir ${ids.length} Facturas Individuales`,
            variant: 'emerald',
            details: [
                { label: 'Órdenes Seleccionadas', value: `${ids.length} órdenes` },
                { label: 'Acción Fiscal', value: 'Timbrado individual SAT (PAC SW Sapien) + Creación Facturas SAP' }
            ],
            onConfirm: async () => {
                this.isBatchProcessing.set(true);
                try {
                    const batchFn = httpsCallable(this.fns, 'generateBatchInvoices');
                    const res = await batchFn({ orderIds: ids }) as any;
                    this.toast.success(`Lote procesado exitosamente: ${res.data.totalProcessed} facturas emitidas.`);
                    this.selectedOrderIdsMap.set({});
                } catch (err: any) {
                    console.error('Batch invoicing error:', err);
                    this.toast.error(`Error en lote: ${err.message}`);
                } finally {
                    this.isBatchProcessing.set(false);
                }
            }
        });
    }

    // Mode 3: Combined Daily Global Invoice (Factura Diaria)
    generateGlobalInvoiceAction() {
        const ids = this.selectedOrderIds();
        if (ids.length === 0) return;

        this.confirmModal.set({
            isOpen: true,
            title: 'Confirmar Factura Global Diaria (Público en General)',
            description: `Se combinarán las ${ids.length} órdenes seleccionadas en 1 sola Factura Global Diaria con complemento InformacionGlobal ante el SAT.`,
            confirmText: `Sí, Combinar en 1 Factura Global`,
            variant: 'amber',
            details: [
                { label: 'Órdenes Afectadas', value: `${ids.length} órdenes seleccionadas` },
                { label: 'RFC Receptor', value: 'XAXX010101000 (Público en General)' },
                { label: 'Complemento SAT', value: 'InformacionGlobal (Periodicidad 01 - Diaria)' }
            ],
            onConfirm: async () => {
                this.isBatchProcessing.set(true);
                try {
                    const globalFn = httpsCallable(this.fns, 'generateGlobalInvoice');
                    const res = await globalFn({ orderIds: ids }) as any;
                    this.toast.success(`Factura Global Diaria emitida exitosamente. UUID: ${res.data.uuid}`);
                    this.selectedOrderIdsMap.set({});
                } catch (err: any) {
                    console.error('Global invoicing error:', err);
                    this.toast.error(`Error Factura Global: ${err.message}`);
                } finally {
                    this.isBatchProcessing.set(false);
                }
            }
        });
    }

    cancelOrderInvoice(order: any, event: Event) {
        event.stopPropagation();
        const orderNum = order.orderNumber || order.id.slice(-6);

        this.confirmModal.set({
            isOpen: true,
            title: 'Confirmar Cancelación de CFDI ante el SAT',
            description: `Esta acción solicitará formalmente la cancelación del CFDI fiscal ante el PAC y el SAT.`,
            confirmText: 'Sí, Cancelar CFDI',
            variant: 'red',
            details: [
                { label: 'Orden', value: `#${orderNum}` },
                { label: 'UUID Factura', value: order.invoiceUuid || 'Sin UUID' },
                { label: 'Motivo Cancelación', value: '02 - Comprobante emitido con errores sin relación' }
            ],
            onConfirm: async () => {
                this.processingIds.update(v => ({ ...v, [order.id]: true }));
                try {
                    const cancelFn = httpsCallable(this.fns, 'cancelInvoice');
                    await cancelFn({ orderId: order.id, motivo: '02' });
                    this.toast.success('CFDI cancelado exitosamente ante el SAT.');
                } catch (error: any) {
                    console.error('Cancel error:', error);
                    this.toast.error(`Error cancelando CFDI: ${error.message}`);
                } finally {
                    this.processingIds.update(v => ({ ...v, [order.id]: false }));
                }
            }
        });
    }

    // Modal state for Custom 1-by-1 Invoicing with Tax Data Override
    isModalOpen = signal<boolean>(false);
    selectedOrderForEdit = signal<any | null>(null);
    customTaxData = signal<{
        rfc: string;
        nombre: string;
        regimenFiscal: string;
        codigoPostal: string;
        usoCfdi: string;
        email: string;
    }>({
        rfc: '',
        nombre: '',
        regimenFiscal: '601',
        codigoPostal: '',
        usoCfdi: 'G03',
        email: ''
    });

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

    openEditAndInvoiceModal(order: any, event?: Event) {
        if (event) event.stopPropagation();
        this.selectedOrderForEdit.set(order);

        const inv = order.meliInvoice || order.billingInfo || {};
        const cust = order.customer || {};
        const custTax = cust.taxInfo || {};
        const ship = order.shippingAddress || {};

        const rfc = (custTax.rfc || inv.rfc || inv.taxId || '').toUpperCase().trim() || 'XAXX010101000';
        const nombre = (custTax.legalName || inv.name || inv.billingName || cust.name || '').toUpperCase().trim() || 'PUBLICO EN GENERAL';
        const regimenFiscal = (custTax.fiscalRegime || inv.taxpayerType || inv.taxSystem || (rfc === 'XAXX010101000' ? '616' : '601')).toString().trim();
        const codigoPostal = (custTax.fiscalZip || inv.billingAddress?.zipCode || inv.zipCode || ship.zipCode || '78328').toString().trim();
        const usoCfdi = (custTax.cfdiUse || inv.cfdiUse || (rfc === 'XAXX010101000' ? 'S01' : 'G03')).toString().trim();
        const email = custTax.email || inv.email || cust.email || '';

        this.customTaxData.set({
            rfc,
            nombre,
            regimenFiscal,
            codigoPostal,
            usoCfdi,
            email
        });

        this.isModalOpen.set(true);
    }

    closeModal() {
        this.isModalOpen.set(false);
        this.selectedOrderForEdit.set(null);
    }

    applyPublicGeneralPreset() {
        this.customTaxData.update(v => ({
            ...v,
            rfc: 'XAXX010101000',
            nombre: 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR',
            regimenFiscal: '616',
            codigoPostal: '78328',
            usoCfdi: 'S01'
        }));
    }

    updateTaxField(field: 'rfc' | 'nombre' | 'regimenFiscal' | 'codigoPostal' | 'usoCfdi' | 'email', value: string) {
        this.customTaxData.update(v => ({
            ...v,
            [field]: field === 'rfc' ? value.toUpperCase().trim() : value
        }));
    }

    submitCustomInvoice() {
        const order = this.selectedOrderForEdit();
        if (!order) return;

        const tax = this.customTaxData();
        if (!tax.rfc || !tax.nombre || !tax.codigoPostal) {
            this.toast.error('RFC, Nombre y Código Postal son requeridos.');
            return;
        }

        const orderIdToProcess = order.id;
        const orderNumStr = order.orderNumber || order.id.slice(-6);

        // Open explicit confirmation modal before executing timbrado
        this.confirmModal.set({
            isOpen: true,
            title: 'Confirmar Emisión de CFDI 4.0 Personalizado',
            description: `Verifique que los datos fiscales editados sean correctos antes del timbrado ante el SAT y creación en SAP.`,
            confirmText: 'Sí, Confirmar y Emitir CFDI',
            variant: 'emerald',
            details: [
                { label: 'Orden', value: `#${orderNumStr}` },
                { label: 'RFC Receptor', value: tax.rfc },
                { label: 'Razón Social', value: tax.nombre },
                { label: 'C.P. Domicilio Fiscal', value: tax.codigoPostal },
                { label: 'Régimen / Uso CFDI', value: `${tax.regimenFiscal} / ${tax.usoCfdi}` },
                { label: 'Monto Total', value: this.fmtMXN(order.total || order.amount) }
            ],
            onConfirm: async () => {
                this.closeModal();
                this.processingIds.update(v => ({ ...v, [orderIdToProcess]: true }));

                try {
                    const genInvoice = httpsCallable(this.fns, 'generateInvoice');
                    await genInvoice({
                        orderId: orderIdToProcess,
                        overrideBillingInfo: {
                            rfc: tax.rfc,
                            nombre: tax.nombre,
                            regimenFiscal: tax.regimenFiscal,
                            codigoPostal: tax.codigoPostal,
                            usoCfdi: tax.usoCfdi,
                            email: tax.email
                        }
                    });
                    this.toast.success(`CFDI 4.0 emitido exitosamente para la orden #${orderNumStr}.`);
                } catch (error: any) {
                    console.error('Invoice custom override error:', error);
                    this.toast.error(`Error timbrando CFDI: ${error.message}`);
                } finally {
                    this.processingIds.update(v => ({ ...v, [orderIdToProcess]: false }));
                }
            }
        });
    }

    fmtMXN(val: number | null | undefined): string {
        if (!val) return '$0.00';
        return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);
    }

    async exportInvoicesToExcel() {
        const orders = this.filteredOrders();
        if (orders.length === 0) {
            this.toast.error('No hay facturas u órdenes para exportar en esta pestaña/filtro.');
            return;
        }

        this.isExporting.set(true);
        try {
            const dataToExport = orders.map(o => {
                const inv = o.billingInfo || o.meliInvoice || {};
                const cust = o.customer || {};
                const tax = cust.taxInfo || {};

                return {
                    'No. Orden': o.orderNumber || o.id,
                    'Estado Factura': (o.invoiceStatus || 'PENDING').toUpperCase(),
                    'Monto Total ($)': o.total || 0,
                    'RFC Receptor': tax.rfc || inv.rfc || inv.taxId || 'XAXX010101000',
                    'Nombre / Razón Social': tax.legalName || inv.name || inv.billingName || cust.name || 'PUBLICO EN GENERAL',
                    'Régimen Fiscal': tax.fiscalRegime || inv.taxpayerType || inv.taxSystem || '616',
                    'C.P. Fiscal': tax.fiscalZip || inv.billingAddress?.zipCode || inv.zipCode || '78328',
                    'Uso CFDI': tax.cfdiUse || inv.cfdiUse || 'S01',
                    'Email Facturación': tax.email || inv.email || cust.email || '',
                    'UUID SAT': o.invoiceUuid || o.uuid || 'N/A',
                    'Folio Interno': o.invoiceFolio || o.folio || 'N/A',
                    'Sincronizado SAP': o.sapSyncStatus || 'Pending',
                    'Fecha de Orden': o.createdAt?.toDate ? o.createdAt.toDate().toISOString().split('T')[0] : (o.createdAt || '')
                };
            });

            const dateStr = new Date().toISOString().split('T')[0];
            await this.excelService.exportToExcel(dataToExport, `Reporte_Facturacion_SAT_${this.activeTab()}_${dateStr}`, `Facturas_${this.activeTab()}`);
            this.toast.success(`Se exportaron ${orders.length} facturas a Excel exitosamente.`);
        } catch (err: any) {
            console.error('Excel export error:', err);
            this.toast.error('Error al exportar facturas a Excel.');
        } finally {
            this.isExporting.set(false);
        }
    }

    getErrorReason(order: any): string {
        if (!order) return 'Error no especificado';
        return order.invoiceError || order.invoiceErrorMessage || order.lastError || order.pacError || order.satError || 'Error de validación fiscal o timbrado PAC';
    }

    getErrorDiagnosis(errorStr: string): string {
        if (!errorStr) return 'Compruebe los datos fiscales del cliente y la conexión con el servidor PAC SW Sapien.';
        const err = errorStr.toLowerCase();
        
        if (err.includes('regimen') || err.includes('regimenfiscal')) {
            return '⚠️ El Régimen Fiscal receptor no es válido o no corresponde con el RFC ingresado ante el SAT.';
        }
        if (err.includes('rfc') || err.includes('lco')) {
            return '⚠️ El RFC no existe o no está registrado en la lista de contribuyentes LCO del SAT.';
        }
        if (err.includes('codigo') || err.includes('zip') || err.includes('cp') || err.includes('domicilio')) {
            return '⚠️ El Código Postal del domicilio fiscal no coincide con el catálogo del SAT.';
        }
        if (err.includes('claveprodserv') || err.includes('satcode')) {
            return '⚠️ Uno de los SKUs del pedido tiene una Clave SAT (ClaveProdServ) no registrada o inactiva.';
        }
        if (err.includes('500') || err.includes('pac') || err.includes('sw sapien') || err.includes('timbrado')) {
            return '⚠️ Error de comunicación con el PAC SW Sapien. Verifique la API Key o intente de nuevo.';
        }
        return '⚠️ Error de validación fiscal SAT CFDI 4.0 (Anexo 20). Verifique Nombre, RFC, C.P. y Régimen.';
    }

    errorModalState = signal<{
        isOpen: boolean;
        order: any | null;
    }>({
        isOpen: false,
        order: null
    });

    showRawJson = signal<boolean>(false);

    toggleRawJson() {
        this.showRawJson.update(v => !v);
    }

    getFormattedRawPayload(order: any): string {
        if (!order) return '{}';
        const rawPayload = {
            orderId: order.id,
            orderNumber: order.orderNumber || order.id,
            invoiceStatus: order.invoiceStatus || 'failed',
            invoiceError: order.invoiceError || order.invoiceErrorMessage || order.lastError || 'N/A',
            invoiceErrorDetails: order.invoiceErrorDetails || null,
            sentTaxData: order.invoiceErrorDetails?.sentTaxData || {
                customerNumber: order.customerId || order.customer?.id || 'CLI-DEFAULT',
                rfc: order.meliInvoice?.rfc || order.billingInfo?.rfc || 'XAXX010101000',
                nombre: order.meliInvoice?.name || order.billingInfo?.name || 'PUBLICO EN GENERAL',
                domicilioFiscalReceptor: order.meliInvoice?.billingAddress?.zipCode || order.billingInfo?.zipCode || '78310',
                regimenFiscalReceptor: order.meliInvoice?.taxpayerType || order.billingInfo?.taxSystem || '616',
                usoCfdi: order.meliInvoice?.cfdiUse || order.billingInfo?.cfdiUse || 'S01'
            },
            billingInfo: order.billingInfo || order.meliInvoice || null,
            customer: order.customer || null,
            items: order.items || order.order_items || []
        };
        return JSON.stringify(rawPayload, null, 2);
    }

    copyRawPayloadToClipboard(order: any, event?: Event) {
        if (event) event.stopPropagation();
        if (!order) return;
        const jsonStr = this.getFormattedRawPayload(order);
        if (navigator && navigator.clipboard) {
            navigator.clipboard.writeText(jsonStr).then(() => {
                this.toast.success('Payload Raw JSON copiado al portapapeles exitosamente.');
            }).catch(err => {
                console.error('Error copying JSON:', err);
                this.toast.error('Error al copiar JSON al portapapeles.');
            });
        } else {
            this.toast.error('Portapapeles no disponible.');
        }
    }

    openErrorInspector(order: any, event?: Event) {
        if (event) event.stopPropagation();
        this.showRawJson.set(false);
        this.errorModalState.set({
            isOpen: true,
            order
        });
    }

    closeErrorInspector() {
        this.showRawJson.set(false);
        this.errorModalState.set({
            isOpen: false,
            order: null
        });
    }
}
