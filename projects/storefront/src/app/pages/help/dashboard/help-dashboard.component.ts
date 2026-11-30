import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { HelpContentService, HelpTopic } from '../services/help-content.service';
import { Observable } from 'rxjs';
import { HelpHeaderComponent } from '../components/help-header/help-header.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-help-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, HelpHeaderComponent, FormsModule],
  template: `
    <div class="help-page-container">
      <app-help-header></app-help-header>
      
      <!-- Hero Section -->
      <section class="help-hero">
         <div class="hero-content">
            <div class="hero-badge">
               <span class="badge-dot"></span>
               <span>DOCUMENTACIÓN Y OPERACIÓN OFICIAL • GRUPO EURO 2026</span>
            </div>
            <h1>Centro de Ayuda y <span class="highlight">Operaciones</span></h1>
            <p class="hero-description">
               Manual Maestro de Operación, guías paso a paso, glosario técnico y normativas de plataforma para todo el equipo de Importadora Euro.
            </p>
         </div>

         <!-- Quick Action Tool Cards -->
         <div class="quick-tools-grid">
            <a routerLink="/help/topic/guia-operacion-diaria" class="tool-card day-card">
                <div class="icon-box">⚡</div>
                <div class="tool-info">
                    <h3>Guía del Día a Día</h3>
                    <p>Checklist de turno: arranque, picking, empaque y cierre</p>
                </div>
                <span class="tool-arrow">→</span>
            </a>

            <a routerLink="/help/topic/manual-maestro-indice" class="tool-card manual-card">
                <div class="icon-box">📖</div>
                <div class="tool-info">
                    <h3>Manual Maestro</h3>
                    <p>Los 20 módulos operativos y administrativos oficiales</p>
                </div>
                <span class="tool-arrow">→</span>
            </a>

            <a routerLink="/help/glossary" class="tool-card glossary-card">
                <div class="icon-box">📐</div>
                <div class="tool-info">
                    <h3>Glosario y Fórmulas</h3>
                    <p>Métricas GMROI, rotación, DOT, FIFO y pedimentos</p>
                </div>
                <span class="tool-arrow">→</span>
            </a>

            <a routerLink="/help/topic/fulfillment-process" class="tool-card logistics-card">
                <div class="icon-box">📦</div>
                <div class="tool-info">
                    <h3>Surtido y Despacho</h3>
                    <p>Picking con escáner, empaque y guías Skydropx</p>
                </div>
                <span class="tool-arrow">→</span>
            </a>

            <a routerLink="/help/topic/modulo-14-garantias-rma" class="tool-card rma-card">
                <div class="icon-box">🛡️</div>
                <div class="tool-info">
                    <h3>Garantías y RMA</h3>
                    <p>Protocolo de inspección de llantas, dictamen técnico y cambios</p>
                </div>
                <span class="tool-arrow">→</span>
            </a>
         </div>
      </section>

      <!-- Main Content Area -->
      <main class="topics-container">
        
        <!-- Filter Bar -->
        <div class="filter-bar">
          <div class="category-filters">
            <button 
              *ngFor="let cat of categories" 
              (click)="selectedCategory.set(cat.id)"
              [class.active]="selectedCategory() === cat.id"
              class="filter-chip"
            >
              <span class="chip-label">{{ cat.label }}</span>
              <span class="chip-count">{{ getCategoryCount(cat.id) }}</span>
            </button>
          </div>

          <div class="search-filter-box">
             <input 
               type="text" 
               [ngModel]="filterText()" 
               (ngModelChange)="filterText.set($event)"
               placeholder="Filtrar temas por palabra clave..."
               class="filter-input"
             />
             <span *ngIf="filterText()" (click)="filterText.set('')" class="clear-icon">×</span>
          </div>
        </div>

        <!-- Topics Grid -->
        <div class="topic-grid">
          <a *ngFor="let topic of filteredTopics()" 
             [routerLink]="['/help/topic', topic.id]"
             class="topic-card">
             
             <div class="card-header">
                <span class="module-badge">{{ topic.moduleNumber || topic.categoryLabel }}</span>
                <span *ngIf="topic.estimatedReadTime" class="read-time">{{ topic.estimatedReadTime }}</span>
             </div>

             <div class="card-body">
                <div class="card-icon-title">
                   <div class="card-icon">
                      <!-- SVG Icons -->
                      <ng-container [ngSwitch]="topic.icon">
                        <svg *ngSwitchCase="'box'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        <svg *ngSwitchCase="'clipboard'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        <svg *ngSwitchCase="'truck'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                        </svg>
                        <svg *ngSwitchCase="'file-text'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <svg *ngSwitchCase="'shopping-bag'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                        </svg>
                        <svg *ngSwitchCase="'shield'" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                        <svg *ngSwitchDefault xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                      </ng-container>
                   </div>
                   <h3>{{ topic.title }}</h3>
                </div>

                <p class="description">{{ topic.description }}</p>

                <!-- Tags -->
                <div *ngIf="topic.tags?.length" class="topic-tags">
                   <span *ngFor="let tag of topic.tags.slice(0, 3)" class="tag">#{{ tag }}</span>
                </div>
             </div>

             <div class="card-footer">
               <span class="action-text">Consultar procedimiento</span>
               <span class="action-arrow">→</span>
             </div>
          </a>
        </div>

        <!-- Empty State -->
        <div *ngIf="filteredTopics().length === 0" class="empty-state">
           <div class="empty-icon">🔍</div>
           <h3>No se encontraron temas con esos criterios</h3>
           <p>Intenta cambiar de categoría o buscar con términos más generales.</p>
           <button (click)="resetFilters()" class="btn-reset">Mostrar todos los temas</button>
        </div>

      </main>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      background-color: #0b1120;
      background-image: radial-gradient(circle at 50% 0%, rgba(30, 58, 138, 0.25) 0%, rgba(11, 17, 32, 1) 70%);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      color: #e2e8f0;
    }

    .help-page-container {
      width: 100%;
    }

    /* Hero Section */
    .help-hero {
      padding: 3.5rem 1.5rem 2.5rem 1.5rem;
      text-align: center;
      max-width: 1400px;
      margin: 0 auto;
    }

    .hero-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(56, 189, 248, 0.3);
      padding: 0.35rem 0.9rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 0.06em;
      margin-bottom: 1.25rem;
      backdrop-filter: blur(8px);
    }

    .badge-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background-color: #38bdf8;
      box-shadow: 0 0 10px #38bdf8;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.2); }
    }

    .hero-content h1 {
      font-size: 2.75rem;
      font-weight: 800;
      color: #f8fafc;
      margin: 0 0 0.75rem 0;
      letter-spacing: -0.025em;
      line-height: 1.2;
    }

    .highlight {
      background: linear-gradient(135deg, #38bdf8 0%, #818cf8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .hero-description {
      font-size: 1.1rem;
      color: #94a3b8;
      max-width: 760px;
      margin: 0 auto 2.5rem auto;
      line-height: 1.6;
    }

    /* Quick Tools Grid */
    .quick-tools-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1rem;
      margin-top: 1rem;
      text-align: left;
    }

    .tool-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1.1rem 1.25rem;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px;
      text-decoration: none;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      backdrop-filter: blur(12px);
    }

    .tool-card:hover {
      transform: translateY(-3px);
      border-color: rgba(56, 189, 248, 0.4);
      background: rgba(30, 41, 59, 0.8);
      box-shadow: 0 12px 24px -6px rgba(0, 0, 0, 0.5);
    }

    .manual-card:hover { border-color: rgba(99, 102, 241, 0.6); }
    .glossary-card:hover { border-color: rgba(45, 212, 191, 0.6); }
    .logistics-card:hover { border-color: rgba(56, 189, 248, 0.6); }
    .rma-card:hover { border-color: rgba(16, 185, 129, 0.6); }

    .icon-box {
      font-size: 1.75rem;
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.04);
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.06);
      flex-shrink: 0;
    }

    .tool-info {
      flex: 1;
    }

    .tool-info h3 {
      font-size: 1rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 0 0 0.2rem 0;
    }

    .tool-info p {
      font-size: 0.8rem;
      color: #94a3b8;
      margin: 0;
      line-height: 1.35;
    }

    .tool-arrow {
      color: #64748b;
      font-size: 1.25rem;
      transition: transform 0.2s, color 0.2s;
    }

    .tool-card:hover .tool-arrow {
      color: #38bdf8;
      transform: translateX(4px);
    }

    /* Main Content Area */
    .topics-container {
      max-width: 1400px;
      margin: 0 auto;
      padding: 1.5rem 1.5rem 4rem 1.5rem;
    }

    /* Filter Bar */
    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 2rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.1);
    }

    .category-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .filter-chip {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(148, 163, 184, 0.15);
      color: #94a3b8;
      padding: 0.4rem 0.85rem;
      border-radius: 999px;
      cursor: pointer;
      font-size: 0.82rem;
      font-weight: 600;
      transition: all 0.2s;
    }

    .filter-chip:hover {
      color: #f1f5f9;
      background: rgba(30, 41, 59, 0.9);
      border-color: rgba(148, 163, 184, 0.3);
    }

    .filter-chip.active {
      background: #2563eb;
      border-color: #3b82f6;
      color: #ffffff;
      box-shadow: 0 0 12px rgba(37, 99, 235, 0.4);
    }

    .chip-count {
      background: rgba(0, 0, 0, 0.25);
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-family: monospace;
    }

    .filter-chip.active .chip-count {
      background: rgba(255, 255, 255, 0.25);
      color: #ffffff;
    }

    .search-filter-box {
      position: relative;
      min-width: 260px;
    }

    .filter-input {
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 8px;
      padding: 0.45rem 1.75rem 0.45rem 0.75rem;
      color: #f8fafc;
      font-size: 0.85rem;
      width: 100%;
      outline: none;
      transition: border-color 0.2s;
    }

    .filter-input:focus {
      border-color: #38bdf8;
    }

    .clear-icon {
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      color: #64748b;
      cursor: pointer;
      font-size: 1.1rem;
    }

    /* Topic Grid */
    .topic-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 1.5rem;
    }

    .topic-card {
      background: rgba(15, 23, 42, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      text-decoration: none;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      backdrop-filter: blur(12px);
      position: relative;
      overflow: hidden;
    }

    .topic-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: linear-gradient(90deg, #38bdf8, #6366f1);
      opacity: 0;
      transition: opacity 0.3s;
    }

    .topic-card:hover {
      transform: translateY(-4px);
      border-color: rgba(56, 189, 248, 0.35);
      background: rgba(30, 41, 59, 0.75);
      box-shadow: 0 16px 32px -8px rgba(0, 0, 0, 0.55);
    }

    .topic-card:hover::before {
      opacity: 1;
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .module-badge {
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      background: rgba(56, 189, 248, 0.12);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.25);
    }

    .read-time {
      font-size: 0.72rem;
      color: #64748b;
      font-weight: 500;
    }

    .card-body {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .card-icon-title {
      display: flex;
      align-items: flex-start;
      gap: 0.85rem;
      margin-bottom: 0.75rem;
    }

    .card-icon {
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.1);
      border-radius: 10px;
      padding: 0.45rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1px solid rgba(56, 189, 248, 0.2);
    }

    .card-icon-title h3 {
      font-size: 1.1rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 0;
      line-height: 1.35;
    }

    .description {
      font-size: 0.875rem;
      color: #94a3b8;
      line-height: 1.5;
      margin: 0 0 1rem 0;
      flex: 1;
    }

    .topic-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin-bottom: 1.25rem;
    }

    .tag {
      font-size: 0.7rem;
      color: #64748b;
      background: rgba(255, 255, 255, 0.03);
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 1px solid rgba(148, 163, 184, 0.08);
      padding-top: 0.85rem;
      color: #38bdf8;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .action-arrow {
      transition: transform 0.2s;
    }

    .topic-card:hover .action-arrow {
      transform: translateX(4px);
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

    @media (max-width: 768px) {
      .help-hero {
        padding: 2.5rem 1rem 1.5rem 1rem;
      }
      .hero-content h1 {
        font-size: 2rem;
      }
      .topic-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class HelpDashboardComponent {
  private helpService = inject(HelpContentService);

  // Filter signals
  selectedCategory = signal<string>('all');
  filterText = signal<string>('');

  allTopics: HelpTopic[] = [];

  readonly categories = [
    { id: 'all', label: 'Todos' },
    { id: 'operations', label: 'Operaciones & Logística' },
    { id: 'inventory', label: 'Inventario & Almacén' },
    { id: 'sales', label: 'Ventas & CRM' },
    { id: 'channels', label: 'Canales & Mercado Libre' },
    { id: 'payments', label: 'Pasarelas & Cobranza' },
    { id: 'admin', label: 'Administración & TI' },
    { id: 'support', label: 'Atención & Soporte' }
  ];

  constructor() {
    this.helpService.getTopics().subscribe(topics => {
      this.allTopics = topics;
    });
  }

  filteredTopics = computed(() => {
    let list = this.allTopics;
    const cat = this.selectedCategory();
    const query = this.normalize(this.filterText());

    if (cat !== 'all') {
      list = list.filter(t => t.category === cat);
    }

    if (query) {
      list = list.filter(t => 
        this.normalize(t.title).includes(query) ||
        this.normalize(t.description).includes(query) ||
        this.normalize(t.categoryLabel).includes(query) ||
        t.tags?.some(tag => this.normalize(tag).includes(query))
      );
    }

    return list;
  });

  getCategoryCount(categoryId: string): number {
    if (categoryId === 'all') return this.allTopics.length;
    return this.allTopics.filter(t => t.category === categoryId).length;
  }

  resetFilters() {
    this.selectedCategory.set('all');
    this.filterText.set('');
  }

  private normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }
}
