"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchFirestoreSapConfig = exports.testSapConnection = exports.testSwSapienStamp = exports.testSwSapienConnection = exports.testMeliBilling = exports.cancelInvoice = exports.generateGlobalInvoice = exports.generateBatchInvoices = exports.generateInvoice = exports.syncInvoiceToSap = void 0;
/**
 * invoice.ts
 * End-to-end CFDI 4.0 Invoicing integration powered by SW Sapien PAC and SAP ERP.
 * Supports:
 * - Mode 1: 1-by-1 Single Order Invoice (Nominal or Público en General)
 * - Mode 2: Batch 1-to-1 Invoicing (1 invoice per order for multiple selected orders)
 * - Mode 3: Combined / Daily Global Invoice (Factura Diaria for Público en General)
 * - SAP ERP invoice creation sync
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const sw_sapien_client_1 = require("./sw-sapien-client");
const cfdi_builder_1 = require("./cfdi-builder");
const sku_mapping_1 = require("./sku-mapping");
const sap_1 = require("./sap");
/**
 * Pushes stamped invoice details to SAP ERP Service Layer
 */
async function syncInvoiceToSap(orderId, invoiceData) {
    var _a, _b;
    try {
        const [token, sapConfig] = await Promise.all([(0, sap_1.getSapJwtToken)(), (0, sap_1.getSapConfig)()]);
        const currentDate = new Date().toISOString().split('T')[0];
        const sapBaseUrl = `https://${sapConfig.host}:${sapConfig.port}`;
        // Process line items and auto-resolve available SAP lotes if possible
        const lines = [];
        for (const c of invoiceData.concepts) {
            const itemCode = c.noIdentificacion || '112566';
            const warehouseCode = sapConfig.warehouseCode;
            let assignedLotes = [];
            try {
                // Fetch inventory for item from SAP
                const invRes = await fetch(`${sapBaseUrl}/Catalogos/Inventario?tamPagina=50&numPagina=1`, {
                    method: 'GET',
                    headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' }
                });
                if (invRes.ok) {
                    const invJson = await invRes.json();
                    const matchedItem = (invJson.data || []).find((i) => i.codigoArticulo === itemCode);
                    if (matchedItem) {
                        for (const alm of matchedItem.almacenes || []) {
                            if (alm.codigoAlmacen === warehouseCode || alm.codigoAlmacen === 'LOG01' || alm.codigoAlmacen === 'LOG-Pr') {
                                for (const lot of alm.lotes || []) {
                                    if (lot.cantidad > 0 && lot.lote) {
                                        assignedLotes.push({
                                            lote: lot.lote,
                                            cantidad: Math.min(lot.cantidad, c.cantidad || 1)
                                        });
                                        break;
                                    }
                                }
                            }
                            if (assignedLotes.length > 0)
                                break;
                        }
                    }
                }
            }
            catch (invErr) {
                console.warn(`[SAP Sync] Warning resolving lotes for ${itemCode}:`, invErr);
            }
            lines.push({
                codigoArticulo: itemCode,
                codigoAlmacen: warehouseCode,
                precioUnitario: c.valorUnitario,
                proyecto: sapConfig.proyecto,
                centroCosto: sapConfig.centroCosto,
                sat_claveProdServ: c.claveProdServ || '25172500',
                sat_claveUnidad: c.claveUnidad || 'H87',
                lotes: assignedLotes.length > 0 ? assignedLotes : undefined
            });
        }
        const payload = {
            idEcom: orderId,
            rfc: invoiceData.rfc,
            rfcCliente: invoiceData.rfc,
            nombreCliente: invoiceData.rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
            razonSocial: invoiceData.rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
            fechaContable: currentDate,
            fechaDocumento: currentDate,
            fechaVencimiento: currentDate,
            fechaTimbrado: new Date().toISOString(),
            usoCfdi: invoiceData.rfc === 'XAXX010101000' ? 'S01' : 'G03',
            regimenFiscalReceptor: invoiceData.rfc === 'XAXX010101000' ? '616' : '601',
            domicilioFiscalReceptor: invoiceData.orderShippingZip || '78328',
            codigoPostalReceptor: invoiceData.orderShippingZip || '78328',
            subtotal: invoiceData.totalAmount / 1.16,
            total: invoiceData.totalAmount,
            moneda: 'MXN',
            formaPago: '03',
            metodoPago: 'PUE',
            pago_CuentaContable: sapConfig.cuentaContable,
            xmlBase64: '',
            direcciones: [
                {
                    tipoDireccion: 'E',
                    calle: 'Av. Salvador Nava',
                    numeroExterior: '704',
                    numeroInterior: '13',
                    colonia: 'Polanco',
                    ciudad: 'San Luis Potosí',
                    cp: invoiceData.orderShippingZip || '78328',
                    estado: 'SLP'
                }
            ],
            lineas: lines
        };
        const res = await fetch(`${sapBaseUrl}/MktDocs/Factura`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        const text = await res.text();
        let json = null;
        try {
            json = JSON.parse(text);
        }
        catch ( /* noop */_c) { /* noop */ }
        if (res.ok && ((json === null || json === void 0 ? void 0 : json.success) || (json === null || json === void 0 ? void 0 : json.docEntry) || ((_a = json === null || json === void 0 ? void 0 : json.data) === null || _a === void 0 ? void 0 : _a.factura))) {
            const sapDocNumber = ((_b = json === null || json === void 0 ? void 0 : json.data) === null || _b === void 0 ? void 0 : _b.factura) || (json === null || json === void 0 ? void 0 : json.docEntry) || (json === null || json === void 0 ? void 0 : json.id) || 'OK';
            await shared_1.db.collection('orders').doc(orderId).update({
                sapSyncStatus: 'synced',
                sapDocEntry: sapDocNumber,
                sapSyncedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            return { success: true, docEntry: sapDocNumber };
        }
        else {
            console.error(`[SAP Sync] Error pushing to SAP: ${text}`);
            await shared_1.db.collection('orders').doc(orderId).update({
                sapSyncStatus: 'error',
                sapSyncError: (json === null || json === void 0 ? void 0 : json.message) || text
            });
            return { success: false, error: text };
        }
    }
    catch (err) {
        console.error('[SAP Sync] Exception pushing to SAP:', err);
        await shared_1.db.collection('orders').doc(orderId).update({
            sapSyncStatus: 'error',
            sapSyncError: err.message
        });
        return { success: false, error: err.message };
    }
}
exports.syncInvoiceToSap = syncInvoiceToSap;
// ─── Mode 1: 1-by-1 Single Order Invoice ────────────────────────────────────
exports.generateInvoice = functions
    .runWith({ timeoutSeconds: 120 })
    .https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in to generate invoices.');
    }
    const { orderId, forceGeneric = false, overrideBillingInfo } = data;
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId parameter is required.');
    }
    const orderRef = shared_1.db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', `Order ${orderId} not found.`);
    }
    const order = orderSnap.data();
    const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
    const src = (order.sourceChannel || order.channel || order.platform || order.source || '').toLowerCase();
    const isMeliOrder = src.includes('meli') || src.includes('mercadolibre') || src.includes('mercado_libre') || ((_a = order.id) === null || _a === void 0 ? void 0 : _a.startsWith('mlm-')) || Boolean(order.mlmId) || Boolean(order.meliInvoice);
    const customerCardCode = isMeliOrder ? 'MELI00001' : (order.customerId || order.customerNumber || ((_b = order.customer) === null || _b === void 0 ? void 0 : _b.id) || ((_c = order.customer) === null || _c === void 0 ? void 0 : _c.cardCode) || 'CLI-DEFAULT');
    const inv = order.meliInvoice || order.billingInfo || order.customer || {};
    const requestedRfc = (inv.rfc || inv.taxId || '').toUpperCase().trim();
    const isGenericRfc = !overrideBillingInfo && (forceGeneric || !requestedRfc || requestedRfc === 'XAXX010101000' || inv.isGenericRfc === true);
    let rfc = isGenericRfc ? 'XAXX010101000' : requestedRfc;
    let nombre = isGenericRfc ? 'PUBLICO EN GENERAL' : (inv.name || inv.billingName || ((_d = order.customer) === null || _d === void 0 ? void 0 : _d.name) || '').trim();
    let domicilioFiscalReceptor = isGenericRfc ? swConfig.lugarExpedicion : (((_e = inv.billingAddress) === null || _e === void 0 ? void 0 : _e.zipCode) || inv.zipCode || ((_f = order.shippingAddress) === null || _f === void 0 ? void 0 : _f.zipCode) || swConfig.lugarExpedicion).trim();
    let regimenFiscalReceptor = isGenericRfc ? '616' : (inv.taxpayerType || inv.taxSystem || '601').toString().trim();
    let usoCfdi = isGenericRfc ? 'S01' : (inv.cfdiUse || 'G03').toString().trim();
    if (overrideBillingInfo) {
        rfc = (overrideBillingInfo.rfc || 'XAXX010101000').toUpperCase().trim();
        nombre = (overrideBillingInfo.nombre || 'PUBLICO EN GENERAL').toUpperCase().trim();
        domicilioFiscalReceptor = (overrideBillingInfo.codigoPostal || swConfig.lugarExpedicion).trim();
        regimenFiscalReceptor = (overrideBillingInfo.regimenFiscal || '616').toString().trim();
        usoCfdi = (overrideBillingInfo.usoCfdi || 'S01').toString().trim();
        // Save overridden datos fiscales to order record in Firestore
        await orderRef.update({
            billingInfo: {
                rfc,
                name: nombre,
                billingName: nombre,
                taxSystem: regimenFiscalReceptor,
                zipCode: domicilioFiscalReceptor,
                cfdiUse: usoCfdi,
                email: overrideBillingInfo.email || ((_g = order.customer) === null || _g === void 0 ? void 0 : _g.email) || '',
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }
        });
        // Auto-sync tax details to Customer Profile in Firestore if customer exists
        if (rfc !== 'XAXX010101000') {
            const targetCustId = order.customerId || ((_h = order.customer) === null || _h === void 0 ? void 0 : _h.uid) || ((_j = order.customer) === null || _j === void 0 ? void 0 : _j.id);
            const targetCustEmail = (overrideBillingInfo.email || ((_k = order.customer) === null || _k === void 0 ? void 0 : _k.email) || '').toLowerCase().trim();
            const taxPayload = {
                taxInfo: {
                    rfc,
                    legalName: nombre,
                    fiscalRegime: regimenFiscalReceptor,
                    fiscalZip: domicilioFiscalReceptor,
                    cfdiUse: usoCfdi,
                    email: targetCustEmail,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                }
            };
            if (targetCustId) {
                try {
                    await shared_1.db.collection('customers').doc(targetCustId).set(taxPayload, { merge: true });
                    await shared_1.db.collection('users').doc(targetCustId).set(taxPayload, { merge: true });
                }
                catch (e) {
                    console.warn('Customer taxInfo sync error for custId:', targetCustId, e);
                }
            }
            else if (targetCustEmail) {
                try {
                    const custSnap = await shared_1.db.collection('customers').where('email', '==', targetCustEmail).get();
                    custSnap.forEach(d => d.ref.set(taxPayload, { merge: true }));
                    const userSnap = await shared_1.db.collection('users').where('email', '==', targetCustEmail).get();
                    userSnap.forEach(d => d.ref.set(taxPayload, { merge: true }));
                }
                catch (e) {
                    console.warn('Customer taxInfo email sync error:', targetCustEmail, e);
                }
            }
        }
    }
    if (rfc !== 'XAXX010101000' && (!rfc || !nombre || !domicilioFiscalReceptor || !regimenFiscalReceptor)) {
        throw new functions.https.HttpsError('failed-precondition', `Datos fiscales incompletos para facturar cliente nominal: RFC, Nombre, C.P. o Régimen faltante.`);
    }
    const rawItems = order.items || order.order_items || [];
    if (rawItems.length === 0) {
        throw new functions.https.HttpsError('failed-precondition', 'La orden no contiene conceptos/productos.');
    }
    const conceptos = [];
    for (const item of rawItems) {
        const sapComponents = await (0, sku_mapping_1.resolveSapComponentsForItem)(item);
        for (const comp of sapComponents) {
            const valorUnitarioNeto = (comp.unitPrice || 0) / 1.16;
            conceptos.push({
                claveProdServ: comp.satClaveProdServ || item.satCode || item.claveProdServ || '48101505',
                noIdentificacion: comp.sapSku,
                cantidad: comp.qty,
                claveUnidad: comp.satClaveUnidad || item.unitCode || 'H87',
                unidad: item.unit || 'Pieza',
                descripcion: comp.description || item.title || 'Producto Eurollantas',
                valorUnitario: valorUnitarioNeto
            });
        }
    }
    const rawXml = (0, cfdi_builder_1.buildCfdi40Xml)({
        serie: isGenericRfc ? 'G' : 'A',
        folio: order.orderNumber || orderId.slice(-6),
        fecha: new Date(),
        formaPago: order.paymentForm || '03',
        metodoPago: 'PUE',
        moneda: 'MXN',
        lugarExpedicion: swConfig.lugarExpedicion,
        emisor: {
            rfc: swConfig.rfcEmisor,
            nombre: swConfig.nombreEmisor,
            regimenFiscal: swConfig.regimenFiscalEmisor
        },
        receptor: { rfc, nombre, domicilioFiscalReceptor, regimenFiscalReceptor, usoCfdi },
        conceptos
    });
    const stampResult = await (0, sw_sapien_client_1.stampCfdiXml)(rawXml, swConfig);
    if (!stampResult.success || !stampResult.uuid || !stampResult.xml) {
        const errReason = stampResult.error || 'Error de timbrado SW Sapien';
        await orderRef.update({
            invoiceStatus: 'failed',
            invoiceError: errReason,
            invoiceErrorDetails: {
                code: stampResult.code || 'PAC_STAMP_ERROR',
                message: errReason,
                timestamp: new Date().toISOString(),
                sentTaxData: {
                    customerNumber: customerCardCode,
                    cardCode: customerCardCode,
                    customerEmail: (overrideBillingInfo === null || overrideBillingInfo === void 0 ? void 0 : overrideBillingInfo.email) || ((_l = order.customer) === null || _l === void 0 ? void 0 : _l.email) || 'N/A',
                    customerPhone: ((_m = order.customer) === null || _m === void 0 ? void 0 : _m.phone) || ((_o = order.shippingAddress) === null || _o === void 0 ? void 0 : _o.phone) || 'N/A',
                    orderNumber: order.orderNumber || orderId,
                    rfc,
                    nombre,
                    domicilioFiscalReceptor,
                    regimenFiscalReceptor,
                    usoCfdi,
                    serie: isGenericRfc ? 'G' : 'A',
                    folio: order.orderNumber || orderId.slice(-6),
                    lugarExpedicion: swConfig.lugarExpedicion,
                    emisorRfc: swConfig.rfcEmisor,
                    emisorNombre: swConfig.nombreEmisor,
                    emisorRegimenFiscal: swConfig.regimenFiscalEmisor,
                    formaPago: order.paymentForm || '03',
                    metodoPago: 'PUE',
                    moneda: 'MXN',
                    totalAmount: order.total || order.amount || 0,
                    conceptos
                }
            },
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        throw new functions.https.HttpsError('internal', `Error PAC SW Sapien: ${errReason}`);
    }
    const pdfBase64 = (_p = (await (0, sw_sapien_client_1.generateCfdiPdf)(stampResult.xml, swConfig))) !== null && _p !== void 0 ? _p : '';
    const bucket = admin.storage().bucket();
    const xmlFilePath = `invoices/${orderId}/${stampResult.uuid}.xml`;
    const pdfFilePath = `invoices/${orderId}/${stampResult.uuid}.pdf`;
    const xmlFile = bucket.file(xmlFilePath);
    await xmlFile.save(Buffer.from(stampResult.xml, 'utf-8'), {
        contentType: 'application/xml',
        metadata: { firebaseStorageDownloadTokens: stampResult.uuid }
    });
    let xmlUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(xmlFilePath)}?alt=media&token=${stampResult.uuid}`;
    let pdfUrl = null;
    if (pdfBase64) {
        const pdfFile = bucket.file(pdfFilePath);
        await pdfFile.save(Buffer.from(pdfBase64, 'base64'), {
            contentType: 'application/pdf',
            metadata: { firebaseStorageDownloadTokens: stampResult.uuid }
        });
        pdfUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(pdfFilePath)}?alt=media&token=${stampResult.uuid}`;
    }
    await orderRef.update({
        invoiceStatus: 'issued',
        invoiceType: isGenericRfc ? 'publico_en_general' : 'nominal',
        invoiceUuid: stampResult.uuid,
        invoiceXmlUrl: xmlUrl,
        invoicePdfUrl: pdfUrl,
        selloSAT: stampResult.selloSAT || null,
        fechaTimbrado: stampResult.fechaTimbrado || null,
        invoicedAt: admin.firestore.FieldValue.serverTimestamp(),
        invoiceError: null
    });
    const totalAmount = order.total || order.amount || 0;
    const orderShippingZip = ((_q = order.shippingAddress) === null || _q === void 0 ? void 0 : _q.zipCode) || ((_r = order.billingInfo) === null || _r === void 0 ? void 0 : _r.zipCode) || ((_t = (_s = order.billingInfo) === null || _s === void 0 ? void 0 : _s.billingAddress) === null || _t === void 0 ? void 0 : _t.zipCode) || undefined;
    syncInvoiceToSap(orderId, { uuid: stampResult.uuid, xmlUrl, pdfUrl, totalAmount, concepts: conceptos, rfc, orderShippingZip }).catch(e => {
        console.error('[Invoice] SAP sync async error:', e);
    });
    return {
        success: true,
        uuid: stampResult.uuid,
        xmlUrl,
        pdfUrl,
        invoiceType: isGenericRfc ? 'publico_en_general' : 'nominal'
    };
});
// ─── Mode 2: Batch 1-to-1 Invoicing ─────────────────────────────────────────
exports.generateBatchInvoices = functions
    .runWith({ timeoutSeconds: 300 })
    .https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in to generate batch invoices.');
    }
    const { orderIds } = data;
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderIds array is required.');
    }
    const results = [];
    for (const orderId of orderIds) {
        try {
            const orderRef = shared_1.db.collection('orders').doc(orderId);
            const orderSnap = await orderRef.get();
            if (!orderSnap.exists) {
                results.push({ orderId, success: false, error: 'Order not found' });
                continue;
            }
            const order = orderSnap.data();
            const inv = order.meliInvoice || order.billingInfo || {};
            const requestedRfc = (inv.rfc || inv.taxId || '').toUpperCase().trim();
            const isGenericRfc = !requestedRfc || requestedRfc === 'XAXX010101000' || inv.isGenericRfc === true;
            const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
            const rfc = isGenericRfc ? 'XAXX010101000' : requestedRfc;
            const nombre = isGenericRfc ? 'PUBLICO EN GENERAL' : (inv.name || ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.name) || '').trim();
            const domicilioFiscalReceptor = isGenericRfc ? swConfig.lugarExpedicion : (((_b = inv.billingAddress) === null || _b === void 0 ? void 0 : _b.zipCode) || swConfig.lugarExpedicion).trim();
            const regimenFiscalReceptor = isGenericRfc ? '616' : (inv.taxpayerType || '601').toString().trim();
            const usoCfdi = isGenericRfc ? 'S01' : (inv.cfdiUse || 'G03').toString().trim();
            const rawItems = order.items || order.order_items || [];
            const conceptos = [];
            for (const item of rawItems) {
                const sapComponents = await (0, sku_mapping_1.resolveSapComponentsForItem)(item);
                for (const comp of sapComponents) {
                    conceptos.push({
                        claveProdServ: item.satCode || '25172500',
                        noIdentificacion: comp.sapSku,
                        cantidad: comp.qty,
                        claveUnidad: 'H87',
                        unidad: 'Pieza',
                        descripcion: comp.description || 'Producto Eurollantas',
                        valorUnitario: (comp.unitPrice || 0) / 1.16
                    });
                }
            }
            const rawXml = (0, cfdi_builder_1.buildCfdi40Xml)({
                serie: isGenericRfc ? 'G' : 'A',
                folio: order.orderNumber || orderId.slice(-6),
                fecha: new Date(),
                formaPago: order.paymentForm || '03',
                metodoPago: 'PUE',
                moneda: 'MXN',
                lugarExpedicion: swConfig.lugarExpedicion,
                emisor: { rfc: swConfig.rfcEmisor, nombre: swConfig.nombreEmisor, regimenFiscal: swConfig.regimenFiscalEmisor },
                receptor: { rfc, nombre, domicilioFiscalReceptor, regimenFiscalReceptor, usoCfdi },
                conceptos
            });
            const stampResult = await (0, sw_sapien_client_1.stampCfdiXml)(rawXml, swConfig);
            if (stampResult.success && stampResult.uuid && stampResult.xml) {
                const pdfBase64 = (_c = (await (0, sw_sapien_client_1.generateCfdiPdf)(stampResult.xml, swConfig))) !== null && _c !== void 0 ? _c : '';
                const bucket = admin.storage().bucket();
                const xmlFilePath = `invoices/${orderId}/${stampResult.uuid}.xml`;
                const pdfFilePath = `invoices/${orderId}/${stampResult.uuid}.pdf`;
                const xmlFile = bucket.file(xmlFilePath);
                await xmlFile.save(Buffer.from(stampResult.xml, 'utf-8'), { contentType: 'application/xml' });
                const xmlUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(xmlFilePath)}?alt=media&token=${stampResult.uuid}`;
                let pdfUrl = null;
                if (pdfBase64) {
                    const pdfFile = bucket.file(pdfFilePath);
                    await pdfFile.save(Buffer.from(pdfBase64, 'base64'), { contentType: 'application/pdf' });
                    pdfUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(pdfFilePath)}?alt=media&token=${stampResult.uuid}`;
                }
                await orderRef.update({
                    invoiceStatus: 'issued',
                    invoiceType: isGenericRfc ? 'publico_en_general' : 'nominal',
                    invoiceUuid: stampResult.uuid,
                    invoiceXmlUrl: xmlUrl,
                    invoicePdfUrl: pdfUrl,
                    invoicedAt: admin.firestore.FieldValue.serverTimestamp(),
                    invoiceError: null
                });
                syncInvoiceToSap(orderId, {
                    uuid: stampResult.uuid, xmlUrl, pdfUrl,
                    totalAmount: order.total || 0, concepts: conceptos, rfc,
                    orderShippingZip: ((_d = order.shippingAddress) === null || _d === void 0 ? void 0 : _d.zipCode) || ((_e = order.billingInfo) === null || _e === void 0 ? void 0 : _e.zipCode) || undefined
                });
                results.push({ orderId, success: true, uuid: stampResult.uuid });
            }
            else {
                await orderRef.update({ invoiceStatus: 'failed', invoiceError: stampResult.error });
                results.push({ orderId, success: false, error: stampResult.error });
            }
        }
        catch (err) {
            results.push({ orderId, success: false, error: err.message });
        }
    }
    return { success: true, totalProcessed: results.length, results };
});
// ─── Mode 3: Combined / Daily Global Invoice (Factura Diaria) ───────────────
exports.generateGlobalInvoice = functions
    .runWith({ timeoutSeconds: 300 })
    .https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in to generate global invoices.');
    }
    const { orderIds } = data;
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
        throw new functions.https.HttpsError('invalid-argument', 'orderIds array is required.');
    }
    const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
    const conceptos = [];
    const processedOrders = [];
    for (const orderId of orderIds) {
        const orderSnap = await shared_1.db.collection('orders').doc(orderId).get();
        if (!orderSnap.exists)
            continue;
        const order = orderSnap.data();
        const rawItems = order.items || order.order_items || [];
        for (const item of rawItems) {
            const sapComponents = await (0, sku_mapping_1.resolveSapComponentsForItem)(item);
            for (const comp of sapComponents) {
                conceptos.push({
                    claveProdServ: item.satCode || '01010101',
                    noIdentificacion: `${order.orderNumber || orderId.slice(-6)}-${comp.sapSku}`,
                    cantidad: comp.qty,
                    claveUnidad: 'ACT',
                    unidad: 'Venta',
                    descripcion: `Venta orden ${order.orderNumber || orderId.slice(-6)} - ${comp.description || 'Producto'}`,
                    valorUnitario: (comp.unitPrice || 0) / 1.16
                });
            }
        }
        processedOrders.push(orderId);
    }
    if (conceptos.length === 0) {
        throw new functions.https.HttpsError('failed-precondition', 'No valid concepts found in selected orders.');
    }
    const rawXml = (0, cfdi_builder_1.buildCfdi40Xml)({
        serie: 'GLOB',
        folio: `D-${Date.now().toString().slice(-6)}`,
        fecha: new Date(),
        formaPago: '99',
        metodoPago: 'PUE',
        moneda: 'MXN',
        lugarExpedicion: swConfig.lugarExpedicion,
        informacionGlobal: {
            periodicidad: '01',
            meses: (new Date().getMonth() + 1).toString().padStart(2, '0'),
            año: new Date().getFullYear()
        },
        emisor: { rfc: swConfig.rfcEmisor, nombre: swConfig.nombreEmisor, regimenFiscal: swConfig.regimenFiscalEmisor },
        receptor: { rfc: 'XAXX010101000', nombre: 'PUBLICO EN GENERAL', domicilioFiscalReceptor: swConfig.lugarExpedicion, regimenFiscalReceptor: '616', usoCfdi: 'S01' },
        conceptos
    });
    const stampResult = await (0, sw_sapien_client_1.stampCfdiXml)(rawXml, swConfig);
    if (!stampResult.success || !stampResult.uuid || !stampResult.xml) {
        throw new functions.https.HttpsError('internal', `Error en timbrado de Factura Global: ${stampResult.error}`);
    }
    const pdfBase64 = (_a = (await (0, sw_sapien_client_1.generateCfdiPdf)(stampResult.xml, swConfig))) !== null && _a !== void 0 ? _a : '';
    const bucket = admin.storage().bucket();
    const globalId = `GLOBAL-${stampResult.uuid}`;
    const xmlFilePath = `invoices/global/${stampResult.uuid}.xml`;
    const pdfFilePath = `invoices/global/${stampResult.uuid}.pdf`;
    const xmlFile = bucket.file(xmlFilePath);
    await xmlFile.save(Buffer.from(stampResult.xml, 'utf-8'), { contentType: 'application/xml' });
    const xmlUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(xmlFilePath)}?alt=media&token=${stampResult.uuid}`;
    let pdfUrl = null;
    if (pdfBase64) {
        const pdfFile = bucket.file(pdfFilePath);
        await pdfFile.save(Buffer.from(pdfBase64, 'base64'), { contentType: 'application/pdf' });
        pdfUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(pdfFilePath)}?alt=media&token=${stampResult.uuid}`;
    }
    await shared_1.db.collection('globalInvoices').doc(globalId).set({
        uuid: stampResult.uuid,
        xmlUrl,
        pdfUrl,
        ordersIncluded: processedOrders,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    const batch = shared_1.db.batch();
    for (const oId of processedOrders) {
        const ref = shared_1.db.collection('orders').doc(oId);
        batch.update(ref, {
            invoiceStatus: 'issued',
            invoiceType: 'factura_global',
            globalInvoiceUuid: stampResult.uuid,
            invoiceXmlUrl: xmlUrl,
            invoicePdfUrl: pdfUrl,
            invoicedAt: admin.firestore.FieldValue.serverTimestamp()
        });
    }
    await batch.commit();
    return {
        success: true,
        uuid: stampResult.uuid,
        ordersInvoicedCount: processedOrders.length,
        xmlUrl,
        pdfUrl
    };
});
exports.cancelInvoice = functions
    .runWith({ timeoutSeconds: 60 })
    .https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in to cancel invoices.');
    }
    const { orderId, motivo = '02', uuidSustitucion } = data;
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId parameter is required.');
    }
    const orderRef = shared_1.db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
        throw new functions.https.HttpsError('not-found', `Order ${orderId} not found.`);
    }
    const order = orderSnap.data();
    if (!order.invoiceUuid) {
        throw new functions.https.HttpsError('failed-precondition', 'Order has no issued invoice UUID.');
    }
    const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
    const result = await (0, sw_sapien_client_1.cancelCfdiXml)(order.invoiceUuid, motivo, uuidSustitucion || null, swConfig);
    if (!result.success) {
        throw new functions.https.HttpsError('internal', `Error cancelando CFDI: ${result.error}`);
    }
    await orderRef.update({
        invoiceStatus: 'cancelled',
        invoiceCancelledAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return {
        success: true,
        uuid: order.invoiceUuid,
        ackXml: result.ackXml
    };
});
// ─── Debug: Test MercadoLibre Billing Info ────────────────────────────────
exports.testMeliBilling = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d;
    try {
        const configDoc = await shared_1.db.collection('config').doc('integrations').get();
        const meliConfig = (_a = configDoc.data()) === null || _a === void 0 ? void 0 : _a.meli;
        if (!meliConfig || !meliConfig.accessToken || !meliConfig.userId) {
            res.status(400).json({ error: 'MercadoLibre is not connected.' });
            return;
        }
        const url = `https://api.mercadolibre.com/orders/search?seller=${meliConfig.userId}&sort=date_desc&limit=5`;
        const apiRes = await fetch(url, { headers: { 'Authorization': `Bearer ${meliConfig.accessToken}` } });
        const json = await apiRes.json();
        const meliOrders = json.results || [];
        const results = [];
        for (const mo of meliOrders) {
            let bDataV2 = null;
            let bDataV1 = null;
            const bRes = await fetch(`https://api.mercadolibre.com/orders/${mo.id}/billing_info`, {
                headers: { 'Authorization': `Bearer ${meliConfig.accessToken}`, 'x-version': '2' }
            });
            if (bRes.ok) {
                bDataV2 = await bRes.json();
            }
            else {
                bDataV2 = { error: bRes.status, text: await bRes.text() };
            }
            const bRes1 = await fetch(`https://api.mercadolibre.com/orders/${mo.id}/billing_info`, {
                headers: { 'Authorization': `Bearer ${meliConfig.accessToken}` }
            });
            if (bRes1.ok) {
                bDataV1 = await bRes1.json();
            }
            else {
                bDataV1 = { error: bRes1.status, text: await bRes1.text() };
            }
            results.push({
                orderId: mo.id,
                buyerName: ((_b = mo.buyer) === null || _b === void 0 ? void 0 : _b.nickname) || ((_c = mo.buyer) === null || _c === void 0 ? void 0 : _c.first_name),
                requestedInvoice: !!((_d = bDataV2 === null || bDataV2 === void 0 ? void 0 : bDataV2.billing_info) === null || _d === void 0 ? void 0 : _d.doc_number) && bDataV2.billing_info.doc_number.toUpperCase() !== 'XAXX010101000',
                rawBillingInfoV2: bDataV2,
                rawBillingInfoV1: bDataV1
            });
        }
        res.json({ success: true, disclaimer: "Raw MercadoLibre API Response", data: results });
    }
    catch (err) {
        console.error('Debug endpoint error:', err);
        res.status(500).json({ error: err.message });
    }
});
// ─── SW Sapien Integration Debug & Test Callables ──────────────────────────
exports.testSwSapienConnection = functions.https.onCall(async (data, context) => {
    try {
        const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
        const token = await (0, sw_sapien_client_1.getSwSapienToken)(swConfig);
        return {
            success: true,
            message: 'Conexión exitosa con PAC SW Sapien.',
            tokenPreview: token.substring(0, 15) + '...',
            isSandbox: !!swConfig.isSandbox,
            rfcEmisor: swConfig.rfcEmisor,
            nombreEmisor: swConfig.nombreEmisor,
            lugarExpedicion: swConfig.lugarExpedicion
        };
    }
    catch (err) {
        console.error('[testSwSapienConnection] Error:', err);
        return {
            success: false,
            error: err.message || err.toString() || 'Error de autenticación SW Sapien.'
        };
    }
});
exports.testSwSapienStamp = functions.https.onCall(async (data, context) => {
    var _a;
    try {
        const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
        const rfcReceptor = (data.rfcReceptor || 'XAXX010101000').toUpperCase().trim();
        const nombreReceptor = (data.nombreReceptor || 'PUBLICO EN GENERAL').toUpperCase().trim();
        const zipReceptor = (data.zipReceptor || swConfig.lugarExpedicion).trim();
        const regimenReceptor = (data.regimenReceptor || '616').trim();
        const usoCfdi = (data.usoCfdi || 'S01').trim();
        const montoTotal = Number(data.monto || 100);
        const valorUnitario = montoTotal / 1.16;
        const rawXml = (0, cfdi_builder_1.buildCfdi40Xml)({
            serie: 'TEST',
            folio: String(Math.floor(100000 + Math.random() * 900000)),
            fecha: new Date(),
            formaPago: '01',
            metodoPago: 'PUE',
            moneda: 'MXN',
            lugarExpedicion: swConfig.lugarExpedicion,
            emisor: { rfc: swConfig.rfcEmisor, nombre: swConfig.nombreEmisor, regimenFiscal: swConfig.regimenFiscalEmisor },
            receptor: { rfc: rfcReceptor, nombre: nombreReceptor, domicilioFiscalReceptor: zipReceptor, regimenFiscalReceptor: regimenReceptor, usoCfdi },
            conceptos: [{
                    claveProdServ: '25172500',
                    noIdentificacion: 'TEST-SKU-001',
                    cantidad: 1,
                    claveUnidad: 'H87',
                    unidad: 'Pieza',
                    descripcion: data.descripcion || 'Producto de prueba SW Sapien PAC',
                    valorUnitario
                }]
        });
        const stampResult = await (0, sw_sapien_client_1.stampCfdiXml)(rawXml, swConfig);
        if (!stampResult.success || !stampResult.xml) {
            return {
                success: false,
                rawXml,
                error: stampResult.error || 'Falló el timbrado con SW Sapien.'
            };
        }
        let pdfBase64 = '';
        try {
            pdfBase64 = (_a = (await (0, sw_sapien_client_1.generateCfdiPdf)(stampResult.xml, swConfig))) !== null && _a !== void 0 ? _a : '';
        }
        catch (pdfErr) {
            console.warn('[testSwSapienStamp] PDF warning:', pdfErr);
        }
        return {
            success: true,
            uuid: stampResult.uuid,
            rawXml,
            stampedXml: stampResult.xml,
            pdfBase64,
            selloSAT: stampResult.selloSAT,
            fechaTimbrado: stampResult.fechaTimbrado
        };
    }
    catch (err) {
        console.error('[testSwSapienStamp] Error:', err);
        return {
            success: false,
            error: err.message || err.toString() || 'Error en prueba de timbrado.'
        };
    }
});
exports.testSapConnection = functions.https.onCall(async (data, context) => {
    var _a;
    try {
        const configDoc = await shared_1.db.collection('config').doc('integrations').get();
        const sapConfig = (_a = configDoc.data()) === null || _a === void 0 ? void 0 : _a.sap;
        if (!sapConfig) {
            return {
                success: false,
                message: 'No SAP configuration found in Firestore config/integrations under "sap".',
                availableIntegrations: Object.keys(configDoc.data() || {})
            };
        }
        const baseUrl = (sapConfig.baseUrl || sapConfig.url || sapConfig.endpoint || '').trim();
        if (!baseUrl) {
            return {
                success: false,
                message: 'SAP baseUrl is missing in config/integrations -> sap.',
                sapConfigKeys: Object.keys(sapConfig)
            };
        }
        let sessionToken = sapConfig.sessionToken || sapConfig.apiKey || '';
        let loginResult = null;
        if (sapConfig.companyDB && sapConfig.userName && sapConfig.password) {
            try {
                const loginRes = await fetch(`${baseUrl}/Login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        CompanyDB: sapConfig.companyDB,
                        UserName: sapConfig.userName,
                        Password: sapConfig.password
                    })
                });
                const loginJson = await loginRes.json();
                loginResult = {
                    status: loginRes.status,
                    ok: loginRes.ok,
                    sessionId: loginJson.SessionId || null,
                    raw: loginJson
                };
                if (loginJson.SessionId) {
                    sessionToken = loginJson.SessionId;
                }
            }
            catch (loginErr) {
                loginResult = { error: loginErr.message };
            }
        }
        const headers = { 'Content-Type': 'application/json' };
        if (sessionToken) {
            headers['Authorization'] = `Bearer ${sessionToken}`;
            headers['Cookie'] = `B1SESSION=${sessionToken}`;
        }
        const apiRes = await fetch(`${baseUrl}/Invoices?$top=1`, {
            method: 'GET',
            headers
        });
        let responseBody = '';
        try {
            responseBody = await apiRes.text();
        }
        catch (e) {
            responseBody = 'Could not read text response';
        }
        return {
            success: apiRes.ok,
            status: apiRes.status,
            baseUrl,
            loginResult,
            sapConfigKeys: Object.keys(sapConfig),
            responsePreview: responseBody.substring(0, 500)
        };
    }
    catch (err) {
        console.error('[testSapConnection] Error:', err);
        return {
            success: false,
            error: err.message || err.toString()
        };
    }
});
exports.searchFirestoreSapConfig = functions.https.onCall(async (data, context) => {
    try {
        const collections = ['config', 'settings', 'integrations', 'sys_counters'];
        const results = {};
        for (const colName of collections) {
            const snap = await shared_1.db.collection(colName).get();
            snap.forEach(doc => {
                const docData = doc.data();
                const jsonStr = JSON.stringify(docData).toLowerCase();
                if (jsonStr.includes('sap') || jsonStr.includes('servicelayer') || jsonStr.includes('b1') || jsonStr.includes('companydb')) {
                    results[`${colName}/${doc.id}`] = docData;
                }
            });
        }
        const integDoc = await shared_1.db.collection('config').doc('integrations').get();
        return {
            foundDocs: results,
            integrationsDocKeys: Object.keys(integDoc.data() || {}),
            rawIntegrationsDoc: integDoc.data() || {}
        };
    }
    catch (err) {
        return { error: err.message };
    }
});
//# sourceMappingURL=invoice.js.map