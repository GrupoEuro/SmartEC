import { Injectable, inject, signal } from '@angular/core';
import {
    Firestore, collection, doc, query, where, orderBy,
    collectionData, docData, getDocs, getDoc, updateDoc, Timestamp
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Observable, from, map } from 'rxjs';
import { ReturnRequest, ReturnStatus, ReturnReason } from '../models/return.model';

@Injectable({
    providedIn: 'root'
})
export class ReturnService {
    private firestore = inject(Firestore);
    private functions = inject(Functions);

    private get returnsCollection() {
        return collection(this.firestore, 'returns');
    }

    /**
     * Live stream of all return requests ordered by creation date desc
     */
    getReturns(): Observable<ReturnRequest[]> {
        const q = query(this.returnsCollection, orderBy('createdAt', 'desc'));
        return collectionData(q, { idField: 'id' }).pipe(
            map(items => items as ReturnRequest[])
        );
    }

    /**
     * Live stream of returns filtered by status
     */
    getReturnsByStatus(status: ReturnStatus): Observable<ReturnRequest[]> {
        const q = query(
            this.returnsCollection,
            where('status', '==', status),
            orderBy('createdAt', 'desc')
        );
        return collectionData(q, { idField: 'id' }).pipe(
            map(items => items as ReturnRequest[])
        );
    }

    /**
     * Get single return document by ID
     */
    getReturnById(id: string): Observable<ReturnRequest | null> {
        const docRef = doc(this.firestore, `returns/${id}`);
        return docData(docRef, { idField: 'id' }).pipe(
            map(item => (item ? (item as ReturnRequest) : null))
        );
    }

    /**
     * Find active return for a specific order
     */
    async getReturnForOrder(orderId: string): Promise<ReturnRequest | null> {
        const q = query(this.returnsCollection, where('orderId', '==', orderId), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        if (snap.empty) return null;
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as ReturnRequest;
    }

    /**
     * Human Operator Gatekeeper: Review and decide on a return request
     */
    async reviewReturn(params: {
        returnId: string;
        decision: 'approved' | 'rejected' | 'info_needed';
        decisionNote: string;
        resolutionType?: 'refund' | 'exchange' | 'store_credit';
        shippingMethod?: 'carrier_return' | 'store_dropoff';
        branchId?: string;
        labelUrl?: string;
        trackingNumber?: string;
        carrier?: string;
    }): Promise<{ success: boolean; status: string; message: string }> {
        const reviewFn = httpsCallable<any, { success: boolean; status: string; message: string }>(
            this.functions, 'reviewReturnRequest'
        );
        const result = await reviewFn(params);
        return result.data;
    }

    /**
     * Create on-behalf return request from internal app
     */
    async createOnBehalfReturn(payload: {
        orderId: string;
        items: Array<{
            productId: string;
            productName: string;
            sku: string;
            measure?: string;
            quantity: number;
            unitPrice: number;
            reason: ReturnReason;
            notes?: string;
        }>;
        photos: Array<{ url: string; type: string; note?: string }>;
        reason: ReturnReason;
        shippingMethod: 'carrier_return' | 'store_dropoff';
        branchId?: string;
        notes?: string;
    }): Promise<{ success: boolean; returnId: string; returnNumber: string; message: string }> {
        const createFn = httpsCallable<any, any>(this.functions, 'createOnBehalfReturn');
        const result = await createFn(payload);
        return result.data;
    }

    /**
     * Warehouse Inspection: Record technical verdict upon receiving tire
     */
    async completeInspection(params: {
        returnId: string;
        result: 'RESTOCK_NEW' | 'SCRAP_WARRANTY' | 'REJECTED_DAMAGED';
        tireWasMounted: boolean;
        residualTreadDepthMm?: number;
        notes: string;
    }): Promise<{ success: boolean; inspectionStatus: string; message: string }> {
        const inspectFn = httpsCallable<any, any>(this.functions, 'completeWarehouseInspection');
        const result = await inspectFn(params);
        return result.data;
    }

    /**
     * Financial Resolution: Issue MP refund or complete exchange/credit
     */
    async resolveFinancials(params: {
        returnId: string;
        resolutionType: 'refund' | 'exchange' | 'store_credit';
        restockFee?: number;
        refundAmount?: number;
        notes?: string;
    }): Promise<{ success: boolean; resolutionType: string; refundAmount: number; message: string }> {
        const resolveFn = httpsCallable<any, any>(this.functions, 'resolveReturnFinancials');
        const result = await resolveFn(params);
        return result.data;
    }
}
