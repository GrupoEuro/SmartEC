"use strict";
/**
 * order-emails.ts
 *
 * Cloud Function triggers and helpers to send transactional order confirmation
 * emails to customers upon payment confirmation using the Resend API.
 *
 * Config source:
 * Firestore: `config/integrations` -> `email` { apiKey, fromName, fromEmail, replyTo }
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.onOrderStatusChangedToShipped = exports.resendOrderShippedEmail = exports.sendOrderShippedEmail = exports.generateOrderShippedEmailHtml = exports.getCarrierTrackingUrl = exports.resendInternalOrderAlertEmail = exports.resendOrderConfirmationEmail = exports.onOrderPaidSendEmail = exports.sendInternalOrderAlertEmail = exports.generateInternalOrderAlertEmailHtml = exports.sendOrderConfirmationEmailInternal = exports.generateOrderConfirmationEmailHtml = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
/**
 * Format currency in MXN
 */
function formatCurrency(amount) {
    const val = typeof amount === 'number' && !isNaN(amount) ? amount : 0;
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
    }).format(val);
}
/**
 * Build the items table HTML for the email
 */
function buildItemsHtml(items = []) {
    if (!items || items.length === 0) {
        return `
            <tr>
                <td colspan="3" style="padding: 12px 0; color: #a1a1aa; font-size: 14px; text-align: center;">
                    Detalle de productos registrados en la orden
                </td>
            </tr>
        `;
    }
    return items.map(item => {
        const title = item.productName || item.name || item.sku || 'Producto Importadora Euro';
        const brand = item.brand ? `<span style="color: #60a5fa; font-size: 11px; text-transform: uppercase; font-weight: 700; display: block; margin-bottom: 2px;">${item.brand}</span>` : '';
        const sku = item.sku ? `<span style="color: #71717a; font-size: 11px; font-family: monospace; display: block; margin-top: 2px;">SKU: ${item.sku}</span>` : '';
        const qty = item.quantity || 1;
        const price = item.price || 0;
        const lineTotal = item.subtotal || (price * qty);
        const imgUrl = item.productImage || item.image || '';
        const imgHtml = imgUrl ? `
            <td style="padding: 14px 12px 14px 0; width: 56px; vertical-align: middle;">
                <img src="${imgUrl}" alt="${title}" width="52" height="52" style="border-radius: 8px; object-fit: cover; background-color: #27272a; border: 1px solid #3f3f46; display: block;" />
            </td>
        ` : '';
        return `
            <tr style="border-bottom: 1px solid #27272a;">
                ${imgHtml}
                <td style="padding: 14px 12px 14px 0; vertical-align: middle;">
                    ${brand}
                    <div style="color: #ffffff; font-size: 14px; font-weight: 600; line-height: 1.4;">${title}</div>
                    ${sku}
                </td>
                <td style="padding: 14px 12px; color: #d4d4d8; font-size: 13px; text-align: center; vertical-align: middle; white-space: nowrap;">
                    <span style="background-color: #27272a; padding: 4px 8px; border-radius: 6px; font-weight: 600;">x${qty}</span>
                </td>
                <td style="padding: 14px 0 14px 12px; color: #34d399; font-size: 14px; font-weight: 700; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace; text-align: right; vertical-align: middle; white-space: nowrap;">
                    ${formatCurrency(lineTotal)}
                </td>
            </tr>
        `;
    }).join('');
}
/**
 * Format shipping address into clean readable text
 */
function formatShippingAddress(addr) {
    if (!addr)
        return 'Recolección en sucursal o coordinado con asesor';
    const street = addr.street || '';
    const ext = addr.exteriorNumber ? ` #${addr.exteriorNumber}` : '';
    const int = addr.interiorNumber ? ` Int. ${addr.interiorNumber}` : '';
    const col = addr.colonia ? `, Col. ${addr.colonia}` : '';
    const city = addr.city ? `, ${addr.city}` : '';
    const state = addr.state ? `, ${addr.state}` : '';
    const cp = addr.zipCode ? ` C.P. ${addr.zipCode}` : '';
    const refs = addr.references ? `<br/><span style="color: #a1a1aa; font-size: 12px;">Ref: ${addr.references}</span>` : '';
    const full = `${street}${ext}${int}${col}${city}${state}${cp}`.trim();
    return (full ? full : 'Dirección registrada en tu cuenta') + refs;
}
/**
 * Generate full responsive HTML for Order Confirmation Email
 */
function generateOrderConfirmationEmailHtml(order) {
    var _a;
    const orderNumber = order.orderNumber || order.id || 'WEB';
    const customerName = ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.name) || order.customerName || order.name || 'Cliente';
    const subtotal = order.subtotal || order.total || 0;
    const shippingCost = order.shippingCost || 0;
    const discount = order.discount || 0;
    const total = order.total || subtotal;
    const items = order.items || [];
    const shippingAddrHtml = formatShippingAddress(order.shippingAddress);
    const paymentMethod = order.paymentMethod ? String(order.paymentMethod).toUpperCase() : 'MERCADOPAGO / TARJETA';
    const itemsRowsHtml = buildItemsHtml(items);
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Confirmación de Compra #${orderNumber} - Importadora Euro</title>
</head>
<body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #f4f4f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 32px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #121215; border-radius: 18px; overflow: hidden; border: 1px solid #27272a; box-shadow: 0 20px 40px rgba(0,0,0,0.6);">
                    
                    <!-- Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #1e3a8a 0%, #1e40af 50%, #2563eb 100%); padding: 36px 28px; text-align: center;">
                            <div style="display: inline-block; background-color: rgba(255, 255, 255, 0.12); padding: 6px 14px; border-radius: 9999px; margin-bottom: 12px; border: 1px solid rgba(255, 255, 255, 0.2);">
                                <span style="color: #ffffff; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">TIENDA OFICIAL</span>
                            </div>
                            <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 900; letter-spacing: 0.5px;">IMPORTADORA EURO</h1>
                            <p style="color: #bfdbfe; margin: 8px 0 0 0; font-size: 15px; font-weight: 500;">¡Tu compra ha sido confirmada con éxito!</p>
                        </td>
                    </tr>

                    <!-- Status Pill -->
                    <tr>
                        <td style="padding: 24px 28px 0 28px;">
                            <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 12px; padding: 14px 18px; display: flex; align-items: center;">
                                <table width="100%" cellspacing="0" cellpadding="0">
                                    <tr>
                                        <td style="font-size: 20px; width: 32px; vertical-align: middle;">✅</td>
                                        <td style="vertical-align: middle;">
                                            <div style="color: #34d399; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Pago Aprobado y Pedido en Proceso</div>
                                            <div style="color: #a1a1aa; font-size: 12px; margin-top: 2px;">Número de Pedido: <strong style="color: #ffffff;">#${orderNumber}</strong></div>
                                        </td>
                                    </tr>
                                </table>
                            </div>
                        </td>
                    </tr>

                    <!-- Greeting & Intro -->
                    <tr>
                        <td style="padding: 20px 28px 12px 28px;">
                            <h2 style="color: #ffffff; font-size: 18px; margin: 0 0 10px 0; font-weight: 700;">Hola ${customerName},</h2>
                            <p style="color: #a1a1aa; font-size: 14px; line-height: 1.6; margin: 0;">
                                Hemos recibido tu pago y tu pedido <strong>#${orderNumber}</strong> está listo para ser preparado en nuestro centro de distribución de San Luis Potosí. En breve te notificaremos cuando tu guía de rastreo esté lista.
                            </p>
                        </td>
                    </tr>

                    <!-- Products Table Box -->
                    <tr>
                        <td style="padding: 12px 28px 20px 28px;">
                            <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 20px;">
                                <div style="color: #71717a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 12px;">
                                    RESUMEN DEL PEDIDO (${items.length} ${items.length === 1 ? 'ARTÍCULO' : 'ARTÍCULOS'})
                                </div>
                                <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">
                                    ${itemsRowsHtml}
                                </table>

                                <!-- Financial Breakdown -->
                                <table width="100%" cellspacing="0" cellpadding="0" style="margin-top: 18px; border-top: 1px solid #27272a; padding-top: 14px;">
                                    <tr>
                                        <td style="color: #a1a1aa; font-size: 13px; padding: 4px 0;">Subtotal:</td>
                                        <td style="color: #ffffff; font-size: 13px; text-align: right; padding: 4px 0; font-family: monospace;">${formatCurrency(subtotal)}</td>
                                    </tr>
                                    ${discount > 0 ? `
                                    <tr>
                                        <td style="color: #38bdf8; font-size: 13px; padding: 4px 0;">Descuento aplicado:</td>
                                        <td style="color: #38bdf8; font-size: 13px; text-align: right; padding: 4px 0; font-family: monospace;">-${formatCurrency(discount)}</td>
                                    </tr>` : ''}
                                    <tr>
                                        <td style="color: #a1a1aa; font-size: 13px; padding: 4px 0;">Envío nacional:</td>
                                        <td style="color: #34d399; font-size: 13px; text-align: right; padding: 4px 0; font-family: monospace;">
                                            ${shippingCost === 0 ? '¡GRATIS!' : formatCurrency(shippingCost)}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="color: #ffffff; font-size: 16px; font-weight: 800; padding: 12px 0 0 0; border-top: 1px dashed #27272a;">TOTAL PAGADO:</td>
                                        <td style="color: #34d399; font-size: 20px; font-weight: 900; text-align: right; padding: 12px 0 0 0; font-family: monospace; border-top: 1px dashed #27272a;">
                                            ${formatCurrency(total)}
                                        </td>
                                    </tr>
                                </table>
                            </div>
                        </td>
                    </tr>

                    <!-- Shipping and Payment Details Grid -->
                    <tr>
                        <td style="padding: 0 28px 24px 28px;">
                            <table width="100%" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 18px; vertical-align: top;">
                                        <div style="color: #71717a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                                            📍 DIRECCIÓN DE ENTREGA
                                        </div>
                                        <div style="color: #e4e4e7; font-size: 13px; line-height: 1.5;">
                                            ${shippingAddrHtml}
                                        </div>
                                        <div style="margin-top: 14px; pt: 10px; border-top: 1px solid #27272a; color: #a1a1aa; font-size: 12px;">
                                            Método de Pago: <strong style="color: #ffffff;">${paymentMethod}</strong>
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- CTA Actions -->
                    <tr>
                        <td style="padding: 0 28px 32px 28px; text-align: center;">
                            <a href="https://importadoraeuro.com/account/orders" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-weight: 700; font-size: 14px; letter-spacing: 0.3px; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);">
                                Ver Estado de Mi Pedido →
                            </a>
                            <div style="margin-top: 18px; font-size: 13px; color: #a1a1aa;">
                                ¿Tienes alguna duda o necesitas factura? Escríbenos directamente a nuestro WhatsApp oficial:
                                <br/>
                                <a href="https://wa.me/524441946502?text=Hola,%20tengo%20una%20duda%20sobre%20mi%20pedido%20%23${orderNumber}" style="color: #34d399; font-weight: 700; text-decoration: none; display: inline-block; margin-top: 6px;">
                                    💬 Contactar por WhatsApp (+52 444 194 6502)
                                </a>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #0d0d10; padding: 24px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
                            <p style="margin: 0 0 6px 0; color: #a1a1aa; font-weight: 600;">Importadora Euro / Eurollantas México</p>
                            <p style="margin: 0; line-height: 1.5;">
                                Especialistas en llantas, rines y equipamiento automotriz de alto rendimiento.<br/>
                                San Luis Potosí, S.L.P., México.
                            </p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}
exports.generateOrderConfirmationEmailHtml = generateOrderConfirmationEmailHtml;
/**
 * Core internal function to send the confirmation email via Resend API
 */
async function sendOrderConfirmationEmailInternal(orderId, orderDataParam, forceResend = false) {
    var _a, _b;
    try {
        let orderData = orderDataParam;
        let orderDocRef = shared_1.db.collection('orders').doc(orderId);
        if (!orderData) {
            const snap = await orderDocRef.get();
            if (!snap.exists) {
                return { success: false, error: `Order ${orderId} not found` };
            }
            orderData = snap.data();
        }
        // Marketplaces (MercadoLibre / Amazon) manage their own internal messaging;
        // their buyer emails are masked or forbidden for external marketing/transactional emails.
        const sourceChannel = orderData.sourceChannel || orderData.channel;
        if (sourceChannel === 'mercadolibre' || sourceChannel === 'amazon') {
            console.log(`[OrderEmail] Skipped order ${orderId} from marketplace channel: ${sourceChannel}`);
            return { success: true, skipped: `marketplace_${sourceChannel}` };
        }
        // Idempotency check: don't double send unless explicitly forced
        if (!forceResend && (orderData.confirmationEmailSent || orderData.confirmationEmailSentAt)) {
            console.log(`[OrderEmail] Order ${orderId} already received confirmation email at ${orderData.confirmationEmailSentAt}`);
            return { success: true, skipped: 'already_sent' };
        }
        // Determine recipient email
        const recipientEmail = ((_a = orderData.customer) === null || _a === void 0 ? void 0 : _a.email) || orderData.customerEmail || orderData.email;
        if (!recipientEmail || !recipientEmail.includes('@')) {
            console.warn(`[OrderEmail] Order ${orderId} has no valid customer email: ${recipientEmail}`);
            return { success: false, error: 'no_valid_recipient_email' };
        }
        // Read Resend integration configuration
        const integrations = await (0, shared_1.getIntegrationsConfig)();
        const emailConfig = integrations === null || integrations === void 0 ? void 0 : integrations.email;
        const apiKey = ((emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.apiKey) || process.env.RESEND_API_KEY || '').trim();
        if (!apiKey) {
            const msg = 'No Resend API key found in Firestore config/integrations -> email.apiKey';
            console.error(`[OrderEmail] ${msg}`);
            return { success: false, error: msg };
        }
        const fromName = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.fromName) || 'Importadora Euro / Eurollantas';
        let fromEmail = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.fromEmail) || 'pedidos@notificaciones.importadoraeuro.com';
        // Ensure sending domain matches the verified Resend domain: notificaciones.importadoraeuro.com
        if (fromEmail.endsWith('@importadoraeuro.com') && !fromEmail.includes('@notificaciones.')) {
            fromEmail = fromEmail.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
        }
        const officialEmail = await (0, shared_1.getOfficialContactEmail)();
        const replyTo = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.replyTo) || officialEmail;
        const orderNumber = orderData.orderNumber || orderId;
        // Auto-correct Firestore config/integrations if needed
        if (emailConfig && emailConfig.fromEmail !== fromEmail) {
            shared_1.db.collection('config').doc('integrations').update({
                'email.fromEmail': fromEmail,
                'email.replyTo': replyTo,
            }).catch(() => { });
        }
        const subject = `Confirmación de Compra #${orderNumber} - Importadora Euro`;
        const html = generateOrderConfirmationEmailHtml(orderData);
        console.log(`[OrderEmail] Sending confirmation for order ${orderNumber} to ${recipientEmail} from ${fromEmail}...`);
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: `${fromName} <${fromEmail}>`,
                to: [recipientEmail.trim()],
                subject,
                html,
                reply_to: replyTo,
            }),
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok) {
            const errDetail = resData.message || ((_b = resData.error) === null || _b === void 0 ? void 0 : _b.message) || `HTTP ${res.status}`;
            console.error(`[OrderEmail] Resend API error for order ${orderId}:`, errDetail);
            // Record failure in order doc for visibility
            await orderDocRef.update({
                confirmationEmailSent: false,
                confirmationEmailError: errDetail,
                confirmationEmailAttemptedAt: admin.firestore.FieldValue.serverTimestamp(),
            }).catch(() => { });
            return { success: false, error: errDetail };
        }
        console.log(`[OrderEmail] ✅ Email sent successfully! Resend ID: ${resData.id} for order ${orderNumber}`);
        // Update order doc to prevent duplicate sends
        await orderDocRef.update({
            confirmationEmailSent: true,
            confirmationEmailSentAt: admin.firestore.FieldValue.serverTimestamp(),
            confirmationEmailId: resData.id || null,
            confirmationEmailTo: recipientEmail,
            confirmationEmailError: null,
        }).catch(err => console.error(`[OrderEmail] Error updating order doc confirmation status:`, err));
        // Audit log in email_logs collection
        await shared_1.db.collection('email_logs').add({
            orderId,
            orderNumber,
            to: recipientEmail,
            type: 'order_confirmation',
            resendId: resData.id || null,
            channel: sourceChannel || 'storefront',
            total: orderData.total || 0,
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'sent',
        }).catch(err => console.error(`[OrderEmail] Error logging to email_logs:`, err));
        return { success: true, resendId: resData.id };
    }
    catch (error) {
        console.error(`[OrderEmail] Unexpected error sending confirmation for order ${orderId}:`, error);
        return { success: false, error: error.message || 'unknown_error' };
    }
}
exports.sendOrderConfirmationEmailInternal = sendOrderConfirmationEmailInternal;
/**
 * Generate responsive HTML for Internal Operations Order Alert
 */
function generateInternalOrderAlertEmailHtml(order) {
    var _a, _b, _c, _d;
    const orderNumber = order.orderNumber || order.id || 'WEB';
    const customerName = ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.name) || order.customerName || order.name || 'Cliente Web';
    const customerEmail = ((_b = order.customer) === null || _b === void 0 ? void 0 : _b.email) || order.customerEmail || order.email || 'No registrado';
    const customerPhone = ((_c = order.customer) === null || _c === void 0 ? void 0 : _c.phone) || order.customerPhone || order.phone || 'No registrado';
    const customerRfc = ((_d = order.customer) === null || _d === void 0 ? void 0 : _d.rfc) || 'Público en General (Sin RFC)';
    const subtotal = order.subtotal || order.total || 0;
    const shippingCost = order.shippingCost || 0;
    const discount = order.discount || 0;
    const total = order.total || subtotal;
    const items = order.items || [];
    const shippingAddrHtml = formatShippingAddress(order.shippingAddress);
    const paymentMethod = order.paymentMethod ? String(order.paymentMethod).toUpperCase() : 'MERCADOPAGO';
    const channel = order.sourceChannel || order.channel || 'storefront';
    const itemsRowsHtml = buildItemsHtml(items);
    // Clean phone for direct WhatsApp link
    const cleanPhone = String(customerPhone).replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `52${cleanPhone}` : cleanPhone;
    const waUrl = cleanPhone.length >= 10
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hola ${customerName}, te contactamos de Importadora Euro respecto a tu compra web #${orderNumber}.`)}`
        : null;
    const opsQueueUrl = `https://app-importadora-euro.web.app/operations/orders?search=${encodeURIComponent(orderNumber)}`;
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🚨 [NUEVA ORDEN WEB] #${orderNumber}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #f4f4f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 32px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 640px; background-color: #121215; border-radius: 18px; overflow: hidden; border: 1px solid #3f3f46; box-shadow: 0 20px 40px rgba(0,0,0,0.7);">
                    
                    <!-- Alert Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%); padding: 30px 28px; text-align: left; border-bottom: 2px solid #2563eb;">
                            <div style="display: inline-block; background-color: rgba(37, 99, 235, 0.25); padding: 5px 12px; border-radius: 9999px; margin-bottom: 10px; border: 1px solid #3b82f6;">
                                <span style="color: #93c5fd; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">⚡ ALERTA OPERACIONAL E-COMMERCE</span>
                            </div>
                            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.5px;">NUEVO PEDIDO PAGADO EN LÍNEA</h1>
                            <p style="color: #cbd5e1; margin: 6px 0 0 0; font-size: 14px;">Atención requerida para surtido, empaque y despacho.</p>
                        </td>
                    </tr>

                    <!-- Key Metrics Banner -->
                    <tr>
                        <td style="padding: 24px 28px 0 28px;">
                            <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 18px;">
                                <table width="100%" cellspacing="0" cellpadding="0">
                                    <tr>
                                        <td style="vertical-align: top; width: 50%;">
                                            <div style="color: #71717a; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">PEDIDO #</div>
                                            <div style="color: #ffffff; font-size: 20px; font-weight: 900; margin-top: 2px;">#${orderNumber}</div>
                                            <div style="color: #38bdf8; font-size: 12px; margin-top: 2px;">Canal: <strong style="text-transform: capitalize;">${channel}</strong></div>
                                        </td>
                                        <td style="vertical-align: top; width: 50%; text-align: right;">
                                            <div style="color: #71717a; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">TOTAL COBRADO</div>
                                            <div style="color: #34d399; font-size: 24px; font-weight: 900; font-family: monospace; margin-top: 2px;">${formatCurrency(total)}</div>
                                            <div style="color: #a1a1aa; font-size: 12px; margin-top: 2px;">Método: <strong>${paymentMethod}</strong></div>
                                        </td>
                                    </tr>
                                </table>
                            </div>
                        </td>
                    </tr>

                    <!-- Primary Action Button -->
                    <tr>
                        <td style="padding: 16px 28px 0 28px; text-align: center;">
                            <a href="${opsQueueUrl}" style="display: block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 24px; border-radius: 12px; font-weight: 800; font-size: 15px; letter-spacing: 0.5px; text-align: center; box-shadow: 0 4px 16px rgba(37, 99, 235, 0.4);">
                                📦 Atender Pedido en Panel de Operaciones →
                            </a>
                        </td>
                    </tr>

                    <!-- Customer Info Box -->
                    <tr>
                        <td style="padding: 20px 28px 0 28px;">
                            <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 18px;">
                                <div style="color: #71717a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px;">
                                    👤 INFORMACIÓN DEL CLIENTE
                                </div>
                                <table width="100%" cellspacing="0" cellpadding="0">
                                    <tr>
                                        <td style="padding: 4px 0; color: #a1a1aa; font-size: 13px; width: 100px;">Nombre:</td>
                                        <td style="padding: 4px 0; color: #ffffff; font-size: 13px; font-weight: 700;">${customerName}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 4px 0; color: #a1a1aa; font-size: 13px;">Correo:</td>
                                        <td style="padding: 4px 0; color: #60a5fa; font-size: 13px;">
                                            <a href="mailto:${customerEmail}" style="color: #60a5fa; text-decoration: none;">${customerEmail}</a>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 4px 0; color: #a1a1aa; font-size: 13px;">Teléfono:</td>
                                        <td style="padding: 4px 0; color: #ffffff; font-size: 13px;">
                                            <a href="tel:${customerPhone}" style="color: #ffffff; text-decoration: none; font-weight: 600;">${customerPhone}</a>
                                            ${waUrl ? `
                                            <span style="margin-left: 10px;">
                                                <a href="${waUrl}" style="background-color: #166534; color: #86efac; text-decoration: none; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700;">
                                                    💬 Abrir WhatsApp
                                                </a>
                                            </span>` : ''}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 4px 0; color: #a1a1aa; font-size: 13px;">Datos RFC:</td>
                                        <td style="padding: 4px 0; color: #d4d4d8; font-size: 13px;">${customerRfc}</td>
                                    </tr>
                                </table>
                            </div>
                        </td>
                    </tr>

                    <!-- Shipping Address Box -->
                    <tr>
                        <td style="padding: 16px 28px 0 28px;">
                            <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 18px;">
                                <div style="color: #71717a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
                                    📍 DESTINO DE ENVÍO
                                </div>
                                <div style="color: #f4f4f5; font-size: 13px; line-height: 1.5;">
                                    ${shippingAddrHtml}
                                </div>
                            </div>
                        </td>
                    </tr>

                    <!-- Items Picking Table -->
                    <tr>
                        <td style="padding: 16px 28px 24px 28px;">
                            <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 14px; padding: 18px;">
                                <div style="color: #71717a; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 12px;">
                                    📋 LISTA DE SURTIDO / ARTÍCULOS (${items.length})
                                </div>
                                <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">
                                    ${itemsRowsHtml}
                                </table>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #0d0d10; padding: 20px 28px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
                            <p style="margin: 0;">Notificación automática del sistema de comercio electrónico de Importadora Euro.</p>
                            <p style="margin: 4px 0 0 0; color: #52525b;">ID Firestore: ${order.id || orderNumber}</p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}
exports.generateInternalOrderAlertEmailHtml = generateInternalOrderAlertEmailHtml;
/**
 * Send internal order alert to e-commerce team (lider.ecommerce@importadoraeuro.com)
 */
async function sendInternalOrderAlertEmail(orderId, orderDataParam, forceResend = false) {
    var _a, _b;
    try {
        let orderData = orderDataParam;
        let orderDocRef = shared_1.db.collection('orders').doc(orderId);
        if (!orderData) {
            const snap = await orderDocRef.get();
            if (!snap.exists) {
                return { success: false, error: `Order ${orderId} not found` };
            }
            orderData = snap.data();
        }
        // Skip marketplaces — they have their own operational queues
        const sourceChannel = orderData.sourceChannel || orderData.channel;
        if (sourceChannel === 'mercadolibre' || sourceChannel === 'amazon') {
            return { success: true, skipped: `marketplace_${sourceChannel}` };
        }
        // Idempotency check: don't double send unless forced
        if (!forceResend && (orderData.internalAlertEmailSent || orderData.internalAlertEmailSentAt)) {
            console.log(`[InternalOrderAlert] Order ${orderId} already sent internal alert at ${orderData.internalAlertEmailSentAt}`);
            return { success: true, skipped: 'already_sent' };
        }
        // Read Resend integration configuration
        const integrations = await (0, shared_1.getIntegrationsConfig)();
        const emailConfig = integrations === null || integrations === void 0 ? void 0 : integrations.email;
        const apiKey = ((emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.apiKey) || process.env.RESEND_API_KEY || '').trim();
        if (!apiKey) {
            const msg = 'No Resend API key found in Firestore config/integrations -> email.apiKey';
            console.error(`[InternalOrderAlert] ${msg}`);
            return { success: false, error: msg };
        }
        // Destination for operations team
        const targetEmail = ((emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.internalAlertEmail) || 'lider.ecommerce@importadoraeuro.com').trim();
        const fromName = 'Alertas E-Commerce Importadora Euro';
        let fromEmail = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.fromEmail) || 'pedidos@notificaciones.importadoraeuro.com';
        if (fromEmail.endsWith('@importadoraeuro.com') && !fromEmail.includes('@notificaciones.')) {
            fromEmail = fromEmail.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
        }
        const orderNumber = orderData.orderNumber || orderId;
        const customerName = ((_a = orderData.customer) === null || _a === void 0 ? void 0 : _a.name) || orderData.customerName || orderData.name || 'Cliente Web';
        const formattedTotal = formatCurrency(orderData.total || 0);
        const subject = `🛒 [NUEVA ORDEN WEB] #${orderNumber} — ${formattedTotal} (${customerName})`;
        const html = generateInternalOrderAlertEmailHtml(orderData);
        console.log(`[InternalOrderAlert] Sending operational alert for order ${orderNumber} to ${targetEmail}...`);
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: `${fromName} <${fromEmail}>`,
                to: [targetEmail],
                subject,
                html,
                reply_to: 'ventas@importadoraeuro.com',
            }),
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok) {
            const errDetail = resData.message || ((_b = resData.error) === null || _b === void 0 ? void 0 : _b.message) || `HTTP ${res.status}`;
            console.error(`[InternalOrderAlert] Resend error for order ${orderId}:`, errDetail);
            await orderDocRef.update({
                internalAlertEmailSent: false,
                internalAlertEmailError: errDetail,
                internalAlertEmailAttemptedAt: admin.firestore.FieldValue.serverTimestamp(),
            }).catch(() => { });
            return { success: false, error: errDetail };
        }
        console.log(`[InternalOrderAlert] ✅ Internal alert sent successfully! Resend ID: ${resData.id}`);
        // Update order doc
        await orderDocRef.update({
            internalAlertEmailSent: true,
            internalAlertEmailSentAt: admin.firestore.FieldValue.serverTimestamp(),
            internalAlertEmailId: resData.id || null,
            internalAlertEmailTo: targetEmail,
            internalAlertEmailError: null,
        }).catch(err => console.error(`[InternalOrderAlert] Error updating order doc:`, err));
        // Audit log in email_logs
        await shared_1.db.collection('email_logs').add({
            orderId,
            orderNumber,
            to: targetEmail,
            type: 'internal_order_alert',
            resendId: resData.id || null,
            channel: sourceChannel || 'storefront',
            total: orderData.total || 0,
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            status: 'sent',
        }).catch(err => console.error(`[InternalOrderAlert] Error logging to email_logs:`, err));
        return { success: true, resendId: resData.id };
    }
    catch (error) {
        console.error(`[InternalOrderAlert] Unexpected error:`, error);
        return { success: false, error: error.message || 'unknown_error' };
    }
}
exports.sendInternalOrderAlertEmail = sendInternalOrderAlertEmail;
/**
 * Firestore Trigger: onOrderPaidSendEmail
 *
 * Listens for new orders or updates on orders/{orderId}.
 * Triggers when an order transitions to `status: 'paid'` or `paymentStatus: 'approved'`.
 * Sends BOTH:
 *  1. Customer confirmation email
 *  2. Internal operations alert email to lider.ecommerce@importadoraeuro.com
 */
exports.onOrderPaidSendEmail = functions.firestore
    .document('orders/{orderId}')
    .onWrite(async (change, context) => {
    // Document deleted — ignore
    if (!change.after.exists)
        return null;
    const orderId = context.params.orderId;
    const before = change.before.exists ? change.before.data() : null;
    const after = change.after.data();
    if (!after)
        return null;
    // Skip marketplaces
    const channel = after.sourceChannel || after.channel;
    if (channel === 'mercadolibre' || channel === 'amazon') {
        return null;
    }
    // Determine if previously paid
    const wasPaid = before ? (before.status === 'paid' || before.paymentStatus === 'approved') : false;
    // Determine if currently paid
    const isPaid = after.status === 'paid' || after.paymentStatus === 'approved';
    // Only send if it just became paid, OR if it's newly created already paid
    if (!isPaid)
        return null;
    if (wasPaid && (after.confirmationEmailSent || after.confirmationEmailSentAt) && (after.internalAlertEmailSent || after.internalAlertEmailSentAt)) {
        // Already paid and both emails already handled
        return null;
    }
    console.log(`[onOrderPaidSendEmail] Triggered for order ${orderId} (Status: ${after.status}, PaymentStatus: ${after.paymentStatus})`);
    // Execute both notifications in parallel
    await Promise.allSettled([
        sendOrderConfirmationEmailInternal(orderId, after, false),
        sendInternalOrderAlertEmail(orderId, after, false),
    ]);
    return null;
});
/**
 * Callable Function: resendOrderConfirmationEmail
 *
 * Allows administrators or customer care staff to manually resend or send
 * an order confirmation email to a customer from the internal management app.
 */
exports.resendOrderConfirmationEmail = functions.https.onCall(async (data, context) => {
    // Basic verification: user must be authenticated
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debe iniciar sesión para reenviar correos');
    }
    const { orderId, emailOverride } = data || {};
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId es requerido');
    }
    const snap = await shared_1.db.collection('orders').doc(orderId).get();
    if (!snap.exists) {
        throw new functions.https.HttpsError('not-found', `Orden ${orderId} no encontrada`);
    }
    let orderData = snap.data() || {};
    if (emailOverride && typeof emailOverride === 'string' && emailOverride.includes('@')) {
        orderData = Object.assign(Object.assign({}, orderData), { customer: Object.assign(Object.assign({}, (orderData.customer || {})), { email: emailOverride.trim() }), customerEmail: emailOverride.trim() });
    }
    const result = await sendOrderConfirmationEmailInternal(orderId, orderData, true);
    if (!result.success) {
        throw new functions.https.HttpsError('internal', result.error || 'Error al enviar correo con Resend');
    }
    return {
        success: true,
        resendId: result.resendId,
        message: 'Correo de confirmación enviado exitosamente',
    };
});
/**
 * Callable Function: resendInternalOrderAlertEmail
 *
 * Allows staff to manually re-trigger the operations alert email for a specific order.
 */
exports.resendInternalOrderAlertEmail = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debe iniciar sesión para reenviar alertas');
    }
    const { orderId } = data || {};
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId es requerido');
    }
    const result = await sendInternalOrderAlertEmail(orderId, undefined, true);
    if (!result.success) {
        throw new functions.https.HttpsError('internal', result.error || 'Error al enviar alerta a operaciones');
    }
    return {
        success: true,
        resendId: result.resendId,
        message: 'Alerta interna enviada exitosamente a lider.ecommerce@importadoraeuro.com',
    };
});
// ============================================================================
// Order Shipped (Enviado) Transactional Email
// ============================================================================
/**
 * Returns tracking URL based on carrier
 */
function getCarrierTrackingUrl(carrier, trackingNumber) {
    const trk = (trackingNumber || '').trim();
    const c = (carrier || '').toLowerCase();
    if (c.includes('dhl')) {
        return `https://www.dhl.com/mx-es/home/tracking/tracking-express.html?submit=1&tracking-id=${encodeURIComponent(trk)}`;
    }
    if (c.includes('paquetexpress') || c.includes('paquete express')) {
        return `https://www.paquetexpress.com.mx/rastreo-de-envios?tracking=${encodeURIComponent(trk)}`;
    }
    if (c.includes('estafeta')) {
        return `https://www.estafeta.com/Rastreo?waybill=${encodeURIComponent(trk)}`;
    }
    if (c.includes('fedex')) {
        return `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(trk)}`;
    }
    if (c.includes('99minutos') || c.includes('99 minutos')) {
        return `https://tracking.99minutos.com/search?tracking_number=${encodeURIComponent(trk)}`;
    }
    return `https://app.skydropx.com/tracking?tracking_number=${encodeURIComponent(trk)}`;
}
exports.getCarrierTrackingUrl = getCarrierTrackingUrl;
/**
 * Generates responsive HTML email informing the customer their order has shipped with tracking number.
 */
function generateOrderShippedEmailHtml(order) {
    var _a, _b, _c, _d, _e, _f;
    const orderNumber = order.orderNumber || order.id || 'N/A';
    const carrier = order.carrier || 'Paquetería Especializada';
    const trackingNumber = order.trackingNumber || 'En trámite';
    const trackingUrl = getCarrierTrackingUrl(carrier, trackingNumber);
    const customerName = ((_a = order.customer) === null || _a === void 0 ? void 0 : _a.name) || ((_b = order.shippingAddress) === null || _b === void 0 ? void 0 : _b.fullName) || 'Estimado Cliente';
    const items = Array.isArray(order.items) ? order.items : [];
    const itemsHtml = items.map((item) => `
        <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #222;">
                <div style="font-weight: 600; color: #ffffff; font-size: 14px;">${item.productName || item.name || item.sku || 'Llanta Praxis'}</div>
                <div style="font-size: 12px; color: #888888; margin-top: 2px;">SKU: ${item.sku || 'N/A'} · Cantidad: ${item.quantity || 1} pz(s)</div>
            </td>
            <td style="padding: 12px 0; border-bottom: 1px solid #222; text-align: right; color: #ffffff; font-weight: 600; font-size: 14px;">
                $${Number(item.price || item.unitPrice || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </td>
        </tr>
    `).join('');
    const street = ((_c = order.shippingAddress) === null || _c === void 0 ? void 0 : _c.street) || '';
    const city = ((_d = order.shippingAddress) === null || _d === void 0 ? void 0 : _d.city) || '';
    const state = ((_e = order.shippingAddress) === null || _e === void 0 ? void 0 : _e.state) || '';
    const zip = ((_f = order.shippingAddress) === null || _f === void 0 ? void 0 : _f.zipCode) || '';
    const fullAddress = [street, city, state, zip].filter(Boolean).join(', ') || 'Dirección registrada en tu compra';
    return `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tu pedido #${orderNumber} ya va en camino</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b0f19; padding: 30px 15px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" style="max-width: 600px; background-color: #111827; border-radius: 16px; border: 1px solid #1f2937; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.6);">
                    <!-- Header -->
                    <tr>
                        <td style="padding: 32px 32px 24px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); border-bottom: 1px solid #1f2937; text-align: center;">
                            <div style="font-size: 13px; font-weight: 800; letter-spacing: 2px; color: #38bdf8; text-transform: uppercase; margin-bottom: 8px;">
                                IMPORTADORA EURO · EUROLLANTAS
                            </div>
                            <h1 style="margin: 0; font-size: 26px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">
                                🚚 ¡Tu pedido ya va en camino!
                            </h1>
                            <p style="margin: 8px 0 0; font-size: 14px; color: #94a3b8;">
                                Orden #${orderNumber}
                            </p>
                        </td>
                    </tr>

                    <!-- Tracking Banner Card -->
                    <tr>
                        <td style="padding: 28px 32px;">
                            <div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.15) 0%, rgba(37, 99, 235, 0.15) 100%); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 12px; padding: 20px; text-align: center;">
                                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #38bdf8; font-weight: 700; margin-bottom: 6px;">
                                    DATOS DE RASTREO
                                </div>
                                <div style="font-size: 18px; font-weight: 700; color: #ffffff; margin-bottom: 4px;">
                                    ${carrier}
                                </div>
                                <div style="font-size: 14px; color: #cbd5e1; font-family: monospace; letter-spacing: 0.5px; margin-bottom: 16px;">
                                    Guía / Folio: <strong style="color: #38bdf8;">${trackingNumber}</strong>
                                </div>
                                <a href="${trackingUrl}" target="_blank" rel="noopener noreferrer"
                                   style="display: inline-block; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 99px; font-weight: 700; font-size: 14px; box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);">
                                    🔍 Rastrear mi paquete aquí →
                                </a>
                            </div>
                        </td>
                    </tr>

                    <!-- Body Greeting -->
                    <tr>
                        <td style="padding: 0 32px 20px;">
                            <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #cbd5e1;">
                                Hola <strong>${customerName}</strong>, tu compra ha sido empaquetada y entregada a la empresa de mensajería. La entrega estimada a tu domicilio es de <strong>3 a 5 días hábiles</strong>.
                            </p>
                        </td>
                    </tr>

                    <!-- Destination Address -->
                    <tr>
                        <td style="padding: 0 32px 24px;">
                            <div style="background-color: #1f2937; border-radius: 8px; padding: 16px;">
                                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px;">
                                    📍 Dirección de Entrega
                                </div>
                                <div style="font-size: 14px; color: #f1f5f9; line-height: 1.5;">
                                    ${fullAddress}
                                </div>
                            </div>
                        </td>
                    </tr>

                    <!-- Items Table -->
                    <tr>
                        <td style="padding: 0 32px 28px;">
                            <div style="font-size: 13px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 12px; letter-spacing: 0.5px;">
                                Artículos en este envío
                            </div>
                            <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse;">
                                ${itemsHtml}
                            </table>
                        </td>
                    </tr>

                    <!-- Delivery Confirmation Notice -->
                    <tr>
                        <td style="padding: 0 32px 32px;">
                            <div style="background: rgba(34, 197, 94, 0.08); border: 1px solid rgba(34, 197, 94, 0.25); border-radius: 10px; padding: 16px; text-align: center;">
                                <div style="font-size: 14px; color: #86efac; font-weight: 600; margin-bottom: 6px;">
                                    ¿Ya llegó tu paquete?
                                </div>
                                <div style="font-size: 13px; color: #cbd5e1; line-height: 1.5;">
                                    Cuando recibas tus llantas, puedes entrar a tu cuenta en nuestro sitio web y presionar <strong>"Ya recibí mi pedido"</strong> para activar tu garantía y calificar tu producto.
                                </div>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding: 24px 32px; background-color: #0f172a; border-top: 1px solid #1f2937; text-align: center; font-size: 12px; color: #64748b; line-height: 1.5;">
                            Importadora Euro · Distribuidor Oficial de Llantas Praxis en México<br>
                            ¿Tienes dudas con tu entrega? Contáctanos por WhatsApp al <a href="https://wa.me/524441946502?text=Hola,%20tengo%20una%20duda%20sobre%20el%20env%C3%ADo%20de%20mi%20pedido%20${orderNumber}" style="color: #93D500; font-weight: 700; text-decoration: none;">(444) 194 65 02</a> o responde a este correo.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
    `;
}
exports.generateOrderShippedEmailHtml = generateOrderShippedEmailHtml;
/**
 * Sends order shipped transactional email via Resend API.
 */
async function sendOrderShippedEmail(orderId, orderData, forceResend = false) {
    var _a;
    try {
        if (!orderData) {
            const snap = await shared_1.db.collection('orders').doc(orderId).get();
            if (!snap.exists)
                return { success: false, error: 'order_not_found' };
            orderData = Object.assign({ id: snap.id }, snap.data());
        }
        const sourceChannel = orderData.sourceChannel || orderData.channel;
        if (sourceChannel === 'mercadolibre' || sourceChannel === 'amazon') {
            return { success: true, skipped: `marketplace_${sourceChannel}` };
        }
        if (!forceResend && (orderData.shippedEmailSent || orderData.shippedEmailSentAt)) {
            console.log(`[OrderShippedEmail] Order ${orderId} already received shipped email`);
            return { success: true, skipped: 'already_sent' };
        }
        const recipientEmail = ((_a = orderData.customer) === null || _a === void 0 ? void 0 : _a.email) || orderData.customerEmail || orderData.email;
        if (!recipientEmail || !recipientEmail.includes('@')) {
            return { success: false, error: 'no_valid_recipient_email' };
        }
        const integrations = await (0, shared_1.getIntegrationsConfig)();
        const emailConfig = integrations === null || integrations === void 0 ? void 0 : integrations.email;
        const apiKey = ((emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.apiKey) || process.env.RESEND_API_KEY || '').trim();
        if (!apiKey) {
            return { success: false, error: 'No Resend API key configured' };
        }
        const fromName = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.fromName) || 'Importadora Euro / Eurollantas';
        let fromEmail = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.fromEmail) || 'pedidos@notificaciones.importadoraeuro.com';
        if (fromEmail.endsWith('@importadoraeuro.com') && !fromEmail.includes('@notificaciones.')) {
            fromEmail = fromEmail.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
        }
        const officialEmail = await (0, shared_1.getOfficialContactEmail)();
        const replyTo = (emailConfig === null || emailConfig === void 0 ? void 0 : emailConfig.replyTo) || officialEmail;
        const orderNumber = orderData.orderNumber || orderId;
        const subject = `🚚 Tu pedido #${orderNumber} ha sido enviado - ${orderData.carrier || 'Importadora Euro'}`;
        const html = generateOrderShippedEmailHtml(orderData);
        console.log(`[OrderShippedEmail] Sending shipped notification for order ${orderNumber} to ${recipientEmail}...`);
        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: `${fromName} <${fromEmail}>`,
                to: [recipientEmail],
                reply_to: replyTo,
                subject,
                html,
            }),
        });
        const resData = await res.json();
        if (!res.ok) {
            console.error(`[OrderShippedEmail] Resend error for order ${orderId}:`, resData);
            return { success: false, error: resData.message || 'Resend API error' };
        }
        await shared_1.db.collection('orders').doc(orderId).update({
            shippedEmailSent: true,
            shippedEmailSentAt: admin.firestore.FieldValue.serverTimestamp(),
            shippedEmailResendId: resData.id || null,
        });
        console.log(`[OrderShippedEmail] ✅ Shipped email sent successfully! Resend ID: ${resData.id}`);
        return { success: true, resendId: resData.id };
    }
    catch (err) {
        console.error(`[OrderShippedEmail] Unexpected error for order ${orderId}:`, err);
        return { success: false, error: err.message };
    }
}
exports.sendOrderShippedEmail = sendOrderShippedEmail;
/**
 * Callable Function: resendOrderShippedEmail
 */
exports.resendOrderShippedEmail = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debe iniciar sesión para reenviar correos');
    }
    const { orderId } = data || {};
    if (!orderId) {
        throw new functions.https.HttpsError('invalid-argument', 'orderId es requerido');
    }
    const result = await sendOrderShippedEmail(orderId, undefined, true);
    if (!result.success) {
        throw new functions.https.HttpsError('internal', result.error || 'Error al enviar correo de rastreo');
    }
    return {
        success: true,
        resendId: result.resendId,
        message: 'Correo con folio de rastreo enviado exitosamente al cliente',
    };
});
/**
 * Firestore Trigger: onOrderStatusChangedToShipped
 * Automatically sends shipping confirmation email with tracking folio when status becomes 'shipped'.
 */
exports.onOrderStatusChangedToShipped = functions.firestore
    .document('orders/{orderId}')
    .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const orderId = context.params.orderId;
    // Check if status changed to 'shipped' OR trackingNumber was added/updated while status is shipped
    const becameShipped = before.status !== 'shipped' && after.status === 'shipped';
    const trackingAddedWhileShipped = after.status === 'shipped' && !before.trackingNumber && !!after.trackingNumber;
    if ((becameShipped || trackingAddedWhileShipped) && !after.shippedEmailSentAt) {
        console.log(`[Trigger:onOrderStatusChangedToShipped] Order ${orderId} is shipped with tracking: ${after.trackingNumber}`);
        await sendOrderShippedEmail(orderId, Object.assign({ id: orderId }, after));
    }
});
//# sourceMappingURL=order-emails.js.map