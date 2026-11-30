import { Injectable, inject } from '@angular/core';
import { SecretsService } from './config/secrets.service';
import { UserProfile } from '../models/user.model';
import { Order } from '../models/order.model';

export interface EmailTemplate {
    id: string;
    name: string;
    subject: string;
    category: 'marketing' | 'transactional' | 'reengagement';
    html: string;
}

export interface SendEmailPayload {
    to: string;
    subject: string;
    html: string;
    customer?: Partial<UserProfile>;
    order?: Partial<Order>;
    promoCode?: string;
}

@Injectable({
    providedIn: 'root'
})
export class EmailCommunicationService {
    private secretsService = inject(SecretsService);

    // Standard pre-designed HTML email templates
    getTemplates(): EmailTemplate[] {
        return [
            {
                id: 'web_order_created',
                name: '🛒 Confirmación de Compra Web',
                category: 'transactional',
                subject: 'Confirmación de Compra #{{order.number}} - Importadora Euro',
                html: `<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #09090b; color: #f4f4f5; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%); padding: 32px 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">IMPORTADORA EURO</h1>
        <p style="color: #93c5fd; margin: 8px 0 0 0; font-size: 14px;">¡Gracias por tu compra en línea!</p>
    </div>
    <div style="padding: 32px 24px;">
        <h2 style="color: #ffffff; margin-top: 0;">Hola {{customer.displayName}},</h2>
        <p style="color: #a1a1aa; line-height: 1.6; font-size: 15px;">
            Hemos recibido tu pedido <strong>#{{order.number}}</strong> exitosamente. Nuestro equipo ya está preparando tu paquete para su entrega o recolección.
        </p>

        <!-- Order Summary Box -->
        <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <p style="color: #71717a; font-size: 11px; font-weight: bold; uppercase; letter-spacing: 1px; margin: 0 0 12px 0;">RESUMEN DEL PEDIDO</p>
            {{order.itemsListHtml}}
            
            <div style="border-top: 1px solid #27272a; margin-top: 16px; pt: 16px; display: flex; justify-content: space-between; align-items: center;">
                <span style="color: #ffffff; font-weight: bold; font-size: 16px;">TOTAL PAGADO:</span>
                <span style="color: #34d399; font-weight: bold; font-size: 20px; font-family: monospace;">{{order.total}}</span>
            </div>
        </div>

        <!-- Address & Delivery Info -->
        <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <p style="color: #71717a; font-size: 11px; font-weight: bold; uppercase; letter-spacing: 1px; margin: 0 0 8px 0;">DIRECCIÓN DE ENTREGA</p>
            <p style="color: #e4e4e7; margin: 0; font-size: 14px; line-height: 1.5;">{{order.shippingAddress}}</p>
            <p style="color: #a1a1aa; margin: 8px 0 0 0; font-size: 13px;">Método de Pago: <strong>{{order.paymentMethod}}</strong></p>
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://importadoraeuro.com/account/orders" style="background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Ver Estado de Mi Pedido</a>
        </div>
    </div>
    <div style="background-color: #18181b; padding: 20px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
        <p style="margin: 0;">© 2026 Importadora Euro / Eurollantas. San Luis Potosí, México.</p>
    </div>
</div>`
            },
            {
                id: 'onbehalf_order_created',
                name: '👤 Orden Creada por Asesor (On-Behalf)',
                category: 'transactional',
                subject: 'Tu pedido #{{order.number}} ha sido registrado por tu asesor - Importadora Euro',
                html: `<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #09090b; color: #f4f4f5; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
    <div style="background: linear-gradient(135deg, #312e81 0%, #4338ca 100%); padding: 32px 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">IMPORTADORA EURO</h1>
        <p style="color: #c7d2fe; margin: 8px 0 0 0; font-size: 14px;">Pedido Asistido Registrado</p>
    </div>
    <div style="padding: 32px 24px;">
        <h2 style="color: #ffffff; margin-top: 0;">Hola {{customer.displayName}},</h2>
        <p style="color: #a1a1aa; line-height: 1.6; font-size: 15px;">
            Un asesor de ventas de Eurollantas ha generado el pedido <strong>#{{order.number}}</strong> a tu nombre para tu total comodidad.
        </p>

        <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <p style="color: #71717a; font-size: 11px; font-weight: bold; uppercase; letter-spacing: 1px; margin: 0 0 12px 0;">DETALLE DE PRODUCTOS</p>
            {{order.itemsListHtml}}
            
            <div style="border-top: 1px solid #27272a; margin-top: 16px; pt: 16px; display: flex; justify-content: space-between; align-items: center;">
                <span style="color: #ffffff; font-weight: bold; font-size: 16px;">TOTAL DEL PEDIDO:</span>
                <span style="color: #818cf8; font-weight: bold; font-size: 20px; font-family: monospace;">{{order.total}}</span>
            </div>
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://importadoraeuro.com/account/orders" style="background-color: #4f46e5; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Autorizar / Ver Pedido en Línea</a>
        </div>
    </div>
    <div style="background-color: #18181b; padding: 20px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
        <p style="margin: 0;">© 2026 Importadora Euro. Atención al cliente: (444) 812-3090.</p>
    </div>
</div>`
            },
            {
                id: 'order_shipped',
                name: '🚚 Notificación de Envío & Guía de Rastreo',
                category: 'transactional',
                subject: '¡Tu paquete #{{order.number}} va en camino! 📦 - Importadora Euro',
                html: `<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #09090b; color: #f4f4f5; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
    <div style="background: linear-gradient(135deg, #065f46 0%, #047857 100%); padding: 32px 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">IMPORTADORA EURO</h1>
        <p style="color: #a7f3d0; margin: 8px 0 0 0; font-size: 14px;">¡Tu envío ha sido despachado!</p>
    </div>
    <div style="padding: 32px 24px;">
        <h2 style="color: #ffffff; margin-top: 0;">¡Buenas noticias {{customer.displayName}}!</h2>
        <p style="color: #a1a1aa; line-height: 1.6; font-size: 15px;">
            Tu pedido <strong>#{{order.number}}</strong> ha salido de nuestro almacén y se encuentra en tránsito hacia tu domicilio.
        </p>

        <div style="background-color: #18181b; border: 1px solid #10b981; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
            <p style="color: #34d399; font-size: 11px; font-weight: bold; uppercase; letter-spacing: 1px; margin: 0 0 6px 0;">PAQUETERÍA & CÓDIGO DE RASTREO</p>
            <p style="color: #a1a1aa; font-size: 13px; margin: 0 0 8px 0;">Empresa de transporte: <strong>{{order.carrier}}</strong></p>
            <div style="font-family: monospace; font-size: 24px; font-weight: bold; color: #ffffff; letter-spacing: 2px;">{{order.trackingNumber}}</div>
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://importadoraeuro.com/account/orders" style="background-color: #059669; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Rastrear Mi Envíos</a>
        </div>
    </div>
    <div style="background-color: #18181b; padding: 20px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
        <p style="margin: 0;">© 2026 Importadora Euro / Eurollantas.</p>
    </div>
</div>`
            },
            {
                id: 'welcome_customer',
                name: '👋 Bienvenida a Nuevos Clientes',
                category: 'marketing',
                subject: '¡Bienvenido a Eurollantas, {{customer.displayName}}! Tu viaje comienza aquí 🚗',
                html: `<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #09090b; color: #f4f4f5; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #312e81 100%); padding: 32px 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">IMPORTADORA EURO</h1>
        <p style="color: #93c5fd; margin: 8px 0 0 0; font-size: 14px;">Tu experto en Llantas y Servicios Automotrices</p>
    </div>
    <div style="padding: 32px 24px;">
        <h2 style="color: #ffffff; margin-top: 0;">¡Hola {{customer.displayName}}!</h2>
        <p style="color: #a1a1aa; line-height: 1.6; font-size: 15px;">
            Gracias por registrarte en nuestra plataforma. Estamos comprometidos con brindarte la máxima calidad, seguridad y velocidad en llantas de las mejores marcas del mundo.
        </p>
        
        <div style="background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
            <p style="color: #71717a; font-size: 12px; uppercase; letter-spacing: 1px; margin: 0 0 8px 0;">TU CÓDIGO DE BIENVENIDA</p>
            <div style="font-family: monospace; font-size: 24px; font-weight: bold; color: #60a5fa; letter-spacing: 2px;">{{promo.couponCode}}</div>
            <p style="color: #a1a1aa; font-size: 13px; margin: 8px 0 0 0;">Obtén un 10% de descuento en tu primera compra en línea.</p>
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://importadoraeuro.com/catalog" style="background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Explorar Catálogo de Llantas</a>
        </div>
    </div>
    <div style="background-color: #18181b; padding: 20px; text-align: center; border-top: 1px solid #27272a; font-size: 12px; color: #71717a;">
        <p style="margin: 0;">© 2026 Importadora Euro.</p>
    </div>
</div>`
            },
            {
                id: 'reengagement_inactive',
                name: '⚡ Reactivación de Clientes Inactivos',
                category: 'reengagement',
                subject: '{{customer.displayName}}, ¡te extrañamos en Eurollantas! 🛠️',
                html: `<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #09090b; color: #f4f4f5; border-radius: 16px; overflow: hidden; border: 1px solid #27272a;">
    <div style="background: linear-gradient(135deg, #7c2d12 0%, #991b1b 100%); padding: 32px 24px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 800;">IMPORTADORA EURO</h1>
        <p style="color: #fca5a5; margin: 8px 0 0 0; font-size: 14px;">Revisión de Seguridad & Mantenimiento</p>
    </div>
    <div style="padding: 32px 24px;">
        <h2 style="color: #ffffff; margin-top: 0;">Hola {{customer.displayName}},</h2>
        <p style="color: #a1a1aa; line-height: 1.6; font-size: 15px;">
            Hemos notado que no has realizado compras desde <strong>{{customer.lastOrderDate}}</strong>. Te regalamos un descuento especial en tu próximo juego de neumáticos.
        </p>
        
        <div style="background-color: #18181b; border: 1px dashed #ef4444; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
            <p style="color: #ef4444; font-size: 12px; font-weight: bold; letter-spacing: 1px; margin: 0 0 8px 0;">CUPÓN DE REACTIVACIÓN EXCLUSIVO</p>
            <div style="font-family: monospace; font-size: 26px; font-weight: bold; color: #ffffff; letter-spacing: 2px;">{{promo.couponCode}}</div>
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://importadoraeuro.com/account/orders" style="background-color: #dc2626; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: bold; display: inline-block; font-size: 15px;">Revisar Mis Pedidos</a>
        </div>
    </div>
</div>`
            }
        ];
    }

    // Dynamic Items HTML Generator for Order Receipts
    private buildOrderItemsHtml(items: any[] = []): string {
        if (!items || items.length === 0) {
            return '<p style="color: #a1a1aa; font-size: 13px;">1x Juego de Llantas de Alta Gama</p>';
        }

        const rows = items.map(item => `
            <tr>
                <td style="padding: 8px 0; color: #ffffff; font-size: 13px; font-weight: 500;">
                    ${item.name || item.sku || 'Llanta Automotriz'}
                </td>
                <td style="padding: 8px 0; color: #a1a1aa; font-size: 13px; text-align: center;">x${item.quantity || 1}</td>
                <td style="padding: 8px 0; color: #34d399; font-size: 13px; font-family: monospace; text-align: right;">
                    $${((item.price || 0) * (item.quantity || 1)).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                </td>
            </tr>
        `).join('');

        return `
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="border-bottom: 1px solid #27272a; text-align: left;">
                        <th style="padding-bottom: 8px; color: #71717a; font-size: 11px; font-weight: 600;">PRODUCTO</th>
                        <th style="padding-bottom: 8px; color: #71717a; font-size: 11px; font-weight: 600; text-align: center;">CANT</th>
                        <th style="padding-bottom: 8px; color: #71717a; font-size: 11px; font-weight: 600; text-align: right;">IMPORTE</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        `;
    }

    // Merge Tag replacement helper
    renderTemplate(content: string, customer: Partial<UserProfile> = {}, promoCode: string = 'EURO10', order: Partial<Order> = {}): string {
        const name = customer.displayName || (order.customer?.name) || 'Cliente Preferente';
        const email = customer.email || (order.customer?.email) || '';
        const totalOrders = customer.stats?.totalOrders ? `${customer.stats.totalOrders} pedidos` : '0 pedidos';
        const totalSpend = customer.stats?.totalSpend ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(customer.stats.totalSpend) : '$0.00 MXN';
        const lastOrderDate = customer.stats?.lastOrderDate ? new Date(customer.stats.lastOrderDate as any).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' }) : 'recientemente';

        // Order Merge Tags
        const orderNumber = order.orderNumber || 'WEB-0006';
        const orderTotal = order.total ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(order.total) : '$519.00 MXN';
        const itemsListHtml = this.buildOrderItemsHtml(order.items);
        const trackingNumber = (order as any)?.trackingNumber || 'MX987654321SK';
        const carrier = (order as any)?.carrier || 'Estafeta / Skydropx';
        const paymentMethod = (order as any)?.paymentMethod || 'Tarjeta Crédito / MercadoPago';
        const shippingAddr = order.shippingAddress ? `${order.shippingAddress.street || ''}, ${order.shippingAddress.city || ''}, ${order.shippingAddress.state || ''} CP ${order.shippingAddress.zipCode || ''}` : 'Entrega a domicilio registrada';

        return content
            .replace(/\{\{\s*customer\.displayName\s*\}\}/g, name)
            .replace(/\{\{\s*customer\.email\s*\}\}/g, email)
            .replace(/\{\{\s*customer\.totalOrders\s*\}\}/g, totalOrders)
            .replace(/\{\{\s*customer\.totalSpend\s*\}\}/g, totalSpend)
            .replace(/\{\{\s*customer\.lastOrderDate\s*\}\}/g, lastOrderDate)
            .replace(/\{\{\s*promo\.couponCode\s*\}\}/g, promoCode)
            .replace(/\{\{\s*company\.name\s*\}\}/g, 'Importadora Euro / Eurollantas')
            .replace(/\{\{\s*order\.number\s*\}\}/g, orderNumber)
            .replace(/\{\{\s*order\.total\s*\}\}/g, orderTotal)
            .replace(/\{\{\s*order\.itemsListHtml\s*\}\}/g, itemsListHtml)
            .replace(/\{\{\s*order\.trackingNumber\s*\}\}/g, trackingNumber)
            .replace(/\{\{\s*order\.carrier\s*\}\}/g, carrier)
            .replace(/\{\{\s*order\.paymentMethod\s*\}\}/g, paymentMethod)
            .replace(/\{\{\s*order\.shippingAddress\s*\}\}/g, shippingAddr);
    }

    // Send single email via configured API (Resend)
    async sendEmail(payload: SendEmailPayload): Promise<{ success: boolean; id?: string; error?: string }> {
        const config = await this.secretsService.getConfig();
        const emailConf = config.email;

        if (!emailConf || !emailConf.apiKey) {
            return {
                success: false,
                error: 'No se ha configurado la API Key de Resend en /admin/integrations'
            };
        }

        const renderedSubject = this.renderTemplate(payload.subject, payload.customer, payload.promoCode, payload.order);
        const renderedHtml = this.renderTemplate(payload.html, payload.customer, payload.promoCode, payload.order);
        const fromName = emailConf.fromName || 'Importadora Euro';
        let fromEmail = emailConf.fromEmail || 'pedidos@notificaciones.importadoraeuro.com';
        if (fromEmail.endsWith('@importadoraeuro.com') && !fromEmail.includes('@notificaciones.')) {
            fromEmail = fromEmail.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
        }
        const replyTo = emailConf.replyTo || 'hola@importadoraeuro.com';

        try {
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${emailConf.apiKey.trim()}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: `${fromName} <${fromEmail}>`,
                    to: [payload.to],
                    subject: renderedSubject,
                    html: renderedHtml,
                    reply_to: replyTo
                })
            });

            const data = await res.json();

            if (!res.ok) {
                return {
                    success: false,
                    error: data.message || data.error?.message || 'Error al comunicarse con la API de Resend'
                };
            }

            return {
                success: true,
                id: data.id
            };
        } catch (err: any) {
            return {
                success: false,
                error: err.message || 'Error de red al enviar el correo'
            };
        }
    }

    // Trigger transactional notification for Order Events
    async triggerOrderNotification(order: Order, triggerType: 'web_order_created' | 'onbehalf_order_created' | 'order_shipped'): Promise<void> {
        const recipientEmail = order.customer?.email;
        if (!recipientEmail) return;

        const templates = this.getTemplates();
        const tmpl = templates.find(t => t.id === triggerType);
        if (!tmpl) return;

        await this.sendEmail({
            to: recipientEmail,
            subject: tmpl.subject,
            html: tmpl.html,
            order,
            customer: {
                displayName: order.customer?.name || recipientEmail,
                email: recipientEmail
            }
        });
    }
}
