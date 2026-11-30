"use strict";
/**
 * cfdi-pipeline-test.ts
 * Cloud Function that runs the full CFDI invoicing pipeline step-by-step
 * and returns granular results for each stage — used by the CFDI Sandbox panel.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.cfdiPipelineTest = void 0;
const functions = require("firebase-functions");
const shared_1 = require("./shared");
const sw_sapien_client_1 = require("./sw-sapien-client");
const cfdi_builder_1 = require("./cfdi-builder");
const sap_1 = require("./sap");
exports.cfdiPipelineTest = functions
    .runWith({ timeoutSeconds: 120, memory: '256MB' })
    .https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado.');
    }
    const pipelineStart = Date.now();
    const steps = [];
    const dryRunSap = data.dryRunSap !== false; // default true = safe
    const addStep = (id, label) => {
        const s = { step: steps.length + 1, id, label, status: 'pending', durationMs: 0 };
        steps.push(s);
        return s;
    };
    const run = async (step, fn) => {
        step.status = 'running';
        const t = Date.now();
        try {
            const result = await fn();
            step.status = 'ok';
            step.durationMs = Date.now() - t;
            return result;
        }
        catch (err) {
            step.status = 'error';
            step.durationMs = Date.now() - t;
            step.error = (err === null || err === void 0 ? void 0 : err.message) || String(err);
            return null;
        }
    };
    // STEP 1: Load Config
    const s1 = addStep('config', 'Cargar configuración (SW Sapien + SAP B1)');
    const configs = await run(s1, async () => {
        const [sw, sap] = await Promise.all([(0, sw_sapien_client_1.getSwSapienConfig)(), (0, sap_1.getSapConfig)()]);
        s1.data = {
            swSapien: {
                rfcEmisor: sw.rfcEmisor,
                nombreEmisor: sw.nombreEmisor,
                lugarExpedicion: sw.lugarExpedicion,
                regimenFiscal: sw.regimenFiscalEmisor,
                isSandbox: sw.isSandbox,
                authMode: sw.token ? 'token-estático' : 'usuario/contraseña'
            },
            sap: {
                host: sap.host,
                port: sap.port,
                warehouseCode: sap.warehouseCode,
                proyecto: sap.proyecto,
                centroCosto: sap.centroCosto,
                cuentaContable: sap.cuentaContable
            }
        };
        s1.detail = `PAC: ${sw.isSandbox ? 'SANDBOX' : 'PRODUCCIÓN'} | SAP: ${sap.host}:${sap.port}`;
        return { sw, sap };
    });
    if (!configs)
        return buildResult(false, steps, pipelineStart, 'Error cargando configuración.');
    const { sw: swConfig, sap: sapConfig } = configs;
    // STEP 2: Fetch / Build Order
    const s2 = addStep('order', data.testMode ? 'Crear orden sintética de prueba' : `Leer orden Firestore: ${data.orderId}`);
    let order = null;
    if (data.testMode) {
        order = await run(s2, async () => {
            const synth = {
                id: `TEST-${Date.now()}`,
                orderNumber: `TEST-${Math.floor(Math.random() * 999999)}`,
                status: 'completed',
                total: data.monto || 1500,
                rfc: data.rfcReceptor || 'XAXX010101000',
                billingInfo: {
                    rfc: data.rfcReceptor || 'XAXX010101000',
                    razonSocial: data.nombreReceptor || 'PUBLICO EN GENERAL',
                    regimenFiscal: data.regimenReceptor || '616',
                    usoCfdi: data.usoCfdi || 'S01',
                    zipCode: data.zipReceptor || '78328'
                },
                shippingAddress: { zipCode: data.zipReceptor || '78328' },
                items: [{
                        productId: 'TEST-SKU-001',
                        title: data.descripcion || 'Llanta Michelin 205/55R16 - Test Pipeline',
                        price: (data.monto || 1500) / 1.16,
                        qty: 1,
                        sku: 'MICH-205-55R16'
                    }],
                channel: 'test',
                isSynthetic: true
            };
            s2.data = synth;
            s2.detail = `Orden sintética: ${synth.id} | Total: $${synth.total} MXN | RFC: ${synth.rfc}`;
            return synth;
        });
    }
    else {
        if (!data.orderId)
            throw new functions.https.HttpsError('invalid-argument', 'orderId requerido.');
        order = await run(s2, async () => {
            var _a;
            const snap = await shared_1.db.collection('orders').doc(data.orderId).get();
            if (!snap.exists)
                throw new Error(`Orden ${data.orderId} no encontrada en Firestore.`);
            const o = Object.assign({ id: snap.id }, snap.data());
            s2.data = { id: o.id, orderNumber: o.orderNumber, status: o.status, total: o.total, rfc: ((_a = o.billingInfo) === null || _a === void 0 ? void 0 : _a.rfc) || o.rfc, channel: o.channel, itemsCount: (o.items || []).length };
            s2.detail = `Orden: ${o.orderNumber || o.id} | Total: $${o.total} | Status: ${o.status}`;
            return o;
        });
    }
    if (!order)
        return buildResult(false, steps, pipelineStart, 'No se pudo cargar la orden.');
    // STEP 3: PAC Auth
    const s3 = addStep('pac_auth', 'Autenticar con PAC SW Sapien');
    const swToken = await run(s3, async () => {
        const token = await (0, sw_sapien_client_1.getSwSapienToken)(swConfig);
        s3.data = { tokenPreview: token.substring(0, 20) + '...', isSandbox: swConfig.isSandbox };
        s3.detail = `Token obtenido | Entorno: ${swConfig.isSandbox ? 'SANDBOX' : 'PRODUCCIÓN'}`;
        return token;
    });
    if (!swToken)
        return buildResult(false, steps, pipelineStart, 'Error de autenticación con PAC.');
    // STEP 4: Build CFDI 4.0 XML
    const s4 = addStep('xml_build', 'Construir XML CFDI 4.0');
    const rfc = ((_a = order.billingInfo) === null || _a === void 0 ? void 0 : _a.rfc) || order.rfc || 'XAXX010101000';
    const total = order.total || order.amount || 0;
    const items = order.items || [];
    const rawXml = await run(s4, async () => {
        var _a, _b, _c, _d, _e;
        const conceptos = items.map((item) => ({
            claveProdServ: item.claveProdServ || '25172500',
            noIdentificacion: item.sku || item.productId || 'GENERICO',
            cantidad: item.qty || item.quantity || 1,
            claveUnidad: 'H87',
            unidad: 'Pieza',
            descripcion: item.title || item.name || 'Artículo',
            valorUnitario: item.price || (total / 1.16),
        }));
        const xml = (0, cfdi_builder_1.buildCfdi40Xml)({
            serie: data.testMode ? 'TST' : 'A',
            folio: String(Math.floor(100000 + Math.random() * 900000)),
            fecha: new Date(),
            lugarExpedicion: swConfig.lugarExpedicion,
            formaPago: '03',
            metodoPago: 'PUE',
            moneda: 'MXN',
            emisor: {
                rfc: swConfig.rfcEmisor,
                nombre: swConfig.nombreEmisor,
                regimenFiscal: swConfig.regimenFiscalEmisor
            },
            receptor: {
                rfc,
                nombre: ((_a = order.billingInfo) === null || _a === void 0 ? void 0 : _a.razonSocial) || 'PUBLICO EN GENERAL',
                domicilioFiscalReceptor: ((_b = order.billingInfo) === null || _b === void 0 ? void 0 : _b.zipCode) || ((_c = order.shippingAddress) === null || _c === void 0 ? void 0 : _c.zipCode) || '78328',
                regimenFiscalReceptor: ((_d = order.billingInfo) === null || _d === void 0 ? void 0 : _d.regimenFiscal) || '616',
                usoCfdi: ((_e = order.billingInfo) === null || _e === void 0 ? void 0 : _e.usoCfdi) || 'S01'
            },
            conceptos
        });
        const subTotal = (total / 1.16).toFixed(2);
        const iva = (total - Number(subTotal)).toFixed(2);
        s4.data = { xmlFull: xml, xmlLength: xml.length };
        s4.detail = `${conceptos.length} concepto(s) | SubTotal: $${subTotal} | IVA: $${iva} | Total: $${total.toFixed(2)}`;
        return xml;
    });
    if (!rawXml)
        return buildResult(false, steps, pipelineStart, 'Error construyendo XML CFDI.');
    // STEP 5: Stamp with SW Sapien
    const s5 = addStep('pac_stamp', 'Timbrar CFDI con SW Sapien PAC');
    const stampResult = await run(s5, async () => {
        var _a;
        const result = await (0, sw_sapien_client_1.stampCfdiXml)(rawXml, swConfig);
        if (!result.success)
            throw new Error(result.error || 'Error de timbrado desconocido');
        s5.data = {
            uuid: result.uuid,
            fechaTimbrado: result.fechaTimbrado,
            selloSATPreview: ((_a = result.selloSAT) === null || _a === void 0 ? void 0 : _a.substring(0, 80)) + '...',
            stampedXml: result.xml
        };
        s5.detail = `UUID: ${result.uuid} | Timbrado: ${result.fechaTimbrado}`;
        return result;
    });
    if (!stampResult)
        return buildResult(false, steps, pipelineStart, 'Error de timbrado PAC.');
    // STEP 6: SAP B1 Sync
    const s6 = addStep('sap_sync', dryRunSap
        ? 'SAP B1 Sync [DRY RUN — payload preparado, sin POST real]'
        : 'SAP B1 Sync [PRODUCCIÓN — crea documento real]');
    let sapDocEntry;
    if (dryRunSap) {
        await run(s6, async () => {
            const payload = buildSapPayload(order, rfc, total, items, sapConfig, stampResult.uuid);
            s6.data = { dryRun: true, payload };
            s6.detail = `DRY RUN OK | Almacén: ${sapConfig.warehouseCode} | Cuenta: ${sapConfig.cuentaContable}`;
            return payload;
        });
    }
    else {
        const sapResult = await run(s6, async () => {
            var _a;
            const token = await (0, sap_1.getSapJwtToken)();
            const sapBaseUrl = `https://${sapConfig.host}:${sapConfig.port}`;
            const payload = buildSapPayload(order, rfc, total, items, sapConfig, stampResult.uuid);
            const res = await fetch(`${sapBaseUrl}/MktDocs/Factura`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(payload)
            });
            const text = await res.text();
            let json = null;
            try {
                json = JSON.parse(text);
            }
            catch ( /**/_b) { /**/ }
            if (!res.ok)
                throw new Error(`SAP HTTP ${res.status}: ${text.substring(0, 200)}`);
            sapDocEntry = ((_a = json === null || json === void 0 ? void 0 : json.data) === null || _a === void 0 ? void 0 : _a.factura) || (json === null || json === void 0 ? void 0 : json.docEntry) || (json === null || json === void 0 ? void 0 : json.id) || 'OK';
            s6.data = { response: json, docEntry: sapDocEntry };
            s6.detail = `SAP DocEntry: ${sapDocEntry}`;
            return json;
        });
        if (!sapResult)
            return buildResult(false, steps, pipelineStart, 'Error sincronizando con SAP.', stampResult.uuid);
    }
    return buildResult(true, steps, pipelineStart, undefined, stampResult === null || stampResult === void 0 ? void 0 : stampResult.uuid, sapDocEntry);
});
function buildSapPayload(order, rfc, total, items, sapConfig, uuid) {
    var _a, _b, _c, _d;
    const currentDate = new Date().toISOString().split('T')[0];
    return {
        idEcom: order.id, rfc, rfcCliente: rfc,
        nombreCliente: rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
        razonSocial: rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
        fechaContable: currentDate, fechaDocumento: currentDate, fechaVencimiento: currentDate,
        fechaTimbrado: new Date().toISOString(),
        usoCfdi: rfc === 'XAXX010101000' ? 'S01' : 'G03',
        regimenFiscalReceptor: rfc === 'XAXX010101000' ? '616' : '601',
        domicilioFiscalReceptor: ((_a = order.billingInfo) === null || _a === void 0 ? void 0 : _a.zipCode) || ((_b = order.shippingAddress) === null || _b === void 0 ? void 0 : _b.zipCode) || '78328',
        codigoPostalReceptor: ((_c = order.billingInfo) === null || _c === void 0 ? void 0 : _c.zipCode) || ((_d = order.shippingAddress) === null || _d === void 0 ? void 0 : _d.zipCode) || '78328',
        subtotal: total / 1.16, total, moneda: 'MXN', formaPago: '03', metodoPago: 'PUE',
        pago_CuentaContable: sapConfig.cuentaContable, xmlBase64: '', uuid,
        lineas: items.map((item) => ({
            codigoArticulo: item.sku || item.productId || '112566',
            codigoAlmacen: sapConfig.warehouseCode,
            precioUnitario: item.price || total / 1.16,
            proyecto: sapConfig.proyecto, centroCosto: sapConfig.centroCosto,
            sat_claveProdServ: item.claveProdServ || '25172500', sat_claveUnidad: 'H87'
        }))
    };
}
function buildResult(success, steps, startTime, error, uuid, sapDocEntry) {
    return { success, steps, totalDurationMs: Date.now() - startTime, uuid, sapDocEntry, error };
}
//# sourceMappingURL=cfdi-pipeline-test.js.map