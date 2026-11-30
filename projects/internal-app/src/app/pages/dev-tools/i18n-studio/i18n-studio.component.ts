import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

interface TranslationKey {
    key: string;
    en: string;
    es: string;
    status: 'ok' | 'missing-en' | 'missing-es';
}

@Component({
    selector: 'app-i18n-studio',
    standalone: true,
    imports: [CommonModule, FormsModule, AppIconComponent],
    template: `
    <div class="studio-container">
      <div class="header">
        <h1 class="page-title">I18n Studio</h1>
        <p class="page-subtitle">Localization management, search, and missing key detector (EN / ES).</p>
      </div>

      <div class="stats-row glass-panel" *ngIf="comparison()">
        <div class="stat-badge" [class.success]="comparison()!.missingEs === 0" (click)="statusFilter.set('missing-es')" style="cursor:pointer">
            <span class="label">Missing ES</span>
            <span class="val">{{ comparison()!.missingEs }}</span>
        </div>
        <div class="stat-badge" [class.success]="comparison()!.missingEn === 0" (click)="statusFilter.set('missing-en')" style="cursor:pointer">
            <span class="label">Missing EN</span>
            <span class="val">{{ comparison()!.missingEn }}</span>
        </div>
        <div class="stat-badge neutral" (click)="statusFilter.set('all')" style="cursor:pointer">
            <span class="label">Total Keys</span>
            <span class="val">{{ comparison()!.total }}</span>
        </div>

        <div style="display:flex; gap:0.5rem; align-items:center; margin-left:auto; flex-wrap:wrap">
            <input type="text"
                   placeholder="Search key or text (e.g. MARKETING)..."
                   [ngModel]="filter()"
                   (ngModelChange)="filter.set($event)"
                   style="background:#0f172a; border:1px solid #334155; color:#fff; padding:0.45rem 0.75rem; border-radius:0.5rem; font-size:0.82rem; min-width:240px;" />
            <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)"
                    style="background:#0f172a; border:1px solid #334155; color:#cbd5e1; padding:0.45rem 0.65rem; border-radius:0.5rem; font-size:0.82rem;">
                <option value="all">All Keys</option>
                <option value="missing">Missing Only</option>
                <option value="missing-es">Missing ES</option>
                <option value="missing-en">Missing EN</option>
                <option value="ok">Complete Only</option>
            </select>
            <button (click)="load()" class="btn-refresh" title="Reload JSON files">
                <app-icon name="refresh" [size]="16"></app-icon>
            </button>
        </div>
      </div>

      <div class="table-container glass-panel">
        <table class="trans-table">
            <thead>
                <tr>
                    <th width="30%">Key ({{ filteredKeys().length }})</th>
                    <th width="35%">English (Source)</th>
                    <th width="35%">Spanish (Target)</th>
                </tr>
            </thead>
            <tbody>
                <tr *ngFor="let row of filteredKeys()" [class.warning]="row.status !== 'ok'">
                    <td class="key-col">
                        <code class="key-code">{{ row.key }}</code>
                        <app-icon *ngIf="row.status !== 'ok'" name="alert-triangle" [size]="14" class="alert-icon"></app-icon>
                    </td>
                    <td>
                        <span *ngIf="row.en" class="trans-text">{{ row.en }}</span>
                        <span *ngIf="!row.en" class="missing-badge">MISSING</span>
                    </td>
                    <td>
                        <span *ngIf="row.es" class="trans-text">{{ row.es }}</span>
                        <span *ngIf="!row.es" class="missing-badge">MISSING</span>
                    </td>
                </tr>
            </tbody>
        </table>
      </div>
    </div>
  `,
    styleUrls: ['./i18n-studio.component.css']
})
export class I18nStudioComponent implements OnInit {
    private http = inject(HttpClient);

    keys = signal<TranslationKey[]>([]);
    comparison = signal<{ missingEn: number, missingEs: number, total: number } | null>(null);
    filter = signal<string>('');
    statusFilter = signal<'all' | 'missing' | 'missing-es' | 'missing-en' | 'ok'>('all');

    filteredKeys = computed(() => {
        const q = this.filter().trim().toLowerCase();
        const st = this.statusFilter();
        return this.keys().filter(k => {
            if (st === 'missing' && k.status === 'ok') return false;
            if (st === 'missing-es' && k.status !== 'missing-es') return false;
            if (st === 'missing-en' && k.status !== 'missing-en') return false;
            if (st === 'ok' && k.status !== 'ok') return false;
            if (!q) return true;
            return (
                k.key.toLowerCase().includes(q) ||
                (k.en && k.en.toLowerCase().includes(q)) ||
                (k.es && k.es.toLowerCase().includes(q))
            );
        });
    });

    ngOnInit() {
        this.load();
    }

    load() {
        forkJoin({
            en: this.http.get<any>('/assets/i18n/en.json'),
            es: this.http.get<any>('/assets/i18n/es.json')
        }).subscribe({
            next: (res) => {
                this.analyze(res.en, res.es);
            },
            error: (err) => console.error('Failed to load translations', err)
        });
    }

    private analyze(en: any, es: any) {
        const allKeys = new Set([...this.flattenKeys(en), ...this.flattenKeys(es)]);
        const result: TranslationKey[] = [];
        let missingEn = 0;
        let missingEs = 0;

        const flatEn = this.flatten(en);
        const flatEs = this.flatten(es);

        allKeys.forEach(key => {
            const valEn = flatEn[key];
            const valEs = flatEs[key];
            let status: 'ok' | 'missing-en' | 'missing-es' = 'ok';

            if (!valEn) { status = 'missing-en'; missingEn++; }
            else if (!valEs) { status = 'missing-es'; missingEs++; }

            result.push({ key, en: valEn, es: valEs, status });
        });

        // Sort: Missing first
        result.sort((a, b) => {
            if (a.status !== 'ok' && b.status === 'ok') return -1;
            if (a.status === 'ok' && b.status !== 'ok') return 1;
            return a.key.localeCompare(b.key);
        });

        this.keys.set(result);
        this.comparison.set({ missingEn, missingEs, total: allKeys.size });
    }

    private flattenKeys(obj: any, prefix = ''): string[] {
        return Object.keys(this.flatten(obj));
    }

    private flatten(obj: any, prefix = ''): Record<string, string> {
        let result: Record<string, string> = {};
        for (const key in obj) {
            const newKey = prefix ? `${prefix}.${key}` : key;
            if (typeof obj[key] === 'object' && obj[key] !== null) {
                Object.assign(result, this.flatten(obj[key], newKey));
            } else {
                result[newKey] = String(obj[key]);
            }
        }
        return result;
    }
}
