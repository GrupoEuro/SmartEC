/**
 * returns.ts
 * Order Returns and Warranty (RMA) management:
 * submitReturnRequest, createOnBehalfReturn, reviewReturnRequest,
 * completeWarehouseInspection, resolveReturnFinancials.
 *
 * Mandatory rule: All returns must be reviewed and authorized by a human operator
 * before physical return processing or refund execution.
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { MercadoPagoConfig, Payment } from 'mercadopago';
import { db, getWebsiteConfig, getIntegrationsConfig } from './shared';

/**
 * Customer-facing: submit a return request for a delivered web order
 */
export const submitReturnRequest = functions.https.onCall(async (data, context) => {
    const { orderId, items, photos, reason, notes } = data;

    if (!orderId || !items || !Array.isArray(items) || items.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId y al menos un producto a devolver son requeridos.');
    }

    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();

    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'El pedido no fue encontrado.');
    }

    const order = orderSnap.data()!;

    // ── Ownership check ────────────────────────────────────────────────────────
    const callerUid = context.auth?.uid ?? null;
    const orderUid = order.customer?.uid ?? order.customer?.id ?? null;
    const guestSessionId = data.sessionId ?? null;
    const orderSessionId = order.sessionId ?? null;

    const isOwner = (callerUid && orderUid && callerUid === orderUid)
        || (guestSessionId && orderSessionId && guestSessionId === orderSessionId);

    if (!isOwner) {
        throw new functions.https.HttpsError('permission-denied', 'No tienes permiso para solicitar devolución de este pedido.');
    }

    // ── Check global returns config ────────────────────────────────────────────
    const websiteConfig = await getWebsiteConfig();
    const returnConfig = websiteConfig?.returns ?? {};
    if (returnConfig.enabled === false) {
        throw new functions.https.HttpsError('failed-precondition', 'El servicio de devoluciones en línea se encuentra temporalmente en mantenimiento. Por favor contáctanos por WhatsApp.');
    }

    // ── Eligibility: order status ──────────────────────────────────────────────
    if (!['delivered', 'shipped'].includes(order.status)) {
        throw new functions.https.HttpsError('failed-precondition', 'Solo se pueden solicitar devoluciones de pedidos entregados o en tránsito.');
    }

    // ── Eligibility: Return window ─────────────────────────────────────────────
    const windowDays = Number(returnConfig.returnWindowDays ?? 30);
    const windowMs = windowDays * 24 * 60 * 60 * 1000;
    const orderTimestamp = order.deliveredAt?.toMillis ? order.deliveredAt.toMillis() : (order.createdAt?.toMillis ? order.createdAt.toMillis() : Date.now());
    const now = Date.now();

    if (now - orderTimestamp > windowMs) {
        throw new functions.https.HttpsError(
            'deadline-exceeded',
            `La ventana de devolución de ${windowDays} días naturales para este pedido ha expirado. Contáctanos para evaluar tu caso de garantía.`
        );
    }

    // ── Photo requirement check ────────────────────────────────────────────────
    if (returnConfig.requirePhotoEvidence !== false && (!photos || !Array.isArray(photos) || photos.length === 0)) {
        throw new functions.https.HttpsError('invalid-argument', 'Es obligatorio adjuntar fotografías de evidencia para procesar tu solicitud.');
    }

    // ── Active Return check ────────────────────────────────────────────────────
    const existingReturnSnap = await db.collection('returns')
        .where('orderId', '==', orderId)
        .where('status', 'in', ['pending_review', 'info_needed', 'authorized', 'in_transit', 'received', 'inspected_approved'])
        .limit(1)
        .get();

    if (!existingReturnSnap.empty) {
        throw new functions.https.HttpsError('already-exists', 'Ya existe una solicitud de devolución en curso para este pedido.');
    }

    // ── Calculate refund amount requested ──────────────────────────────────────
    let totalRefundRequested = 0;
    for (const item of items) {
        totalRefundRequested += (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1);
    }

    const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();

    const returnData = {
        returnNumber,
        orderId,
        orderNumber: order.orderNumber || orderId.slice(0, 8).toUpperCase(),
        sourceChannel: order.sourceChannel || 'storefront',
        customer: {
            uid: callerUid || orderUid || null,
            name: order.customer?.name || order.customer?.displayName || 'Cliente',
            phone: order.customer?.phone || '',
            email: order.customer?.email || '',
        },
        items: items.map((i: any) => ({
            productId: i.productId,
            productName: i.productName || '',
            sku: i.sku || '',
            measure: i.measure || '',
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            reason: i.reason || reason || 'WRONG_ITEM',
            notes: i.notes || notes || '',
        })),
        photos: (photos || []).map((p: any) => ({
            url: p.url || p,
            type: p.type || 'full_tire',
            uploadedAt: nowTimestamp,
            note: p.note || '',
        })),
        review: {
            decision: 'pending',
            restockFeePercentage: Number(returnConfig.restockFeePercentage ?? 10),
        },
        shipping: {
            method: 'carrier_return',
        },
        status: 'pending_review',
        totalRefundRequested,
        createdAt: nowTimestamp,
        updatedAt: nowTimestamp,
        history: [
            {
                status: 'pending_review',
                timestamp: nowTimestamp,
                actor: {
                    uid: callerUid || 'customer',
                    displayName: order.customer?.name || 'Cliente',
                    role: 'CUSTOMER',
                },
                note: notes || 'Solicitud de devolución ingresada por el cliente',
            }
        ]
    };

    const returnRef = await db.collection('returns').add(returnData);

    // Update order with reference
    await orderRef.update({
        returnId: returnRef.id,
        returnNumber,
        returnStatus: 'pending_review',
        updatedAt: nowTimestamp,
    });

    console.log(`[submitReturnRequest] ✅ Return ${returnNumber} (${returnRef.id}) created for order ${orderId}`);

    return {
        success: true,
        returnId: returnRef.id,
        returnNumber,
        message: 'Tu solicitud de devolución fue recibida con éxito. Un asesor técnico la revisará en un lapso de 24 a 48 horas hábiles.',
    };
});

/**
 * Staff-facing: Create a return request for on-behalf or counter orders
 */
export const createOnBehalfReturn = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para registrar devoluciones.');
    }

    const { orderId, items, photos, reason, shippingMethod, branchId, notes } = data;

    if (!orderId || !items || !Array.isArray(items) || items.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId y artículos son requeridos.');
    }

    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Pedido no encontrado.');
    }

    const order = orderSnap.data()!;
    const staffUid = context.auth.uid;
    const staffEmail = context.auth.token.email || 'operador';
    const staffName = context.auth.token.name || staffEmail;

    let totalRefundRequested = 0;
    for (const item of items) {
        totalRefundRequested += (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1);
    }

    const returnNumber = `RET-${Date.now().toString().slice(-6)}`;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();

    const returnData = {
        returnNumber,
        orderId,
        orderNumber: order.orderNumber || orderId.slice(0, 8).toUpperCase(),
        sourceChannel: order.sourceChannel || 'on_behalf',
        customer: {
            uid: order.customer?.uid || order.customer?.id || null,
            name: order.customer?.name || 'Cliente Asistido',
            phone: order.customer?.phone || '',
            email: order.customer?.email || '',
        },
        items: items.map((i: any) => ({
            productId: i.productId,
            productName: i.productName || '',
            sku: i.sku || '',
            measure: i.measure || '',
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            reason: i.reason || reason || 'WRONG_ITEM',
            notes: i.notes || '',
        })),
        photos: (photos || []).map((p: any) => ({
            url: p.url || p,
            type: p.type || 'full_tire',
            uploadedAt: nowTimestamp,
            note: p.note || '',
        })),
        review: {
            decision: 'pending',
            reviewedBy: staffUid,
            reviewedByName: staffName,
            reviewedAt: nowTimestamp,
        },
        shipping: {
            method: shippingMethod || 'store_dropoff',
            branchId: branchId || 'SLP-01',
        },
        status: 'pending_review',
        totalRefundRequested,
        createdAt: nowTimestamp,
        updatedAt: nowTimestamp,
        history: [
            {
                status: 'pending_review',
                timestamp: nowTimestamp,
                actor: {
                    uid: staffUid,
                    displayName: staffName,
                    role: 'OPERATIONS',
                },
                note: notes || `Solicitud registrada por asesor ${staffName}`,
            }
        ]
    };

    const returnRef = await db.collection('returns').add(returnData);

    await orderRef.update({
        returnId: returnRef.id,
        returnNumber,
        returnStatus: 'pending_review',
        updatedAt: nowTimestamp,
    });

    console.log(`[createOnBehalfReturn] ✅ Return ${returnNumber} created by ${staffName} for order ${orderId}`);

    return {
        success: true,
        returnId: returnRef.id,
        returnNumber,
        message: `Solicitud de devolución ${returnNumber} registrada exitosamente.`,
    };
});

/**
 * Human Operator Gatekeeper: Authorize, request info, or reject a return request
 */
export const reviewReturnRequest = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para revisar devoluciones.');
    }

    const { returnId, decision, decisionNote, resolutionType, shippingMethod, branchId, labelUrl, trackingNumber, carrier } = data;

    if (!returnId || !decision || !['approved', 'rejected', 'info_needed'].includes(decision)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y decision (approved|rejected|info_needed) son requeridos.');
    }

    const returnRef = db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud de devolución no encontrada.');
    }

    const returnDoc = returnSnap.data()!;
    const staffUid = context.auth.uid;
    const staffEmail = context.auth.token.email || 'operador';
    const staffName = context.auth.token.name || staffEmail;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();

    let newStatus: string = returnDoc.status;
    let noteText = decisionNote || '';

    if (decision === 'approved') {
        newStatus = 'authorized';
        noteText = noteText || `Devolución autorizada por ${staffName}.`;
    } else if (decision === 'rejected') {
        newStatus = 'rejected';
        noteText = noteText || `Devolución rechazada por ${staffName}. Motivo: ${decisionNote}`;
    } else if (decision === 'info_needed') {
        newStatus = 'info_needed';
        noteText = noteText || `Se solicitó información complementaria al cliente: ${decisionNote}`;
    }

    const historyEntry = {
        status: newStatus,
        timestamp: nowTimestamp,
        actor: {
            uid: staffUid,
            displayName: staffName,
            role: 'OPERATIONS',
        },
        note: noteText,
    };

    const updates: any = {
        status: newStatus,
        updatedAt: nowTimestamp,
        review: {
            ...returnDoc.review,
            reviewedBy: staffUid,
            reviewedByName: staffName,
            reviewedAt: nowTimestamp,
            decision,
            decisionNote: decisionNote || '',
            ...(resolutionType && { resolutionType }),
        },
        shipping: {
            ...returnDoc.shipping,
            ...(shippingMethod && { method: shippingMethod }),
            ...(branchId && { branchId }),
            ...(labelUrl && { labelUrl }),
            ...(trackingNumber && { trackingNumber }),
            ...(carrier && { carrier }),
        },
        history: admin.firestore.FieldValue.arrayUnion(historyEntry),
    };

    await returnRef.update(updates);

    // Update parent order
    const orderRef = db.collection('orders').doc(returnDoc.orderId);
    await orderRef.update({
        returnStatus: newStatus,
        updatedAt: nowTimestamp,
    });

    console.log(`[reviewReturnRequest] ✅ Return ${returnId} updated to ${newStatus} by ${staffName}`);

    return {
        success: true,
        status: newStatus,
        message: `La solicitud fue marcada como: ${newStatus}`,
    };
});

/**
 * Warehouse Inspection: Record technical tire verification upon physical receipt
 */
export const completeWarehouseInspection = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para registrar inspecciones.');
    }

    const { returnId, result, tireWasMounted, residualTreadDepthMm, notes } = data;

    if (!returnId || !result || !['RESTOCK_NEW', 'SCRAP_WARRANTY', 'REJECTED_DAMAGED'].includes(result)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y resultado técnico válido son requeridos.');
    }

    const returnRef = db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud de devolución no encontrada.');
    }

    const returnDoc = returnSnap.data()!;
    const staffUid = context.auth.uid;
    const staffName = context.auth.token.name || context.auth.token.email || 'Almacenista';
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();

    const inspectionStatus = result === 'REJECTED_DAMAGED' ? 'inspected_rejected' : 'inspected_approved';

    const historyEntry = {
        status: inspectionStatus,
        timestamp: nowTimestamp,
        actor: {
            uid: staffUid,
            displayName: staffName,
            role: 'WAREHOUSE',
        },
        note: `Inspección completada: ${result}. ${notes || ''}`,
    };

    await returnRef.update({
        status: inspectionStatus,
        warehouseInspection: {
            inspectedBy: staffUid,
            inspectedByName: staffName,
            inspectedAt: nowTimestamp,
            result,
            tireWasMounted: !!tireWasMounted,
            residualTreadDepthMm: Number(residualTreadDepthMm) || 0,
            notes: notes || '',
        },
        updatedAt: nowTimestamp,
        history: admin.firestore.FieldValue.arrayUnion(historyEntry),
    });

    // If restock is approved, log to inventory_ledger
    if (result === 'RESTOCK_NEW') {
        const orderId = returnDoc.orderId;
        for (const item of returnDoc.items || []) {
            try {
                await db.collection('inventory_ledger').add({
                    productId: item.productId,
                    transactionType: 'RETURN_IN',
                    quantity: Number(item.quantity) || 1,
                    unitCost: 0,
                    referenceId: returnId,
                    referenceType: 'RETURN',
                    notes: `Reingreso por devolución ${returnDoc.returnNumber} (Orden ${orderId})`,
                    createdAt: nowTimestamp,
                    createdBy: staffUid,
                });
                console.log(`[completeWarehouseInspection] ✅ Stock re-entry RETURN_IN logged for product ${item.productId}`);
            } catch (err) {
                console.error(`[completeWarehouseInspection] Error logging ledger for product ${item.productId}:`, err);
            }
        }
    }

    // Update parent order
    await db.collection('orders').doc(returnDoc.orderId).update({
        returnStatus: inspectionStatus,
        updatedAt: nowTimestamp,
    });

    return {
        success: true,
        inspectionStatus,
        result,
        message: 'Inspección técnica registrada exitosamente.',
    };
});

/**
 * Financial Resolution: Process Mercado Pago refund or mark resolution
 */
export const resolveReturnFinancials = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para procesar resoluciones financieras.');
    }

    const { returnId, resolutionType, restockFee, refundAmount, notes } = data;

    if (!returnId || !resolutionType || !['refund', 'exchange', 'store_credit'].includes(resolutionType)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y tipo de resolución son requeridos.');
    }

    const returnRef = db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud no encontrada.');
    }

    const returnDoc = returnSnap.data()!;
    const orderRef = db.collection('orders').doc(returnDoc.orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Orden no encontrada.');
    }

    const order = orderSnap.data()!;
    const staffUid = context.auth.uid;
    const staffEmail = context.auth.token.email || 'staff';
    const staffName = context.auth.token.name || staffEmail;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();

    let mpRefundId: string | null = null;
    const finalRefundAmount = refundAmount !== undefined ? Number(refundAmount) : returnDoc.totalRefundRequested;
    const finalRestockFee = restockFee !== undefined ? Number(restockFee) : 0;
    const netAmountToRefund = Math.max(0, finalRefundAmount - finalRestockFee);

    // If refund via Mercado Pago
    if (resolutionType === 'refund' && order.paymentId && order.paymentStatus === 'approved') {
        const integrationsConfig = await getIntegrationsConfig();
        const accessToken = integrationsConfig?.mercadopago?.accessToken;

        if (accessToken) {
            const mpClient = new MercadoPagoConfig({ accessToken, options: { timeout: 10000 } });
            const paymentApi = new Payment(mpClient);

            try {
                // If netAmountToRefund equals total order total, cancel full, otherwise partial refund
                let refundResult: any;
                if (netAmountToRefund >= (order.total || 0)) {
                    refundResult = await paymentApi.cancel({ id: Number(order.paymentId) });
                } else {
                    // Call MP partial refund endpoint
                    const resp = await fetch(`https://api.mercadopago.com/v1/payments/${order.paymentId}/refunds`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${accessToken}`,
                            'Content-Type': 'application/json',
                            'X-Idempotency-Key': `rma-refund-${returnId}-${Date.now()}`,
                        },
                        body: JSON.stringify({ amount: netAmountToRefund }),
                    });
                    refundResult = await resp.json();
                }
                mpRefundId = refundResult?.id ? String(refundResult.id) : null;
                console.log(`[resolveReturnFinancials] ✅ Mercado Pago refund executed:`, refundResult);
            } catch (mpErr: any) {
                console.error('[resolveReturnFinancials] MercadoPago refund error:', mpErr);
                throw new functions.https.HttpsError('internal', `Error al emitir reembolso en Mercado Pago: ${mpErr?.message || 'Error desconocido'}`);
            }
        }
    }

    const historyEntry = {
        status: 'resolved',
        timestamp: nowTimestamp,
        actor: {
            uid: staffUid,
            displayName: staffName,
            role: 'FINANCE',
        },
        note: `Resolución financiera completada (${resolutionType}). Monto: $${netAmountToRefund}. ${notes || ''}`,
    };

    // Update return document
    await returnRef.update({
        status: 'resolved',
        financialResolution: {
            resolutionType,
            refundAmount: netAmountToRefund,
            restockFee: finalRestockFee,
            ...(mpRefundId && { mpRefundId }),
            completedAt: nowTimestamp,
            completedBy: staffUid,
            completedByName: staffName,
            notes: notes || '',
        },
        updatedAt: nowTimestamp,
        history: admin.firestore.FieldValue.arrayUnion(historyEntry),
    });

    // Update order status
    await orderRef.update({
        status: 'returned',
        returnStatus: 'resolved',
        refundStatus: 'PROCESSED',
        refundAmount: netAmountToRefund,
        updatedAt: nowTimestamp,
        history: admin.firestore.FieldValue.arrayUnion({
            status: 'returned',
            timestamp: nowTimestamp,
            note: `Devolución ${returnDoc.returnNumber} resuelta vía ${resolutionType}.`,
            updatedByActor: { uid: staffUid, displayName: staffName, role: 'FINANCE' },
            action: 'return_resolved',
        }),
    });

    console.log(`[resolveReturnFinancials] ✅ Return ${returnId} resolved and order ${returnDoc.orderId} marked returned.`);

    return {
        success: true,
        resolutionType,
        refundAmount: netAmountToRefund,
        message: 'Resolución financiera aplicada y pedido actualizado a Devuelto.',
    };
});
