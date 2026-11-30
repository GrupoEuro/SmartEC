import { Injectable, inject, Injector } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Firestore, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { Observable, from, of } from 'rxjs';
import { map, shareReplay, catchError } from 'rxjs/operators';

export interface DayHours {
    open: string;    // "09:00"
    close: string;   // "19:00"
    closed: boolean; // true if closed all day
}

export interface BusinessHours {
    monday: DayHours;
    tuesday: DayHours;
    wednesday: DayHours;
    thursday: DayHours;
    friday: DayHours;
    saturday: DayHours;
    sunday: DayHours;
}

export interface SocialLinks {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
    youtube?: string;
    tiktok?: string;
    showFacebook: boolean;
    showInstagram: boolean;
    showLinkedin: boolean;
    showTwitter: boolean;
    showYoutube: boolean;
    showTiktok: boolean;
}

export interface WebsiteSettings {
    general: {
        companyName: string;
        phone: string;
        whatsapp: string;
        email: string;
        address: string;
        logo: string;
        favicon: string;
    };
    social: SocialLinks;
    businessHours: BusinessHours;
    features: {
        maintenanceMode: boolean;
        showPromoBanner: boolean;
        promoText: string;
        enableChatWidget: boolean;
        whatsappFloatingLabel?: string;
        whatsappDefaultMessage?: string;
        whatsappProductMessage?: string;
        whatsappCartMessage?: string;
        institutionalVideoUrl?: string;
    };
    seo: {
        metaTitle: string;
        metaDescription: string;
        ogImage: string;
    };
    returns?: {
        enabled: boolean;
        returnWindowDays: number;
        cancellationWindowHours: number;
        restockFeePercentage: number;
        requirePhotoEvidence: boolean;
        allowStoreDropoff: boolean;
        warrantyWindowMonths: number;
        policySummaryEs: string;
    };
}

const DEFAULT_SETTINGS: WebsiteSettings = {
    general: {
        companyName: 'Importadora Euro',
        phone: '+52 444 194 6502',
        whatsapp: '+52 444 194 6502',
        email: 'hola@importadoraeuro.com',
        address: 'Av. Salvador Nava Martínez No. 704-1, Col. Nuevo Paseo, C.P. 78328, San Luis Potosí, S.L.P.',
        logo: '',
        favicon: ''
    },
    social: {
        facebook: 'https://facebook.com/importadoraeuromx',
        instagram: 'https://instagram.com/importadoraeuromx',
        linkedin: '',
        twitter: '',
        youtube: '',
        tiktok: 'https://www.tiktok.com/@importadoraeuromx',
        showFacebook: true,
        showInstagram: true,
        showLinkedin: false,
        showTwitter: false,
        showYoutube: false,
        showTiktok: true
    },
    businessHours: {
        monday: { open: '09:00', close: '18:00', closed: false },
        tuesday: { open: '09:00', close: '18:00', closed: false },
        wednesday: { open: '09:00', close: '18:00', closed: false },
        thursday: { open: '09:00', close: '18:00', closed: false },
        friday: { open: '09:00', close: '18:00', closed: false },
        saturday: { open: '09:00', close: '14:00', closed: false },
        sunday: { open: '00:00', close: '00:00', closed: true }
    },
    features: {
        maintenanceMode: false,
        showPromoBanner: false,
        promoText: '',
        enableChatWidget: true,
        whatsappFloatingLabel: '¿Dudas? Escríbenos',
        whatsappDefaultMessage: '¡Hola! Vi sus productos Praxis en la página web y me interesa conocer modelos y precios.',
        whatsappProductMessage: '¡Hola! Estoy viendo el producto {{product}} y tengo una pregunta.',
        whatsappCartMessage: '¡Hola! Tengo {{count}} producto(s) en mi carrito ({{items}}) y necesito ayuda.'
    },
    seo: {
        metaTitle: '{{page_title}} | Importadora Euro',
        metaDescription: 'Importadora Euro: Distribuidor oficial de llantas para motocicleta Praxis en México. Tecnología de alta resistencia 6PR, durabilidad superior y envíos a todo el país.',
        ogImage: 'https://tiendapraxis.web.app/assets/social-share.jpg'
    },
    returns: {
        enabled: true,
        returnWindowDays: 30,
        cancellationWindowHours: 24,
        restockFeePercentage: 10,
        requirePhotoEvidence: true,
        allowStoreDropoff: true,
        warrantyWindowMonths: 12,
        policySummaryEs: 'Aceptamos devoluciones dentro de los 30 días naturales posteriores a la entrega para llantas sin rodar ni montar. Para garantías por defecto de fábrica, se requiere código DOT e inspección técnica.'
    }
};

@Injectable({
    providedIn: 'root'
})
export class SettingsService {
    private injector = inject(Injector);
    private _firestore?: Firestore;

    private get firestore(): Firestore {
        if (!this._firestore) this._firestore = this.injector.get('FIRESTORE' as any) as Firestore;
        return this._firestore!;
    }
    // Use 'as any' only if strict types block doc() creation, but try to avoid if possible.


    private get configDocRef() {
        return doc(this.firestore, 'config/website');
    }

    // Observable that loads settings once on subscription (not real-time, but safe)
    settings$: Observable<WebsiteSettings> = new Observable<WebsiteSettings>(observer => {
        getDoc(this.configDocRef).then(snapshot => {
            if (snapshot.exists()) {
                const data = snapshot.data();
                observer.next({
                    general: { ...DEFAULT_SETTINGS.general, ...data['general'] },
                    social: { ...DEFAULT_SETTINGS.social, ...data['social'] },
                    businessHours: { ...DEFAULT_SETTINGS.businessHours, ...data['businessHours'] },
                    features: { ...DEFAULT_SETTINGS.features, ...data['features'] },
                    seo: { ...DEFAULT_SETTINGS.seo, ...data['seo'] },
                    returns: { ...DEFAULT_SETTINGS.returns, ...(data['returns'] || {}) }
                });
            } else {
                observer.next(DEFAULT_SETTINGS);
            }
            observer.complete();
        }).catch(err => {
            console.error('SettingsService Error:', err);
            observer.next(DEFAULT_SETTINGS);
            observer.complete();
        });
    }).pipe(shareReplay(1));

    readonly settings = toSignal(this.settings$, { initialValue: DEFAULT_SETTINGS });

    /** Returns the normalized wa.me phone digits from live settings */
    get whatsappPhone(): string {
        return toWaPhone(this.settings().general.whatsapp) || '524441946502';
    }

    /** Returns the configured default WhatsApp prefilled message */
    get whatsappDefaultMessage(): string {
        return this.settings().features.whatsappDefaultMessage
            || DEFAULT_SETTINGS.features.whatsappDefaultMessage!;
    }

    /** Returns the configured floating button label */
    get whatsappFloatingLabel(): string {
        return this.settings().features.whatsappFloatingLabel
            || DEFAULT_SETTINGS.features.whatsappFloatingLabel!;
    }

    /** Returns the full wa.me URL using the configured number and default (or custom) message */
    buildWhatsAppUrl(customMessage?: string): string {
        const phone = this.whatsappPhone;
        const msg   = (customMessage ?? this.whatsappDefaultMessage).trim();
        return msg
            ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
            : `https://wa.me/${phone}`;
    }

    async updateSettings(settings: Partial<WebsiteSettings>): Promise<void> {
        return setDoc(this.configDocRef, settings, { merge: true });
    }

    /**
     * Returns a wa.me-compatible URL for the configured WhatsApp number.
     * Accepts an optional pre-filled message (will be URI-encoded).
     * Works regardless of how the number is stored in Firestore
     * (e.g. "+52 444 194 6502", "5214441946502", "444-194-6502").
     */
    waUrl(message?: string): Observable<string> {
        return this.settings$.pipe(
            map(s => {
                const phone = toWaPhone(s.general.whatsapp);
                const base  = `https://wa.me/${phone}`;
                return message ? `${base}?text=${encodeURIComponent(message)}` : base;
            })
        );
    }
}

/**
 * Normalizes any common phone format to the digits-only string required by wa.me.
 *
 * Rules (Mexico-focused):
 *   "+52 444 194 6502"  → "524441946502"
 *   "444 194 6502"      → "524441946502"  (10-digit → prepend 52)
 *   "524441946502"      → "524441946502"  (already correct)
 *
 * Exported so it can be used standalone (e.g. in unit tests or other services).
 */
export function toWaPhone(raw: string): string {
    if (!raw) return '';
    const digits = raw.replace(/\D/g, '');           // strip EVERYTHING except digits

    // 10-digit local Mexican number → prepend country code
    if (digits.length === 10) return `52${digits}`;

    // Legacy "521XXXXXXXXXX" format (old Mexico mobile, 13 digits) → drop the "1"
    if (digits.length === 13 && digits.startsWith('521')) {
        return `52${digits.substring(3)}`;
    }

    // Already an international number (12 digits starting with 52) or unknown → use as-is
    return digits;
}

