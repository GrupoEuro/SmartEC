/**
 * distributor-notifications.ts
 *
 * Cloud Function triggers and helpers for distributor prospects:
 * 1. Generates real-time notifications in the internal admin notification center (bell).
 * 2. Dispatches instantaneous email alerts to the operations and sales team via Resend.
 */

import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db, getIntegrationsConfig, getOfficialContactEmail } from './shared';

interface DistributorLeadData {
    name?: string;
    business?: string;
    email?: string;
    phone?: string;
    state?: string;
    volume?: string;
    comments?: string;
    source?: string;
    createdAt?: any;
    attribution?: any;
}

/**
 * Generate email HTML template for distributor lead alert
 */
function buildDistributorAlertEmailHtml(distributorId: string, lead: DistributorLeadData): string {
    const name = lead.name || 'Sin nombre';
    const business = lead.business || 'Sin especificar';
    const email = lead.email || 'No proporcionado';
    const phone = lead.phone || 'No proporcionado';
    const state = lead.state || 'No especificado';
    const volume = lead.volume || 'No especificado';
    const comments = lead.comments || 'Ninguno';
    const source = lead.source || 'Formulario Web Distribuidor';

    const cleanPhone = phone.replace(/\D/g, '');
    const waUrl = cleanPhone.length >= 10
        ? `https://wa.me/52${cleanPhone.slice(-10)}?text=${encodeURIComponent(`Hola ${name}, te contactamos de Importadora Euro respecto a tu solicitud para ser distribuidor de llantas Praxis.`)}`
        : null;

    const adminPanelUrl = `https://app-importadora-euro.web.app/admin/distributors`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>🤝 Nuevo Prospecto de Distribuidor</title>
</head>
<body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #f4f4f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 32px 12px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #121215; border-radius: 18px; overflow: hidden; border: 1px solid #27272a; box-shadow: 0 20px 40px rgba(0,0,0,0.7);">
                    
                    <!-- Header -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 30px 28px; text-align: left; border-bottom: 2px solid #38bdf8;">
                            <div style="display: inline-block; background-color: rgba(56, 189, 248, 0.2); padding: 5px 12px; border-radius: 9999px; margin-bottom: 12px; border: 1px solid #38bdf8;">
                                <span style="color: #7dd3fc; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">⚡ PROSPECTO COMERCIAL B2B</span>
                            </div>
                            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 900; letter-spacing: 0.5px;">NUEVO PROSPECTO DE DISTRIBUIDOR</h1>
                            <p style="color: #cbd5e1; margin: 6px 0 0 0; font-size: 14px;">Un nuevo prospecto ha enviado su solicitud para convertirse en distribuidor autorizado.</p>
                        </td>
                    </tr>

                    <!-- Key Details Card -->
                    <tr>
                        <td style="padding: 24px 28px;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; overflow: hidden; margin-bottom: 24px;">
                                <tr>
                                    <td colspan="2" style="background-color: #27272a; padding: 12px 16px; font-size: 12px; font-weight: 700; color: #a1a1aa; text-transform: uppercase; letter-spacing: 1px;">
                                        Información de Contacto
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px; width: 38%;">Nombre del Contacto</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #ffffff; font-size: 15px; font-weight: 700;">${name}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Negocio / Empresa</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #38bdf8; font-size: 15px; font-weight: 700;">${business}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Teléfono</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #ffffff; font-size: 15px;">
                                        <a href="tel:${cleanPhone}" style="color: #ffffff; text-decoration: none; font-weight: 600;">${phone}</a>
                                        ${waUrl ? `<br><a href="${waUrl}" style="color: #34d399; font-weight: 700; text-decoration: none; display: inline-block; margin-top: 6px; font-size: 13px;">💬 Abrir WhatsApp con Prospecto</a>` : ''}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Correo Electrónico</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #ffffff; font-size: 15px;">
                                        <a href="mailto:${email}" style="color: #38bdf8; text-decoration: none;">${email}</a>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Estado / Región</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #ffffff; font-size: 14px; font-weight: 600;">${state}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Volumen Estimado</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #f59e0b; font-size: 14px; font-weight: 700;">${volume}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #a1a1aa; font-size: 14px;">Notas / Comentarios</td>
                                    <td style="padding: 12px 16px; border-bottom: 1px solid #27272a; color: #e4e4e7; font-size: 14px; line-height: 1.4;">${comments}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 16px; color: #a1a1aa; font-size: 14px;">Origen / Canal</td>
                                    <td style="padding: 12px 16px; color: #a1a1aa; font-size: 13px;">${source}</td>
                                </tr>
                            </table>

                            <!-- CTA Buttons -->
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td align="center" style="padding-top: 10px; padding-bottom: 20px;">
                                        <a href="${adminPanelUrl}" style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);">
                                            Ver en Panel de Distribuidores &rarr;
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <!-- Instructions -->
                            <div style="background-color: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25); border-radius: 10px; padding: 16px; margin-top: 10px;">
                                <p style="margin: 0; color: #fbbf24; font-size: 13px; font-weight: 600; line-height: 1.5;">
                                    📌 <strong>Siguiente Paso Recomendado:</strong> Contactar al prospecto dentro de las primeras 2 horas hábiles para presentar la lista de precios de mayoreo, catálogo Praxis y políticas de crédito/contado.
                                </p>
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #09090b; padding: 24px 28px; border-top: 1px solid #27272a; text-align: center;">
                            <p style="color: #71717a; font-size: 12px; margin: 0;">
                                Notificación interna generada automáticamente por <strong>Importadora Euro E-Commerce</strong>.<br>
                                ID de prospecto: <code style="color: #a1a1aa;">${distributorId}</code>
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

/**
 * Sends internal notification email for new distributor lead
 */
async function sendDistributorAlertEmail(distributorId: string, lead: DistributorLeadData): Promise<boolean> {
    try {
        const integrations = await getIntegrationsConfig();
        const emailConfig = integrations.email || {};

        const apiKey = emailConfig.apiKey || process.env.RESEND_API_KEY;
        if (!apiKey) {
            console.warn('[DistributorAlert] No Resend API key configured. Skipping email.');
            return false;
        }

        const officialEmail = await getOfficialContactEmail();
        const fromName = emailConfig.fromName || 'Importadora Euro';
        const fromEmail = emailConfig.fromEmail || 'pedidos@importadoraeuro.com';
        const replyTo = emailConfig.replyTo || officialEmail;

        // Recipients: official contact email, operations, sales, and any custom admin notification email
        const recipients = Array.from(new Set([
            officialEmail,
            'gerente.operativo@importadoraeuro.com',
            'ventas@importadoraeuro.com',
        ]));

        if (emailConfig.adminNotificationEmail && !recipients.includes(emailConfig.adminNotificationEmail)) {
            recipients.push(emailConfig.adminNotificationEmail);
        }

        const businessName = lead.business || lead.name || 'Nuevo Prospecto';
        const stateName = lead.state ? ` - ${lead.state}` : '';
        const subject = `🤝 [NUEVO DISTRIBUIDOR] ${businessName}${stateName}`;
        const html = buildDistributorAlertEmailHtml(distributorId, lead);

        console.log(`[DistributorAlert] Sending email alert for lead ${distributorId} to ${recipients.join(', ')}...`);

        const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: `${fromName} <${fromEmail}>`,
                to: recipients,
                subject,
                html,
                reply_to: replyTo,
            }),
        });

        const resData: any = await res.json().catch(() => ({}));
        if (!res.ok) {
            console.error('[DistributorAlert] Resend error:', resData);
            return false;
        }

        console.log(`[DistributorAlert] Email dispatched successfully. Resend ID: ${resData.id}`);
        return true;
    } catch (err) {
        console.error('[DistributorAlert] Failed to send email alert:', err);
        return false;
    }
}

/**
 * Firestore Trigger: onDistributorCreated
 * Triggers when a new document is written to `distributors/{id}`.
 * 1. Creates a real-time notification document in `notifications` (shown in admin bell).
 * 2. Sends an email notification to operations/sales staff.
 */
export const onDistributorCreated = functions.firestore
    .document('distributors/{distributorId}')
    .onCreate(async (snap, context) => {
        const distributorId = context.params.distributorId;
        const data = (snap.data() || {}) as DistributorLeadData;

        const name = data.name || 'Prospecto sin nombre';
        const business = data.business || 'Empresa no especificada';
        const state = data.state || 'México';
        const volume = data.volume || 'No especificado';
        const phone = data.phone || '';

        console.log(`[Trigger:onDistributorCreated] Processing new distributor lead: ${distributorId} (${name} - ${business})`);

        // 1. Create real-time notification document in Firestore for Admin Bell
        try {
            await db.collection('notifications').add({
                title: 'Nuevo Prospecto de Distribuidor',
                message: `${name} de "${business}" (${state}) solicita integrarse como distribuidor. Volumen est.: ${volume}. Tel: ${phone || 'N/A'}.`,
                type: 'info',
                timestamp: admin.firestore.FieldValue.serverTimestamp(),
                read: false,
                link: '/admin/distributors',
                metadata: {
                    distributorId,
                    name,
                    business,
                    email: data.email || '',
                    phone: data.phone || '',
                    state,
                    volume,
                },
            });
            console.log(`[Trigger:onDistributorCreated] Created admin notification for lead ${distributorId}`);
        } catch (notifErr) {
            console.error('[Trigger:onDistributorCreated] Error creating notification document:', notifErr);
        }

        // 2. Dispatch email alert to internal team
        const emailSent = await sendDistributorAlertEmail(distributorId, data);

        // 3. Mark distributor record with notification status
        await snap.ref.update({
            adminNotifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            emailAlertSent: emailSent,
        }).catch(() => {});
    });
