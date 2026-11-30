"use strict";
/**
 * sap.ts
 * Grupo Euro SAP Business One REST API Proxy & Integration Service.
 * Proxies calls to the configured SAP B1 REST endpoint to bypass browser CORS rules.
 * All connection settings (host, port, apiKey) are stored in Firestore config/integrations.sap
 * and editable via Admin → Integrations → SAP B1.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.sapProxy = exports.getSapJwtToken = exports.getSapConfig = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
// ── Fallback defaults (used only if Firestore config not yet populated) ──────
const DEFAULT_SAP_HOST = 'apib2c.grupoeuro.com.mx';
const DEFAULT_SAP_PORT = '40405';
const DEFAULT_API_KEY = 'fe141323-78b8-435d-b105-b0f645353d92';
// ── Runtime config loader ─────────────────────────────────────────────────────
let _sapConfigCache = null;
let _sapConfigCachedAt = 0;
const SAP_CONFIG_TTL_MS = 5 * 60 * 1000; // refresh every 5 minutes
async function getSapConfig() {
    var _a;
    const now = Date.now();
    if (_sapConfigCache && now - _sapConfigCachedAt < SAP_CONFIG_TTL_MS) {
        return _sapConfigCache;
    }
    try {
        const db = admin.firestore();
        const doc = await db.collection('config').doc('integrations').get();
        const sap = (_a = doc.data()) === null || _a === void 0 ? void 0 : _a.sap;
        _sapConfigCache = {
            host: (sap === null || sap === void 0 ? void 0 : sap.host) || DEFAULT_SAP_HOST,
            port: (sap === null || sap === void 0 ? void 0 : sap.port) || DEFAULT_SAP_PORT,
            apiKey: (sap === null || sap === void 0 ? void 0 : sap.apiKey) || DEFAULT_API_KEY,
            warehouseCode: (sap === null || sap === void 0 ? void 0 : sap.warehouseCode) || 'CON01',
            proyecto: (sap === null || sap === void 0 ? void 0 : sap.proyecto) || '2',
            centroCosto: (sap === null || sap === void 0 ? void 0 : sap.centroCosto) || 'OP',
            cuentaContable: (sap === null || sap === void 0 ? void 0 : sap.cuentaContable) || '100-001-0004',
        };
    }
    catch (e) {
        // If Firestore is unreachable, use defaults
        _sapConfigCache = {
            host: DEFAULT_SAP_HOST, port: DEFAULT_SAP_PORT, apiKey: DEFAULT_API_KEY,
            warehouseCode: 'CON01', proyecto: '2', centroCosto: 'OP', cuentaContable: '100-001-0004'
        };
    }
    _sapConfigCachedAt = Date.now();
    return _sapConfigCache;
}
exports.getSapConfig = getSapConfig;
let cachedToken = null;
let tokenExpiresAt = 0;
/**
 * Log in to SAP B1 REST API with API Key to acquire JWT token
 */
async function getSapJwtToken(apiKey) {
    var _a;
    // Return cached token if valid for at least 5 more minutes
    if (cachedToken && Date.now() < tokenExpiresAt - 300000) {
        return cachedToken;
    }
    const config = await getSapConfig();
    const key = apiKey || config.apiKey;
    const url = `https://${config.host}:${config.port}/Auth/Login`;
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ key: key.trim() })
    });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} al autenticar con SAP B1 REST API`);
    }
    const json = await res.json();
    if (!json.success || !((_a = json.data) === null || _a === void 0 ? void 0 : _a.token)) {
        throw new Error(json.message || 'Login con SAP B1 REST API fallido');
    }
    cachedToken = json.data.token;
    // JWT expires in 3 hours by default (or set to 2.5 hours)
    tokenExpiresAt = Date.now() + 2.5 * 3600 * 1000;
    return cachedToken;
}
exports.getSapJwtToken = getSapJwtToken;
/**
 * Callable function to proxy SAP REST API requests from the Angular dashboard
 */
exports.sapProxy = functions
    .runWith({ timeoutSeconds: 60 })
    .https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debe estar autenticado.');
    }
    const endpoint = (data.endpoint || 'Auth/Test').replace(/^\/+/, '');
    const method = data.method || 'GET';
    try {
        const sapConfig = await getSapConfig();
        const sapBaseUrl = `https://${sapConfig.host}:${sapConfig.port}`;
        const apiKey = data.apiKey || sapConfig.apiKey;
        if (endpoint === 'Auth/Test') {
            const testUrl = `${sapBaseUrl}/Auth/Test`;
            const testRes = await fetch(testUrl, { method: 'GET', headers: { 'Accept': 'application/json' } });
            const text = await testRes.text();
            let json = null;
            try {
                json = JSON.parse(text);
            }
            catch ( /* noop */_a) { /* noop */ }
            return { ok: testRes.ok, status: testRes.status, body: text, json };
        }
        if (endpoint === 'Auth/Login') {
            const token = await getSapJwtToken(apiKey);
            return { ok: true, status: 200, json: { success: true, data: { token } } };
        }
        // Authenticated requests
        const token = await getSapJwtToken(apiKey);
        const targetUrl = `${sapBaseUrl}/${endpoint}`;
        const headers = {
            'Accept': 'application/json',
            'Authorization': `Bearer ${token}`
        };
        if (data.body) {
            headers['Content-Type'] = 'application/json';
        }
        const apiRes = await fetch(targetUrl, {
            method,
            headers,
            body: data.body ? JSON.stringify(data.body) : undefined
        });
        const text = await apiRes.text();
        let json = null;
        try {
            json = JSON.parse(text);
        }
        catch ( /* noop */_b) { /* noop */ }
        return {
            ok: apiRes.ok,
            status: apiRes.status,
            endpoint,
            body: text,
            json
        };
    }
    catch (err) {
        console.error(`[sapProxy] Error requesting ${endpoint}:`, err);
        return {
            ok: false,
            status: 500,
            endpoint,
            error: err.message || 'Error de conexión con SAP B1 REST API'
        };
    }
});
//# sourceMappingURL=sap.js.map