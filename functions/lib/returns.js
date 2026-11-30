"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveReturnFinancials = exports.completeWarehouseInspection = exports.reviewReturnRequest = exports.createOnBehalfReturn = exports.submitReturnRequest = void 0;
/**
 * returns.ts
 * Order Returns and Warranty (RMA) management:
 * submitReturnRequest, createOnBehalfReturn, reviewReturnRequest,
 * completeWarehouseInspection, resolveReturnFinancials.
 *
 * Mandatory rule: All returns must be reviewed and authorized by a human operator
 * before physical return processing or refund execution.
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const mercadopago_1 = require("mercadopago");
const shared_1 = require("./shared");
/**
 * Customer-facing: submit a return request for a delivered web order
 */
exports.submitReturnRequest = functions.https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
    const { orderId, items, photos, reason, notes } = data;
    if (!orderId || !items || !Array.isArray(items) || items.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId y al menos un producto a devolver son requeridos.');
    }
    const orderRef = shared_1.db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'El pedido no fue encontrado.');
    }
    const order = orderSnap.data();
    // ── Ownership check ────────────────────────────────────────────────────────
    const callerUid = (_b = (_a = context.auth) === null || _a === void 0 ? void 0 : _a.uid) !== null && _b !== void 0 ? _b : null;
    const orderUid = (_f = (_d = (_c = order.customer) === null || _c === void 0 ? void 0 : _c.uid) !== null && _d !== void 0 ? _d : (_e = order.customer) === null || _e === void 0 ? void 0 : _e.id) !== null && _f !== void 0 ? _f : null;
    const guestSessionId = (_g = data.sessionId) !== null && _g !== void 0 ? _g : null;
    const orderSessionId = (_h = order.sessionId) !== null && _h !== void 0 ? _h : null;
    const isOwner = (callerUid && orderUid && callerUid === orderUid)
        || (guestSessionId && orderSessionId && guestSessionId === orderSessionId);
    if (!isOwner) {
        throw new functions.https.HttpsError('permission-denied', 'No tienes permiso para solicitar devolución de este pedido.');
    }
    // ── Check global returns config ────────────────────────────────────────────
    const websiteConfig = await (0, shared_1.getWebsiteConfig)();
    const returnConfig = (_j = websiteConfig === null || websiteConfig === void 0 ? void 0 : websiteConfig.returns) !== null && _j !== void 0 ? _j : {};
    if (returnConfig.enabled === false) {
        throw new functions.https.HttpsError('failed-precondition', 'El servicio de devoluciones en línea se encuentra temporalmente en mantenimiento. Por favor contáctanos por WhatsApp.');
    }
    // ── Eligibility: order status ──────────────────────────────────────────────
    if (!['delivered', 'shipped'].includes(order.status)) {
        throw new functions.https.HttpsError('failed-precondition', 'Solo se pueden solicitar devoluciones de pedidos entregados o en tránsito.');
    }
    // ── Eligibility: Return window ─────────────────────────────────────────────
    const windowDays = Number((_k = returnConfig.returnWindowDays) !== null && _k !== void 0 ? _k : 30);
    const windowMs = windowDays * 24 * 60 * 60 * 1000;
    const orderTimestamp = ((_l = order.deliveredAt) === null || _l === void 0 ? void 0 : _l.toMillis) ? order.deliveredAt.toMillis() : (((_m = order.createdAt) === null || _m === void 0 ? void 0 : _m.toMillis) ? order.createdAt.toMillis() : Date.now());
    const now = Date.now();
    if (now - orderTimestamp > windowMs) {
        throw new functions.https.HttpsError('deadline-exceeded', `La ventana de devolución de ${windowDays} días naturales para este pedido ha expirado. Contáctanos para evaluar tu caso de garantía.`);
    }
    // ── Photo requirement check ────────────────────────────────────────────────
    if (returnConfig.requirePhotoEvidence !== false && (!photos || !Array.isArray(photos) || photos.length === 0)) {
        throw new functions.https.HttpsError('invalid-argument', 'Es obligatorio adjuntar fotografías de evidencia para procesar tu solicitud.');
    }
    // ── Active Return check ────────────────────────────────────────────────────
    const existingReturnSnap = await shared_1.db.collection('returns')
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
            name: ((_o = order.customer) === null || _o === void 0 ? void 0 : _o.name) || ((_p = order.customer) === null || _p === void 0 ? void 0 : _p.displayName) || 'Cliente',
            phone: ((_q = order.customer) === null || _q === void 0 ? void 0 : _q.phone) || '',
            email: ((_r = order.customer) === null || _r === void 0 ? void 0 : _r.email) || '',
        },
        items: items.map((i) => ({
            productId: i.productId,
            productName: i.productName || '',
            sku: i.sku || '',
            measure: i.measure || '',
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            reason: i.reason || reason || 'WRONG_ITEM',
            notes: i.notes || notes || '',
        })),
        photos: (photos || []).map((p) => ({
            url: p.url || p,
            type: p.type || 'full_tire',
            uploadedAt: nowTimestamp,
            note: p.note || '',
        })),
        review: {
            decision: 'pending',
            restockFeePercentage: Number((_s = returnConfig.restockFeePercentage) !== null && _s !== void 0 ? _s : 10),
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
                    displayName: ((_t = order.customer) === null || _t === void 0 ? void 0 : _t.name) || 'Cliente',
                    role: 'CUSTOMER',
                },
                note: notes || 'Solicitud de devolución ingresada por el cliente',
            }
        ]
    };
    const returnRef = await shared_1.db.collection('returns').add(returnData);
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
exports.createOnBehalfReturn = functions.https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para registrar devoluciones.');
    }
    const { orderId, items, photos, reason, shippingMethod, branchId, notes } = data;
    if (!orderId || !items || !Array.isArray(items) || items.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId y artículos son requeridos.');
    }
    const orderRef = shared_1.db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Pedido no encontrado.');
    }
    const order = orderSnap.data();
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
            uid: ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.uid) || ((_b = order.customer) === null || _b === void 0 ? void 0 : _b.id) || null,
            name: ((_c = order.customer) === null || _c === void 0 ? void 0 : _c.name) || 'Cliente Asistido',
            phone: ((_d = order.customer) === null || _d === void 0 ? void 0 : _d.phone) || '',
            email: ((_e = order.customer) === null || _e === void 0 ? void 0 : _e.email) || '',
        },
        items: items.map((i) => ({
            productId: i.productId,
            productName: i.productName || '',
            sku: i.sku || '',
            measure: i.measure || '',
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            reason: i.reason || reason || 'WRONG_ITEM',
            notes: i.notes || '',
        })),
        photos: (photos || []).map((p) => ({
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
    const returnRef = await shared_1.db.collection('returns').add(returnData);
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
exports.reviewReturnRequest = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para revisar devoluciones.');
    }
    const { returnId, decision, decisionNote, resolutionType, shippingMethod, branchId, labelUrl, trackingNumber, carrier } = data;
    if (!returnId || !decision || !['approved', 'rejected', 'info_needed'].includes(decision)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y decision (approved|rejected|info_needed) son requeridos.');
    }
    const returnRef = shared_1.db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud de devolución no encontrada.');
    }
    const returnDoc = returnSnap.data();
    const staffUid = context.auth.uid;
    const staffEmail = context.auth.token.email || 'operador';
    const staffName = context.auth.token.name || staffEmail;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();
    let newStatus = returnDoc.status;
    let noteText = decisionNote || '';
    if (decision === 'approved') {
        newStatus = 'authorized';
        noteText = noteText || `Devolución autorizada por ${staffName}.`;
    }
    else if (decision === 'rejected') {
        newStatus = 'rejected';
        noteText = noteText || `Devolución rechazada por ${staffName}. Motivo: ${decisionNote}`;
    }
    else if (decision === 'info_needed') {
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
    const updates = {
        status: newStatus,
        updatedAt: nowTimestamp,
        review: Object.assign(Object.assign(Object.assign({}, returnDoc.review), { reviewedBy: staffUid, reviewedByName: staffName, reviewedAt: nowTimestamp, decision, decisionNote: decisionNote || '' }), (resolutionType && { resolutionType })),
        shipping: Object.assign(Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({}, returnDoc.shipping), (shippingMethod && { method: shippingMethod })), (branchId && { branchId })), (labelUrl && { labelUrl })), (trackingNumber && { trackingNumber })), (carrier && { carrier })),
        history: admin.firestore.FieldValue.arrayUnion(historyEntry),
    };
    await returnRef.update(updates);
    // Update parent order
    const orderRef = shared_1.db.collection('orders').doc(returnDoc.orderId);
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
exports.completeWarehouseInspection = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para registrar inspecciones.');
    }
    const { returnId, result, tireWasMounted, residualTreadDepthMm, notes } = data;
    if (!returnId || !result || !['RESTOCK_NEW', 'SCRAP_WARRANTY', 'REJECTED_DAMAGED'].includes(result)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y resultado técnico válido son requeridos.');
    }
    const returnRef = shared_1.db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud de devolución no encontrada.');
    }
    const returnDoc = returnSnap.data();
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
                await shared_1.db.collection('inventory_ledger').add({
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
            }
            catch (err) {
                console.error(`[completeWarehouseInspection] Error logging ledger for product ${item.productId}:`, err);
            }
        }
    }
    // Update parent order
    await shared_1.db.collection('orders').doc(returnDoc.orderId).update({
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
exports.resolveReturnFinancials = functions.https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para procesar resoluciones financieras.');
    }
    const { returnId, resolutionType, restockFee, refundAmount, notes } = data;
    if (!returnId || !resolutionType || !['refund', 'exchange', 'store_credit'].includes(resolutionType)) {
        throw new functions.https.HttpsError('invalid-argument', 'returnId y tipo de resolución son requeridos.');
    }
    const returnRef = shared_1.db.collection('returns').doc(returnId);
    const returnSnap = await returnRef.get();
    if (!returnSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Solicitud no encontrada.');
    }
    const returnDoc = returnSnap.data();
    const orderRef = shared_1.db.collection('orders').doc(returnDoc.orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Orden no encontrada.');
    }
    const order = orderSnap.data();
    const staffUid = context.auth.uid;
    const staffEmail = context.auth.token.email || 'staff';
    const staffName = context.auth.token.name || staffEmail;
    const nowTimestamp = admin.firestore.FieldValue.serverTimestamp();
    let mpRefundId = null;
    const finalRefundAmount = refundAmount !== undefined ? Number(refundAmount) : returnDoc.totalRefundRequested;
    const finalRestockFee = restockFee !== undefined ? Number(restockFee) : 0;
    const netAmountToRefund = Math.max(0, finalRefundAmount - finalRestockFee);
    // If refund via Mercado Pago
    if (resolutionType === 'refund' && order.paymentId && order.paymentStatus === 'approved') {
        const integrationsConfig = await (0, shared_1.getIntegrationsConfig)();
        const accessToken = (_a = integrationsConfig === null || integrationsConfig === void 0 ? void 0 : integrationsConfig.mercadopago) === null || _a === void 0 ? void 0 : _a.accessToken;
        if (accessToken) {
            const mpClient = new mercadopago_1.MercadoPagoConfig({ accessToken, options: { timeout: 10000 } });
            const paymentApi = new mercadopago_1.Payment(mpClient);
            try {
                // If netAmountToRefund equals total order total, cancel full, otherwise partial refund
                let refundResult;
                if (netAmountToRefund >= (order.total || 0)) {
                    refundResult = await paymentApi.cancel({ id: Number(order.paymentId) });
                }
                else {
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
                mpRefundId = (refundResult === null || refundResult === void 0 ? void 0 : refundResult.id) ? String(refundResult.id) : null;
                console.log(`[resolveReturnFinancials] ✅ Mercado Pago refund executed:`, refundResult);
            }
            catch (mpErr) {
                console.error('[resolveReturnFinancials] MercadoPago refund error:', mpErr);
                throw new functions.https.HttpsError('internal', `Error al emitir reembolso en Mercado Pago: ${(mpErr === null || mpErr === void 0 ? void 0 : mpErr.message) || 'Error desconocido'}`);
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
        financialResolution: Object.assign(Object.assign({ resolutionType, refundAmount: netAmountToRefund, restockFee: finalRestockFee }, (mpRefundId && { mpRefundId })), { completedAt: nowTimestamp, completedBy: staffUid, completedByName: staffName, notes: notes || '' }),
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
//# sourceMappingURL=returns.js.map