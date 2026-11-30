import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { ActivatedRoute, Params, RouterModule } from '@angular/router';
import { HelpGlossaryService, GlossaryTerm } from '../../services/help-glossary.service';
import { combineLatest, Observable, startWith, map } from 'rxjs';
import { KatexFormulaComponent } from '../../../../shared/components/katex-formula/katex-formula.component';
import { VisualWorkflowComponent } from '../visual-workflow/visual-workflow.component';
import { FormulaSimulatorComponent } from '../formula-simulator/formula-simulator.component';
import { HelpHeaderComponent } from '../help-header/help-header.component';

@Component({
    selector: 'app-help-glossary',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, KatexFormulaComponent, VisualWorkflowComponent, FormulaSimulatorComponent, HelpHeaderComponent],
    template: `
        <div class="page-container">
            <app-help-header></app-help-header>

            <div class="glossary-content">
                <!-- Header & Navigation -->
                <div class="top-nav-bar">
                    <a routerLink="/help" class="back-link">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        <span>Volver al Centro de Ayuda</span>
                    </a>
                </div>

                <div class="glossary-hero">
                    <div class="hero-badge">DICCIONARIO OPERATIVO & FINANCIERO</div>
                    <h1>Glosario de <span class="highlight">Términos y Fórmulas</span></h1>
                    <p class="hero-subtitle">Conceptos clave de negocio, fórmulas matemáticas de inventario (KaTeX), normativas aduanales y fiscalidad SAT.</p>
                </div>

                <!-- Toolbar / Filters -->
                <div class="toolbar">
                    <div class="category-filter">
                        <button 
                            *ngFor="let cat of categories" 
                            [class.active]="selectedCategory.value === cat"
                            (click)="selectedCategory.setValue(cat)"
                            class="filter-pill"
                        >
                            {{ cat }}
                        </button>
                    </div>

                    <div class="filter-count">
                        Mostrando <strong>{{ (filteredTerms | async)?.length || 0 }}</strong> términos
                    </div>
                </div>

                <!-- Glossary Grid -->
                <div class="term-grid">
                    <div *ngFor="let term of filteredTerms | async" class="term-card">
                        <div class="card-content-wrapper">
                            <div class="term-header">
                                <div class="term-title-row">
                                    <h2>{{ term.term }}</h2>
                                    <span class="category-badge" [ngClass]="getBadgeClass(term.category)">
                                        {{ term.category }}
                                    </span>
                                </div>
                                <p class="definition">{{ term.definition }}</p>
                            </div>
                            
                            <!-- Mathematical Formula -->
                            <div *ngIf="term.formula" class="formula-section">
                                <div class="formula-container">
                                    <div class="formula-box">
                                        <app-katex-formula [formula]="term.formula"></app-katex-formula>
                                    </div>
                                    <!-- Variables Breakdown -->
                                    <div *ngIf="term.formulaExplanation" class="formula-explanation">
                                        <div class="explanation-title">Donde:</div>
                                        <div class="variable-grid">
                                            <div *ngFor="let item of term.formulaExplanation | keyvalue" class="variable-row">
                                                <span class="var-key">{{ item.key }}</span>
                                                <span class="var-arrow">→</span>
                                                <span class="var-desc">{{ item.value }}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Actions Area (Bottom of card) -->
                        <div class="card-actions-wrapper">
                            <div class="card-actions" *ngIf="term.visual || term.simulationConfig">
                                <!-- Visual Workflow Trigger -->
                                <button *ngIf="term.visual" (click)="openVisualModal(term)" class="btn-action btn-visual">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="icon">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                                    </svg>
                                    Modelo Visual
                                </button>

                                <!-- Simulation Trigger -->
                                <button *ngIf="term.simulationConfig" (click)="openSimulatorModal(term)" class="btn-action btn-simulate">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="icon">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                                    </svg>
                                    Simulador
                                </button>
                            </div>

                            <!-- Footer -->
                            <div class="card-footer" *ngIf="term.tags?.length">
                                <div class="tags">
                                    <span *ngFor="let tag of term.tags" class="tag">#{{ tag }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Empty State -->
                <div *ngIf="(filteredTerms | async)?.length === 0" class="empty-state">
                    <div class="empty-icon">🌪️</div>
                    <h3>No se encontraron términos</h3>
                    <p>Intenta ajustar el filtro de categoría o buscar con otra palabra clave.</p>
                    <button (click)="resetFilters()" class="btn-reset">Restablecer Filtros</button>
                </div>
            </div>
        </div>

        <!-- Visual Model Modal -->
        <div *ngIf="activeVisualTerm" class="modal-backdrop" (click)="closeVisualModal()">
            <div class="modal-content" (click)="$event.stopPropagation()">
                <button class="btn-close" (click)="closeVisualModal()" title="Cerrar modal">×</button>
                <div class="modal-header">
                    <h3>{{ activeVisualTerm.term }}</h3>
                    <span class="modal-subtitle">Diagrama Visual de Proceso</span>
                </div>
                <div class="modal-visual-frame">
                    <app-visual-workflow [definition]="activeVisualTerm.visual || ''"></app-visual-workflow>
                </div>
            </div>
        </div>

        <!-- Simulator Modal -->
        <div *ngIf="activeSimulatorTerm" class="modal-backdrop" (click)="closeSimulatorModal()">
            <div class="modal-content simulator-modal" (click)="$event.stopPropagation()">
                <button class="btn-close" (click)="closeSimulatorModal()" title="Cerrar modal">×</button>
                <div class="modal-header">
                    <h3>{{ activeSimulatorTerm.term }}</h3>
                    <span class="modal-subtitle">Simulador de Fórmulas Interactivo</span>
                </div>
                 <div *ngIf="activeSimulatorTerm.formula" class="modal-formula-preview">
                    <app-katex-formula [formula]="activeSimulatorTerm.formula"></app-katex-formula>
                </div>
                
                <div class="modal-simulator-frame">
                    <app-formula-simulator [config]="activeSimulatorTerm.simulationConfig"></app-formula-simulator>
                </div>
            </div>
        </div>
    `,
    styles: [`
        :host {
            display: block;
            min-height: 100vh;
            background-color: #0b1120;
            background-image: radial-gradient(circle at 50% 0%, rgba(30, 58, 138, 0.2) 0%, rgba(11, 17, 32, 1) 75%);
            color: #f8fafc;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .page-container {
            width: 100%;
        }

        .glossary-content {
            max-width: 1400px;
            margin: 0 auto;
            padding: 2rem 1.5rem 5rem 1.5rem;
        }

        .top-nav-bar {
            margin-bottom: 1.5rem;
        }

        .back-link {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            color: #38bdf8;
            text-decoration: none;
            font-size: 0.85rem;
            font-weight: 600;
            padding: 0.4rem 0.8rem;
            border-radius: 8px;
            background: rgba(56, 189, 248, 0.08);
            border: 1px solid rgba(56, 189, 248, 0.2);
            transition: all 0.2s;
        }

        .back-link:hover {
            background: rgba(56, 189, 248, 0.15);
            color: #7dd3fc;
            transform: translateX(-2px);
        }

        .glossary-hero {
            text-align: center;
            margin-bottom: 2.5rem;
        }

        .hero-badge {
            display: inline-block;
            font-size: 0.72rem;
            font-weight: 700;
            color: #38bdf8;
            letter-spacing: 0.08em;
            background: rgba(56, 189, 248, 0.1);
            border: 1px solid rgba(56, 189, 248, 0.25);
            padding: 0.25rem 0.75rem;
            border-radius: 999px;
            margin-bottom: 0.75rem;
        }

        .glossary-hero h1 {
            font-size: 2.5rem;
            font-weight: 800;
            color: #f8fafc;
            margin: 0 0 0.5rem 0;
            letter-spacing: -0.02em;
        }

        .highlight {
            background: linear-gradient(135deg, #38bdf8 0%, #818cf8 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }

        .hero-subtitle {
            font-size: 1.05rem;
            color: #94a3b8;
            max-width: 680px;
            margin: 0 auto;
            line-height: 1.5;
        }

        /* Toolbar */
        .toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 1.5rem;
            margin-bottom: 2rem;
            padding-bottom: 1.25rem;
            border-bottom: 1px solid rgba(148, 163, 184, 0.12);
        }

        .category-filter {
            display: flex;
            gap: 0.5rem;
            flex-wrap: wrap;
        }

        .filter-pill {
            background: rgba(30, 41, 59, 0.6);
            border: 1px solid rgba(148, 163, 184, 0.18);
            color: #94a3b8;
            padding: 0.4rem 0.9rem;
            border-radius: 999px;
            cursor: pointer;
            font-weight: 600;
            font-size: 0.82rem;
            transition: all 0.2s;
        }

        .filter-pill:hover {
            color: #f8fafc;
            border-color: rgba(148, 163, 184, 0.35);
        }

        .filter-pill.active {
            background: #2563eb;
            border-color: #3b82f6;
            color: #fff;
            box-shadow: 0 0 12px rgba(37, 99, 235, 0.4);
        }

        .filter-count {
            font-size: 0.82rem;
            color: #64748b;
        }

        .filter-count strong {
            color: #38bdf8;
        }

        /* Term Grid */
        .term-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
            gap: 1.5rem;
        }

        .term-card {
            background: rgba(15, 23, 42, 0.7);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 16px;
            padding: 1.5rem;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
            backdrop-filter: blur(12px);
        }

        .term-card:hover {
            transform: translateY(-3px);
            border-color: rgba(56, 189, 248, 0.35);
            background: rgba(30, 41, 59, 0.75);
            box-shadow: 0 16px 32px -8px rgba(0, 0, 0, 0.55);
        }

        .term-title-row {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 0.75rem;
            margin-bottom: 0.75rem;
        }

        .term-title-row h2 {
            font-size: 1.15rem;
            font-weight: 700;
            color: #f1f5f9;
            margin: 0;
            line-height: 1.35;
        }

        .category-badge {
            font-size: 0.68rem;
            font-weight: 700;
            padding: 0.2rem 0.55rem;
            border-radius: 6px;
            white-space: nowrap;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .badge-metric {
            background: rgba(56, 189, 248, 0.15);
            color: #38bdf8;
            border: 1px solid rgba(56, 189, 248, 0.3);
        }

        .badge-process {
            background: rgba(16, 185, 129, 0.15);
            color: #34d399;
            border: 1px solid rgba(16, 185, 129, 0.3);
        }

        .badge-customs {
            background: rgba(245, 158, 11, 0.15);
            color: #fbbf24;
            border: 1px solid rgba(245, 158, 11, 0.3);
        }

        .badge-inventory {
            background: rgba(168, 85, 247, 0.15);
            color: #c084fc;
            border: 1px solid rgba(168, 85, 247, 0.3);
        }

        .badge-strategy {
            background: rgba(244, 63, 94, 0.15);
            color: #fb7185;
            border: 1px solid rgba(244, 63, 94, 0.3);
        }

        .definition {
            font-size: 0.88rem;
            color: #94a3b8;
            line-height: 1.55;
            margin: 0 0 1rem 0;
        }

        /* Formula */
        .formula-section {
            background: rgba(15, 23, 42, 0.8);
            border: 1px solid rgba(148, 163, 184, 0.15);
            border-radius: 10px;
            padding: 0.85rem;
            margin-bottom: 1rem;
        }

        .formula-box {
            text-align: center;
            overflow-x: auto;
            color: #f8fafc;
        }

        .formula-explanation {
            border-top: 1px solid rgba(148, 163, 184, 0.1);
            margin-top: 0.75rem;
            padding-top: 0.6rem;
            font-size: 0.75rem;
        }

        .explanation-title {
            color: #64748b;
            font-weight: 700;
            text-transform: uppercase;
            font-size: 0.68rem;
            letter-spacing: 0.05em;
            margin-bottom: 0.4rem;
        }

        .variable-grid {
            display: flex;
            flex-direction: column;
            gap: 0.3rem;
        }

        .variable-row {
            display: flex;
            align-items: center;
            gap: 0.4rem;
            line-height: 1.3;
        }

        .var-key {
            color: #38bdf8;
            font-weight: 600;
        }

        .var-arrow {
            color: #64748b;
        }

        .var-desc {
            color: #cbd5e1;
        }

        /* Card Actions */
        .card-actions-wrapper {
            margin-top: 1rem;
            border-top: 1px solid rgba(148, 163, 184, 0.08);
            padding-top: 0.85rem;
        }

        .card-actions {
            display: flex;
            gap: 0.5rem;
            margin-bottom: 0.75rem;
        }

        .btn-action {
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            padding: 0.35rem 0.75rem;
            border-radius: 8px;
            font-size: 0.78rem;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
            border: 1px solid transparent;
        }

        .btn-visual {
            background: rgba(56, 189, 248, 0.1);
            color: #38bdf8;
            border-color: rgba(56, 189, 248, 0.25);
        }

        .btn-visual:hover {
            background: rgba(56, 189, 248, 0.2);
            color: #7dd3fc;
        }

        .btn-simulate {
            background: rgba(245, 158, 11, 0.1);
            color: #fbbf24;
            border-color: rgba(245, 158, 11, 0.25);
        }

        .btn-simulate:hover {
            background: rgba(245, 158, 11, 0.2);
            color: #fde68a;
        }

        .btn-action .icon {
            width: 14px;
            height: 14px;
        }

        .tags {
            display: flex;
            flex-wrap: wrap;
            gap: 0.35rem;
        }

        .tag {
            font-size: 0.7rem;
            color: #64748b;
            background: rgba(255, 255, 255, 0.03);
            padding: 0.15rem 0.45rem;
            border-radius: 4px;
            border: 1px solid rgba(255, 255, 255, 0.05);
        }

        /* Empty State */
        .empty-state {
            text-align: center;
            padding: 4rem 1rem;
            background: rgba(15, 23, 42, 0.4);
            border: 1px dashed rgba(148, 163, 184, 0.2);
            border-radius: 16px;
        }

        .empty-icon {
            font-size: 2.5rem;
            margin-bottom: 1rem;
        }

        .empty-state h3 {
            font-size: 1.25rem;
            color: #f1f5f9;
            margin-bottom: 0.5rem;
        }

        .empty-state p {
            color: #94a3b8;
            margin-bottom: 1.5rem;
        }

        .btn-reset {
            background: #2563eb;
            color: #fff;
            border: none;
            padding: 0.6rem 1.25rem;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
        }

        /* Modals */
        .modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(11, 17, 32, 0.85);
            backdrop-filter: blur(12px);
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 1.5rem;
        }

        .modal-content {
            background: #0f172a;
            border: 1px solid rgba(148, 163, 184, 0.2);
            border-radius: 16px;
            width: 100%;
            max-width: 840px;
            max-height: 90vh;
            overflow-y: auto;
            position: relative;
            padding: 1.75rem;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
        }

        .btn-close {
            position: absolute;
            top: 1rem;
            right: 1rem;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #94a3b8;
            border-radius: 8px;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.25rem;
            cursor: pointer;
            transition: all 0.2s;
        }

        .btn-close:hover {
            color: #fff;
            background: rgba(255, 255, 255, 0.15);
        }

        .modal-header h3 {
            font-size: 1.4rem;
            font-weight: 700;
            color: #f8fafc;
            margin: 0 0 0.25rem 0;
        }

        .modal-subtitle {
            font-size: 0.82rem;
            color: #38bdf8;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .modal-visual-frame {
            margin-top: 1.5rem;
        }

        .modal-formula-preview {
            background: rgba(15, 23, 42, 0.7);
            border: 1px solid rgba(148, 163, 184, 0.15);
            border-radius: 10px;
            padding: 1rem;
            margin: 1.25rem 0;
            text-align: center;
        }
    `]
})
export class HelpGlossaryComponent {
    private glossaryService = inject(HelpGlossaryService);
    private route = inject(ActivatedRoute);

    selectedCategory = new FormControl('Todos');

    readonly categories = [
        'Todos',
        'Métricas & KPIs',
        'Procesos & Operación',
        'Aduana & Fiscal MX',
        'Inventario & Almacén',
        'Estrategia'
    ];

    activeVisualTerm: GlossaryTerm | null = null;
    activeSimulatorTerm: GlossaryTerm | null = null;

    filteredTerms: Observable<GlossaryTerm[]> = combineLatest([
        this.glossaryService.getTerms(),
        this.selectedCategory.valueChanges.pipe(startWith('Todos')),
        this.route.queryParams.pipe(startWith({}))
    ]).pipe(
        map(([terms, category, params]) => {
            let result = terms;

            if (params && (params as Params)['term']) {
                const termQuery = ((params as Params)['term'] as string).toLowerCase().trim();
                result = result.filter(t => 
                    t.term.toLowerCase().includes(termQuery) ||
                    (t.acronym && t.acronym.toLowerCase().includes(termQuery))
                );
            }

            if (category && category !== 'Todos') {
                result = result.filter(t => t.category === category);
            }

            return result.sort((a, b) => a.term.localeCompare(b.term));
        })
    );

    getBadgeClass(category: string): string {
        switch (category) {
            case 'Métricas & KPIs': return 'badge-metric';
            case 'Procesos & Operación': return 'badge-process';
            case 'Aduana & Fiscal MX': return 'badge-customs';
            case 'Inventario & Almacén': return 'badge-inventory';
            case 'Estrategia': return 'badge-strategy';
            default: return 'badge-metric';
        }
    }

    resetFilters() {
        this.selectedCategory.setValue('Todos');
    }

    openVisualModal(term: GlossaryTerm) {
        this.activeVisualTerm = term;
    }

    closeVisualModal() {
        this.activeVisualTerm = null;
    }

    openSimulatorModal(term: GlossaryTerm) {
        this.activeSimulatorTerm = term;
    }

    closeSimulatorModal() {
        this.activeSimulatorTerm = null;
    }
}
