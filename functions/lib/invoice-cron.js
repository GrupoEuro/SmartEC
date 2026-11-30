"use strict";
/**
 * invoice-cron.ts
 * Cloud Scheduler cron job (Mode 4) for automatic nightly CFDI generation and SAP sync.
 * Runs daily at 02:00 AM CST.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduledNightlyInvoicing = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const sw_sapien_client_1 = require("./sw-sapien-client");
const cfdi_builder_1 = require("./cfdi-builder");
const sku_mapping_1 = require("./sku-mapping");
const invoice_1 = require("./invoice");
exports.scheduledNightlyInvoicing = functions.pubsub
    .schedule('0 2 * * *')
    .timeZone('America/Mexico_City')
    .onRun(async (context) => {
    var _a, _b, _c, _d, _e, _f;
    console.log('[Nightly Invoicing Cron] Starting automated nightly invoicing execution...');
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const snapshot = await shared_1.db.collection('orders')
        .where('createdAt', '>=', twoDaysAgo)
        .where('status', 'in', ['completed', 'delivered', 'paid'])
        .get();
    const pendingOrders = snapshot.docs
        .map(doc => (Object.assign({ id: doc.id }, doc.data())))
        .filter(order => !order.invoiceStatus || order.invoiceStatus === 'pending');
    console.log(`[Nightly Invoicing Cron] Found ${pendingOrders.length} pending orders to evaluate.`);
    const nominalOrders = [];
    const genericOrders = [];
    for (const order of pendingOrders) {
        const inv = order.meliInvoice || order.billingInfo || {};
        const rfc = (inv.rfc || inv.taxId || '').toUpperCase().trim();
        if (rfc && rfc !== 'XAXX010101000' && inv.isGenericRfc !== true) {
            nominalOrders.push(order);
        }
        else {
            genericOrders.push(order);
        }
    }
    console.log(`[Nightly Invoicing Cron] Categorized: ${nominalOrders.length} nominal, ${genericOrders.length} generic.`);
    const swConfig = await (0, sw_sapien_client_1.getSwSapienConfig)();
    for (const order of nominalOrders) {
        try {
            const inv = order.meliInvoice || order.billingInfo || {};
            const rfc = (inv.rfc || inv.taxId).toUpperCase().trim();
            const nombre = (inv.name || inv.billingName || ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.name) || '').trim();
            const domicilioFiscalReceptor = (((_b = inv.billingAddress) === null || _b === void 0 ? void 0 : _b.zipCode) || inv.zipCode || swConfig.lugarExpedicion).trim();
            const regimenFiscalReceptor = (inv.taxpayerType || inv.taxSystem || '601').toString().trim();
            const usoCfdi = (inv.cfdiUse || 'G03').toString().trim();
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
                serie: 'A',
                folio: order.orderNumber || order.id.slice(-6),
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
                const xmlFilePath = `invoices/${order.id}/${stampResult.uuid}.xml`;
                const pdfFilePath = `invoices/${order.id}/${stampResult.uuid}.pdf`;
                const xmlFile = bucket.file(xmlFilePath);
                await xmlFile.save(Buffer.from(stampResult.xml, 'utf-8'), { contentType: 'application/xml' });
                const xmlUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(xmlFilePath)}?alt=media&token=${stampResult.uuid}`;
                let pdfUrl = null;
                if (pdfBase64) {
                    const pdfFile = bucket.file(pdfFilePath);
                    await pdfFile.save(Buffer.from(pdfBase64, 'base64'), { contentType: 'application/pdf' });
                    pdfUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(pdfFilePath)}?alt=media&token=${stampResult.uuid}`;
                }
                await shared_1.db.collection('orders').doc(order.id).update({
                    invoiceStatus: 'issued',
                    invoiceType: 'nominal',
                    invoiceUuid: stampResult.uuid,
                    invoiceXmlUrl: xmlUrl,
                    invoicePdfUrl: pdfUrl,
                    invoicedAt: admin.firestore.FieldValue.serverTimestamp()
                });
                (0, invoice_1.syncInvoiceToSap)(order.id, {
                    uuid: stampResult.uuid, xmlUrl, pdfUrl,
                    totalAmount: order.total || 0, concepts: conceptos, rfc,
                    orderShippingZip: ((_d = order.shippingAddress) === null || _d === void 0 ? void 0 : _d.zipCode) || ((_e = order.billingInfo) === null || _e === void 0 ? void 0 : _e.zipCode) || undefined
                });
            }
        }
        catch (e) {
            console.error(`[Nightly Invoicing Cron] Error processing nominal order ${order.id}:`, e);
        }
    }
    if (genericOrders.length > 0) {
        try {
            const conceptos = [];
            const processedOrders = [];
            for (const order of genericOrders) {
                const rawItems = order.items || order.order_items || [];
                for (const item of rawItems) {
                    const sapComponents = await (0, sku_mapping_1.resolveSapComponentsForItem)(item);
                    for (const comp of sapComponents) {
                        conceptos.push({
                            claveProdServ: '01010101',
                            noIdentificacion: `${order.orderNumber || order.id.slice(-6)}-${comp.sapSku}`,
                            cantidad: comp.qty,
                            claveUnidad: 'ACT',
                            unidad: 'Venta',
                            descripcion: `Venta orden ${order.orderNumber || order.id.slice(-6)} - ${comp.description || 'Producto'}`,
                            valorUnitario: (comp.unitPrice || 0) / 1.16
                        });
                    }
                }
                processedOrders.push(order.id);
            }
            const rawXml = (0, cfdi_builder_1.buildCfdi40Xml)({
                serie: 'GLOB',
                folio: `NIGHT-${Date.now().toString().slice(-6)}`,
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
            if (stampResult.success && stampResult.uuid && stampResult.xml) {
                const pdfBase64 = (_f = (await (0, sw_sapien_client_1.generateCfdiPdf)(stampResult.xml, swConfig))) !== null && _f !== void 0 ? _f : '';
                const bucket = admin.storage().bucket();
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
                const batch = shared_1.db.batch();
                for (const oId of processedOrders) {
                    batch.update(shared_1.db.collection('orders').doc(oId), {
                        invoiceStatus: 'issued',
                        invoiceType: 'factura_global',
                        globalInvoiceUuid: stampResult.uuid,
                        invoiceXmlUrl: xmlUrl,
                        invoicePdfUrl: pdfUrl,
                        invoicedAt: admin.firestore.FieldValue.serverTimestamp()
                    });
                }
                await batch.commit();
            }
        }
        catch (e) {
            console.error('[Nightly Invoicing Cron] Error processing generic global invoice:', e);
        }
    }
    console.log('[Nightly Invoicing Cron] Completed automated nightly execution.');
    return null;
});
//# sourceMappingURL=invoice-cron.js.map