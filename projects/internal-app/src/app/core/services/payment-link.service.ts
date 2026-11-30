import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Firestore, doc, docData, getDoc, updateDoc, serverTimestamp } from '@angular/fire/firestore';
import { Observable, from } from 'rxjs';

export interface CreatePaymentLinkRequest {
    orderId?: string;
    amount: number;
    description?: string;
    payerEmail?: string;
    items?: any[];
    externalReference?: string;
}

export interface CreatePaymentLinkResponse {
    success: boolean;
    preferenceId: string;
    paymentUrl: string;
    sandboxUrl?: string;
    qrCodeUrl: string;
    externalReference: string;
}

export interface VerifyOrderPaymentResponse {
    ok: boolean;
    foundInMp?: boolean;
    paymentId?: number | string;
    paymentStatus: string;
    status: string;
    approved?: boolean;
    message?: string;
}

@Injectable({
    providedIn: 'root'
})
export class PaymentLinkService {
    private functions = inject(Functions);
    private firestore = inject(Firestore);

    /**
     * Generates a MercadoPago Payment Link (Checkout Pro Preference).
     * Attempts to call the Cloud Function first (with automatic retry for cold starts).
     * If un-deployed or blocked, falls back to creating the preference directly
     * via MercadoPago REST API using the credentials configured in Firestore config/integrations.
     */
    generatePaymentLink(request: CreatePaymentLinkRequest): Observable<CreatePaymentLinkResponse> {
        return from(this.createPaymentLinkWithFallback(request));
    }

    /**
     * Actively queries MercadoPago for any payment matching orderId / paymentId
     * and updates the Firestore order document if payment is approved.
     */
    async verifyOrderPayment(orderId: string): Promise<VerifyOrderPaymentResponse> {
        try {
            const callable = httpsCallable<{ orderId: string }, VerifyOrderPaymentResponse>(
                this.functions,
                'verifyOrderPayment',
                { timeout: 30000 }
            );
            const res = await callable({ orderId });
            if (res.data) return res.data;
        } catch (err: any) {
            console.warn('[PaymentLinkService] verifyOrderPayment callable failed, trying direct MP search fallback:', err?.message || err);
        }

        // Direct fallback if callable is unreachable
        try {
            const [configSnap, orderSnap] = await Promise.all([
                getDoc(doc(this.firestore, 'config', 'integrations')),
                getDoc(doc(this.firestore, 'orders', orderId)),
            ]);
            const mpConfig = configSnap.exists() ? configSnap.data()?.['mercadopago'] || {} : {};
            const accessToken = mpConfig.accessToken;
            const orderData: any = orderSnap.exists() ? orderSnap.data() : {};

            if (!accessToken) {
                return {
                    ok: false,
                    paymentStatus: orderData?.paymentStatus || 'pending',
                    status: orderData?.status || 'pending',
                    message: 'MercadoPago Access Token no configurado.',
                };
            }

            const searchUrl = `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(orderId)}&sort=date_created&criteria=desc&limit=5`;
            const sRes = await fetch(searchUrl, {
                headers: { 'Authorization': `Bearer ${accessToken}` },
            });
            if (!sRes.ok) {
                return {
                    ok: false,
                    paymentStatus: orderData?.paymentStatus || 'pending',
                    status: orderData?.status || 'pending',
                    message: 'No se pudo consultar MercadoPago.',
                };
            }
            const sBody = await sRes.json() as any;
            const results: any[] = Array.isArray(sBody?.results) ? sBody.results : [];
            const matched = results.find(p => p.status === 'approved' || p.status === 'accredited') || results[0];

            if (!matched?.id) {
                return {
                    ok: true,
                    foundInMp: false,
                    paymentStatus: orderData?.paymentStatus || 'pending',
                    status: orderData?.status || 'pending',
                    message: 'Aún no se registra ningún pago en MercadoPago para este pedido.',
                };
            }

            const isApproved = matched.status === 'approved' || matched.status === 'accredited';
            const newPayStatus = isApproved ? 'approved' : (matched.status || 'pending');
            const shouldAdvance = isApproved && ['pending', 'pending_payment', 'payment_failed'].includes(orderData?.status || 'pending');

            await updateDoc(doc(this.firestore, 'orders', orderId), {
                paymentStatus: newPayStatus,
                paymentId: matched.id,
                ...(shouldAdvance ? { status: 'paid' } : {}),
                updatedAt: serverTimestamp(),
            }).catch(() => {});

            return {
                ok: true,
                foundInMp: true,
                paymentId: matched.id,
                paymentStatus: newPayStatus,
                status: shouldAdvance ? 'paid' : (orderData?.status || 'pending'),
                approved: isApproved,
                message: isApproved
                    ? `¡Pago #${matched.id} aprobado y acreditado en MercadoPago!`
                    : `Pago #${matched.id} en estado: ${matched.status}`,
            };
        } catch (fallbackErr: any) {
            return {
                ok: false,
                paymentStatus: 'pending',
                status: 'pending',
                message: fallbackErr?.message || 'Error al verificar pago',
            };
        }
    }

    private sanitizePayerEmail(rawEmail: string | undefined, ref: string, sellerEmail?: string): string {
        const cleaned = String(rawEmail || '').trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const blockedSelfEmails = ['ventas@eurollantas.com.mx', 'grupoeuroproy@gmail.com', (sellerEmail || '').toLowerCase()].filter(Boolean);
        if (emailRegex.test(cleaned) && !blockedSelfEmails.includes(cleaned)) {
            return cleaned;
        }
        const suffix = String(ref).replace(/[^a-zA-Z0-9]/g, '').slice(-8).toLowerCase() || 'web';
        return `comprador.${suffix}@pagos-eurollantas.mx`;
    }

    private async createPaymentLinkWithFallback(request: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse> {
        const ref = request.externalReference || request.orderId || `order-${Date.now()}`;
        const safeEmail = this.sanitizePayerEmail(request.payerEmail, ref);
        const normalizedRequest: CreatePaymentLinkRequest = {
            ...request,
            amount: Number(Number(request.amount).toFixed(2)),
            payerEmail: safeEmail,
            externalReference: ref,
        };

        // 1. Try Firebase Cloud Function first (up to 2 attempts to absorb cold start / transient hiccups)
        const callable = httpsCallable<CreatePaymentLinkRequest, CreatePaymentLinkResponse>(
            this.functions,
            'createPaymentLink',
            { timeout: 45000 }
        );

        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const res = await callable(normalizedRequest);
                if (res.data && res.data.paymentUrl) {
                    return res.data;
                }
            } catch (fnErr: any) {
                console.warn(`[PaymentLinkService] Cloud Function attempt ${attempt} failed:`, fnErr?.message || fnErr);
                if (attempt === 1) {
                    await new Promise(resolve => setTimeout(resolve, 600));
                }
            }
        }

        // 2. Fallback: Direct MercadoPago Preferences API call using stored Access Token
        const configSnap = await getDoc(doc(this.firestore, 'config', 'integrations'));
        const mpConfig = configSnap.exists() ? configSnap.data()?.['mercadopago'] || {} : {};
        const accessToken: string = mpConfig.accessToken || '';

        if (!accessToken) {
            throw new Error('MercadoPago Access Token no configurado en Admin → Integraciones.');
        }

        const desc = (request.description || `Pedido ${ref} - Eurollantas`).slice(0, 240);
        const email = this.sanitizePayerEmail(request.payerEmail, ref, mpConfig.email);
        const totalAmount = Number(Number(request.amount).toFixed(2));

        let preferenceItems: any[];

        if (Array.isArray(request.items) && request.items.length > 0) {
            preferenceItems = request.items.map((it: any, idx: number) => ({
                id: String(it.productId || it.sku || `item-${idx + 1}`).slice(0, 120),
                title: String(it.productName || it.title || desc).slice(0, 240),
                quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
                currency_id: 'MXN',
                unit_price: Number(Number(it.price || it.unit_price || totalAmount).toFixed(2)),
            })).filter((it: any) => Number.isFinite(it.unit_price) && it.unit_price > 0);

            const sumItems = preferenceItems.reduce((acc: number, item: any) => acc + (item.quantity * item.unit_price), 0);
            if (preferenceItems.length === 0 || Math.abs(sumItems - totalAmount) > 0.05) {
                preferenceItems = [{
                    id: String(ref).slice(0, 120),
                    title: `${desc} (IVA Incluido)`.slice(0, 240),
                    quantity: 1,
                    currency_id: 'MXN',
                    unit_price: totalAmount,
                }];
            }
        } else {
            preferenceItems = [{
                id: String(ref).slice(0, 120),
                title: `${desc} (IVA Incluido)`.slice(0, 240),
                quantity: 1,
                currency_id: 'MXN',
                unit_price: totalAmount,
            }];
        }

        const buildPayload = (includePayer: boolean) => ({
            items: preferenceItems,
            ...(includePayer ? { payer: { email } } : {}),
            external_reference: String(ref),
            metadata: {
                order_id: request.orderId || ref,
                external_reference: String(ref),
            },
            notification_url: 'https://us-central1-tiendapraxis.cloudfunctions.net/mpWebhook',
            back_urls: {
                success: 'https://eurollantas.com.mx/checkout/success',
                failure: 'https://eurollantas.com.mx/checkout/failure',
                pending: 'https://eurollantas.com.mx/checkout/pending',
            },
            auto_return: 'approved',
            statement_descriptor: 'EUROLLANTAS',
        });

        let prefRes: Response | null = null;
        let pref: any = null;

        for (let attempt = 1; attempt <= 2; attempt++) {
            prefRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                    'X-Idempotency-Key': `mp-pref-${ref}-${Date.now()}-${attempt}`,
                },
                body: JSON.stringify(buildPayload(attempt === 1)),
            });

            pref = await prefRes.json() as any;
            if (prefRes.ok && pref?.id) break;
            await new Promise(resolve => setTimeout(resolve, 400));
        }

        if (!prefRes || !prefRes.ok || !pref?.id) {
            console.error('[PaymentLinkService] Direct preference creation error:', pref);
            throw new Error(pref?.message || pref?.cause?.[0]?.description || 'Error al generar enlace en MercadoPago.');
        }

        const isTestToken = accessToken.startsWith('TEST-');
        const paymentUrl = isTestToken
            ? (pref.sandbox_init_point || pref.init_point)
            : (pref.init_point || pref.sandbox_init_point);
        const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(paymentUrl)}`;

        if (request.orderId) {
            await updateDoc(doc(this.firestore, 'orders', request.orderId), {
                paymentMethod: 'mercadopago_link',
                paymentStatus: 'pending_link',
                paymentUrl,
                mpPreferenceId: pref.id,
                updatedAt: serverTimestamp(),
            }).catch(e => console.error('[PaymentLinkService] Failed to update order doc:', e));
        }

        return {
            success: true,
            preferenceId: pref.id,
            paymentUrl,
            sandboxUrl: pref.sandbox_init_point,
            qrCodeUrl,
            externalReference: ref,
        };
    }

    /**
     * Listens to real-time updates on an order in Firestore to detect when paymentStatus changes.
     */
    watchOrderPaymentStatus(orderId: string): Observable<any> {
        const orderDocRef = doc(this.firestore, 'orders', orderId);
        return docData(orderDocRef, { idField: 'id' });
    }
}
