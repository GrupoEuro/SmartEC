import { Component, inject, OnInit, Signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, NavigationEnd, RouterModule, ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { HelpSearchService } from '../../services/help-search.service';
import { HelpContentService } from '../../services/help-content.service';
import { debounceTime, distinctUntilChanged, switchMap, filter, map } from 'rxjs/operators';
import { Observable, of, firstValueFrom } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
    selector: 'app-help-header',
    standalone: true,
    imports: [CommonModule, RouterModule, ReactiveFormsModule],
    template: `
    <header class="help-header">
        <!-- Left: Home + Breadcrumbs -->
        <div class="header-left">
             <a routerLink="/help" class="glass-btn icon-btn home-btn" title="Inicio del Centro de Ayuda">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
             </a>

             <nav class="breadcrumbs">
                <ng-container *ngFor="let crumb of breadcrumbs(); let last = last">
                    <span class="crumb-separator">
                         <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                         </svg>
                    </span>
                    <a [routerLink]="crumb.url" class="crumb-link" [class.active]="last">
                        {{ crumb.label }}
                    </a>
                </ng-container>
            </nav>
        </div>

        <!-- Center: Search -->
        <div class="header-center">
             <div class="glass-input-wrapper">
                <span class="search-icon">
                   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                   </svg>
                </span>
                <input 
                  [formControl]="searchControl"
                  type="text" 
                  placeholder="Buscar en el manual, guías y glosario (ej. 'Fulfillment', 'DOT', 'Garantías')..." 
                  class="search-input"
                  (focus)="showResults = true"
                  (blur)="onBlur()"
                />
                <button *ngIf="searchControl.value" (click)="clearSearch()" class="clear-btn" title="Limpiar búsqueda">×</button>
            </div>

            <!-- Search Results Dropdown -->
            <div *ngIf="showResults && (searchResults$ | async) as results" class="search-dropdown" 
                 [class.has-results]="results.topics.length > 0 || results.terms.length > 0">
                 
                <div *ngIf="searchControl.value && results.topics.length === 0 && results.terms.length === 0" class="no-results">
                    No se encontraron coincidencias para "{{searchControl.value}}"
                </div>

                <!-- Terms -->
                <div *ngIf="results.terms.length > 0" class="result-section">
                    <h4>📚 Glosario y Fórmulas</h4>
                    <div class="result-list">
                        <div *ngFor="let term of results.terms.slice(0, 4)" class="result-item term" (click)="navigateTo('glossary', term)">
                            <span class="icon">📐</span>
                            <div class="info">
                                <span class="name">{{ term.term }}</span>
                                <span class="desc">{{ term.definition | slice:0:80 }}...</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Topics -->
                <div *ngIf="results.topics.length > 0" class="result-section">
                    <h4>📄 Manuales y Procedimientos</h4>
                    <div class="result-list">
                        <a *ngFor="let topic of results.topics.slice(0, 5)" [routerLink]="['/help/topic', topic.id]" class="result-item topic">
                            <span class="icon">📖</span>
                            <div class="info">
                                <span class="name">{{ topic.title }}</span>
                                <span class="desc">{{ topic.categoryLabel || topic.category }} • {{ topic.description | slice:0:65 }}...</span>
                            </div>
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <!-- Right: Actions & Portal Link -->
        <div class="header-right">
            <a routerLink="/portal" class="glass-btn portal-btn" title="Volver al Portal Principal">
                <span class="portal-text">Hub Central</span>
                <span class="portal-icon">⊞</span>
            </a>

            <!-- Language Indicator (100% Español Oficial) -->
            <div class="glass-btn lang-btn" title="Idioma Oficial: Español México">
                <div class="lang-content">
                    <span class="flag-icon">🇲🇽</span>
                    <span class="lang-code">ES</span>
                </div>
            </div>
        </div>
    </header>
  `,
    styles: [`
    :host {
        display: block;
        position: sticky;
        top: 0;
        z-index: 100;
        width: 100%;
        height: 76px;
        background: rgba(15, 23, 42, 0.85);
        backdrop-filter: blur(16px);
        border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }

    .help-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 100%;
        padding: 0 1.5rem;
        max-width: 1600px;
        margin: 0 auto;
        gap: 1.5rem;
    }

    /* Left */
    .header-left {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-width: 260px;
        overflow: hidden;
    }

    .glass-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        color: #94a3b8;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
        text-decoration: none;
    }

    .glass-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #f8fafc;
        border-color: rgba(255, 255, 255, 0.2);
    }

    .icon-btn {
        width: 38px;
        height: 38px;
        flex-shrink: 0;
    }

    .portal-btn {
        padding: 0.4rem 0.85rem;
        font-size: 0.8rem;
        font-weight: 600;
        gap: 0.4rem;
        color: #38bdf8;
        border-color: rgba(56, 189, 248, 0.25);
    }
    .portal-btn:hover {
        border-color: rgba(56, 189, 248, 0.6);
        background: rgba(56, 189, 248, 0.1);
    }

    .breadcrumbs {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        font-size: 0.85rem;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .crumb-separator {
        color: #475569;
        display: flex;
        align-items: center;
    }

    .crumb-link {
        color: #94a3b8;
        text-decoration: none;
        transition: color 0.2s;
        max-width: 180px;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .crumb-link:hover {
        color: #e2e8f0;
    }

    .crumb-link.active {
        color: #38bdf8;
        font-weight: 600;
        pointer-events: none;
    }

    /* Center: Search */
    .header-center {
        flex: 1;
        max-width: 640px;
        position: relative;
    }

    .glass-input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
        background: rgba(30, 41, 59, 0.6);
        border: 1px solid rgba(148, 163, 184, 0.18);
        border-radius: 999px;
        padding: 0.45rem 1rem;
        transition: all 0.2s;
    }

    .glass-input-wrapper:focus-within {
        border-color: #38bdf8;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
        background: rgba(30, 41, 59, 0.9);
    }

    .search-icon {
        color: #64748b;
        margin-right: 0.6rem;
        display: flex;
    }

    .search-input {
        background: transparent;
        border: none;
        color: #f8fafc;
        width: 100%;
        outline: none;
        font-size: 0.875rem;
    }

    .search-input::placeholder {
        color: #64748b;
    }

    .clear-btn {
        background: transparent;
        border: none;
        color: #64748b;
        font-size: 1.25rem;
        cursor: pointer;
        padding: 0 0.25rem;
        line-height: 1;
    }

    .clear-btn:hover {
        color: #cbd5e1;
    }

    /* Search Dropdown */
    .search-dropdown {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        right: 0;
        background: #0f172a;
        border: 1px solid #1e293b;
        border-radius: 12px;
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
        overflow: hidden;
        max-height: 480px;
        overflow-y: auto;
    }

    .no-results {
        padding: 1.25rem;
        text-align: center;
        color: #94a3b8;
        font-size: 0.875rem;
    }

    .result-section {
        padding: 0.5rem 0;
        border-bottom: 1px solid #1e293b;
    }

    .result-section:last-child {
        border-bottom: none;
    }

    .result-section h4 {
        margin: 0;
        padding: 0.4rem 1rem;
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #38bdf8;
        font-weight: 700;
    }

    .result-list {
        display: flex;
        flex-direction: column;
    }

    .result-item {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.6rem 1rem;
        text-decoration: none;
        cursor: pointer;
        transition: background 0.15s;
    }

    .result-item:hover {
        background: rgba(255, 255, 255, 0.05);
    }

    .result-item .icon {
        font-size: 1.1rem;
    }

    .result-item .info {
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }

    .result-item .name {
        color: #f1f5f9;
        font-weight: 600;
        font-size: 0.875rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .result-item .desc {
        color: #64748b;
        font-size: 0.75rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* Right */
    .header-right {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .lang-btn {
        padding: 0.4rem 0.65rem;
    }

    .lang-content {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        font-weight: 600;
        font-size: 0.8rem;
    }

    @media (max-width: 840px) {
        .breadcrumbs {
            display: none;
        }
        .header-left {
            min-width: auto;
        }
        .portal-text {
            display: none;
        }
    }
  `]
})
export class HelpHeaderComponent implements OnInit {
    private searchService = inject(HelpSearchService);
    private helpContentService = inject(HelpContentService);
    private translate = inject(TranslateService);
    private router = inject(Router);

    searchControl = new FormControl('');
    showResults = false;

    searchResults$ = this.searchControl.valueChanges.pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap(term => {
            if (!term || term.length < 2) return of({ topics: [], terms: [] });
            return this.searchService.search(term);
        })
    );

    // Initial breadcrumb immediately in Spanish
    breadcrumbs = toSignal(
        this.router.events.pipe(
            filter(event => event instanceof NavigationEnd),
            switchMap(() => this.buildBreadcrumbs())
        ),
        { initialValue: [{ label: 'Centro de Ayuda', url: '/help' }] }
    );

    async ngOnInit() {
        // Enforce 100% Spanish across Help Center
        this.translate.use('es');
    }

    async buildBreadcrumbs(): Promise<{ label: string, url: string }[]> {
        const url = this.router.url;
        const crumbs = [{ label: 'Centro de Ayuda', url: '/help' }];

        if (url.includes('/help/glossary')) {
            crumbs.push({ label: 'Glosario y Fórmulas', url: '/help/glossary' });
        } else if (url.includes('/help/topic')) {
            const id = url.split('/').pop()?.split('?')[0] || '';
            if (id) {
                try {
                    const topic = await firstValueFrom(this.helpContentService.getTopicById(id));
                    if (topic) {
                        crumbs.push({ label: topic.categoryLabel || 'Procedimiento', url: '/help' });
                        crumbs.push({ label: topic.title, url: url });
                    } else {
                        crumbs.push({ label: 'Procedimiento Operativo', url: url });
                    }
                } catch {
                    crumbs.push({ label: 'Procedimiento Operativo', url: url });
                }
            }
        }
        return crumbs;
    }

    get currentLang(): string {
        return this.translate.currentLang || 'es';
    }

    toggleLang() {
        const newLang = this.currentLang === 'es' ? 'en' : 'es';
        this.translate.use(newLang);
    }

    clearSearch() {
        this.searchControl.setValue('');
        this.showResults = false;
    }

    onBlur() {
        setTimeout(() => { this.showResults = false; }, 250);
    }

    navigateTo(type: 'topic' | 'glossary', item: any) {
        if (type === 'glossary') {
            this.router.navigate(['/help/glossary'], { queryParams: { term: item.term } });
        }
    }
}
