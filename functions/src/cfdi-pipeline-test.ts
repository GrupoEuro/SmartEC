/**
 * cfdi-pipeline-test.ts
 * Cloud Function that runs the full CFDI invoicing pipeline step-by-step
 * and returns granular results for each stage — used by the CFDI Sandbox panel.
 */

import * as functions from 'firebase-functions';
import { db } from './shared';
import { getSwSapienConfig, getSwSapienToken, stampCfdiXml } from './sw-sapien-client';
import { buildCfdi40Xml } from './cfdi-builder';
import { getSapConfig, getSapJwtToken } from './sap';

export interface PipelineStep {
    step: number;
    id: string;
    label: string;
    status: 'pending' | 'running' | 'ok' | 'error' | 'skipped';
    durationMs: number;
    detail?: string;
    data?: any;
    error?: string;
}

export interface PipelineResult {
    success: boolean;
    steps: PipelineStep[];
    totalDurationMs: number;
    uuid?: string;
    xmlUrl?: string;
    sapDocEntry?: string;
    error?: string;
}

export const cfdiPipelineTest = functions
    .runWith({ timeoutSeconds: 120, memory: '256MB' })
    .https.onCall(async (data: {
        orderId?: string;
        testMode?: boolean;
        rfcReceptor?: string;
        nombreReceptor?: string;
        zipReceptor?: string;
        regimenReceptor?: string;
        usoCfdi?: string;
        descripcion?: string;
        monto?: number;
        dryRunSap?: boolean;
    }, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado.');
        }

        const pipelineStart = Date.now();
        const steps: PipelineStep[] = [];
        const dryRunSap = data.dryRunSap !== false; // default true = safe

        const addStep = (id: string, label: string): PipelineStep => {
            const s: PipelineStep = { step: steps.length + 1, id, label, status: 'pending', durationMs: 0 };
            steps.push(s);
            return s;
        };

        const run = async <T>(step: PipelineStep, fn: () => Promise<T>): Promise<T | null> => {
            step.status = 'running';
            const t = Date.now();
            try {
                const result = await fn();
                step.status = 'ok';
                step.durationMs = Date.now() - t;
                return result;
            } catch (err: any) {
                step.status = 'error';
                step.durationMs = Date.now() - t;
                step.error = err?.message || String(err);
                return null;
            }
        };

        // STEP 1: Load Config
        const s1 = addStep('config', 'Cargar configuración (SW Sapien + SAP B1)');
        const configs = await run(s1, async () => {
            const [sw, sap] = await Promise.all([getSwSapienConfig(), getSapConfig()]);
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
        if (!configs) return buildResult(false, steps, pipelineStart, 'Error cargando configuración.');
        const { sw: swConfig, sap: sapConfig } = configs;

        // STEP 2: Fetch / Build Order
        const s2 = addStep('order', data.testMode ? 'Crear orden sintética de prueba' : `Leer orden Firestore: ${data.orderId}`);
        let order: any = null;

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
        } else {
            if (!data.orderId) throw new functions.https.HttpsError('invalid-argument', 'orderId requerido.');
            order = await run(s2, async () => {
                const snap = await db.collection('orders').doc(data.orderId!).get();
                if (!snap.exists) throw new Error(`Orden ${data.orderId} no encontrada en Firestore.`);
                const o = { id: snap.id, ...snap.data() } as any;
                s2.data = { id: o.id, orderNumber: o.orderNumber, status: o.status, total: o.total, rfc: o.billingInfo?.rfc || o.rfc, channel: o.channel, itemsCount: (o.items || []).length };
                s2.detail = `Orden: ${o.orderNumber || o.id} | Total: $${o.total} | Status: ${o.status}`;
                return o;
            });
        }
        if (!order) return buildResult(false, steps, pipelineStart, 'No se pudo cargar la orden.');

        // STEP 3: PAC Auth
        const s3 = addStep('pac_auth', 'Autenticar con PAC SW Sapien');
        const swToken = await run(s3, async () => {
            const token = await getSwSapienToken(swConfig);
            s3.data = { tokenPreview: token.substring(0, 20) + '...', isSandbox: swConfig.isSandbox };
            s3.detail = `Token obtenido | Entorno: ${swConfig.isSandbox ? 'SANDBOX' : 'PRODUCCIÓN'}`;
            return token;
        });
        if (!swToken) return buildResult(false, steps, pipelineStart, 'Error de autenticación con PAC.');

        // STEP 4: Build CFDI 4.0 XML
        const s4 = addStep('xml_build', 'Construir XML CFDI 4.0');
        const rfc = order.billingInfo?.rfc || order.rfc || 'XAXX010101000';
        const total = order.total || order.amount || 0;
        const items = order.items || [];

        const rawXml = await run(s4, async () => {
            const conceptos = items.map((item: any) => ({
                claveProdServ: item.claveProdServ || '25172500',
                noIdentificacion: item.sku || item.productId || 'GENERICO',
                cantidad: item.qty || item.quantity || 1,
                claveUnidad: 'H87',
                unidad: 'Pieza',
                descripcion: item.title || item.name || 'Artículo',
                valorUnitario: item.price || (total / 1.16),
            }));
            const xml = buildCfdi40Xml({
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
                    nombre: order.billingInfo?.razonSocial || 'PUBLICO EN GENERAL',
                    domicilioFiscalReceptor: order.billingInfo?.zipCode || order.shippingAddress?.zipCode || '78328',
                    regimenFiscalReceptor: order.billingInfo?.regimenFiscal || '616',
                    usoCfdi: order.billingInfo?.usoCfdi || 'S01'
                },
                conceptos
            });
            const subTotal = (total / 1.16).toFixed(2);
            const iva = (total - Number(subTotal)).toFixed(2);
            s4.data = { xmlFull: xml, xmlLength: xml.length };
            s4.detail = `${conceptos.length} concepto(s) | SubTotal: $${subTotal} | IVA: $${iva} | Total: $${total.toFixed(2)}`;
            return xml;
        });
        if (!rawXml) return buildResult(false, steps, pipelineStart, 'Error construyendo XML CFDI.');

        // STEP 5: Stamp with SW Sapien
        const s5 = addStep('pac_stamp', 'Timbrar CFDI con SW Sapien PAC');
        const stampResult: any = await run(s5, async () => {
            const result = await stampCfdiXml(rawXml!, swConfig);
            if (!result.success) throw new Error(result.error || 'Error de timbrado desconocido');
            s5.data = {
                uuid: result.uuid,
                fechaTimbrado: result.fechaTimbrado,
                selloSATPreview: result.selloSAT?.substring(0, 80) + '...',
                stampedXml: result.xml
            };
            s5.detail = `UUID: ${result.uuid} | Timbrado: ${result.fechaTimbrado}`;
            return result;
        });
        if (!stampResult) return buildResult(false, steps, pipelineStart, 'Error de timbrado PAC.');

        // STEP 6: SAP B1 Sync
        const s6 = addStep('sap_sync', dryRunSap
            ? 'SAP B1 Sync [DRY RUN — payload preparado, sin POST real]'
            : 'SAP B1 Sync [PRODUCCIÓN — crea documento real]');

        let sapDocEntry: string | undefined;
        if (dryRunSap) {
            await run(s6, async () => {
                const payload = buildSapPayload(order, rfc, total, items, sapConfig, stampResult.uuid);
                s6.data = { dryRun: true, payload };
                s6.detail = `DRY RUN OK | Almacén: ${sapConfig.warehouseCode} | Cuenta: ${sapConfig.cuentaContable}`;
                return payload;
            });
        } else {
            const sapResult = await run(s6, async () => {
                const token = await getSapJwtToken();
                const sapBaseUrl = `https://${sapConfig.host}:${sapConfig.port}`;
                const payload = buildSapPayload(order, rfc, total, items, sapConfig, stampResult.uuid);
                const res = await fetch(`${sapBaseUrl}/MktDocs/Factura`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const text = await res.text();
                let json: any = null;
                try { json = JSON.parse(text); } catch { /**/ }
                if (!res.ok) throw new Error(`SAP HTTP ${res.status}: ${text.substring(0, 200)}`);
                sapDocEntry = json?.data?.factura || json?.docEntry || json?.id || 'OK';
                s6.data = { response: json, docEntry: sapDocEntry };
                s6.detail = `SAP DocEntry: ${sapDocEntry}`;
                return json;
            });
            if (!sapResult) return buildResult(false, steps, pipelineStart, 'Error sincronizando con SAP.', stampResult.uuid);
        }

        return buildResult(true, steps, pipelineStart, undefined, stampResult?.uuid, sapDocEntry);
    });

function buildSapPayload(order: any, rfc: string, total: number, items: any[], sapConfig: any, uuid: string) {
    const currentDate = new Date().toISOString().split('T')[0];
    return {
        idEcom: order.id, rfc, rfcCliente: rfc,
        nombreCliente: rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
        razonSocial: rfc === 'XAXX010101000' ? 'PUBLICO EN GENERAL / CLIENTE MOSTRADOR' : 'CLIENTE',
        fechaContable: currentDate, fechaDocumento: currentDate, fechaVencimiento: currentDate,
        fechaTimbrado: new Date().toISOString(),
        usoCfdi: rfc === 'XAXX010101000' ? 'S01' : 'G03',
        regimenFiscalReceptor: rfc === 'XAXX010101000' ? '616' : '601',
        domicilioFiscalReceptor: order.billingInfo?.zipCode || order.shippingAddress?.zipCode || '78328',
        codigoPostalReceptor: order.billingInfo?.zipCode || order.shippingAddress?.zipCode || '78328',
        subtotal: total / 1.16, total, moneda: 'MXN', formaPago: '03', metodoPago: 'PUE',
        pago_CuentaContable: sapConfig.cuentaContable, xmlBase64: '', uuid,
        lineas: items.map((item: any) => ({
            codigoArticulo: item.sku || item.productId || '112566',
            codigoAlmacen: sapConfig.warehouseCode,
            precioUnitario: item.price || total / 1.16,
            proyecto: sapConfig.proyecto, centroCosto: sapConfig.centroCosto,
            sat_claveProdServ: item.claveProdServ || '25172500', sat_claveUnidad: 'H87'
        }))
    };
}

function buildResult(success: boolean, steps: PipelineStep[], startTime: number, error?: string, uuid?: string, sapDocEntry?: string): PipelineResult {
    return { success, steps, totalDurationMs: Date.now() - startTime, uuid, sapDocEntry, error };
}
