"use strict";
/**
 * shared.ts
 * Single source of truth for module-level singletons used across all functions modules.
 *
 * IMPORTANT: admin.initializeApp() is called in index.ts BEFORE any module is imported.
 * This file must NOT call initializeApp(). It only reads the already-initialized instance.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateOfficialEmailCache = exports.getOfficialContactEmail = exports.DEFAULT_OFFICIAL_EMAIL = exports.invalidateWebsiteCache = exports.getWebsiteConfig = exports.invalidateIntegrationsCache = exports.getIntegrationsConfig = exports.bigquery = exports.db = void 0;
const admin = require("firebase-admin");
const bigquery_1 = require("@google-cloud/bigquery");
/** Firestore database reference — shared across all modules */
exports.db = admin.firestore();
/** BigQuery client — shared across analytics modules */
exports.bigquery = new bigquery_1.BigQuery();
// ── Config cache ───────────────────────────────────────────────────────────────
// Prevents config/integrations from being read on every function invocation.
// Module-level variables persist across warm invocations within the same instance.
let _cachedIntegrations = null;
let _cacheExpiresAt = 0;
const CONFIG_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
/** Returns config/integrations with 5-minute in-memory caching */
async function getIntegrationsConfig() {
    var _a;
    if (_cachedIntegrations && Date.now() < _cacheExpiresAt) {
        return _cachedIntegrations;
    }
    const snap = await exports.db.collection('config').doc('integrations').get();
    _cachedIntegrations = (_a = snap.data()) !== null && _a !== void 0 ? _a : {};
    _cacheExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
    return _cachedIntegrations;
}
exports.getIntegrationsConfig = getIntegrationsConfig;
/** Invalidate cache after writes that mutate config/integrations */
function invalidateIntegrationsCache() {
    _cachedIntegrations = null;
    _cacheExpiresAt = 0;
}
exports.invalidateIntegrationsCache = invalidateIntegrationsCache;
let _cachedWebsite = null;
let _websiteCacheExpiresAt = 0;
/** Returns config/website with 5-minute in-memory caching */
async function getWebsiteConfig() {
    var _a;
    if (_cachedWebsite && Date.now() < _websiteCacheExpiresAt) {
        return _cachedWebsite;
    }
    const snap = await exports.db.collection('config').doc('website').get();
    _cachedWebsite = (_a = snap.data()) !== null && _a !== void 0 ? _a : {};
    _websiteCacheExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
    return _cachedWebsite;
}
exports.getWebsiteConfig = getWebsiteConfig;
/** Invalidate cache after writes that mutate config/website */
function invalidateWebsiteCache() {
    _cachedWebsite = null;
    _websiteCacheExpiresAt = 0;
}
exports.invalidateWebsiteCache = invalidateWebsiteCache;
exports.DEFAULT_OFFICIAL_EMAIL = 'hola@importadoraeuro.com';
let _cachedOfficialEmail = null;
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
async function getOfficialContactEmail() {
    var _a, _b, _c, _d, _e, _f, _g;
    if (_cachedOfficialEmail && Date.now() < _officialEmailExpiresAt) {
        return _cachedOfficialEmail;
    }
    try {
        const [credsSnap, chSnap, webConfig, intConfig] = await Promise.all([
            exports.db.collection('config').doc('inbox_credentials').get().catch(() => null),
            exports.db.collection('config').doc('inbox_channels').get().catch(() => null),
            getWebsiteConfig().catch(() => ({})),
            getIntegrationsConfig().catch(() => ({})),
        ]);
        const fromCreds = (credsSnap === null || credsSnap === void 0 ? void 0 : credsSnap.exists) ? (_b = (_a = credsSnap.data()) === null || _a === void 0 ? void 0 : _a.email) === null || _b === void 0 ? void 0 : _b.replyFrom : '';
        const fromChannel = (chSnap === null || chSnap === void 0 ? void 0 : chSnap.exists) ? (_d = (_c = chSnap.data()) === null || _c === void 0 ? void 0 : _c.email) === null || _d === void 0 ? void 0 : _d.handle : '';
        const fromWebsite = ((_e = webConfig === null || webConfig === void 0 ? void 0 : webConfig.general) === null || _e === void 0 ? void 0 : _e.email) || '';
        const fromIntegrations = ((_f = intConfig === null || intConfig === void 0 ? void 0 : intConfig.email) === null || _f === void 0 ? void 0 : _f.replyTo) || ((_g = intConfig === null || intConfig === void 0 ? void 0 : intConfig.email) === null || _g === void 0 ? void 0 : _g.fromEmail) || '';
        const resolved = (fromCreds ||
            fromChannel ||
            fromWebsite ||
            fromIntegrations ||
            process.env.EMAIL_REPLY_FROM ||
            exports.DEFAULT_OFFICIAL_EMAIL).trim();
        _cachedOfficialEmail = resolved || exports.DEFAULT_OFFICIAL_EMAIL;
        _officialEmailExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;
        return _cachedOfficialEmail;
    }
    catch (_h) {
        return exports.DEFAULT_OFFICIAL_EMAIL;
    }
}
exports.getOfficialContactEmail = getOfficialContactEmail;
function invalidateOfficialEmailCache() {
    _cachedOfficialEmail = null;
    _officialEmailExpiresAt = 0;
}
exports.invalidateOfficialEmailCache = invalidateOfficialEmailCache;
//# sourceMappingURL=shared.js.map