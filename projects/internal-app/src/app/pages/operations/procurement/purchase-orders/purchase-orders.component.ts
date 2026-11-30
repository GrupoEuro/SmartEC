import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Firestore, collection, query, orderBy, limit, collectionData } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { PurchaseOrder } from '../../../../core/models/procurement.model';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { AdminPageHeaderComponent } from '../../../../pages/admin/shared/admin-page-header/admin-page-header.component';

import { ExcelExportService } from '../../../../core/services/excel-export.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-purchase-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, AppIconComponent, TranslateModule, AdminPageHeaderComponent],
  templateUrl: './purchase-orders.component.html',
  styleUrls: ['./purchase-orders.component.css']
})
export class PurchaseOrdersComponent {
  private firestore = inject(Firestore);
  private excelService = inject(ExcelExportService);
  private toast = inject(ToastService);

  orders$: Observable<PurchaseOrder[]>;
  currentOrders: PurchaseOrder[] = [];
  isExporting = signal(false);

  constructor() {
    const col = collection(this.firestore, 'purchase_orders');
    const q = query(col, orderBy('createdAt', 'desc'), limit(50));
    this.orders$ = collectionData(q, { idField: 'id' }) as Observable<PurchaseOrder[]>;
    this.orders$.subscribe(list => this.currentOrders = list || []);
  }

  getDate(val: any): Date {
    if (!val) return new Date();
    return (val as any).toDate ? (val as any).toDate() : val;
  }

  async exportPurchaseOrdersToExcel() {
    if (!this.currentOrders || this.currentOrders.length === 0) {
      this.toast.error('No hay órdenes de compra para exportar.');
      return;
    }

    this.isExporting.set(true);
    try {
      const dataToExport = this.currentOrders.map(po => ({
        'No. Órden Compra': po.poNumber || po.id,
        'Proveedor': po.supplierName || 'N/A',
        'Estado': (po.status || 'DRAFT').toUpperCase(),
        'Total Items': po.items?.length || 0,
        'Monto Total ($)': po.grandTotal || po.subtotal || 0,
        'Fecha de Creación': this.getDate(po.createdAt).toISOString().split('T')[0],
        'Fecha Esperada Entrega': po.expectedArrivalDate ? this.getDate(po.expectedArrivalDate).toISOString().split('T')[0] : 'N/A'
      }));

      const dateStr = new Date().toISOString().split('T')[0];
      await this.excelService.exportToExcel(dataToExport, `Ordenes_de_Compra_Eurollantas_${dateStr}`, 'Ordenes_Compra');
      this.toast.success(`Se exportaron ${this.currentOrders.length} órdenes de compra a Excel.`);
    } catch (err) {
      console.error('Export POs error:', err);
      this.toast.error('Error exportando órdenes de compra.');
    } finally {
      this.isExporting.set(false);
    }
  }
}
