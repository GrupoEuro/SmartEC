
import { Injectable, inject } from '@angular/core';
import { Firestore, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { Observable, from, map } from 'rxjs';

export interface IntegrationConfig {
    meli?: {
        appId: string;
        clientSecret: string;
        redirectUri: string;
        accessToken?: string;
        refreshToken?: string;
        expiresAt?: number;
        connected: boolean;
        userId?: number;
    };
    amazon?: {
        clientId:      string;
        clientSecret:  string;
        refreshToken?: string;
        sellerId?:     string;
        spAppId?:      string;   // amzn1.sp.solution.* — used in Seller Central OAuth URL
        marketplaceId?: string;
        region?:       string;
        connected:     boolean;
        connectedAt?:  any;
    };

    stripe?: {
        publishableKey: string;
        secretKey: string;
        connected: boolean;
    };
    mercadopago?: {
        accessToken: string;
        publicKey: string;
        connected: boolean;
        installmentsEnabled?: boolean; // default false — must be explicitly turned on
        maxInstallments?: number;      // 3 | 6 | 9 | 12
    };
    skydropx?: {
        apiKey: string;
        apiSecret: string;
        connected: boolean;
    };
    meta?: {
        adAccountId: string;
        accessToken: string;
        connected: boolean;
    };
    google?: {
        customerId: string;
        developerToken: string;
        clientId: string;
        clientSecret: string;
        refreshToken: string;
        connected: boolean;
    };
    swsapien?: {
        user?: string;
        password?: string;
        token?: string;
        rfcEmisor: string;
        nombreEmisor: string;
        regimenFiscalEmisor: string;
        lugarExpedicion: string;
        isSandbox?: boolean;
        connected: boolean;
    };
    sap?: {
        host: string;           // e.g. 'apib2c.grupoeuro.com.mx'
        port: string;           // e.g. '40405'
        apiKey: string;         // JWT API key for SAP B1 REST API
        warehouseCode: string;  // e.g. 'CON01'
        proyecto: string;       // e.g. '2'
        centroCosto: string;    // e.g. 'OP'
        cuentaContable: string; // e.g. '100-001-0004'
        connected: boolean;
    };
    email?: {
        provider: 'resend' | 'brevo' | 'smtp';
        apiKey: string;
        fromName: string;
        fromEmail: string;
        replyTo?: string;
        connected: boolean;
    };
}

@Injectable({
    providedIn: 'root'
})
export class SecretsService {
    private firestore = inject(Firestore);
    private configPath = 'config/integrations'; // Single doc for simplicity in this prototype

    async getConfig(): Promise<IntegrationConfig> {
        const ref = doc(this.firestore, this.configPath);
        const snapshot = await getDoc(ref);
        if (snapshot.exists()) {
            return snapshot.data() as IntegrationConfig;
        }
        return {
            meli: { appId: '', clientSecret: '', redirectUri: window.location.origin + '/admin/settings/integrations/callback', connected: false },
            amazon: { clientId: '', clientSecret: '', refreshToken: '', region: 'na', connected: false },
            mercadopago: { accessToken: '', publicKey: '', connected: false, installmentsEnabled: false, maxInstallments: 1 },
            skydropx: {
                apiKey: 'KdqWE7YVkXZbc7TVYUSEW_ErpMZH26eYSiu37Tbsaso',
                apiSecret: 'BBSh0IEYXJp3u8SgLHFm3xcoaRryZduBvVhZl3VXYpk',
                connected: true
            }
        };
    }

    async saveConfig(config: IntegrationConfig): Promise<void> {
        const ref = doc(this.firestore, this.configPath);
        await setDoc(ref, config, { merge: true });
    }
}
