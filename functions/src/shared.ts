/**
 * shared.ts
 * Single source of truth for module-level singletons used across all functions modules.
 *
 * IMPORTANT: admin.initializeApp() is called in index.ts BEFORE any module is imported.
 * This file must NOT call initializeApp(). It only reads the already-initialized instance.
 */

import * as admin from 'firebase-admin';
import { BigQuery } from '@google-cloud/bigquery';

/** Firestore database reference — shared across all modules */
export const db = admin.firestore();

/** BigQuery client — shared across analytics modules */
export const bigquery = new BigQuery();

// ── Config cache ───────────────────────────────────────────────────────────────
// Prevents config/integrations from being read on every function invocation.
// Module-level variables persist across warm invocations within the same instance.

let _cachedIntegrations: any = null;
let _cacheExpiresAt = 0;
const CONFIG_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/** Returns config/integrations with 5-minute in-memory caching */
export async function getIntegrationsConfig(): Promise<any> {
    if (_cachedIntegrations && Date.now() < _cacheExpiresAt) {
        return _cachedIntegrations;
    }
    const snap = await db.collection('config').doc('integrations').get();
    _cachedIntegrations = snap.data() ?? {};
    _cacheExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
    return _cachedIntegrations;
}

/** Invalidate cache after writes that mutate config/integrations */
export function invalidateIntegrationsCache() {
    _cachedIntegrations = null;
    _cacheExpiresAt = 0;
}

let _cachedWebsite: any = null;
let _websiteCacheExpiresAt = 0;

/** Returns config/website with 5-minute in-memory caching */
export async function getWebsiteConfig(): Promise<any> {
    if (_cachedWebsite && Date.now() < _websiteCacheExpiresAt) {
        return _cachedWebsite;
    }
    const snap = await db.collection('config').doc('website').get();
    _cachedWebsite = snap.data() ?? {};
    _websiteCacheExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
    return _cachedWebsite;
}

/** Invalidate cache after writes that mutate config/website */
export function invalidateWebsiteCache() {
    _cachedWebsite = null;
    _websiteCacheExpiresAt = 0;
}

export const DEFAULT_OFFICIAL_EMAIL = 'hola@importadoraeuro.com';

let _cachedOfficialEmail: string | null = null;
let _officialEmailExpiresAt = 0;

/**
 * Resolves the active official contact/support email configured in Admin.
 * Checks in priority order:
 *   1. config/inbox_credentials -> email.replyFrom
 *   2. config/inbox_channels    -> email.handle
 *   3. config/website           -> general.email
 *   4. config/integrations      -> email.replyTo / email.fromEmail
 *   5. process.env.EMAIL_REPLY_FROM
 *   6. DEFAULT_OFFICIAL_EMAIL ('hola@importadoraeuro.com')
 */
export async function getOfficialContactEmail(): Promise<string> {
    if (_cachedOfficialEmail && Date.now() < _officialEmailExpiresAt) {
        return _cachedOfficialEmail;
    }
    try {
        const [credsSnap, chSnap, webConfig, intConfig] = await Promise.all([
            db.collection('config').doc('inbox_credentials').get().catch(() => null),
            db.collection('config').doc('inbox_channels').get().catch(() => null),
            getWebsiteConfig().catch(() => ({})),
            getIntegrationsConfig().catch(() => ({})),
        ]);

        const fromCreds = credsSnap?.exists ? credsSnap.data()?.email?.replyFrom : '';
        const fromChannel = chSnap?.exists ? chSnap.data()?.email?.handle : '';
        const fromWebsite = webConfig?.general?.email || '';
        const fromIntegrations = intConfig?.email?.replyTo || intConfig?.email?.fromEmail || '';

        const resolved = (
            fromCreds ||
            fromChannel ||
            fromWebsite ||
            fromIntegrations ||
            process.env.EMAIL_REPLY_FROM ||
            DEFAULT_OFFICIAL_EMAIL
        ).trim();

        _cachedOfficialEmail = resolved || DEFAULT_OFFICIAL_EMAIL;
        _officialEmailExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
        return _cachedOfficialEmail!;
    } catch {
        return DEFAULT_OFFICIAL_EMAIL;
    }
}

export function invalidateOfficialEmailCache() {
    _cachedOfficialEmail = null;
    _officialEmailExpiresAt = 0;
}


