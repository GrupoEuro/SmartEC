import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { ReceivingService } from '../../../../core/services/receiving.service';
import { AdvancedShippingNotice, GoodsReceiptNote } from '../../../../core/models/receiving.model';

import { ExcelExportService } from '../../../../core/services/excel-export.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
    selector: 'app-receiving-dashboard',
    standalone: true,
    imports: [CommonModule, TranslateModule, AppIconComponent],
    templateUrl: './receiving-dashboard.component.html',
    styleUrls: ['./receiving-dashboard.component.css']
})
export class ReceivingDashboardComponent implements OnInit {
    private receivingService = inject(ReceivingService);
    private excelService = inject(ExcelExportService);
    private toast = inject(ToastService);
    private router = inject(Router);

    // State
    pendingASNs = signal<AdvancedShippingNotice[]>([]);
    recentGRNs = signal<GoodsReceiptNote[]>([]);
    loading = signal(true);
    isExporting = signal(false);
    selectedWarehouse = signal('MAIN');

    ngOnInit() {
        this.loadData();
    }

    async exportReceivingToExcel() {
        const asns = this.pendingASNs();
        const grns = this.recentGRNs();
        if (asns.length === 0 && grns.length === 0) {
            this.toast.error('No hay datos de recepción para exportar.');
            return;
        }

        this.isExporting.set(true);
        try {
            const dataToExport = [
                ...asns.map(a => ({
                    'Tipo Registro': 'ENVÍO PENDIENTE (ASN)',
                    'Folio / Referencia': a.asnNumber || a.id,
                    'Proveedor / Transportista': a.supplierName || 'N/A',
                    'Almacén Destino': a.warehouseId || 'MAIN',
                    'Estado': (a.status || 'PENDING').toUpperCase(),
                    'Items Esperados': a.items?.length || 0,
                    'Fecha de Creación': a.createdAt ? (a.createdAt as any).toDate ? (a.createdAt as any).toDate().toISOString().split('T')[0] : String(a.createdAt).split('T')[0] : 'N/A'
                })),
                ...grns.map(g => ({
                    'Tipo Registro': 'RECEPCIÓN COMPLETADA (GRN)',
                    'Folio / Referencia': g.grnNumber || g.id,
                    'Recibido Por (User)': g.receivedBy || 'N/A',
                    'Almacén Destino': g.warehouseId || 'MAIN',
                    'Estado': 'COMPLETADO',
                    'Items Recibidos': g.items?.length || 0,
                    'Fecha de Recepción': g.receivedDate ? (g.receivedDate as any).toDate ? (g.receivedDate as any).toDate().toISOString().split('T')[0] : String(g.receivedDate).split('T')[0] : 'N/A'
                }))
            ];

            const dateStr = new Date().toISOString().split('T')[0];
            await this.excelService.exportToExcel(dataToExport, `Reporte_Recepcion_Mercancia_${dateStr}`, 'Recepciones');
            this.toast.success(`Se exportaron ${dataToExport.length} registros de recepción a Excel.`);
        } catch (err) {
            console.error('Export receiving error:', err);
            this.toast.error('Error exportando datos de recepción a Excel.');
        } finally {
            this.isExporting.set(false);
        }
    }

    loadData() {
        this.loading.set(true);

        // Load pending ASNs
        this.receivingService.getASNs(this.selectedWarehouse(), 'pending').subscribe(asns => {
            this.pendingASNs.set(asns);
            this.loading.set(false);
        });

        // Load recent GRNs (last 10)
        this.receivingService.getGRNs(this.selectedWarehouse(), 10).subscribe(grns => {
            this.recentGRNs.set(grns);
        });
    }

    // Navigate to receive goods page
    startReceiving(asn: AdvancedShippingNotice) {
        this.router.navigate(['/operations/receiving/receive', asn.id]);
    }

    // Navigate to create manual receipt (no ASN)
    createManualReceipt() {
        this.router.navigate(['/operations/receiving/receive']);
    }

    // Navigate to putaway tasks
    viewPutawayTasks() {
        this.router.navigate(['/operations/receiving/putaway']);
    }

    // Navigate to RMA / Returns queue
    viewReturnsQueue() {
        this.router.navigate(['/operations/returns']);
    }

    // View GRN details
    viewGRN(grn: GoodsReceiptNote) {
        // TODO: Create GRN detail view
        console.log('View GRN:', grn);
    }

    // Format date
    formatDate(timestamp: any): string {
        if (!timestamp) return '';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return date.toLocaleDateString();
    }

    // Get status badge color
    getStatusColor(status: string): string {
        switch (status) {
            case 'pending': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
            case 'partial': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
            case 'received': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
            case 'completed': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
            default: return 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30';
        }
    }
}
