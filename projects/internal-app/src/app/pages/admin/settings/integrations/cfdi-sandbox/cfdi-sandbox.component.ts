import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Functions, httpsCallable } from '@angular/fire/functions';

export interface PipelineStep {
    step: number;
    id: string;
    label: string;
    status: 'pending' | 'running' | 'ok' | 'error' | 'skipped';
    durationMs: number;
    detail?: string;
    data?: any;
    error?: string;
}

export interface PipelineResult {
    success: boolean;
    steps: PipelineStep[];
    totalDurationMs: number;
    uuid?: string;
    sapDocEntry?: string;
    error?: string;
}

const STEP_ICONS: Record<string, string> = {
    config:    'fa-cog',
    order:     'fa-shopping-cart',
    pac_auth:  'fa-key',
    xml_build: 'fa-code',
    pac_stamp: 'fa-stamp',
    sap_sync:  'fa-database'
};

@Component({
    selector: 'app-cfdi-sandbox',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './cfdi-sandbox.component.html',
    styleUrl: './cfdi-sandbox.component.css'
})
export class CfdiSandboxComponent {
    private fns = inject(Functions);

    // ── Mode ──────────────────────────────────────────────────────────────────
    mode = signal<'synthetic' | 'real'>('synthetic');
    dryRunSap = signal(true);

    // ── Synthetic test form ───────────────────────────────────────────────────
    rfcReceptor    = 'XAXX010101000';
    nombreReceptor = 'PUBLICO EN GENERAL';
    zipReceptor    = '78328';
    regimenReceptor = '616';
    usoCfdi        = 'S01';
    descripcion    = 'Llanta Michelin 205/55R16 - Test Pipeline CFDI';
    monto          = 1500;

    // ── Real order form ───────────────────────────────────────────────────────
    orderId = '';

    // ── Run state ─────────────────────────────────────────────────────────────
    isRunning  = signal(false);
    result     = signal<PipelineResult | null>(null);
    runLog     = signal<string[]>([]);
    expandedStep = signal<string | null>(null);
    logCopied  = signal(false);
    runStartedAt = signal<Date | null>(null);

    // ── Computed ──────────────────────────────────────────────────────────────
    hasResult = computed(() => this.result() !== null);
    isSynthetic = computed(() => this.mode() === 'synthetic');

    stepIcon(id: string): string {
        return STEP_ICONS[id] || 'fa-circle';
    }

    stepColor(status: string): string {
        switch (status) {
            case 'ok':      return 'text-emerald-400';
            case 'error':   return 'text-red-400';
            case 'running': return 'text-yellow-400';
            case 'skipped': return 'text-slate-500';
            default:        return 'text-slate-600';
        }
    }

    stepBg(status: string): string {
        switch (status) {
            case 'ok':      return 'border-emerald-500/30 bg-emerald-500/5';
            case 'error':   return 'border-red-500/40 bg-red-500/8';
            case 'running': return 'border-yellow-500/40 bg-yellow-500/5 animate-pulse';
            default:        return 'border-slate-700/50 bg-slate-800/40';
        }
    }

    toggleExpand(id: string) {
        this.expandedStep.set(this.expandedStep() === id ? null : id);
    }

    async runPipeline() {
        this.isRunning.set(true);
        this.result.set(null);
        this.runLog.set([]);
        this.expandedStep.set(null);
        this.runStartedAt.set(new Date());

        const now = () => new Date().toISOString().replace('T', ' ').substring(0, 23);
        const log = (line: string) => this.runLog.update(l => [...l, line]);

        log(`[${ now() }] ══════════════════════════════════════════════════════`);
        log(`[${ now() }] CFDI PIPELINE SANDBOX — iniciando ejecución`);
        log(`[${ now() }] Modo: ${ this.mode() === 'synthetic' ? 'ORDEN SINTÉTICA' : 'ORDEN REAL: ' + this.orderId }`);
        log(`[${ now() }] SAP: ${ this.dryRunSap() ? 'DRY RUN (sin POST real)' : 'PRODUCCIÓN (crea documento real)' }`);
        log(`[${ now() }] ──────────────────────────────────────────────────────`);

        try {
            const fn = httpsCallable<any, PipelineResult>(this.fns, 'cfdiPipelineTest');

            const payload: any = {
                testMode:   this.mode() === 'synthetic',
                dryRunSap:  this.dryRunSap(),
            };

            if (this.mode() === 'synthetic') {
                payload.rfcReceptor    = this.rfcReceptor;
                payload.nombreReceptor = this.nombreReceptor;
                payload.zipReceptor    = this.zipReceptor;
                payload.regimenReceptor = this.regimenReceptor;
                payload.usoCfdi        = this.usoCfdi;
                payload.descripcion    = this.descripcion;
                payload.monto          = Number(this.monto);
            } else {
                payload.orderId = this.orderId.trim();
            }

            log(`[${ now() }] → Llamando Cloud Function cfdiPipelineTest...`);

            const res = await fn(payload);
            const data = res.data;

            this.result.set(data);

            // Build detailed log from steps
            for (const step of data.steps) {
                const icon = step.status === 'ok' ? '✓' : step.status === 'error' ? '✗' : '~';
                const ms   = step.durationMs ? `${step.durationMs}ms` : '';
                log(`[${ now() }]`);
                log(`[${ now() }] ── STEP ${step.step}: ${step.label} ──`);
                log(`[${ now() }] ${icon} STATUS: ${step.status.toUpperCase()} ${ms ? `(${ms})` : ''}`);
                if (step.detail) log(`[${ now() }]   ${step.detail}`);
                if (step.error)  log(`[${ now() }]   ERROR: ${step.error}`);
            }

            log(`[${ now() }]`);
            log(`[${ now() }] ══════════════════════════════════════════════════════`);
            if (data.success) {
                log(`[${ now() }] ✅ PIPELINE COMPLETO en ${data.totalDurationMs}ms`);
                if (data.uuid)       log(`[${ now() }]    UUID CFDI:     ${data.uuid}`);
                if (data.sapDocEntry) log(`[${ now() }]    SAP DocEntry:  ${data.sapDocEntry}`);
            } else {
                log(`[${ now() }] ✗ PIPELINE FALLÓ en ${data.totalDurationMs}ms`);
                if (data.error) log(`[${ now() }]   ${data.error}`);
            }
            log(`[${ now() }] ══════════════════════════════════════════════════════`);

        } catch (err: any) {
            const msg = err?.details || err?.message || String(err);
            log(`[${ now() }]`);
            log(`[${ now() }] ✗ ERROR LLAMANDO CLOUD FUNCTION: ${msg}`);
            log(`[${ now() }] ══════════════════════════════════════════════════════`);
            this.result.set({ success: false, steps: [], totalDurationMs: 0, error: msg });
        } finally {
            this.isRunning.set(false);
        }
    }

    copyLog() {
        const text = this.runLog().join('\n');
        navigator.clipboard.writeText(text).then(() => {
            this.logCopied.set(true);
            setTimeout(() => this.logCopied.set(false), 2500);
        });
    }

    copyJson(data: any) {
        navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    }

    reset() {
        this.result.set(null);
        this.runLog.set([]);
        this.expandedStep.set(null);
    }

    formatJson(data: any): string {
        try { return JSON.stringify(data, null, 2); } catch { return String(data); }
    }
}
