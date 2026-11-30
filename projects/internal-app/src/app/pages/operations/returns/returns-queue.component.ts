import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { AdminPageHeaderComponent } from '../../admin/shared/admin-page-header/admin-page-header.component';
import { ReturnService } from '../../../core/services/return.service';
import { ToastService } from '../../../core/services/toast.service';
import { ReturnRequest, ReturnStatus, ReturnReason } from '../../../core/models/return.model';
import { SettingsService } from '../../../core/services/settings.service';

@Component({
    selector: 'app-returns-queue',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        TranslateModule,
        AppIconComponent,
        AdminPageHeaderComponent,
    ],
    templateUrl: './returns-queue.component.html',
    styleUrls: ['./returns-queue.component.css']
})
export class ReturnsQueueComponent implements OnInit {
    private returnService = inject(ReturnService);
    private toast = inject(ToastService);
    private settingsService = inject(SettingsService);
    private fb = inject(FormBuilder);

    // Signals
    returns = signal<ReturnRequest[]>([]);
    isLoading = signal<boolean>(true);
    searchQuery = signal<string>('');
    statusFilter = signal<string>('all');

    // Modals
    activeModal = signal<'review' | 'inspect' | 'resolve' | 'detail' | 'photo' | null>(null);
    selectedReturn = signal<ReturnRequest | null>(null);
    selectedPhotoUrl = signal<string | null>(null);
    isActionLoading = signal<boolean>(false);

    // Review Form
    reviewForm: FormGroup = this.fb.group({
        decision: ['approved', [Validators.required]],
        decisionNote: ['', [Validators.required]],
        resolutionType: ['refund'],
        shippingMethod: ['carrier_return'],
        branchId: ['SLP-01'],
        trackingNumber: [''],
        carrier: ['Estafeta / Fedex'],
        labelUrl: ['']
    });

    // Inspection Form
    inspectionForm: FormGroup = this.fb.group({
        result: ['RESTOCK_NEW', [Validators.required]],
        tireWasMounted: [false],
        residualTreadDepthMm: [8, [Validators.min(0), Validators.max(20)]],
        notes: ['', [Validators.required]]
    });

    // Resolution Form
    resolutionForm: FormGroup = this.fb.group({
        resolutionType: ['refund', [Validators.required]],
        refundAmount: [0, [Validators.required, Validators.min(0)]],
        restockFee: [0, [Validators.min(0)]],
        notes: ['']
    });

    // Computed Stats
    totalCount = computed(() => this.returns().length);
    pendingCount = computed(() => this.returns().filter(r => r.status === 'pending_review' || r.status === 'info_needed').length);
    inTransitCount = computed(() => this.returns().filter(r => r.status === 'authorized' || r.status === 'in_transit').length);
    warehouseCount = computed(() => this.returns().filter(r => r.status === 'received' || r.status === 'inspected_approved').length);
    resolvedCount = computed(() => this.returns().filter(r => r.status === 'resolved').length);

    // Filtered list
    filteredReturns = computed(() => {
        let list = this.returns();
        const query = this.searchQuery().toLowerCase().trim();
        const status = this.statusFilter();

        if (status !== 'all') {
            if (status === 'pending') {
                list = list.filter(r => r.status === 'pending_review' || r.status === 'info_needed');
            } else if (status === 'transit') {
                list = list.filter(r => r.status === 'authorized' || r.status === 'in_transit');
            } else if (status === 'warehouse') {
                list = list.filter(r => r.status === 'received' || r.status === 'inspected_approved');
            } else {
                list = list.filter(r => r.status === status);
            }
        }

        if (query) {
            list = list.filter(r =>
                r.returnNumber.toLowerCase().includes(query) ||
                r.orderNumber.toLowerCase().includes(query) ||
                (r.customer?.name || '').toLowerCase().includes(query) ||
                (r.customer?.phone || '').includes(query)
            );
        }

        return list;
    });

    ngOnInit(): void {
        this.loadReturns();
    }

    loadReturns(): void {
        this.isLoading.set(true);
        this.returnService.getReturns().subscribe({
            next: (data) => {
                this.returns.set(data);
                this.isLoading.set(false);
            },
            error: (err) => {
                console.error('Error fetching returns:', err);
                this.toast.error('Error al cargar la bandeja de devoluciones');
                this.isLoading.set(false);
            }
        });
    }

    // Modal Triggers
    openReviewModal(ret: ReturnRequest): void {
        this.selectedReturn.set(ret);
        this.reviewForm.patchValue({
            decision: 'approved',
            decisionNote: '',
            resolutionType: ret.review?.resolutionType || 'refund',
            shippingMethod: ret.shipping?.method || 'carrier_return',
            branchId: ret.shipping?.branchId || 'SLP-01',
            trackingNumber: ret.shipping?.trackingNumber || '',
            carrier: ret.shipping?.carrier || 'Estafeta',
            labelUrl: ret.shipping?.labelUrl || ''
        });
        this.activeModal.set('review');
    }

    openInspectModal(ret: ReturnRequest): void {
        this.selectedReturn.set(ret);
        this.inspectionForm.patchValue({
            result: ret.warehouseInspection?.result || 'RESTOCK_NEW',
            tireWasMounted: ret.warehouseInspection?.tireWasMounted ?? false,
            residualTreadDepthMm: ret.warehouseInspection?.residualTreadDepthMm ?? 8,
            notes: ret.warehouseInspection?.notes || ''
        });
        this.activeModal.set('inspect');
    }

    openResolveModal(ret: ReturnRequest): void {
        this.selectedReturn.set(ret);
        const feePercent = ret.review?.restockFeePercentage ?? 10;
        const isChangedMind = ret.items.some(i => i.reason === 'CHANGED_MIND');
        const calculatedFee = isChangedMind ? (ret.totalRefundRequested * feePercent / 100) : 0;

        this.resolutionForm.patchValue({
            resolutionType: ret.review?.resolutionType || 'refund',
            refundAmount: ret.totalRefundRequested,
            restockFee: calculatedFee,
            notes: ''
        });
        this.activeModal.set('resolve');
    }

    openDetailModal(ret: ReturnRequest): void {
        this.selectedReturn.set(ret);
        this.activeModal.set('detail');
    }

    openPhotoViewer(url: string): void {
        this.selectedPhotoUrl.set(url);
        this.activeModal.set('photo');
    }

    closeModal(): void {
        if (!this.isActionLoading()) {
            this.activeModal.set(null);
            this.selectedReturn.set(null);
            this.selectedPhotoUrl.set(null);
        }
    }

    // Actions
    async submitReview(): Promise<void> {
        const ret = this.selectedReturn();
        if (!ret || !ret.id || this.reviewForm.invalid) return;

        this.isActionLoading.set(true);
        try {
            const formVal = this.reviewForm.value;
            const res = await this.returnService.reviewReturn({
                returnId: ret.id,
                decision: formVal.decision,
                decisionNote: formVal.decisionNote,
                resolutionType: formVal.resolutionType,
                shippingMethod: formVal.shippingMethod,
                branchId: formVal.branchId,
                trackingNumber: formVal.trackingNumber,
                carrier: formVal.carrier,
                labelUrl: formVal.labelUrl
            });

            this.toast.success(res.message || 'Dictamen registrado exitosamente');
            this.closeModal();
            this.loadReturns();
        } catch (err: any) {
            console.error('Error submitting review:', err);
            this.toast.error(err?.message || 'Error al procesar dictamen');
        } finally {
            this.isActionLoading.set(false);
        }
    }

    async submitInspection(): Promise<void> {
        const ret = this.selectedReturn();
        if (!ret || !ret.id || this.inspectionForm.invalid) return;

        this.isActionLoading.set(true);
        try {
            const formVal = this.inspectionForm.value;
            const res = await this.returnService.completeInspection({
                returnId: ret.id,
                result: formVal.result,
                tireWasMounted: formVal.tireWasMounted,
                residualTreadDepthMm: Number(formVal.residualTreadDepthMm),
                notes: formVal.notes
            });

            this.toast.success(res.message || 'Inspección técnica guardada');
            this.closeModal();
            this.loadReturns();
        } catch (err: any) {
            console.error('Error completing inspection:', err);
            this.toast.error(err?.message || 'Error al guardar inspección');
        } finally {
            this.isActionLoading.set(false);
        }
    }

    async submitResolution(): Promise<void> {
        const ret = this.selectedReturn();
        if (!ret || !ret.id || this.resolutionForm.invalid) return;

        this.isActionLoading.set(true);
        try {
            const formVal = this.resolutionForm.value;
            const res = await this.returnService.resolveFinancials({
                returnId: ret.id,
                resolutionType: formVal.resolutionType,
                refundAmount: Number(formVal.refundAmount),
                restockFee: Number(formVal.restockFee),
                notes: formVal.notes
            });

            this.toast.success(res.message || 'Resolución financiera aplicada');
            this.closeModal();
            this.loadReturns();
        } catch (err: any) {
            console.error('Error resolving financials:', err);
            this.toast.error(err?.message || 'Error al procesar resolución financiera');
        } finally {
            this.isActionLoading.set(false);
        }
    }

    // Badges & Labels
    getStatusLabel(status: ReturnStatus): string {
        const map: Record<ReturnStatus, string> = {
            pending_review: 'Revisión Pendiente',
            info_needed: 'Información Requerida',
            authorized: 'Retorno Autorizado',
            in_transit: 'En Tránsito a Almacén',
            received: 'Recibido en Almacén',
            inspected_approved: 'Inspección Aprobada',
            inspected_rejected: 'Inspección Rechazada',
            resolved: 'Resuelta / Cerrada',
            rejected: 'Rechazada',
        };
        return map[status] || status;
    }

    getStatusClass(status: ReturnStatus): string {
        const map: Record<ReturnStatus, string> = {
            pending_review: 'badge-amber animate-pulse',
            info_needed: 'badge-purple',
            authorized: 'badge-sky',
            in_transit: 'badge-indigo',
            received: 'badge-blue',
            inspected_approved: 'badge-emerald',
            inspected_rejected: 'badge-rose',
            resolved: 'badge-green',
            rejected: 'badge-zinc',
        };
        return map[status] || 'badge-zinc';
    }

    getReasonLabel(reason: ReturnReason): string {
        const map: Record<ReturnReason, string> = {
            WRONG_ITEM: 'Medida / Modelo Incorrecto',
            DEFECTIVE: 'Defecto de Fabricación (Garantía)',
            NOT_AS_DESCRIBED: 'No coincide con descripción',
            CHANGED_MIND: 'Error de compra / Cambio de opinión',
        };
        return map[reason] || reason;
    }

    formatDate(dateVal: any): string {
        if (!dateVal) return '—';
        const d = dateVal?.toDate ? dateVal.toDate() : new Date(dateVal);
        return d.toLocaleDateString('es-MX', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    }

    formatCurrency(amount: number): string {
        return new Intl.NumberFormat('es-MX', {
            style: 'currency', currency: 'MXN'
        }).format(amount || 0);
    }
}
