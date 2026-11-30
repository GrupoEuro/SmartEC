import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';

export interface SapConfig {
    host?: string;
    port?: string;
    apiKey?: string;
    isLocalProxyActive?: boolean;
}

export interface SapEndpointResult {
    ok: boolean;
    endpoint: string;
    status: number;
    time: number;
    timestamp: string;
    requestMethod?: string;
    requestUrl?: string;
    requestHeaders?: Record<string, string>;
    requestBody?: any;
    contentType?: string;
    body?: string;
    json?: any;
    error?: string;
}

@Injectable({ providedIn: 'root' })
export class SapSyncService {
    private fs = inject(Firestore);
    private fns = inject(Functions);

    public get isLocal(): boolean {
        return typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    }

    public getSapRequestUrl(endpoint: string, host = 'apib2c.grupoeuro.com.mx', port = '40405'): string {
        const cleanEndpoint = endpoint.replace(/^\/+/, '');
        if (this.isLocal) {
            return `/sap-api/${cleanEndpoint}`;
        }
        return `https://${host}:${port}/${cleanEndpoint}`;
    }

    async testConnection(host = 'apib2c.grupoeuro.com.mx', port = '40405'): Promise<SapEndpointResult> {
        const startTime = Date.now();
        const timestamp = new Date().toISOString();

        if (!this.isLocal) {
            try {
                const proxyFn = httpsCallable(this.fns, 'sapProxy');
                const res = await proxyFn({ endpoint: 'Auth/Test', method: 'GET' }) as any;
                const data = res.data;

                return {
                    ok: data.ok,
                    endpoint: 'Auth/Test',
                    status: data.status || (data.ok ? 200 : 500),
                    time: Date.now() - startTime,
                    timestamp,
                    requestMethod: 'GET',
                    requestUrl: `https://${host}:${port}/Auth/Test (via Backend Proxy)`,
                    body: data.body || JSON.stringify(data.json),
                    json: data.json
                };
            } catch (err: any) {
                return {
                    ok: false,
                    endpoint: 'Auth/Test',
                    status: 500,
                    time: Date.now() - startTime,
                    timestamp,
                    requestMethod: 'GET',
                    error: err.message || 'Error de conexión con SAP B1 via Cloud Function'
                };
            }
        }

        // Local development fallback
        const url = this.getSapRequestUrl('Auth/Test', host, port);
        const headers = { 'Accept': 'application/json' };
        try {
            const res = await fetch(url, {
                method: 'GET',
                headers,
                signal: AbortSignal.timeout(10000)
            });
            const time = Date.now() - startTime;
            const text = await res.text();
            let json: any = null;
            try { json = JSON.parse(text); } catch { /* noop */ }

            return {
                ok: res.ok,
                endpoint: 'Auth/Test',
                status: res.status,
                time,
                timestamp,
                requestMethod: 'GET',
                requestUrl: url,
                requestHeaders: headers,
                contentType: res.headers.get('content-type') || 'application/json',
                body: text,
                json
            };
        } catch (err: any) {
            return {
                ok: false,
                endpoint: 'Auth/Test',
                status: 0,
                time: Date.now() - startTime,
                timestamp,
                requestMethod: 'GET',
                requestUrl: url,
                requestHeaders: headers,
                error: err.message || 'Error de conexión con SAP B1'
            };
        }
    }

    async login(apiKey = 'fe141323-78b8-435d-b105-b0f645353d92', host = 'apib2c.grupoeuro.com.mx', port = '40405'): Promise<string> {
        if (!this.isLocal) {
            const proxyFn = httpsCallable(this.fns, 'sapProxy');
            const res = await proxyFn({ endpoint: 'Auth/Login', apiKey }) as any;
            if (res.data?.ok && res.data?.json?.data?.token) {
                return res.data.json.data.token;
            }
            throw new Error(res.data?.error || 'Login con SAP B1 fallido');
        }

        const url = this.getSapRequestUrl('Auth/Login', host, port);
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ key: apiKey.trim() }),
            signal: AbortSignal.timeout(10000)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: Autenticación fallida con SAP B1`);
        const json = await res.json() as any;
        if (!json.success || !json.data?.token) {
            throw new Error(json.message || 'Login con SAP B1 fallido');
        }
        return json.data.token;
    }

    async testEndpoint(
        endpoint: string,
        method: 'GET' | 'POST',
        token?: string,
        body?: any,
        host = 'apib2c.grupoeuro.com.mx',
        port = '40405'
    ): Promise<SapEndpointResult> {
        const startTime = Date.now();
        const timestamp = new Date().toISOString();

        if (!this.isLocal) {
            try {
                const proxyFn = httpsCallable(this.fns, 'sapProxy');
                const res = await proxyFn({ endpoint, method, body }) as any;
                const data = res.data;

                return {
                    ok: data.ok,
                    endpoint,
                    status: data.status || (data.ok ? 200 : 500),
                    time: Date.now() - startTime,
                    timestamp,
                    requestMethod: method,
                    requestUrl: `https://${host}:${port}/${endpoint} (via Proxy)`,
                    requestBody: body,
                    body: data.body || JSON.stringify(data.json),
                    json: data.json
                };
            } catch (err: any) {
                return {
                    ok: false,
                    endpoint,
                    status: 500,
                    time: Date.now() - startTime,
                    timestamp,
                    requestMethod: method,
                    requestBody: body,
                    error: err.message || `Error al consultar ${endpoint}`
                };
            }
        }

        const url = this.getSapRequestUrl(endpoint, host, port);
        const headers: Record<string, string> = {
            'Accept': 'application/json'
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        if (body) {
            headers['Content-Type'] = 'application/json';
        }

        try {
            const res = await fetch(url, {
                method,
                headers,
                body: body ? JSON.stringify(body) : undefined,
                signal: AbortSignal.timeout(20000)
            });

            const time = Date.now() - startTime;
            const text = await res.text();
            let json: any = null;
            try { json = JSON.parse(text); } catch { /* noop */ }

            return {
                ok: res.ok,
                endpoint,
                status: res.status,
                time,
                timestamp,
                requestMethod: method,
                requestUrl: url,
                requestHeaders: headers,
                requestBody: body,
                contentType: res.headers.get('content-type') || 'application/json',
                body: text,
                json
            };
        } catch (err: any) {
            return {
                ok: false,
                endpoint,
                status: 0,
                time: Date.now() - startTime,
                timestamp,
                requestMethod: method,
                requestUrl: url,
                requestHeaders: headers,
                requestBody: body,
                error: err.message || `Error de red al consultar ${endpoint}`
            };
        }
    }
}
