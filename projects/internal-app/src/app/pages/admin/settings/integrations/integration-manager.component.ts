import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterModule } from '@angular/router';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Firestore, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { SecretsService, IntegrationConfig } from '../../../../core/services/config/secrets.service';
import { MeliService } from '../../../../core/services/meli.service';
import { MeliSyncService } from '../../../../core/services/meli-sync.service';
import { MeliOrderService } from '../../../../core/services/meli-order.service';
import { SettingsService, ShippingSettings } from '../../../../core/services/settings.service';
import { PaidMediaService } from '../../../../core/services/paid-media.service';

@Component({
    selector: 'app-integration-manager',
    standalone: true,
    imports: [CommonModule, JsonPipe, FormsModule, RouterLink, RouterModule],
    templateUrl: './integration-manager.component.html',
    styleUrls: ['./integration-manager.component.css']
})
export class IntegrationManagerComponent implements OnInit {
    private secrets = inject(SecretsService);
    private meliService = inject(MeliService);
    private syncService = inject(MeliSyncService);
    private orderService = inject(MeliOrderService);
    private router = inject(Router);
    private settingsService = inject(SettingsService);
    private functions = inject(Functions);
    private paidMediaSvc = inject(PaidMediaService);
    private firestore = inject(Firestore);

    config = signal<IntegrationConfig | null>(null);

    // Form Models
    meliAppId = '';
    meliSecret = '';
    meliRedirect = 'https://us-central1-tiendapraxis.cloudfunctions.net/meliCallback';

    amazonClientId     = '';
    amazonClientSecret  = '';
    amazonRefreshToken  = '';
    amazonSellerId      = '';
    amazonSpAppId       = ''; // amzn1.sp.solution.* — used in OAuth consent URL
    amazonMarketplaceId = 'A1AM78C64UM0Y8'; // Mexico — fixed
    amazonRegion        = 'na';


    mpAccessToken = '';
    mpPublicKey = '';
    mpInstallmentsEnabled = false;
    mpMaxInstallments = 1;

    stripePublishableKey = '';
    stripeSecretKey = '';

    zippopotamStatus: 'checking' | 'online' | 'offline' = 'checking';

    skydropxApiKey = '';
    skydropxApiSecret = '';
    skydropxTestResult: string | null = null;
    isTestingSkydropx = false;
    skydropxOrigin = {
        street: 'Av. Salvador Nava',
        number: '704-1',
        colonia: 'Col. Nuevo Paseo',
        city: 'San Luis Potosí',
        province: 'San Luis Potosí',
        zip: '78140',
        country: 'MX'
    };

    // Sync State
    isSyncing = false;
    isOrderImporting = false;
    isSavingSkydropx = false;
    syncResult: string | null = null;

    // ── Paid Media ────────────────────────────────────────────────────────────
    metaAdAccountId  = '';
    metaAccessToken  = '';
    isSavingMeta     = false;

    googleCustomerId     = '';
    googleDeveloperToken = '';
    googleClientId       = '';
    googleClientSecret   = '';
    googleRefreshToken   = '';
    isSavingGoogle       = false;

    isSyncingPaidMedia   = false;
    paidMediaSyncResult: { ok: boolean; metaCampaigns: number; googleCampaigns: number; errors: string[] } | null = null;

    // ── Inbox Channels status overview (read from config/inbox_channels) ────
    inboxChannels = [
        { name: 'WhatsApp',  emoji: '💬', status: 'pending' },
        { name: 'Instagram', emoji: '📸', status: 'pending' },
        { name: 'Facebook',  emoji: '👤', status: 'pending' },
        { name: 'Telegram',  emoji: '✈️', status: 'pending' },
        { name: 'Email',     emoji: '📧', status: 'pending' },
    ] as Array<{ name: string; emoji: string; status: 'live' | 'pending' }>;

    // ── EuroMind AI / Gemini ─────────────────────────────────────────────────
    geminiApiKey     = '';
    geminiConnected  = false;
    isSavingGemini   = false;

    // ── SW Sapien PAC (CFDI 4.0) ──────────────────────────────────────────────
    swUser = '';
    swPassword = '';
    swToken = '';
    swRfcEmisor = '';
    swNombreEmisor = '';
    swRegimenFiscalEmisor = '601';
    swLugarExpedicion = '';
    swIsSandbox = true;
    isSavingSwSapien = false;
    showSwToken = false;
    showSwPassword = false;

    // ── SAP Business One ERP ──────────────────────────────────────────────────
    sapHost = 'apib2c.grupoeuro.com.mx';
    sapPort = '40405';
    sapApiKey = '';
    sapWarehouseCode = 'CON01';
    sapProyecto = '2';
    sapCentroCosto = 'OP';
    sapCuentaContable = '100-001-0004';
    isSavingSap = false;
    sapSaveStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';

    async ngOnInit() {
        this.settingsService.settings$.subscribe(settings => {
            if (settings?.shipping?.origin) {
                this.skydropxOrigin = { ...this.skydropxOrigin, ...settings.shipping.origin };
            }
        });
        await this.loadConfig();
        this.checkZippopotam();
        this.loadInboxStatus();
        this.loadGeminiStatus();
    }

    async loadInboxStatus() {
        try {
            const snap = await getDoc(doc(this.firestore, 'config/inbox_channels'));
            if (!snap.exists()) return;
            const data = snap.data() as Record<string, { connected?: boolean }>;
            const ids  = ['whatsapp', 'instagram', 'facebook', 'telegram', 'email'];
            ids.forEach((id, i) => {
                if (data[id]?.connected) this.inboxChannels[i].status = 'live';
            });
        } catch { /* noop */ }
    }

    async loadGeminiStatus() {
        try {
            const snap = await getDoc(doc(this.firestore, 'config/gemini'));
            if (!snap.exists()) return;
            const data = snap.data() as any;
            this.geminiApiKey    = data.apiKey ? '••••••••••••••••' : '';
            this.geminiConnected = !!(data.apiKey);
        } catch { /* noop */ }
    }

    async saveGeminiKey() {
        if (!this.geminiApiKey.trim() || this.geminiApiKey.includes('•')) return;
        this.isSavingGemini = true;
        try {
            await setDoc(doc(this.firestore, 'config/gemini'), {
                apiKey:     this.geminiApiKey.trim(),
                updatedAt:  new Date(),
            }, { merge: true });
            this.geminiConnected = true;
            this.geminiApiKey    = '••••••••••••••••';
        } catch (e) {
            console.error('Failed to save Gemini key', e);
        } finally {
            this.isSavingGemini = false;
        }
    }

    async checkZippopotam() {
        this.zippopotamStatus = 'checking';
        try {
            const res = await fetch('https://api.zippopotam.us/mx/01000');
            if (res.ok) {
                this.zippopotamStatus = 'online';
            } else {
                this.zippopotamStatus = 'offline';
            }
        } catch (e) {
            this.zippopotamStatus = 'offline';
        }
    }

    // ── Resend Email Communications ───────────────────────────────────────
    emailProvider: 'resend' | 'brevo' | 'smtp' = 'resend';
    emailApiKey = '';
    emailFromName = 'Importadora Euro / Eurollantas';
    emailFromEmail = 'hola@importadoraeuro.com';
    emailReplyTo = 'hola@importadoraeuro.com';
    isSavingEmail = false;

    async loadConfig() {
        const conf = await this.secrets.getConfig();
        this.config.set(conf);
        if (conf.meli) {
            this.meliAppId = conf.meli.appId;
            this.meliSecret = conf.meli.clientSecret;
            this.meliRedirect = 'https://us-central1-tiendapraxis.cloudfunctions.net/meliCallback';
        }
        if (conf.amazon) {
            this.amazonClientId     = conf.amazon.clientId       || '';
            this.amazonClientSecret = conf.amazon.clientSecret   || '';
            this.amazonRefreshToken = conf.amazon.refreshToken   || '';
            this.amazonSellerId     = conf.amazon.sellerId       || '';
            this.amazonSpAppId      = conf.amazon.spAppId        || '';
            this.amazonRegion       = conf.amazon.region         || 'na';
        }

        if (conf.mercadopago) {
            this.mpAccessToken = conf.mercadopago.accessToken || '';
            this.mpPublicKey = conf.mercadopago.publicKey || '';
            this.mpInstallmentsEnabled = conf.mercadopago.installmentsEnabled ?? false;
            this.mpMaxInstallments = conf.mercadopago.maxInstallments ?? 1;
        }
        if (conf.stripe) {
            this.stripePublishableKey = conf.stripe.publishableKey || '';
            this.stripeSecretKey = conf.stripe.secretKey || '';
        }
        this.skydropxApiKey = conf.skydropx?.apiKey || 'KdqWE7YVkXZbc7TVYUSEW_ErpMZH26eYSiu37Tbsaso';
        this.skydropxApiSecret = conf.skydropx?.apiSecret || 'BBSh0IEYXJp3u8SgLHFm3xcoaRryZduBvVhZl3VXYpk';
        if (conf.meta) {
            this.metaAdAccountId = conf.meta.adAccountId || '';
            this.metaAccessToken = conf.meta.accessToken || '';
        }
        if (conf.google) {
            this.googleCustomerId     = conf.google.customerId     || '';
            this.googleDeveloperToken = conf.google.developerToken || '';
            this.googleClientId       = conf.google.clientId       || '';
            this.googleRefreshToken   = conf.google.refreshToken   || '';
        }
        if (conf.swsapien) {
            this.swUser                = conf.swsapien.user || '';
            this.swPassword            = conf.swsapien.password || '';
            this.swToken               = conf.swsapien.token || '';
            this.swRfcEmisor           = conf.swsapien.rfcEmisor || '';
            this.swNombreEmisor        = conf.swsapien.nombreEmisor || '';
            this.swRegimenFiscalEmisor = conf.swsapien.regimenFiscalEmisor || '601';
            this.swLugarExpedicion     = conf.swsapien.lugarExpedicion || '';
            this.swIsSandbox           = conf.swsapien.isSandbox ?? true;
        }
        if (conf.sap) {
            this.sapHost           = conf.sap.host           || 'apib2c.grupoeuro.com.mx';
            this.sapPort           = conf.sap.port           || '40405';
            this.sapApiKey         = conf.sap.apiKey         ? '••••••••••••••••' : '';
            this.sapWarehouseCode  = conf.sap.warehouseCode  || 'CON01';
            this.sapProyecto       = conf.sap.proyecto       || '2';
            this.sapCentroCosto    = conf.sap.centroCosto    || 'OP';
            this.sapCuentaContable = conf.sap.cuentaContable || '100-001-0004';
        }
        if (conf.email) {
            this.emailProvider  = conf.email.provider || 'resend';
            this.emailApiKey    = conf.email.apiKey || '';
            this.emailFromName  = conf.email.fromName || 'Importadora Euro / Eurollantas';
            this.emailFromEmail = conf.email.fromEmail || 'hola@importadoraeuro.com';
            this.emailReplyTo   = conf.email.replyTo || 'hola@importadoraeuro.com';
        }
    }

    async saveEmailConfig() {
        this.isSavingEmail = true;
        try {
            const current = this.config() || {};
            const cleanReplyTo = (this.emailReplyTo || this.emailFromEmail || 'hola@importadoraeuro.com').trim();
            await this.secrets.saveConfig({
                ...current,
                email: {
                    provider: this.emailProvider,
                    apiKey: this.emailApiKey.trim(),
                    fromName: this.emailFromName.trim(),
                    fromEmail: this.emailFromEmail.trim(),
                    replyTo: cleanReplyTo,
                    connected: !!this.emailApiKey.trim()
                }
            });
            await Promise.all([
                setDoc(doc(this.firestore, 'config/website'), { general: { email: cleanReplyTo } }, { merge: true }).catch(() => {}),
                setDoc(doc(this.firestore, 'config/inbox_channels'), { email: { handle: cleanReplyTo } }, { merge: true }).catch(() => {}),
            ]);
            await this.loadConfig();
            alert('Configuración de correo de comunicaciones (Resend) guardada exitosamente.');
        } catch (e) {
            console.error('Error al guardar configuración de correo', e);
            alert('Error al guardar la configuración de correo.');
        } finally {
            this.isSavingEmail = false;
        }
    }

    async saveSwSapien() {
        this.isSavingSwSapien = true;
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                swsapien: {
                    user: this.swUser.trim(),
                    password: this.swPassword.trim(),
                    token: this.swToken.trim(),
                    rfcEmisor: this.swRfcEmisor.trim().toUpperCase(),
                    nombreEmisor: this.swNombreEmisor.trim(),
                    regimenFiscalEmisor: this.swRegimenFiscalEmisor.trim(),
                    lugarExpedicion: this.swLugarExpedicion.trim(),
                    isSandbox: this.swIsSandbox,
                    connected: !!(this.swRfcEmisor && this.swNombreEmisor && this.swLugarExpedicion)
                }
            });
            await this.loadConfig();
            alert('Configuración de SW Sapien PAC guardada exitosamente.');
        } catch (e) {
            console.error('Error al guardar SW Sapien', e);
            alert('Error al guardar. Revisa la consola.');
        } finally {
            this.isSavingSwSapien = false;
        }
    }

    async saveSapConfig() {
        this.isSavingSap = true;
        this.sapSaveStatus = 'saving';
        try {
            const current = this.config() || {};
            const apiKeyToSave = this.sapApiKey.includes('•') ? (current.sap?.apiKey || '') : this.sapApiKey.trim();
            await this.secrets.saveConfig({
                ...current,
                sap: {
                    host:           this.sapHost.trim(),
                    port:           this.sapPort.trim(),
                    apiKey:         apiKeyToSave,
                    warehouseCode:  this.sapWarehouseCode.trim(),
                    proyecto:       this.sapProyecto.trim(),
                    centroCosto:    this.sapCentroCosto.trim(),
                    cuentaContable: this.sapCuentaContable.trim(),
                    connected:      !!(this.sapHost && apiKeyToSave)
                }
            });
            await this.loadConfig();
            this.sapSaveStatus = 'saved';
            setTimeout(() => this.sapSaveStatus = 'idle', 3000);
        } catch (e) {
            console.error('Error al guardar SAP B1', e);
            this.sapSaveStatus = 'error';
        } finally {
            this.isSavingSap = false;
        }
    }

    async saveMeli() {
        const current = this.config() || {};
        const updated: IntegrationConfig = {
            ...current,
            meli: {
                ...current.meli!,
                appId: this.meliAppId,
                clientSecret: this.meliSecret,
                redirectUri: this.meliRedirect,
                connected: current.meli?.connected || false
            }
        };
        await this.secrets.saveConfig(updated);
        await this.loadConfig();
        alert('MELI Configuration Saved.');
    }

    connectMeli() {
        if (!this.meliAppId) return;
        window.location.href = this.meliService.getAuthUrl(this.meliAppId, this.meliRedirect);
    }

    async syncInventory() {
        const conf = this.config();

        if (!conf?.meli?.connected) {
            alert('Please connect MercadoLibre first.');
            return;
        }

        this.isSyncing = true;
        this.syncResult = null;

        try {
            // Fallback ID if not in config
            const userId = conf.meli.userId || 0;
            const result = await this.syncService.syncAccountItems(userId);
            this.syncResult = `Catalog Sync: ${result.updated} updated, ${result.errors} errors.`;
        } catch (e) {
            console.error(e);
            this.syncResult = 'Catalog Sync Failed. See console.';
        } finally {
            this.isSyncing = false;
        }
    }

    async importOrders() {
        const conf = this.config();

        if (!conf?.meli?.connected) {
            alert('Please connect MercadoLibre first.');
            return;
        }

        this.isOrderImporting = true;
        this.syncResult = null;

        try {
            const userId = conf.meli.userId || 0;
            const result = await this.orderService.importOrders(userId);
            this.syncResult = `Orders Imported: ${result.imported} new orders.`;
        } catch (e) {
            console.error(e);
            this.syncResult = 'Order Import Failed. See console.';
        } finally {
            this.isOrderImporting = false;
        }
    }

    async importHistory2025() {
        const conf = this.config();
        if (!conf?.meli?.connected) return;

        this.isOrderImporting = true;
        this.syncResult = 'Mining 2025 data... this may take a while.';

        try {
            const userId = conf.meli.userId || 0;
            const result = await this.orderService.syncHistoricOrders(2025, userId);
            this.syncResult = `2025 Historic Data: ${result.imported} orders archived.`;
        } catch (e) {
            console.error(e);
            this.syncResult = 'Historic Sync Failed.';
        } finally {
            this.isOrderImporting = false;
        }
    }

    goToLinking() {
        this.router.navigate(['/admin/integrations/products']);
    }

    goToMpDebug() {
        this.router.navigate(['/admin/integrations/mp-debug']);
    }

    async testSkydropxConnection() {
        this.isTestingSkydropx = true;
        this.skydropxTestResult = null;
        try {
            // Cannot call api.skydropx.com directly from browser (CORS) —
            // route through the skydropxTestConnection Cloud Function instead.
            const testFn = httpsCallable<{ apiKey?: string; apiSecret?: string }, { success: boolean; message: string }>(
                this.functions, 'skydropxTestConnection'
            );
            const result = await testFn({
                apiKey: this.skydropxApiKey?.trim(),
                apiSecret: this.skydropxApiSecret?.trim()
            });
            if (result.data.success) {
                this.skydropxTestResult = 'ok';
            } else {
                this.skydropxTestResult = result.data.message || 'Connection failed — check your API key';
            }
        } catch (e: any) {
            this.skydropxTestResult = e?.message || 'Cloud Function error — check Firebase console';
        } finally {
            this.isTestingSkydropx = false;
        }
    }

    async saveSkydropx() {
        this.isSavingSkydropx = true;
        try {
            // Save Origin
            await this.settingsService.updateSettings({
                shipping: { origin: this.skydropxOrigin }
            });

            // Save API Key + Secret
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                skydropx: {
                    apiKey: this.skydropxApiKey,
                    apiSecret: this.skydropxApiSecret,
                    connected: !!(this.skydropxApiKey && this.skydropxApiSecret)
                }
            });

            await this.loadConfig();
            alert('SkyDropX Settings Saved.');
        } catch (e) {
            console.error('Failed to save SkyDropX', e);
            alert('Failed to save. Check console.');
        } finally {
            this.isSavingSkydropx = false;
        }
    }

    async saveMercadoPago() {
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                mercadopago: {
                    accessToken: this.mpAccessToken,
                    publicKey: this.mpPublicKey,
                    connected: !!this.mpAccessToken,
                    installmentsEnabled: this.mpInstallmentsEnabled,
                    maxInstallments: this.mpInstallmentsEnabled ? this.mpMaxInstallments : 1,
                }
            });
            alert('MercadoPago Keys Saved.');
        } catch (e) {
            console.error('Failed to save MP', e);
            alert('Failed to save. Check console.');
        }
    }

    async saveStripe() {
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                stripe: {
                    publishableKey: this.stripePublishableKey,
                    secretKey: this.stripeSecretKey,
                    connected: !!this.stripeSecretKey
                }
            });
            alert('Stripe Keys Saved.');
        } catch (e) {
            console.error('Failed to save Stripe', e);
            alert('Failed to save. Check console.');
        }
    }

    async saveAmazon() {
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                amazon: {
                    clientId:      this.amazonClientId,
                    clientSecret:  this.amazonClientSecret,
                    refreshToken:  this.amazonRefreshToken,
                    sellerId:      this.amazonSellerId,
                    spAppId:       this.amazonSpAppId,
                    marketplaceId: this.amazonMarketplaceId,
                    region:        this.amazonRegion,
                    connected: !!(this.amazonClientId && this.amazonClientSecret && this.amazonRefreshToken),
                }
            });
            await this.loadConfig();
            alert('Amazon SP-API Keys Saved.');
        } catch (e) {
            console.error('Failed to save Amazon keys', e);
            alert('Failed to save. Check console.');
        }
    }

    // ── Paid Media: Meta Ads ─────────────────────────────────────────────────
    async saveMetaAds() {
        this.isSavingMeta = true;
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                meta: {
                    adAccountId:  this.metaAdAccountId,
                    accessToken:  this.metaAccessToken,
                    connected:    !!(this.metaAdAccountId && this.metaAccessToken),
                },
            });
            await this.loadConfig();
            alert('Meta Ads credentials saved.');
        } catch (e) {
            console.error('Failed to save Meta Ads', e);
            alert('Failed to save. Check console.');
        } finally {
            this.isSavingMeta = false;
        }
    }

    // ── Paid Media: Google Ads ───────────────────────────────────────────────
    async saveGoogleAds() {
        this.isSavingGoogle = true;
        try {
            const current = this.config() || {};
            await this.secrets.saveConfig({
                ...current,
                google: {
                    customerId:     this.googleCustomerId,
                    developerToken: this.googleDeveloperToken,
                    clientId:       this.googleClientId,
                    clientSecret:   this.googleClientSecret,
                    refreshToken:   this.googleRefreshToken,
                    connected:      !!(this.googleCustomerId && this.googleRefreshToken),
                },
            });
            await this.loadConfig();
            alert('Google Ads credentials saved.');
        } catch (e) {
            console.error('Failed to save Google Ads', e);
            alert('Failed to save. Check console.');
        } finally {
            this.isSavingGoogle = false;
        }
    }

    // ── Manual paid media sync ────────────────────────────────────────────────
    async syncPaidMedia() {
        this.isSyncingPaidMedia  = true;
        this.paidMediaSyncResult = null;
        try {
            const result = await this.paidMediaSvc.triggerSync();
            this.paidMediaSyncResult = result;
        } catch (e: any) {
            this.paidMediaSyncResult = { ok: false, metaCampaigns: 0, googleCampaigns: 0, errors: [e?.message ?? 'Error'] };
        } finally {
            this.isSyncingPaidMedia = false;
        }
    }
}
