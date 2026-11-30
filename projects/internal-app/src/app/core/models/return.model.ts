import { Timestamp } from '@angular/fire/firestore';

export type ReturnReason =
    | 'WRONG_ITEM'          // Medida o modelo incorrecto enviado
    | 'DEFECTIVE'           // Defecto de fabricación (deformación, desprendimiento)
    | 'NOT_AS_DESCRIBED'    // Inconsistencia de especificación / índice
    | 'CHANGED_MIND';       // Error de compra del cliente (sujeto a restock fee)

export type ReturnStatus =
    | 'pending_review'      // Esperando dictamen inicial del operador humano
    | 'info_needed'         // Operador solicitó mejores fotos / datos
    | 'authorized'          // Operador autorizó el retorno físico
    | 'in_transit'          // Guía de retorno generada / cliente despachó
    | 'received'            // Arribó físicamente al almacén
    | 'inspected_approved'  // Perito aprobó estado del producto (apto stock)
    | 'inspected_rejected'  // Perito rechazó (fue montada/rodada/dañada)
    | 'resolved'            // Reembolso, cambio o nota de crédito completado
    | 'rejected';           // Rechazado administrativamente

export interface ReturnItem {
    productId: string;
    productName: string;
    sku: string;
    measure?: string;
    quantity: number;
    unitPrice: number;
    reason: ReturnReason;
    notes?: string;
}

export interface ReturnPhoto {
    url: string;
    type: 'dot_serial' | 'tread_depth' | 'defect_detail' | 'full_tire';
    uploadedAt: Timestamp | Date | any;
    note?: string;
}

export interface ReturnReview {
    reviewedBy?: string;           // Staff UID
    reviewedByName?: string;       // Staff display name
    reviewedAt?: Timestamp | Date | any;
    decision: 'approved' | 'rejected' | 'pending';
    decisionNote?: string;
    resolutionType?: 'refund' | 'exchange' | 'store_credit';
    restockFeePercentage?: number; // Configurable %
}

export interface ReturnShipping {
    method: 'carrier_return' | 'store_dropoff';
    branchId?: string;             // SLP-01, SLP-02, CEDIS
    trackingNumber?: string;
    carrier?: string;
    labelUrl?: string;             // PDF guide URL
}

export interface ReturnInspection {
    inspectedBy?: string;
    inspectedByName?: string;
    inspectedAt?: Timestamp | Date | any;
    result: 'RESTOCK_NEW' | 'SCRAP_WARRANTY' | 'REJECTED_DAMAGED';
    tireWasMounted: boolean;
    residualTreadDepthMm?: number;
    notes: string;
}

export interface ReturnFinancialResolution {
    resolutionType: 'refund' | 'exchange' | 'store_credit';
    refundAmount: number;
    restockFee: number;
    mpRefundId?: string;
    exchangeOrderId?: string;
    cfdiCreditNoteUuid?: string;
    completedAt?: Timestamp | Date | any;
    completedBy?: string;
    completedByName?: string;
    notes?: string;
}

export interface ReturnHistoryEntry {
    status: ReturnStatus;
    timestamp: Timestamp | Date | any;
    actor: {
        uid: string;
        displayName: string;
        role: string;
    };
    note: string;
}

export interface ReturnRequest {
    id?: string;
    returnNumber: string;              // e.g. RET-001234
    orderId: string;
    orderNumber: string;
    sourceChannel: 'storefront' | 'on_behalf';
    customer: {
        uid?: string;
        name: string;
        phone: string;
        email: string;
    };
    items: ReturnItem[];
    photos: ReturnPhoto[];
    review?: ReturnReview;
    shipping?: ReturnShipping;
    warehouseInspection?: ReturnInspection;
    financialResolution?: ReturnFinancialResolution;
    status: ReturnStatus;
    totalRefundRequested: number;
    createdAt: Timestamp | Date | any;
    updatedAt: Timestamp | Date | any;
    history: ReturnHistoryEntry[];
}
