"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.meliBackfillReadyToShip = exports.meliResyncOrder = exports.meliCheckOrders = exports.getMeliRawOrderDebug = exports.meliShipmentPoller = exports.runMeliShipmentPollAndPrefetch = exports.meliWebhook = void 0;
/**
 * meli-webhook.ts
 * MercadoLibre real-time webhooks: meliWebhook (onRequest),
 * getMeliRawOrderDebug (HTTP), processAndSaveMeliOrderById/FromData (internal).
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const meli_shared_1 = require("./meli-shared");
exports.meliWebhook = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2;
    try {
        const payload = req.body;
        // --- 1) Temporary Webhook Activity Log ---
        try {
            await shared_1.db.collection('meli_webhook_logs').add({
                topic: (payload === null || payload === void 0 ? void 0 : payload.topic) || 'unknown',
                resource: (payload === null || payload === void 0 ? void 0 : payload.resource) || 'unknown',
                payload: payload || {},
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }
        catch (logErr) {
            console.error('[Meli Webhook] Failed to write to log:', logErr);
        }
        // --- 2) Process Orders (orders_v2 topic) ---
        if (payload && payload.topic === 'orders_v2' && payload.resource) {
            console.log(`[Meli Webhook] Processing event for resource: ${payload.resource}`);
            const configDoc = await shared_1.db.collection('config').doc('integrations').get();
            const meliConfig = (_a = configDoc.data()) === null || _a === void 0 ? void 0 : _a.meli;
            if (!meliConfig || !meliConfig.accessToken)
                throw new Error('No access token');
            const headers = { 'Authorization': `Bearer ${meliConfig.accessToken}` };
            // Fetch the resource — may be a pack or a single order
            const resourceUrl = `https://api.mercadolibre.com${payload.resource}`;
            const resourceRes = await fetch(resourceUrl, { headers });
            if (!resourceRes.ok)
                throw new Error(`Failed to fetch resource: ${resourceRes.status}`);
            const resourceData = await resourceRes.json();
            // ── PACK ORDER HANDLING ────────────────────────────────────────────
            let singleOrderId = null;
            if (resourceData.order_items) {
                singleOrderId = String(resourceData.id);
            }
            else if (resourceData.orders && Array.isArray(resourceData.orders)) {
                for (const packOrder of resourceData.orders) {
                    const orderId = String(packOrder.id || packOrder.order_id);
                    await processAndSaveMeliOrderById(orderId, meliConfig.accessToken, headers);
                }
            }
            else if (payload.resource.includes('/orders/')) {
                const idMatch = payload.resource.match(/\/orders\/(\d+)/);
                if (idMatch)
                    singleOrderId = idMatch[1];
            }
            if (singleOrderId) {
                const moRes = await fetch(`https://api.mercadolibre.com/orders/${singleOrderId}`, { headers });
                if (!moRes.ok)
                    throw new Error(`Failed to fetch order ${singleOrderId}: ${moRes.status}`);
                const mo = await moRes.json();
                // Append a statusHistory event for order-level status changes
                try {
                    const fsSnap = await shared_1.db.collection('orders')
                        .where('orderId', '==', `ML-${singleOrderId}`)
                        .limit(1).get();
                    if (!fsSnap.empty) {
                        const prevData = fsSnap.docs[0].data();
                        const newOrderStatus = (_b = mo.status) !== null && _b !== void 0 ? _b : 'unknown';
                        const prevOrderStatus = (_c = prevData['status']) !== null && _c !== void 0 ? _c : null;
                        if (newOrderStatus !== prevOrderStatus) {
                            const event = {
                                ts: admin.firestore.FieldValue.serverTimestamp(),
                                source: 'meli_webhook',
                                topic: 'orders_v2',
                                internalStatus: newOrderStatus,
                                prevInternalStatus: prevOrderStatus,
                                note: `Estado de orden cambió: ${prevOrderStatus} → ${newOrderStatus}`,
                                actor: 'meli_platform',
                            };
                            await fsSnap.docs[0].ref.update({
                                statusHistory: admin.firestore.FieldValue.arrayUnion(event),
                            });
                        }
                    }
                }
                catch (logErr) {
                    console.warn('[Meli Webhook] orders_v2 statusHistory log failed:', logErr);
                }
                await (0, meli_shared_1.processAndSaveMeliOrderFromData)(mo, meliConfig.accessToken);
            }
        }
        // --- 3) Process Messages (Post-sale) & Questions (Pre-sale) ---
        if (payload && (payload.topic === 'messages' || payload.topic === 'questions') && payload.resource) {
            console.log(`[Meli Webhook] Processing ${payload.topic} for resource: ${payload.resource}`);
            const accessToken = await (0, meli_shared_1.getValidMeliToken)();
            const headers = { 'Authorization': `Bearer ${accessToken}` };
            let resourceUrl = `https://api.mercadolibre.com${payload.resource}`;
            if (payload.topic === 'messages' && !resourceUrl.includes('tag=post_sale')) {
                resourceUrl += (resourceUrl.includes('?') ? '&' : '?') + 'tag=post_sale';
            }
            try {
                const resourceRes = await fetch(resourceUrl, { headers });
                if (resourceRes.ok) {
                    const messageData = await resourceRes.json();
                    const docId = payload.resource.replace(/[^a-zA-Z0-9]/g, '_');
                    const firstMsg = Array.isArray(messageData === null || messageData === void 0 ? void 0 : messageData.messages) ? messageData.messages[0] : messageData;
                    const packFromResources = (_d = ((firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.message_resources) || []).find((r) => r.name === 'packs' || r.name === 'orders')) === null || _d === void 0 ? void 0 : _d.id;
                    await shared_1.db.collection('meli_communications').doc(docId).set({
                        topic: payload.topic,
                        resource: payload.resource,
                        data: messageData,
                        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                        createdAt: admin.firestore.FieldValue.serverTimestamp(),
                        senderId: ((_e = firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.from) === null || _e === void 0 ? void 0 : _e.user_id) || ((_f = firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.from) === null || _f === void 0 ? void 0 : _f.id) || (firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.sender_id) || null,
                        orderId: ((_g = firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.message_attachments) === null || _g === void 0 ? void 0 : _g.pack_id) || ((_h = firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.message_attachments) === null || _h === void 0 ? void 0 : _h.order_id) || packFromResources || null,
                        itemId: (firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.item_id) || null,
                        status: (firstMsg === null || firstMsg === void 0 ? void 0 : firstMsg.status) || null
                    }, { merge: true });
                    console.log(`[Meli Webhook] Successfully stored ${payload.topic} data for ${payload.resource}`);
                }
                else {
                    console.error(`[Meli Webhook] Failed to fetch ${payload.topic}: ${resourceRes.status}`);
                }
            }
            catch (err) {
                console.error(`[Meli Webhook] Error fetching ${payload.topic}:`, err);
            }
        }
        // --- 4) Process Shipment status updates ---
        // MeLi fires 'shipments' topic on every carrier scan:
        // label printed → picked up → in transit → out for delivery → delivered.
        // This gives us real-time granular status WITHOUT waiting for orders_v2.
        if (payload && payload.topic === 'shipments' && payload.resource) {
            console.log(`[Meli Webhook] Processing shipments event for: ${payload.resource}`);
            try {
                const configDoc = await shared_1.db.collection('config').doc('integrations').get();
                const meliConfig = (_j = configDoc.data()) === null || _j === void 0 ? void 0 : _j.meli;
                if (!(meliConfig === null || meliConfig === void 0 ? void 0 : meliConfig.accessToken)) {
                    console.warn('[Meli Webhook] No access token for shipments handler');
                }
                else {
                    const headers = { 'Authorization': `Bearer ${meliConfig.accessToken}`, 'x-format-new': 'true' };
                    const shipIdMatch = payload.resource.match(/\/shipments\/(\d+)/);
                    const shipmentId = shipIdMatch === null || shipIdMatch === void 0 ? void 0 : shipIdMatch[1];
                    if (!shipmentId)
                        throw new Error(`Could not extract shipment ID from: ${payload.resource}`);
                    // Fetch fresh shipment data
                    const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipmentId}`, { headers });
                    if (!shipRes.ok)
                        throw new Error(`Shipment fetch failed: ${shipRes.status}`);
                    const shipData = await shipRes.json();
                    const meliShipStatus = (_k = shipData.status) !== null && _k !== void 0 ? _k : null;
                    const meliSubstatus = (_l = shipData.substatus) !== null && _l !== void 0 ? _l : null;
                    const meliTrackingNumber = (_m = shipData.tracking_number) !== null && _m !== void 0 ? _m : null;
                    const meliCarrier = (_o = shipData.tracking_method) !== null && _o !== void 0 ? _o : null;
                    // Map shipment status → internal order status
                    let newInternalStatus = null;
                    if (meliShipStatus === 'handling' || meliShipStatus === 'ready_to_ship')
                        newInternalStatus = 'processing';
                    if (meliShipStatus === 'shipped' || meliSubstatus === 'picked_up' || meliSubstatus === 'in_hub')
                        newInternalStatus = 'shipped';
                    if (meliShipStatus === 'delivered')
                        newInternalStatus = 'delivered';
                    if (meliShipStatus === 'not_delivered' || meliSubstatus === 'returning_to_sender')
                        newInternalStatus = 'not_delivered';
                    if (meliShipStatus === 'cancelled')
                        newInternalStatus = 'cancelled';
                    const rawDateShipped = (_s = (_q = (_p = shipData === null || shipData === void 0 ? void 0 : shipData.status_history) === null || _p === void 0 ? void 0 : _p.date_shipped) !== null && _q !== void 0 ? _q : (_r = shipData === null || shipData === void 0 ? void 0 : shipData.dates) === null || _r === void 0 ? void 0 : _r.date_shipped) !== null && _s !== void 0 ? _s : null;
                    const rawDateDelivered = (_w = (_u = (_t = shipData === null || shipData === void 0 ? void 0 : shipData.status_history) === null || _t === void 0 ? void 0 : _t.date_delivered) !== null && _u !== void 0 ? _u : (_v = shipData === null || shipData === void 0 ? void 0 : shipData.dates) === null || _v === void 0 ? void 0 : _v.date_delivered) !== null && _w !== void 0 ? _w : null;
                    // Find the order in Firestore by shippingId
                    const ordersSnap = await shared_1.db.collection('orders')
                        .where('shippingId', '==', String(shipmentId))
                        .limit(1)
                        .get();
                    if (ordersSnap.empty) {
                        console.warn(`[Meli Webhook] Shipment ${shipmentId}: no matching order found in Firestore`);
                    }
                    else {
                        const orderRef = ordersSnap.docs[0].ref;
                        const prevData = ordersSnap.docs[0].data();
                        const prevMeliShipStatus = (_x = prevData['meliShipStatus']) !== null && _x !== void 0 ? _x : null;
                        const prevMeliSubstatus = (_y = prevData['meliSubstatus']) !== null && _y !== void 0 ? _y : null;
                        const prevInternalStatus = (_z = prevData['status']) !== null && _z !== void 0 ? _z : null;
                        const labelDownloadedAt = (_0 = prevData['labelDownloadedAt']) !== null && _0 !== void 0 ? _0 : null;
                        // ── Detect external label print ────────────────────────────────────
                        // Note: Calling GET /shipment_labels during server prefetch causes MeLi
                        // to transition substatus from 'ready_to_print' to 'printed'.
                        // Therefore, if labelAutoFetchedAt or meliLabelCached or willPrefetchNow is set,
                        // this transition was triggered by our server prefetch — NOT an external print!
                        const labelAutoFetchedAt = (_1 = prevData['labelAutoFetchedAt']) !== null && _1 !== void 0 ? _1 : null;
                        const meliLabelCached = !!prevData['meliLabelCached'];
                        const isMeliClassic = prevData['fulfillmentType'] !== 'platform';
                        const trackingChanged = !!meliTrackingNumber &&
                            !!prevData['labelFetchedTrackingNumber'] &&
                            meliTrackingNumber !== prevData['labelFetchedTrackingNumber'];
                        const willPrefetchNow = isMeliClassic &&
                            meliShipStatus === 'ready_to_ship' &&
                            (!meliLabelCached || trackingChanged);
                        const isPrintedExternally = meliSubstatus === 'printed' &&
                            prevMeliSubstatus !== 'printed' &&
                            !labelDownloadedAt &&
                            !labelAutoFetchedAt &&
                            !meliLabelCached &&
                            !willPrefetchNow;
                        // Build human-readable event note
                        const note = buildShipmentNote(meliShipStatus, meliSubstatus, isPrintedExternally, !!(labelAutoFetchedAt || meliLabelCached || willPrefetchNow));
                        const actor = isPrintedExternally ? 'meli_platform' : 'meli_platform';
                        // Build statusHistory event (only append if something actually changed)
                        const hasStatusChange = meliShipStatus !== prevMeliShipStatus ||
                            meliSubstatus !== prevMeliSubstatus ||
                            (!!newInternalStatus && newInternalStatus !== prevInternalStatus);
                        const patch = {
                            meliShipStatus,
                            meliSubstatus,
                            meliTrackingNumber,
                            meliCarrier,
                            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                        };
                        if (newInternalStatus)
                            patch.status = newInternalStatus;
                        if (rawDateShipped)
                            patch.shippedAt = new Date(rawDateShipped);
                        if (rawDateDelivered)
                            patch.deliveredAt = new Date(rawDateDelivered);
                        if (isPrintedExternally)
                            patch.labelPrintedExternallyAt = admin.firestore.FieldValue.serverTimestamp();
                        // Append to statusHistory[] if there's a meaningful transition
                        if (hasStatusChange) {
                            const event = {
                                ts: admin.firestore.Timestamp.now(),
                                source: 'meli_webhook',
                                topic: 'shipments',
                                meliShipStatus,
                                meliSubstatus,
                                prevMeliShipStatus,
                                prevMeliSubstatus,
                                note,
                                actor,
                            };
                            if (newInternalStatus && newInternalStatus !== prevInternalStatus) {
                                event['internalStatus'] = newInternalStatus;
                                event['prevInternalStatus'] = prevInternalStatus;
                            }
                            if (meliTrackingNumber)
                                event['trackingNumber'] = meliTrackingNumber;
                            patch.statusHistory = admin.firestore.FieldValue.arrayUnion(event);
                        }
                        await orderRef.set(patch, { merge: true });
                        console.log(`[Meli Webhook] Shipment ${shipmentId} → ` +
                            `status=${meliShipStatus} substatus=${meliSubstatus} ` +
                            `→ order patched (status=${newInternalStatus !== null && newInternalStatus !== void 0 ? newInternalStatus : 'unchanged'})` +
                            (isPrintedExternally ? ' ⚠️ EXTERNAL PRINT DETECTED' : ''));
                        if (willPrefetchNow) {
                            await (0, meli_shared_1.prefetchMeliShippingLabel)(String(shipmentId), ordersSnap.docs[0].id, meliConfig.accessToken, meliTrackingNumber, trackingChanged);
                        }
                    }
                }
            }
            catch (shipErr) {
                console.error('[Meli Webhook] Shipments handler error:', (_2 = shipErr === null || shipErr === void 0 ? void 0 : shipErr.message) !== null && _2 !== void 0 ? _2 : shipErr);
            }
        }
    }
    catch (err) {
        console.error('[Meli Webhook] Error processing payload:', err);
    }
    finally {
        res.status(200).send('OK');
    }
});
// ── Shipment event note builder ──────────────────────────────────────────────
// Generates a human-readable note for each shipment status/substatus transition.
function buildShipmentNote(status, substatus, externalPrint, autoPrefetched = false) {
    var _a, _b;
    const key = `${status}/${substatus !== null && substatus !== void 0 ? substatus : ''}`;
    const printedNote = externalPrint
        ? '⚠️ Etiqueta impresa directamente en la plataforma MeLi (fuera de la app interna)'
        : autoPrefetched
            ? '⚡ Guía precargada automáticamente en servidor — lista para consulta e impresión'
            : 'Etiqueta impresa';
    const notes = {
        'handling/ready_to_print': 'Etiqueta generada, pendiente de impresión',
        'handling/printed': printedNote,
        'handling/': 'En preparación (sin substatus)',
        'ready_to_ship/ready_to_print': 'Guía liberada por Mercado Libre, pendiente de impresión',
        'ready_to_ship/printed': printedNote,
        'ready_to_ship/': 'Esperando recolección del transportista',
        'ready_to_ship/ready_to_ship': 'Esperando recolección del transportista',
        'shipped/': 'Recolectado por el transportista — en tránsito',
        'shipped/in_hub': 'En almacén del transportista',
        'shipped/out_for_delivery': '🚚 En camino para entrega al comprador',
        'delivered/': '✅ Entregado al comprador',
        'not_delivered/': '❌ No entregado — intento fallido',
        'not_delivered/returning_to_sender': '↩️ En retorno al remitente',
        'cancelled/': 'Envío cancelado',
    };
    return (_b = (_a = notes[key]) !== null && _a !== void 0 ? _a : notes[`${status}/`]) !== null && _b !== void 0 ? _b : `${status}${substatus ? ' / ' + substatus : ''}`;
}
/**
 * Shared Shipment Poller & Guía Prefetcher.
 * Scans all active MercadoLibre orders in 'processing' or 'pending' state:
 *  1. Syncs real-time shipment status from /shipments/{id} (catching missed webhooks so shipped/delivered orders update immediately)
 *  2. Prefetches PDF + ZPL2 Guías into Firebase Storage for any MeLi Classic order in 'ready_to_ship' state
 */
async function runMeliShipmentPollAndPrefetch() {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s;
    const configDoc = await shared_1.db.collection('config').doc('integrations').get();
    const meliConfig = (_a = configDoc.data()) === null || _a === void 0 ? void 0 : _a.meli;
    if (!(meliConfig === null || meliConfig === void 0 ? void 0 : meliConfig.accessToken)) {
        console.warn('[ShipmentPoller] No MeLi access token — skipping');
        return { checked: 0, updatedStatus: 0, prefetchedLabels: 0, details: [] };
    }
    const headers = { 'Authorization': `Bearer ${meliConfig.accessToken}`, 'x-format-new': 'true' };
    // Query MercadoLibre orders that are in-flight ('processing' or 'pending')
    // Fix: orders use sourceChannel === 'mercadolibre' (not channel)
    const snap = await shared_1.db.collection('orders')
        .where('sourceChannel', '==', 'mercadolibre')
        .where('status', 'in', ['processing', 'pending'])
        .limit(150)
        .get();
    if (snap.empty) {
        console.log('[ShipmentPoller] No active processing/pending MeLi orders — nothing to do');
        return { checked: 0, updatedStatus: 0, prefetchedLabels: 0, details: [] };
    }
    let updatedStatus = 0;
    let prefetchedLabels = 0;
    const details = [];
    for (const docSnap of snap.docs) {
        const data = docSnap.data();
        const shipmentId = data['shippingId'] ? String(data['shippingId']) : null;
        if (!shipmentId)
            continue;
        try {
            const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipmentId}`, { headers });
            if (!shipRes.ok)
                continue;
            const shipData = await shipRes.json();
            const newMeliShipStatus = (_b = shipData.status) !== null && _b !== void 0 ? _b : null;
            const newMeliSubstatus = (_c = shipData.substatus) !== null && _c !== void 0 ? _c : null;
            const prevMeliShipStatus = (_d = data['meliShipStatus']) !== null && _d !== void 0 ? _d : null;
            const prevMeliSubstatus = (_e = data['meliSubstatus']) !== null && _e !== void 0 ? _e : null;
            const meliTrackingNumber = (_f = shipData.tracking_number) !== null && _f !== void 0 ? _f : null;
            const meliCarrier = (_g = shipData.tracking_method) !== null && _g !== void 0 ? _g : null;
            let newInternalStatus = null;
            if (newMeliShipStatus === 'handling' || newMeliShipStatus === 'ready_to_ship')
                newInternalStatus = 'processing';
            if (newMeliShipStatus === 'shipped' || newMeliSubstatus === 'picked_up' || newMeliSubstatus === 'in_hub')
                newInternalStatus = 'shipped';
            if (newMeliShipStatus === 'delivered')
                newInternalStatus = 'delivered';
            if (newMeliShipStatus === 'not_delivered' || newMeliSubstatus === 'returning_to_sender')
                newInternalStatus = 'not_delivered';
            if (newMeliShipStatus === 'cancelled')
                newInternalStatus = 'cancelled';
            const isMeliClassic = data['fulfillmentType'] !== 'platform';
            const trackingChanged = !!meliTrackingNumber &&
                !!data['labelFetchedTrackingNumber'] &&
                meliTrackingNumber !== data['labelFetchedTrackingNumber'];
            const needsPrefetch = isMeliClassic &&
                newMeliShipStatus === 'ready_to_ship' &&
                newMeliSubstatus !== 'picked_up' &&
                newMeliSubstatus !== 'in_hub' &&
                (!data['meliLabelCached'] || trackingChanged);
            const hasChange = newMeliShipStatus !== prevMeliShipStatus ||
                newMeliSubstatus !== prevMeliSubstatus ||
                (!!newInternalStatus && newInternalStatus !== data['status']);
            let labelCachedNow = !!data['meliLabelCached'];
            if (hasChange) {
                const labelDownloadedAt = (_h = data['labelDownloadedAt']) !== null && _h !== void 0 ? _h : null;
                const labelAutoFetchedAt = (_j = data['labelAutoFetchedAt']) !== null && _j !== void 0 ? _j : null;
                const isPrintedExternally = newMeliSubstatus === 'printed' &&
                    prevMeliSubstatus !== 'printed' &&
                    !labelDownloadedAt &&
                    !labelAutoFetchedAt &&
                    !data['meliLabelCached'] &&
                    !needsPrefetch;
                const note = buildShipmentNote(newMeliShipStatus, newMeliSubstatus, isPrintedExternally, !!(labelAutoFetchedAt || data['meliLabelCached'] || needsPrefetch));
                const event = {
                    ts: admin.firestore.Timestamp.now(),
                    source: 'meli_api_poll',
                    topic: 'poll',
                    meliShipStatus: newMeliShipStatus,
                    meliSubstatus: newMeliSubstatus,
                    prevMeliShipStatus,
                    prevMeliSubstatus,
                    note,
                    actor: isPrintedExternally ? 'meli_platform' : 'meli_platform',
                };
                if (newInternalStatus && newInternalStatus !== data['status']) {
                    event['internalStatus'] = newInternalStatus;
                    event['prevInternalStatus'] = data['status'];
                }
                if (meliTrackingNumber)
                    event['trackingNumber'] = meliTrackingNumber;
                const rawDateShipped = (_o = (_l = (_k = shipData === null || shipData === void 0 ? void 0 : shipData.status_history) === null || _k === void 0 ? void 0 : _k.date_shipped) !== null && _l !== void 0 ? _l : (_m = shipData === null || shipData === void 0 ? void 0 : shipData.dates) === null || _m === void 0 ? void 0 : _m.date_shipped) !== null && _o !== void 0 ? _o : null;
                const rawDateDelivered = (_s = (_q = (_p = shipData === null || shipData === void 0 ? void 0 : shipData.status_history) === null || _p === void 0 ? void 0 : _p.date_delivered) !== null && _q !== void 0 ? _q : (_r = shipData === null || shipData === void 0 ? void 0 : shipData.dates) === null || _r === void 0 ? void 0 : _r.date_delivered) !== null && _s !== void 0 ? _s : null;
                const patch = {
                    meliShipStatus: newMeliShipStatus,
                    meliSubstatus: newMeliSubstatus,
                    meliTrackingNumber,
                    meliCarrier,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                    statusHistory: admin.firestore.FieldValue.arrayUnion(event),
                };
                if (newInternalStatus)
                    patch.status = newInternalStatus;
                if (rawDateShipped)
                    patch.shippedAt = new Date(rawDateShipped);
                if (rawDateDelivered)
                    patch.deliveredAt = new Date(rawDateDelivered);
                if (isPrintedExternally)
                    patch.labelPrintedExternallyAt = admin.firestore.FieldValue.serverTimestamp();
                await docSnap.ref.set(patch, { merge: true });
                updatedStatus++;
                console.log(`[ShipmentPoller] ${data['orderNumber'] || docSnap.id}: ` +
                    `${prevMeliShipStatus}/${prevMeliSubstatus} (${data['status']}) → ${newMeliShipStatus}/${newMeliSubstatus} (${newInternalStatus !== null && newInternalStatus !== void 0 ? newInternalStatus : data['status']})` +
                    (isPrintedExternally ? ' ⚠️ EXTERNAL PRINT' : ''));
            }
            if (needsPrefetch) {
                const ok = await (0, meli_shared_1.prefetchMeliShippingLabel)(shipmentId, docSnap.id, meliConfig.accessToken, meliTrackingNumber, trackingChanged);
                if (ok) {
                    prefetchedLabels++;
                    labelCachedNow = true;
                }
            }
            if (hasChange || needsPrefetch) {
                details.push({
                    orderNumber: data['orderNumber'] || docSnap.id,
                    shipmentId,
                    prevStatus: `${data['status']} (${prevMeliShipStatus}/${prevMeliSubstatus})`,
                    newStatus: `${newInternalStatus !== null && newInternalStatus !== void 0 ? newInternalStatus : data['status']} (${newMeliShipStatus}/${newMeliSubstatus})`,
                    meliShipStatus: newMeliShipStatus,
                    labelCached: labelCachedNow,
                });
            }
        }
        catch (orderErr) {
            console.warn(`[ShipmentPoller] Error processing order ${docSnap.id}:`, orderErr === null || orderErr === void 0 ? void 0 : orderErr.message);
        }
    }
    console.log(`[ShipmentPoller] Done — checked ${snap.size} orders, updatedStatus=${updatedStatus}, prefetchedLabels=${prefetchedLabels}`);
    return { checked: snap.size, updatedStatus, prefetchedLabels, details };
}
exports.runMeliShipmentPollAndPrefetch = runMeliShipmentPollAndPrefetch;
// ─── 15-Minute Shipment Polling Safety Net ────────────────────────────────────
// Catches status changes that the webhook might have missed (network issues,
// MeLi retry exhaustion, etc.) and prefetches Guías for ready_to_ship orders.
exports.meliShipmentPoller = functions
    .runWith({ timeoutSeconds: 300, memory: '512MB' })
    .pubsub.schedule('every 15 minutes')
    .onRun(async () => {
    var _a;
    console.log('[ShipmentPoller] Starting 15-minute poll & label prefetch cycle');
    try {
        await runMeliShipmentPollAndPrefetch();
    }
    catch (err) {
        console.error('[ShipmentPoller] Fatal error:', (_a = err === null || err === void 0 ? void 0 : err.message) !== null && _a !== void 0 ? _a : err);
    }
});
// ── Webhook helpers ─────────────────────────────────────────────────────────
async function processAndSaveMeliOrderById(orderId, token, headers) {
    const moRes = await fetch(`https://api.mercadolibre.com/orders/${orderId}`, { headers });
    if (!moRes.ok) {
        console.error(`[Meli Webhook] Could not fetch order ${orderId}: ${moRes.status}`);
        return;
    }
    const mo = await moRes.json();
    await (0, meli_shared_1.processAndSaveMeliOrderFromData)(mo, token);
}
exports.getMeliRawOrderDebug = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    try {
        const configDoc = await shared_1.db.collection('config').doc('integrations').get();
        const meliConfig = (_a = configDoc.data()) === null || _a === void 0 ? void 0 : _a.meli;
        if (!meliConfig || !meliConfig.accessToken || !meliConfig.userId) {
            res.status(400).json({ error: 'MercadoLibre is not connected.' });
            return;
        }
        // ── FAST PATH: check specific order IDs ──────────────────────────────
        const orderIdsParam = req.query.orderIds;
        if (orderIdsParam) {
            const token = meliConfig.accessToken;
            const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
            const orderIds = orderIdsParam.split(',').map((s) => s.trim().replace(/^ML-/i, ''));
            const results = [];
            for (const orderId of orderIds) {
                const orderRes = await fetch(`https://api.mercadolibre.com/orders/${orderId}`, { headers });
                const order = await orderRes.json();
                const shipId = (_b = order === null || order === void 0 ? void 0 : order.shipping) === null || _b === void 0 ? void 0 : _b.id;
                let ship = null;
                if (shipId) {
                    const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipId}`, { headers });
                    ship = await shipRes.json();
                }
                const fsSnap = await shared_1.db.collection('orders').where('orderId', '==', `ML-${orderId}`).limit(1).get();
                const fsData = fsSnap.empty ? null : fsSnap.docs[0].data();
                results.push({
                    orderId: `ML-${orderId}`,
                    meliOrder: order.error ? { error: order.error, message: order.message } : {
                        status: order.status, status_detail: order.status_detail,
                        date_created: order.date_created, last_updated: order.last_updated,
                        buyer: (_c = order.buyer) === null || _c === void 0 ? void 0 : _c.nickname, total: order.total_amount
                    },
                    meliShipment: ship ? {
                        status: ship.status, substatus: ship.substatus,
                        mode: ship.mode, logistic_type: ship.logistic_type,
                        tracking_number: (_d = ship.tracking_number) !== null && _d !== void 0 ? _d : null,
                        status_history: (_e = ship.status_history) !== null && _e !== void 0 ? _e : {}
                    } : null,
                    ourFirestore: fsData ? {
                        status: fsData['status'], meliShipStatus: (_f = fsData['meliShipStatus']) !== null && _f !== void 0 ? _f : null,
                        meliSubstatus: (_g = fsData['meliSubstatus']) !== null && _g !== void 0 ? _g : null, meliDelayed: (_h = fsData['meliDelayed']) !== null && _h !== void 0 ? _h : null
                    } : 'NOT_FOUND',
                    mismatch: fsData && ship ? (fsData['status'] === 'shipped' && ship.status === 'ready_to_ship'
                        ? '⚠ BUG: Firestore=shipped but MeLi=ready_to_ship (should be processing)'
                        : '✅ OK') : 'N/A'
                });
            }
            res.json({ results });
            return;
        }
        // ── END FAST PATH ────────────────────────────────────────────────────
        // Fetch ALL 2026 orders starting late Dec 2025 to catch timezone bleed (Mexico vs Argentina vs UTC)
        let offset = 0;
        const limit = 50;
        let hasMore = true;
        const allOrders = [];
        while (hasMore && offset < 2000) {
            const url = `https://api.mercadolibre.com/orders/search?seller=${meliConfig.userId}&order.date_created.from=2025-12-30T00:00:00.000-00:00&sort=date_desc&limit=${limit}&offset=${offset}`;
            const apiRes = await fetch(url, { headers: { 'Authorization': `Bearer ${meliConfig.accessToken}` } });
            if (!apiRes.ok)
                break;
            const json = await apiRes.json();
            const meliOrders = json.results || [];
            if (meliOrders.length === 0)
                break;
            allOrders.push(...meliOrders);
            offset += limit;
            if (json.paging && json.paging.total <= allOrders.length)
                hasMore = false;
        }
        // We want to test different mathematical grouping rules month-by-month for 2026
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const analysis = {};
        for (const mo of allOrders) {
            // Group by Mexico Time (UTC-6)
            const dateStr = mo.date_created || mo.date_closed;
            if (!dateStr)
                continue;
            const dateUTC = new Date(dateStr);
            const dateMX = new Date(dateUTC.getTime() - (6 * 60 * 60 * 1000));
            if (dateMX.getUTCFullYear() !== 2026)
                continue; // Only care about 2026
            const monthName = months[dateMX.getUTCMonth()];
            if (!analysis[monthName]) {
                analysis[monthName] = {
                    totalAmountIncCancelled: 0,
                    totalAmountActiveOnly: 0,
                    paidAmountActiveOnly: 0,
                    unitPriceSumActiveOnly: 0,
                    totalUnitsActiveOnly: 0,
                    totalUnitsIncCancelled: 0,
                    activeOrderCount: 0,
                    cancelledOrderCount: 0
                };
            }
            const isCancelled = (mo.status === 'cancelled' || mo.status === 'invalid');
            const m = analysis[monthName];
            m.totalAmountIncCancelled += (mo.total_amount || 0);
            let itemsQty = 0;
            let itemsSubtotal = 0;
            if (mo.order_items && Array.isArray(mo.order_items)) {
                mo.order_items.forEach((item) => {
                    itemsQty += (item.quantity || 0);
                    itemsSubtotal += (item.quantity * item.unit_price);
                });
            }
            m.totalUnitsIncCancelled += itemsQty;
            if (isCancelled) {
                m.cancelledOrderCount++;
            }
            else {
                m.activeOrderCount++;
                m.totalAmountActiveOnly += (mo.total_amount || 0);
                m.paidAmountActiveOnly += (mo.paid_amount || 0);
                m.unitPriceSumActiveOnly += itemsSubtotal;
                m.totalUnitsActiveOnly += itemsQty;
            }
        }
        res.status(200).json({
            success: true,
            totalScanned: allOrders.length,
            targetMatches: {
                "User Requested Jan": { sales: 275408, units: 343 },
                "User Requested Feb": { sales: 375912, units: 460 },
                "User Requested Mar": { sales: 170964, units: 216 }
            },
            analysis
        });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// ─── Phase 3: Abandoned Cart Detector ────────────────────────────────────────
//
// Scheduled function that runs every 30 minutes.
// Scans `carts/` and `guestCarts/` for docs where:
//   - status is 'active' or 'checkout_started'
//   - lastUpdated is older than ABANDON_THRESHOLD_MS (60 minutes)
//
// On match: sets status = 'abandoned' and writes a cartSnapshot event.
//
// Deploy with: firebase deploy --only functions:detectAbandonedCarts
//
// ─────────────────────────────────────────────────────────────────────────────
const ABANDON_THRESHOLD_MS = 60 * 60 * 1000; // 60 minutes
async function runAbandonedCartDetection() {
    const now = Date.now();
    const cutoff = admin.firestore.Timestamp.fromMillis(now - ABANDON_THRESHOLD_MS);
    const batch = shared_1.db.batch();
    let cartCount = 0;
    let guestCount = 0;
    // Helper: write a cartSnapshot event doc
    async function writeAbandonedSnapshot(data, collection_) {
        var _a, _b, _c, _d, _e;
        try {
            const items = (_a = data.items) !== null && _a !== void 0 ? _a : [];
            const cartValue = Array.isArray(items)
                ? items.reduce((sum, i) => { var _a; return sum + (((_a = i.product) === null || _a === void 0 ? void 0 : _a.price) || 0) * (i.quantity || 1); }, 0)
                : 0;
            await shared_1.db.collection('cartSnapshots').add({
                sessionId: (_b = data.sessionId) !== null && _b !== void 0 ? _b : 'unknown',
                userId: (_c = data.userId) !== null && _c !== void 0 ? _c : null,
                email: (_d = data.email) !== null && _d !== void 0 ? _d : null,
                event: 'abandoned_detected',
                items: items,
                cartValue,
                attribution: (_e = data.attribution) !== null && _e !== void 0 ? _e : null,
                createdAt: admin.firestore.Timestamp.now(),
                source: collection_,
            });
        }
        catch (e) {
            console.warn('[AbandonDetect] Snapshot write failed:', e);
        }
    }
    // ── Scan: carts/{uid} ──────────────────────────────────────────────────────
    const cartSnap = await shared_1.db.collection('carts')
        .where('status', 'in', ['active', 'checkout_started'])
        .where('lastUpdated', '<=', cutoff)
        .limit(200)
        .get();
    for (const docSnap of cartSnap.docs) {
        const data = docSnap.data();
        // Guard: require at least one item
        if (!Array.isArray(data.items) || data.items.length === 0)
            continue;
        batch.update(docSnap.ref, {
            status: 'abandoned',
            abandonedAt: admin.firestore.Timestamp.now(),
            lastUpdated: admin.firestore.Timestamp.now(),
        });
        await writeAbandonedSnapshot(data, 'carts');
        cartCount++;
    }
    // ── Scan: guestCarts/{sessionId} ───────────────────────────────────────────
    const guestSnap = await shared_1.db.collection('guestCarts')
        .where('status', 'in', ['active', 'checkout_started'])
        .where('lastUpdated', '<=', cutoff)
        .limit(200)
        .get();
    for (const docSnap of guestSnap.docs) {
        const data = docSnap.data();
        if (!Array.isArray(data.items) || data.items.length === 0)
            continue;
        batch.update(docSnap.ref, {
            status: 'abandoned',
            abandonedAt: admin.firestore.Timestamp.now(),
            lastUpdated: admin.firestore.Timestamp.now(),
        });
        await writeAbandonedSnapshot(data, 'guestCarts');
        guestCount++;
    }
    await batch.commit();
    const total = cartCount + guestCount;
    console.log(`[AbandonDetect] Marked ${total} carts as abandoned (${cartCount} auth, ${guestCount} guest).`);
    return { carts: cartCount, guests: guestCount, total };
}
// ── Scheduled: every 30 minutes ───────────────────────────────────────────────
/**
 * meliCheckOrders — Quick diagnostic + optional ingest.
 * Usage: GET ?orderIds=id1,id2[&ingest=true]
 * With ingest=true: also creates/updates the Firestore record for each order.
 */
exports.meliCheckOrders = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g;
    try {
        const token = await (0, meli_shared_1.getValidMeliToken)();
        const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
        const raw = req.query.orderIds || '';
        if (!raw) {
            res.status(400).json({ error: 'Pass ?orderIds=id1,id2' });
            return;
        }
        const shouldIngest = req.query.ingest === 'true';
        const orderIds = raw.split(',').map((s) => s.trim().replace(/^ML-/i, ''));
        const results = [];
        for (const orderId of orderIds) {
            const orderRes = await fetch(`https://api.mercadolibre.com/orders/${orderId}`, { headers });
            const order = await orderRes.json();
            const shipId = (_a = order === null || order === void 0 ? void 0 : order.shipping) === null || _a === void 0 ? void 0 : _a.id;
            let ship = null;
            if (shipId) {
                const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipId}`, { headers });
                ship = await shipRes.json();
            }
            // Optionally ingest/refresh the order in Firestore
            let ingestResult = null;
            if (shouldIngest && !order.error) {
                try {
                    await (0, meli_shared_1.processAndSaveMeliOrderFromData)(order, ship);
                    ingestResult = '✅ Ingested into Firestore';
                }
                catch (ie) {
                    ingestResult = `❌ Ingest failed: ${ie.message}`;
                }
            }
            const fsSnap = await shared_1.db.collection('orders').where('orderNumber', '==', `ML-${orderId}`).limit(1).get();
            const fsData = fsSnap.empty ? null : fsSnap.docs[0].data();
            const mismatch = fsData && ship
                ? fsData['status'] === 'shipped' && ship.status === 'ready_to_ship'
                    ? '⚠ BUG: Firestore=shipped but MeLi=ready_to_ship (should be processing)'
                    : `${fsData['status']} ↔ meli_ship:${ship.status} ✅`
                : 'N/A';
            results.push({
                orderId: `ML-${orderId}`,
                ingest: ingestResult,
                meliOrder: order.error ? { error: order.error, message: order.message } : {
                    status: order.status, status_detail: order.status_detail,
                    date_created: order.date_created, last_updated: order.last_updated,
                    buyer: (_b = order.buyer) === null || _b === void 0 ? void 0 : _b.nickname, total: order.total_amount
                },
                meliShipment: ship && !ship.error ? {
                    status: ship.status, substatus: ship.substatus,
                    mode: ship.mode, logistic_type: ship.logistic_type,
                    tracking_number: (_c = ship.tracking_number) !== null && _c !== void 0 ? _c : null,
                    status_history: (_d = ship.status_history) !== null && _d !== void 0 ? _d : {}
                } : { error: (_e = ship === null || ship === void 0 ? void 0 : ship.error) !== null && _e !== void 0 ? _e : 'no shipment' },
                ourFirestore: fsData ? {
                    status: fsData['status'],
                    meliShipStatus: (_f = fsData['meliShipStatus']) !== null && _f !== void 0 ? _f : null,
                    meliSubstatus: (_g = fsData['meliSubstatus']) !== null && _g !== void 0 ? _g : null
                } : 'NOT_FOUND',
                mismatch
            });
        }
        res.json({ results });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
/**
 * meliResyncOrder — Callable function.
 * Called from the Angular order detail "Re-sync MeLi" button.
 * Fetches fresh status from MeLi API and patches the Firestore order document.
 * Intentionally simple — only updates the fields we care about without
 * running the full ingest pipeline (which has many side effects).
 */
exports.meliResyncOrder = functions
    .runWith({ timeoutSeconds: 60, memory: '256MB' })
    .https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o;
    const orderId = (_a = data === null || data === void 0 ? void 0 : data.orderId) !== null && _a !== void 0 ? _a : '';
    console.log(`[meliResyncOrder] Called for orderId="${orderId}"`);
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId is required');
    }
    try {
        // ── Step 1: Load Firestore doc ─────────────────────────────────────────
        const fsRef = shared_1.db.collection('orders').doc(orderId);
        const fsSnap = await fsRef.get();
        if (!fsSnap.exists) {
            throw new functions.https.HttpsError('not-found', `Order "${orderId}" not found in Firestore`);
        }
        const fsData = fsSnap.data();
        console.log(`[meliResyncOrder] Found Firestore doc. externalOrderId=${fsData.externalOrderId}, orderNumber=${fsData.orderNumber}`);
        // ── Step 2: Resolve MeLi numeric order ID ──────────────────────────────
        const meliOrderId = (_c = (_b = fsData.externalOrderId) !== null && _b !== void 0 ? _b : (fsData.orderNumber ? String(fsData.orderNumber).replace(/^ML-/i, '') : null)) !== null && _c !== void 0 ? _c : null;
        if (!meliOrderId) {
            throw new functions.https.HttpsError('failed-precondition', 'No MeLi order ID (externalOrderId / orderNumber) found on this Firestore document');
        }
        console.log(`[meliResyncOrder] Using MeLi order ID: ${meliOrderId}`);
        // ── Step 3: Fetch fresh data from MeLi API ─────────────────────────────
        const token = await (0, meli_shared_1.getValidMeliToken)();
        const headers = {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json',
            'x-format-new': 'true',
        };
        console.log(`[meliResyncOrder] Fetching MeLi order ${meliOrderId}...`);
        const orderRes = await fetch(`https://api.mercadolibre.com/orders/${meliOrderId}`, { headers });
        const meliOrder = await orderRes.json();
        if (!orderRes.ok || meliOrder.error) {
            throw new functions.https.HttpsError('unavailable', `MeLi orders API error ${orderRes.status}: ${(_e = (_d = meliOrder.message) !== null && _d !== void 0 ? _d : meliOrder.error) !== null && _e !== void 0 ? _e : 'unknown'}`);
        }
        console.log(`[meliResyncOrder] MeLi order status=${meliOrder.status}`);
        // ── Step 4: Fetch shipment ─────────────────────────────────────────────
        const shipId = ((_f = meliOrder.shipping) === null || _f === void 0 ? void 0 : _f.id) ? String(meliOrder.shipping.id) : null;
        let meliShip = null;
        if (shipId) {
            console.log(`[meliResyncOrder] Fetching MeLi shipment ${shipId}...`);
            const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipId}`, { headers });
            if (shipRes.ok) {
                meliShip = await shipRes.json();
                console.log(`[meliResyncOrder] Shipment status=${meliShip.status} substatus=${meliShip.substatus}`);
            }
            else {
                console.warn(`[meliResyncOrder] Shipment fetch failed: ${shipRes.status} — continuing without it`);
            }
        }
        // ── Step 5: Map MeLi status → internal status ──────────────────────────
        const shipStatus = (_g = meliShip === null || meliShip === void 0 ? void 0 : meliShip.status) !== null && _g !== void 0 ? _g : null;
        const shipSub = (_h = meliShip === null || meliShip === void 0 ? void 0 : meliShip.substatus) !== null && _h !== void 0 ? _h : null;
        const SHIP_TO_INTERNAL = {
            delivered: 'delivered',
            shipped: 'shipped',
            ready_to_ship: 'processing',
            ready_for_pickup: 'processing',
            handling: 'processing',
            cancelled: 'cancelled',
            not_delivered: 'not_delivered',
        };
        let newStatus = fsData.status; // default: keep current
        if (meliOrder.status === 'cancelled') {
            newStatus = 'cancelled';
        }
        else if (shipStatus && SHIP_TO_INTERNAL[shipStatus]) {
            newStatus = SHIP_TO_INTERNAL[shipStatus];
        }
        console.log(`[meliResyncOrder] Resolved status: ${fsData.status} → ${newStatus}`);
        // ── Step 6: Build Firestore patch ──────────────────────────────────────
        const patch = {
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            meliShipStatus: shipStatus,
            meliSubstatus: shipSub,
            status: newStatus,
        };
        // Stamp deliveredAt if newly delivered
        if (newStatus === 'delivered' && !fsData.deliveredAt) {
            patch.deliveredAt = admin.firestore.FieldValue.serverTimestamp();
        }
        // Carry forward tracking number if now available
        const trackingNumber = (_j = meliShip === null || meliShip === void 0 ? void 0 : meliShip.tracking_number) !== null && _j !== void 0 ? _j : null;
        if (trackingNumber) {
            patch.trackingNumber = trackingNumber;
        }
        // ── Step 7: Append statusHistory event ────────────────────────────────
        const callerUid = (_l = (_k = context.auth) === null || _k === void 0 ? void 0 : _k.uid) !== null && _l !== void 0 ? _l : 'staff';
        const resyncEvent = {
            source: 'internal_app',
            topic: 'manual_resync',
            note: `Resync manual — MeLi: ${meliOrder.status}, envío: ${shipStatus !== null && shipStatus !== void 0 ? shipStatus : 'N/A'}/${shipSub !== null && shipSub !== void 0 ? shipSub : 'N/A'}`,
            actor: callerUid,
            meliShipStatus: shipStatus,
            meliSubstatus: shipSub,
            internalStatus: newStatus,
        };
        patch.statusHistory = admin.firestore.FieldValue.arrayUnion(resyncEvent);
        // ── Step 8: Single atomic Firestore write ──────────────────────────────
        await fsRef.update(patch);
        console.log(`[meliResyncOrder] ✅ Patched Firestore for ${orderId}. status: ${fsData.status} → ${newStatus}`);
        // ── Step 9: Prefetch Guía if order is MeLi Classic and ready_to_ship ──
        if (shipId && shipStatus === 'ready_to_ship' && fsData.fulfillmentType !== 'platform') {
            await (0, meli_shared_1.prefetchMeliShippingLabel)(shipId, orderId, token, trackingNumber, false);
        }
        return {
            success: true,
            previousStatus: fsData.status,
            newStatus,
            meliOrderStatus: meliOrder.status,
            shipStatus,
            shipSubstatus: shipSub,
        };
    }
    catch (err) {
        if (err instanceof functions.https.HttpsError)
            throw err;
        const msg = (_o = (_m = err === null || err === void 0 ? void 0 : err.message) !== null && _m !== void 0 ? _m : String(err)) !== null && _o !== void 0 ? _o : 'Unknown error';
        console.error(`[meliResyncOrder] ❌ ${msg}`, err);
        // Include real message so Angular can display it
        throw new functions.https.HttpsError('internal', `Error interno: ${msg}`);
    }
});
/**
 * meliBackfillReadyToShip — One-shot backfill & live shipment poll/prefetch trigger.
 * - Pass `?syncProcessing=true` to run `runMeliShipmentPollAndPrefetch()` immediately
 *   (syncs stale processing orders to shipped/delivered & prefetches PDF/ZPL2 Guías for ready_to_ship orders).
 * - Otherwise finds all orders where status='shipped' but meliShipStatus='ready_to_ship'
 *   and corrects them to status='processing'.
 */
exports.meliBackfillReadyToShip = functions
    .runWith({ timeoutSeconds: 300, memory: '512MB' })
    .https.onRequest(async (req, res) => {
    var _a;
    try {
        if (req.query.syncProcessing === 'true') {
            const pollResult = await runMeliShipmentPollAndPrefetch();
            res.json(Object.assign({ success: true, mode: 'syncProcessingAndPrefetchLabels' }, pollResult));
            return;
        }
        // Escape hatch: force-patch specific doc IDs (e.g. meli_2000018164631664)
        const forceRaw = req.query.forceDocIds || '';
        if (forceRaw) {
            const docIds = forceRaw.split(',').map((s) => s.trim());
            const batch = shared_1.db.batch();
            for (const docId of docIds) {
                batch.update(shared_1.db.collection('orders').doc(docId), {
                    status: 'processing',
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                    _backfillNote: 'Fixed 2026-08-28: forced patch — ready_to_ship order with null meliShipStatus'
                });
            }
            await batch.commit();
            res.json({ fixed: docIds.length, forcedDocIds: docIds, message: `✅ Force-patched ${docIds.length} orders: shipped → processing` });
            return;
        }
        const snap = await shared_1.db.collection('orders')
            .where('meliShipStatus', '==', 'ready_to_ship')
            .where('status', '==', 'shipped')
            .get();
        if (snap.empty) {
            res.json({ fixed: 0, message: 'Nothing to fix — all orders are correct.' });
            return;
        }
        const BATCH_SIZE = 400;
        let fixed = 0;
        const sample = [];
        for (let i = 0; i < snap.docs.length; i += BATCH_SIZE) {
            const batch = shared_1.db.batch();
            const chunk = snap.docs.slice(i, i + BATCH_SIZE);
            for (const doc of chunk) {
                const data = doc.data();
                if (sample.length < 5)
                    sample.push(`${data['orderId'] || doc.id} (substatus: ${(_a = data['meliSubstatus']) !== null && _a !== void 0 ? _a : 'none'})`);
                batch.update(doc.ref, {
                    status: 'processing',
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                    _backfillNote: 'Fixed 2026-08-28: ready_to_ship incorrectly mapped to shipped by webhook bug'
                });
            }
            await batch.commit();
            fixed += chunk.length;
        }
        res.json({
            fixed,
            total: snap.size,
            message: `✅ Corrected ${fixed} orders: shipped → processing`,
            sample
        });
    }
    catch (e) {
        res.status(500).json({ error: e.message });
    }
});
//# sourceMappingURL=meli-webhook.js.map