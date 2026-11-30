import { Component, inject, OnInit, signal, computed, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { CartService } from '../../core/services/cart.service';
import { TrackingService } from '../../core/services/tracking.service';
import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../../core/services/order.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-order-confirmation',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink, TranslateModule],
    templateUrl: './order-confirmation.component.html',
    styleUrls: ['./order-confirmation.component.css']
})
export class OrderConfirmationComponent implements OnInit {
    cartService     = inject(CartService);
    trackingService = inject(TrackingService);
    authService     = inject(AuthService);
    orderService    = inject(OrderService);
    toast           = inject(ToastService);
    private route      = inject(ActivatedRoute);
    private functions  = inject('FUNCTIONS' as any) as Functions;
    private platformId = inject(PLATFORM_ID);

    orderId:      string | null = null;
    orderNumber:  string | null = null;
    email:        string | null = null;
    shipping:     { serviceName: string; price: number; estimatedDays: number | null; isFree?: boolean } | null = null;
    customerName: string | null = null;
    phone:        string | null = null;
    isDirectNav = false;

    // ── MercadoPago Redirect State ────────────────────────────────
    mpPaymentStatus = signal<'approved' | 'pending' | 'rejected' | null>(null);
    mpPaymentId     = signal<string | null>(null);
    isVerifyingMp   = signal(false);

    // ── Guest Account Activation State ─────────────────────────────
    password            = signal('');
    showPassword        = signal(false);
    isActivating        = signal(false);
    activationSuccess   = signal(false);
    errorMessage        = signal<string | null>(null);
    emailAlreadyInUse   = signal(false);
    isLoggingIn         = signal(false);
    loginPassword       = signal('');
    showLoginPassword   = signal(false);
    resetSent           = signal(false);
    dismissPrompt       = signal(false);

    // Auth status
    isLoggedIn = computed(() => !!this.authService.currentUser());
    currentUserEmail = computed(() => this.authService.currentUser()?.email);

    constructor(private router: Router) {
        const nav = this.router.getCurrentNavigation();
        const state = nav?.extras?.state;

        if (state?.['orderId']) {
            this.orderId      = state['orderId'];
            this.orderNumber  = state['orderNumber']  ?? null;
            this.email        = state['email']        ?? null;
            this.shipping     = state['shipping']     ?? null;
            this.customerName = state['customerName'] ?? null;
            this.phone        = state['phone']        ?? null;

            // Cache in sessionStorage so page refresh doesn't break confirmation experience
            if (isPlatformBrowser(this.platformId)) {
                try {
                    sessionStorage.setItem('last_placed_order', JSON.stringify({
                        orderId: this.orderId,
                        orderNumber: this.orderNumber,
                        email: this.email,
                        shipping: this.shipping,
                        customerName: this.customerName,
                        phone: this.phone,
                        timestamp: Date.now()
                    }));
                } catch (e) {
                    console.warn('[OrderConfirmation] sessionStorage cache error:', e);
                }
            }
        } else if (isPlatformBrowser(this.platformId)) {
            // Restore from session if reloading confirmation page
            try {
                const cached = sessionStorage.getItem('last_placed_order');
                if (cached) {
                    const data = JSON.parse(cached);
                    // Keep cache valid for 1 hour
                    if (Date.now() - (data.timestamp || 0) < 3600000) {
                        this.orderId      = data.orderId;
                        this.orderNumber  = data.orderNumber;
                        this.email        = data.email;
                        this.shipping     = data.shipping;
                        this.customerName = data.customerName;
                        this.phone        = data.phone;
                    }
                }
            } catch (e) {
                console.warn('[OrderConfirmation] sessionStorage read error:', e);
            }
        }
    }

    async ngOnInit() {
        // Check if customer arrived from MercadoPago Link de Pago redirect (checkout/success, checkout/pending, checkout/failure)
        const qParams = this.route.snapshot.queryParamMap;
        const externalRef = qParams.get('external_reference') || qParams.get('orderId');
        const mpPaymentIdParam = qParams.get('payment_id') || qParams.get('collection_id');
        const mpStatusParam = qParams.get('collection_status') || qParams.get('status');
        const routeOutcome = this.route.snapshot.data?.['mpRedirectOutcome'] as 'success' | 'pending' | 'failure' | undefined;

        if (externalRef && externalRef !== 'null') {
            this.orderId = externalRef;
            this.isDirectNav = false;
        }
        if (mpPaymentIdParam && mpPaymentIdParam !== 'null') {
            this.mpPaymentId.set(mpPaymentIdParam);
        }

        if (mpStatusParam === 'approved' || routeOutcome === 'success') {
            this.mpPaymentStatus.set('approved');
        } else if (mpStatusParam === 'pending' || mpStatusParam === 'in_process' || routeOutcome === 'pending') {
            this.mpPaymentStatus.set('pending');
        } else if (mpStatusParam === 'rejected' || mpStatusParam === 'null' || routeOutcome === 'failure') {
            this.mpPaymentStatus.set('rejected');
        }

        // If arrived from MercadoPago redirect with an orderId, verify payment live via Cloud Function
        if (externalRef && externalRef !== 'null' && isPlatformBrowser(this.platformId)) {
            this.isVerifyingMp.set(true);
            try {
                const fn = httpsCallable<
                    { orderId: string; paymentId?: string },
                    {
                        ok: boolean;
                        orderNumber?: string | null;
                        email?: string | null;
                        customerName?: string | null;
                        paymentStatus?: string;
                        paymentId?: string | number;
                        approved?: boolean;
                    }
                >(this.functions, 'verifyOrderPayment');

                const res = await fn({
                    orderId: externalRef,
                    ...(mpPaymentIdParam && mpPaymentIdParam !== 'null' ? { paymentId: mpPaymentIdParam } : {}),
                });

                const data = res.data;
                if (data) {
                    if (data.orderNumber) this.orderNumber = data.orderNumber;
                    if (data.email && !data.email.endsWith('@pagos.eurollantas.com.mx')) {
                        this.email = data.email;
                    }
                    if (data.customerName) this.customerName = data.customerName;
                    if (data.paymentId) this.mpPaymentId.set(String(data.paymentId));
                    if (data.approved || data.paymentStatus === 'approved') {
                        this.mpPaymentStatus.set('approved');
                    } else if (data.paymentStatus === 'rejected' || data.paymentStatus === 'cancelled') {
                        this.mpPaymentStatus.set('rejected');
                    } else if (data.paymentStatus === 'pending') {
                        this.mpPaymentStatus.set('pending');
                    }
                }
            } catch (err) {
                console.warn('[OrderConfirmation] verifyOrderPayment error:', err);
            } finally {
                this.isVerifyingMp.set(false);
            }
        }

        if (this.orderId) {
            // Fire purchase BEFORE clearing the cart so we still have the items
            const items = this.cartService.cartItems();
            const total = this.cartService.cartSubtotal();
            const shippingCost = this.shipping?.isFree ? 0 : (this.shipping?.price ?? 0);

            if (items.length > 0 && this.mpPaymentStatus() !== 'rejected') {
                // Fires to GA4, Meta Pixel (Purchase), TikTok — all gated by Firestore config.
                this.trackingService.trackPurchaseWhenReady({
                    transaction_id: this.orderId,
                    value:          total + shippingCost,
                    shipping:       shippingCost,
                    currency:       'MXN',
                    items: items.map(i => ({
                        item_id:    i.product.sku || i.product.id || '',
                        item_name:  i.product.name?.es || i.product.name?.en || '',
                        item_brand: i.product.brand,
                        price:      i.product.price,
                        quantity:   i.quantity,
                    }))
                });

                // Clear cart after firing event
                this.cartService.clearCart();
            }

            // If already logged in when ordering, ensure the order is directly linked
            const user = this.authService.currentUser();
            if (user && this.orderId) {
                this.orderService.linkOrderToCustomer(this.orderId, user.uid, user.email || this.email || undefined)
                    .catch(err => console.warn('[OrderConfirmation] Auto-link existing user order error:', err));
            }
        } else {
            // Direct navigation without state or cached session
            this.isDirectNav = true;
        }
    }

    togglePassword() {
        this.showPassword.update(v => !v);
    }

    toggleLoginPassword() {
        this.showLoginPassword.update(v => !v);
    }

    dismissActivation() {
        this.dismissPrompt.set(true);
    }

    /**
     * 1-Click Guest Account Activation:
     * Creates Firebase Auth user using email from purchase + chosen password,
     * links the new order immediately to user.uid, and logs them in without leaving the page.
     */
    async activateAccount() {
        if (!this.email) {
            this.errorMessage.set('No se encontró el correo del pedido.');
            return;
        }

        const pass = this.password().trim();
        if (!pass || pass.length < 6) {
            this.errorMessage.set('La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        this.isActivating.set(true);
        this.errorMessage.set(null);

        try {
            const displayName = this.customerName || this.email.split('@')[0];
            const user = await this.authService.registerWithEmail(this.email, pass, displayName, false);

            if (user && this.orderId) {
                await this.orderService.linkOrderToCustomer(this.orderId, user.uid, this.email);
            }

            this.activationSuccess.set(true);
            this.toast.success('¡Cuenta activada con éxito! Tu pedido ha quedado vinculado.');
        } catch (error: any) {
            console.error('[OrderConfirmation] Account activation error:', error);
            if (error?.code === 'auth/email-already-in-use') {
                this.emailAlreadyInUse.set(true);
                this.errorMessage.set('Ya existe una cuenta con este correo. Ingresa tu contraseña para vincular el pedido.');
            } else if (error?.code === 'auth/weak-password') {
                this.errorMessage.set('La contraseña es muy débil. Elige una más segura.');
            } else {
                this.errorMessage.set(error?.message || 'No se pudo activar la cuenta. Intenta de nuevo.');
            }
        } finally {
            this.isActivating.set(false);
        }
    }

    /**
     * In case the email was already registered, customer enters password to link order.
     */
    async loginAndLink() {
        if (!this.email) return;

        const pass = this.loginPassword().trim();
        if (!pass) {
            this.errorMessage.set('Ingresa tu contraseña para continuar.');
            return;
        }

        this.isLoggingIn.set(true);
        this.errorMessage.set(null);

        try {
            const user = await this.authService.loginWithEmail(this.email, pass);

            if (user && this.orderId) {
                await this.orderService.linkOrderToCustomer(this.orderId, user.uid, this.email);
            }

            this.activationSuccess.set(true);
            this.toast.success('¡Sesión iniciada! Pedido vinculado a tu cuenta.');
        } catch (error: any) {
            console.error('[OrderConfirmation] Login and link error:', error);
            if (error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
                this.errorMessage.set('Contraseña incorrecta. Por favor verifica.');
            } else {
                this.errorMessage.set(error?.message || 'Error al iniciar sesión.');
            }
        } finally {
            this.isLoggingIn.set(false);
        }
    }

    /**
     * Seamless Google Sign-In with inline popup and order linking.
     */
    async loginWithGoogleAndLink() {
        this.isActivating.set(true);
        this.errorMessage.set(null);

        try {
            const user = await this.authService.loginWithGooglePopup();
            if (user && this.orderId) {
                await this.orderService.linkOrderToCustomer(this.orderId, user.uid, user.email || this.email || undefined);
                this.activationSuccess.set(true);
                this.toast.success('¡Cuenta vinculada con Google exitosamente!');
            }
        } catch (error: any) {
            console.error('[OrderConfirmation] Google link error:', error);
            this.errorMessage.set(error?.message || 'No se pudo vincular con Google.');
        } finally {
            this.isActivating.set(false);
        }
    }

    /**
     * Send password reset email for existing accounts.
     */
    async sendPasswordReset() {
        if (!this.email) return;
        try {
            await this.authService.sendPasswordReset(this.email);
            this.resetSent.set(true);
            this.errorMessage.set(null);
        } catch (err: any) {
            this.errorMessage.set('No se pudo enviar el correo de recuperación.');
        }
    }

    sendResetPassword() {
        return this.sendPasswordReset();
    }
}
