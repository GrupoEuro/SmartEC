import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { HelpContentService, HelpTopic } from '../services/help-content.service';
import { HelpHeaderComponent } from '../components/help-header/help-header.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-help-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, HelpHeaderComponent, FormsModule],
  template: `
    <div class="help-page-container">
      <app-help-header></app-help-header>
      
      <!-- ============================================================== -->
      <!-- EXECUTIVE CORPORATE HERO BANNER: GRUPO EURO · IMPORTADORA EURO · EUROLLANTAS -->
      <!-- ============================================================== -->
      <section class="corporate-hero-banner">
        <!-- Cinematic Background Backdrop -->
        <div class="banner-backdrop">
          <img 
            src="assets/images/help/grupo_euro_hero_banner.jpg" 
            alt="Grupo Euro, Importadora Euro y Eurollantas - Hub Operativo 2026" 
            class="banner-bg-img"
          />
          <div class="banner-overlay-dark"></div>
          <div class="banner-overlay-radial"></div>
          <div class="banner-grid-lines"></div>
        </div>

        <div class="banner-container">
          <!-- Corporate Triad Brand Bar -->
          <div class="corporate-triad-bar">
            <div class="brand-item">
              <span class="brand-pill-badge euro-holding">GRUPO EURO</span>
              <span class="brand-desc">Consorcio Matriz</span>
            </div>
            <span class="brand-separator">/</span>
            <div class="brand-item active-brand">
              <span class="brand-pill-badge euro-import">IMPORTADORA EURO</span>
              <span class="brand-desc">Importación y Distribución Oficial</span>
            </div>
            <span class="brand-separator">/</span>
            <div class="brand-item">
              <span class="brand-pill-badge eurollantas">EUROLLANTAS</span>
              <span class="brand-desc">E-commerce & Canales Digitales</span>
            </div>
          </div>

          <!-- Main Hero Headline & Subtitle -->
          <div class="hero-center-content">
            <div class="system-status-chip">
              <span class="pulse-beacon"></span>
              <span class="chip-title">SISTEMA OPERATIVO CENTRAL • NORMATIVA 2026</span>
            </div>

            <h1 class="hero-headline">
              Portal Maestro de Operaciones y <span class="text-gradient-cyan">Procedimientos</span>
            </h1>

            <p class="hero-tagline">
              Centro unificado de manuales, estándares de despacho multicanal, catálogo técnico de llantas y administración para todo el personal operativo de <strong>Grupo Euro</strong> e <strong>Importadora Euro</strong>.
            </p>

            <!-- Operational Status Pills -->
            <div class="ecosystem-status-strip">
              <div class="status-indicator">
                <span class="status-dot green"></span>
                <span class="status-txt">Canales Activos: <strong>Mercado Libre · Amazon · Tienda Web</strong></span>
              </div>
              <div class="status-indicator">
                <span class="status-dot cyan"></span>
                <span class="status-txt">Almacén Central: <strong>San Luis Potosí (SLA 48h)</strong></span>
              </div>
              <div class="status-indicator">
                <span class="status-dot amber"></span>
                <span class="status-txt">Marcas Oficiales: <strong>Michelin · Praxis · Alianza Euro</strong></span>
              </div>
            </div>
          </div>

          <!-- Quick Access Cockpit: Balanced 3x2 Grid (Strictly 6 Balanced Cards) -->
          <div class="cockpit-grid-wrapper">
            <div class="cockpit-header-row">
              <div class="cockpit-title-group">
                <span class="cockpit-badge">ACCESOS RÁPIDOS PRIORITARIOS</span>
                <h2 class="cockpit-title">Rutas de Consulta Rápida</h2>
              </div>
              <a routerLink="/help/glossary" class="glossary-direct-btn">
                <span class="btn-icon">📐</span>
                <span>Glosario Técnico y Fórmulas GMROI</span>
                <span class="btn-arrow">→</span>
              </a>
            </div>

            <div class="cockpit-grid">
              <!-- Card 1: Rutina Diaria -->
              <a routerLink="/help/topic/guia-operacion-diaria" class="cockpit-card card-cyan">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">OPERACIONES DIARIAS</span>
                  <span class="card-step-badge">Paso a paso</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">⚡</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Guía del Día a Día</h3>
                    <p>Checklist de turno: pedidos nocturnos, surtido en racks, empaque y corte 18:00 hrs.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Ver rutina operativa</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>

              <!-- Card 2: Surtido y Despacho -->
              <a routerLink="/help/topic/fulfillment-process" class="cockpit-card card-blue">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">ALMACÉN & DESPACHO</span>
                  <span class="card-step-badge">Fulfillment</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">📦</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Surtido y Empaque</h3>
                    <p>Picking físico en racks, embalaje de llantas, guías Skydropx y entrega a paqueterías.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Ver proceso de despacho</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>

              <!-- Card 3: Alta de Llantas y Catálogo -->
              <a routerLink="/help/topic/guia-alta-productos" class="cockpit-card card-amber">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">CATÁLOGO & PRODUCTOS</span>
                  <span class="card-step-badge">Publicación</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">🏷️</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Alta de Llantas y Kits</h3>
                    <p>Ficha técnica, medidas, precios, armado de combos y publicación en tienda online.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Ver guía de catálogo</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>

              <!-- Card 4: Gestión de Usuarios y Roles -->
              <a routerLink="/help/topic/guia-gestion-usuarios" class="cockpit-card card-purple">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">ADMINISTRACIÓN & TI</span>
                  <span class="card-step-badge">Seguridad</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">⚙️</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Usuarios y Accesos</h3>
                    <p>Altas de personal, restablecimiento express de contraseñas y asignación de roles.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Ver guía administrativa</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>

              <!-- Card 5: Manual Maestro Oficial -->
              <a routerLink="/help/topic/manual-maestro-indice" class="cockpit-card card-indigo">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">NORMATIVA MAESTRA</span>
                  <span class="card-step-badge">20 Módulos</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">📖</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Manual Maestro</h3>
                    <p>Compendio oficial normativo: 20 módulos operativos y administrativos autorizados.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Explorar 20 módulos</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>

              <!-- Card 6: Garantías y RMA -->
              <a routerLink="/help/topic/returns-rma" class="cockpit-card card-emerald">
                <div class="card-glow-bar"></div>
                <div class="card-top-meta">
                  <span class="card-pill">POSTVENTA & CALIDAD</span>
                  <span class="card-step-badge">Garantías</span>
                </div>
                <div class="card-main">
                  <div class="cockpit-icon-wrapper">
                    <span class="card-emoji">🛡️</span>
                  </div>
                  <div class="cockpit-text">
                    <h3>Garantías y RMA</h3>
                    <p>Inspección de llantas, verificación de código DOT, dictamen técnico y cambios físicos.</p>
                  </div>
                </div>
                <div class="card-bottom-action">
                  <span class="action-label">Ver protocolo de RMA</span>
                  <span class="action-arrow">→</span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- ============================================================== -->
      <!-- UNIFIED CONTROL TOOLBAR: SEARCH & CATEGORY FILTER RAILS -->
      <!-- ============================================================== -->
      <section class="topics-explorer-section">
        <div class="explorer-container">
          
          <div class="explorer-control-bar">
            <!-- Search Input Box with Realtime Count -->
            <div class="search-box-unified">
              <span class="search-magnifier">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input 
                type="text" 
                [ngModel]="filterText()" 
                (ngModelChange)="filterText.set($event)"
                placeholder="Buscar en manuales, procedimientos, guías y etiquetas (ej. 'rutina', 'picking', 'llantas')..."
                class="explorer-search-input"
              />
              <button 
                *ngIf="filterText()" 
                (click)="filterText.set('')" 
                class="clear-search-btn" 
                title="Limpiar búsqueda"
              >×</button>
            </div>

            <!-- Categories Horizontal Segmented Track -->
            <div class="categories-scroll-track">
              <button 
                *ngFor="let cat of categories" 
                (click)="selectedCategory.set(cat.id)"
                [class.active]="selectedCategory() === cat.id"
                class="category-pill-btn"
              >
                <span class="cat-icon">{{ cat.icon }}</span>
                <span class="cat-label">{{ cat.label }}</span>
                <span class="cat-badge-count">{{ getCategoryCount(cat.id) }}</span>
              </button>
            </div>

            <!-- Active Filter Status Indicator -->
            <div class="filter-results-status" *ngIf="selectedCategory() !== 'all' || filterText()">
              <span class="status-summary">
                Mostrando <strong>{{ filteredTopics().length }}</strong> tema{{ filteredTopics().length === 1 ? '' : 's' }} con filtro activo
              </span>
              <button (click)="resetFilters()" class="reset-link-btn">
                <span>✕ Restablecer todos los filtros</span>
              </button>
            </div>
          </div>

          <!-- ============================================================== -->
          <!-- TOPICS CARDS GRID -->
          <!-- ============================================================== -->
          <div class="topics-grid" *ngIf="filteredTopics().length > 0">
            <a 
              *ngFor="let topic of filteredTopics()" 
              [routerLink]="['/help/topic', topic.id]"
              class="topic-glass-card"
            >
              <div class="card-ambient-highlight"></div>
              
              <div class="topic-card-header">
                <span class="category-chip">{{ topic.moduleNumber || topic.categoryLabel }}</span>
                <span *ngIf="topic.estimatedReadTime" class="read-estimate">
                  ⏱️ {{ topic.estimatedReadTime }}
                </span>
              </div>

              <div class="topic-card-body">
                <div class="title-with-icon">
                  <div class="topic-icon-frame">
                    <ng-container [ngSwitch]="topic.icon">
                      <svg *ngSwitchCase="'box'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                      <svg *ngSwitchCase="'clipboard'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      <svg *ngSwitchCase="'truck'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                      </svg>
                      <svg *ngSwitchCase="'file-text'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <svg *ngSwitchCase="'shopping-bag'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                      </svg>
                      <svg *ngSwitchCase="'shield'" xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <svg *ngSwitchDefault xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                      </svg>
                    </ng-container>
                  </div>
                  <h3 class="topic-title">{{ topic.title }}</h3>
                </div>

                <p class="topic-desc">{{ topic.description }}</p>

                <div *ngIf="topic.tags?.length" class="topic-tags-row">
                  <span *ngFor="let tag of topic.tags.slice(0, 3)" class="topic-tag">#{{ tag }}</span>
                </div>
              </div>

              <div class="topic-card-footer">
                <span class="footer-action-text">Consultar procedimiento</span>
                <span class="footer-arrow">→</span>
              </div>
            </a>
          </div>

          <!-- Empty State -->
          <div *ngIf="filteredTopics().length === 0" class="empty-results-box">
            <div class="empty-icon-circle">🔍</div>
            <h3>No se encontraron temas con esos criterios</h3>
            <p>Intenta modificar la búsqueda o seleccionar otra categoría operativa.</p>
            <button (click)="resetFilters()" class="btn-restore-filters">
              Mostrar todos los {{ allTopics.length }} temas
            </button>
          </div>

        </div>
      </section>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      background-color: #070d17;
      background-image: 
        radial-gradient(ellipse 90% 60% at 50% -10%, rgba(30, 58, 138, 0.3) 0%, rgba(7, 13, 23, 1) 75%),
        linear-gradient(to bottom, transparent, #070d17);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      color: #e2e8f0;
    }

    .help-page-container {
      width: 100%;
      overflow-x: hidden;
    }

    /* ============================================================== */
    /* CORPORATE HERO BANNER */
    /* ============================================================== */
    .corporate-hero-banner {
      position: relative;
      padding: 2.5rem 1.5rem 3.5rem 1.5rem;
      border-bottom: 1px solid rgba(56, 189, 248, 0.15);
      overflow: hidden;
    }

    .banner-backdrop {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      overflow: hidden;
      z-index: 1;
      pointer-events: none;
    }

    .banner-bg-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 25%;
      filter: brightness(0.4) saturate(1.2) contrast(1.15);
      transform: scale(1.03);
    }

    .banner-overlay-dark {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg, 
        rgba(7, 13, 23, 0.72) 0%, 
        rgba(7, 13, 23, 0.88) 55%, 
        #070d17 100%
      );
    }

    .banner-overlay-radial {
      position: absolute;
      inset: 0;
      background: radial-gradient(
        circle at 50% 30%, 
        rgba(14, 165, 233, 0.18) 0%, 
        transparent 70%
      );
    }

    .banner-grid-lines {
      position: absolute;
      inset: 0;
      background-image: 
        linear-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.02) 1px, transparent 1px);
      background-size: 60px 60px;
      opacity: 0.7;
    }

    .banner-container {
      position: relative;
      z-index: 2;
      max-width: 1380px;
      margin: 0 auto;
    }

    /* Corporate Triad Bar */
    .corporate-triad-bar {
      display: inline-flex;
      align-items: center;
      gap: 0.85rem;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.25);
      padding: 0.5rem 1.25rem;
      border-radius: 999px;
      backdrop-filter: blur(16px);
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
      margin-bottom: 2rem;
    }

    .brand-item {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .brand-pill-badge {
      font-size: 0.75rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 0.25rem 0.65rem;
      border-radius: 6px;
      text-transform: uppercase;
    }

    .euro-holding {
      background: rgba(148, 163, 184, 0.15);
      color: #cbd5e1;
      border: 1px solid rgba(148, 163, 184, 0.25);
    }

    .euro-import {
      background: linear-gradient(135deg, rgba(2, 132, 199, 0.3) 0%, rgba(37, 99, 235, 0.3) 100%);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.5);
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.35);
    }

    .eurollantas {
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
      border: 1px solid rgba(245, 158, 11, 0.35);
    }

    .brand-desc {
      font-size: 0.73rem;
      color: #94a3b8;
      font-weight: 500;
    }

    .brand-separator {
      color: #475569;
      font-weight: 300;
    }

    /* Main Hero Headline */
    .hero-center-content {
      text-align: center;
      max-width: 980px;
      margin: 0 auto 3rem auto;
    }

    .system-status-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      background: rgba(30, 41, 59, 0.7);
      border: 1px solid rgba(56, 189, 248, 0.3);
      padding: 0.35rem 0.95rem;
      border-radius: 999px;
      margin-bottom: 1.25rem;
      backdrop-filter: blur(12px);
    }

    .pulse-beacon {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #38bdf8;
      box-shadow: 0 0 12px #38bdf8;
      animation: beaconGlow 2s infinite ease-in-out;
    }

    @keyframes beaconGlow {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(1.3); }
    }

    .chip-title {
      font-size: 0.72rem;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 0.08em;
    }

    .hero-headline {
      font-size: 3.1rem;
      font-weight: 900;
      color: #f8fafc;
      margin: 0 0 1rem 0;
      letter-spacing: -0.03em;
      line-height: 1.15;
    }

    .text-gradient-cyan {
      background: linear-gradient(135deg, #38bdf8 0%, #60a5fa 50%, #c084fc 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      text-shadow: 0 0 40px rgba(56, 189, 248, 0.2);
    }

    .hero-tagline {
      font-size: 1.12rem;
      color: #94a3b8;
      line-height: 1.65;
      margin: 0 auto 2rem auto;
      max-width: 840px;
    }

    .hero-tagline strong {
      color: #f1f5f9;
    }

    /* Ecosystem Status Strip */
    .ecosystem-status-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 1rem;
    }

    .status-indicator {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0.45rem 1rem;
      border-radius: 999px;
      font-size: 0.8rem;
      color: #94a3b8;
      backdrop-filter: blur(10px);
    }

    .status-indicator strong {
      color: #e2e8f0;
    }

    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .status-dot.green { background: #10b981; box-shadow: 0 0 8px #10b981; }
    .status-dot.cyan { background: #38bdf8; box-shadow: 0 0 8px #38bdf8; }
    .status-dot.amber { background: #f59e0b; box-shadow: 0 0 8px #f59e0b; }

    /* ============================================================== */
    /* COCKPIT GRID (BALANCED 3x2 - STRICTLY 6 CARDS) */
    /* ============================================================== */
    .cockpit-grid-wrapper {
      margin-top: 1rem;
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 24px;
      padding: 1.75rem 2rem 2.25rem 2rem;
      backdrop-filter: blur(20px);
      box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.6);
    }

    .cockpit-header-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      margin-bottom: 1.5rem;
      padding-bottom: 1rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .cockpit-badge {
      font-size: 0.68rem;
      font-weight: 800;
      color: #38bdf8;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      display: block;
      margin-bottom: 0.25rem;
    }

    .cockpit-title {
      font-size: 1.35rem;
      font-weight: 800;
      color: #f8fafc;
      margin: 0;
      letter-spacing: -0.01em;
    }

    .glossary-direct-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(56, 189, 248, 0.3);
      padding: 0.5rem 1rem;
      border-radius: 10px;
      color: #38bdf8;
      font-size: 0.82rem;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .glossary-direct-btn:hover {
      background: rgba(56, 189, 248, 0.15);
      border-color: #38bdf8;
      color: #ffffff;
      transform: translateY(-2px);
      box-shadow: 0 6px 16px rgba(56, 189, 248, 0.25);
    }

    .btn-arrow {
      transition: transform 0.2s ease;
    }

    .glossary-direct-btn:hover .btn-arrow {
      transform: translateX(4px);
    }

    /* 3 Columns Desktop, 2 Columns Tablet, 1 Column Mobile */
    .cockpit-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1.25rem;
    }

    .cockpit-card {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: rgba(15, 23, 42, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      padding: 1.35rem 1.4rem;
      text-decoration: none;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
      backdrop-filter: blur(14px);
    }

    .card-glow-bar {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      transition: opacity 0.3s ease;
      opacity: 0.6;
    }

    .card-cyan .card-glow-bar { background: linear-gradient(90deg, #38bdf8, #0284c7); }
    .card-blue .card-glow-bar { background: linear-gradient(90deg, #3b82f6, #1d4ed8); }
    .card-amber .card-glow-bar { background: linear-gradient(90deg, #f59e0b, #d97706); }
    .card-purple .card-glow-bar { background: linear-gradient(90deg, #a855f7, #7c3aed); }
    .card-indigo .card-glow-bar { background: linear-gradient(90deg, #6366f1, #4f46e5); }
    .card-emerald .card-glow-bar { background: linear-gradient(90deg, #10b981, #059669); }

    .cockpit-card:hover {
      transform: translateY(-4px);
      background: rgba(30, 41, 59, 0.85);
      box-shadow: 0 16px 32px -8px rgba(0, 0, 0, 0.6);
    }

    .card-cyan:hover { border-color: rgba(56, 189, 248, 0.6); }
    .card-blue:hover { border-color: rgba(59, 130, 246, 0.6); }
    .card-amber:hover { border-color: rgba(245, 158, 11, 0.6); }
    .card-purple:hover { border-color: rgba(168, 85, 247, 0.6); }
    .card-indigo:hover { border-color: rgba(99, 102, 241, 0.6); }
    .card-emerald:hover { border-color: rgba(16, 185, 129, 0.6); }

    .card-top-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }

    .card-pill {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #94a3b8;
    }

    .card-step-badge {
      font-size: 0.68rem;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0.15rem 0.5rem;
      border-radius: 6px;
      color: #64748b;
    }

    .card-main {
      display: flex;
      gap: 1rem;
      align-items: flex-start;
      margin-bottom: 1.25rem;
    }

    .cockpit-icon-wrapper {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 1.6rem;
      transition: transform 0.25s ease;
    }

    .cockpit-card:hover .cockpit-icon-wrapper {
      transform: scale(1.1);
    }

    .cockpit-text h3 {
      font-size: 1.05rem;
      font-weight: 700;
      color: #f8fafc;
      margin: 0 0 0.35rem 0;
      line-height: 1.3;
    }

    .cockpit-text p {
      font-size: 0.82rem;
      color: #94a3b8;
      line-height: 1.45;
      margin: 0;
    }

    .card-bottom-action {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      padding-top: 0.75rem;
      font-size: 0.78rem;
      font-weight: 600;
      color: #38bdf8;
    }

    .action-arrow {
      transition: transform 0.2s ease;
    }

    .cockpit-card:hover .action-arrow {
      transform: translateX(5px);
    }

    /* ============================================================== */
    /* EXPLORER & UNIFIED CONTROL TOOLBAR */
    /* ============================================================== */
    .topics-explorer-section {
      padding: 2.5rem 1.5rem 5rem 1.5rem;
      max-width: 1380px;
      margin: 0 auto;
    }

    .explorer-control-bar {
      background: rgba(15, 23, 42, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 20px;
      padding: 1.5rem;
      margin-bottom: 2.25rem;
      backdrop-filter: blur(20px);
      box-shadow: 0 16px 36px -10px rgba(0, 0, 0, 0.5);
    }

    /* Search Box */
    .search-box-unified {
      position: relative;
      width: 100%;
      margin-bottom: 1.25rem;
    }

    .search-magnifier {
      position: absolute;
      left: 1.1rem;
      top: 50%;
      transform: translateY(-50%);
      color: #64748b;
      display: flex;
      align-items: center;
      pointer-events: none;
    }

    .explorer-search-input {
      width: 100%;
      background: rgba(11, 17, 32, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 12px;
      padding: 0.85rem 3rem 0.85rem 3rem;
      font-size: 0.95rem;
      color: #f8fafc;
      outline: none;
      transition: all 0.2s ease;
      box-sizing: border-box;
    }

    .explorer-search-input:focus {
      border-color: #38bdf8;
      background: rgba(11, 17, 32, 0.95);
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
    }

    .explorer-search-input::placeholder {
      color: #64748b;
    }

    .clear-search-btn {
      position: absolute;
      right: 1.1rem;
      top: 50%;
      transform: translateY(-50%);
      background: rgba(255, 255, 255, 0.1);
      border: none;
      color: #94a3b8;
      border-radius: 50%;
      width: 22px;
      height: 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .clear-search-btn:hover {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
    }

    /* Category Filter Segmented Track */
    .categories-scroll-track {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      overflow-x: auto;
      padding-bottom: 0.35rem;
      scrollbar-width: thin;
      scrollbar-color: rgba(56, 189, 248, 0.2) transparent;
    }

    .categories-scroll-track::-webkit-scrollbar {
      height: 4px;
    }

    .categories-scroll-track::-webkit-scrollbar-thumb {
      background: rgba(56, 189, 248, 0.2);
      border-radius: 4px;
    }

    .category-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(148, 163, 184, 0.14);
      color: #94a3b8;
      padding: 0.5rem 0.95rem;
      border-radius: 999px;
      cursor: pointer;
      font-size: 0.82rem;
      font-weight: 600;
      white-space: nowrap;
      transition: all 0.2s ease;
      flex-shrink: 0;
    }

    .category-pill-btn:hover {
      background: rgba(30, 41, 59, 0.95);
      border-color: rgba(148, 163, 184, 0.35);
      color: #f1f5f9;
      transform: translateY(-1px);
    }

    .category-pill-btn.active {
      background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%);
      border-color: #38bdf8;
      color: #ffffff;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.45);
    }

    .cat-icon {
      font-size: 0.95rem;
    }

    .cat-badge-count {
      background: rgba(0, 0, 0, 0.3);
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-family: monospace;
      font-weight: 700;
    }

    .category-pill-btn.active .cat-badge-count {
      background: rgba(255, 255, 255, 0.25);
      color: #ffffff;
    }

    /* Active Filter Status */
    .filter-results-status {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 1rem;
      padding-top: 0.85rem;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 0.82rem;
    }

    .status-summary {
      color: #94a3b8;
    }

    .status-summary strong {
      color: #38bdf8;
    }

    .reset-link-btn {
      background: transparent;
      border: none;
      color: #f87171;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0.2rem 0.5rem;
      border-radius: 4px;
      transition: background 0.2s ease;
    }

    .reset-link-btn:hover {
      background: rgba(248, 113, 113, 0.1);
    }

    /* ============================================================== */
    /* TOPICS GRID */
    /* ============================================================== */
    .topics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 1.5rem;
    }

    .topic-glass-card {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 18px;
      padding: 1.6rem;
      text-decoration: none;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
      backdrop-filter: blur(14px);
    }

    .card-ambient-highlight {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: linear-gradient(90deg, #38bdf8, #818cf8);
      opacity: 0;
      transition: opacity 0.3s ease;
    }

    .topic-glass-card:hover {
      transform: translateY(-4px);
      border-color: rgba(56, 189, 248, 0.4);
      background: rgba(30, 41, 59, 0.85);
      box-shadow: 0 20px 36px -10px rgba(0, 0, 0, 0.6);
    }

    .topic-glass-card:hover .card-ambient-highlight {
      opacity: 1;
    }

    .topic-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.15rem;
    }

    .category-chip {
      font-size: 0.68rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 0.25rem 0.6rem;
      border-radius: 6px;
      background: rgba(56, 189, 248, 0.12);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.25);
    }

    .read-estimate {
      font-size: 0.72rem;
      color: #64748b;
      font-weight: 500;
    }

    .topic-card-body {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .title-with-icon {
      display: flex;
      align-items: flex-start;
      gap: 0.85rem;
      margin-bottom: 0.75rem;
    }

    .topic-icon-frame {
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.1);
      border-radius: 10px;
      padding: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1px solid rgba(56, 189, 248, 0.2);
    }

    .topic-title {
      font-size: 1.12rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 0;
      line-height: 1.35;
    }

    .topic-desc {
      font-size: 0.875rem;
      color: #94a3b8;
      line-height: 1.55;
      margin: 0 0 1.25rem 0;
      flex: 1;
    }

    .topic-tags-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin-bottom: 1.25rem;
    }

    .topic-tag {
      font-size: 0.7rem;
      color: #64748b;
      background: rgba(255, 255, 255, 0.03);
      padding: 0.15rem 0.45rem;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .topic-card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 1px solid rgba(148, 163, 184, 0.08);
      padding-top: 0.85rem;
      color: #38bdf8;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .footer-arrow {
      transition: transform 0.2s ease;
    }

    .topic-glass-card:hover .footer-arrow {
      transform: translateX(5px);
    }

    /* Empty State */
    .empty-results-box {
      text-align: center;
      padding: 4.5rem 1.5rem;
      background: rgba(15, 23, 42, 0.5);
      border: 1px dashed rgba(148, 163, 184, 0.2);
      border-radius: 20px;
    }

    .empty-icon-circle {
      font-size: 2.75rem;
      margin-bottom: 1rem;
    }

    .empty-results-box h3 {
      font-size: 1.3rem;
      color: #f1f5f9;
      margin-bottom: 0.5rem;
    }

    .empty-results-box p {
      color: #94a3b8;
      margin-bottom: 1.5rem;
    }

    .btn-restore-filters {
      background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%);
      color: #ffffff;
      border: none;
      padding: 0.75rem 1.5rem;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);
      transition: transform 0.2s ease;
    }

    .btn-restore-filters:hover {
      transform: translateY(-2px);
    }

    /* ============================================================== */
    /* RESPONSIVE LAYOUT */
    /* ============================================================== */
    @media (max-width: 1200px) {
      .cockpit-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }

    @media (max-width: 768px) {
      .corporate-triad-bar {
        flex-direction: column;
        border-radius: 16px;
        align-items: flex-start;
        padding: 0.85rem 1rem;
        gap: 0.5rem;
      }
      .brand-separator {
        display: none;
      }
      .hero-headline {
        font-size: 2.2rem;
      }
      .hero-tagline {
        font-size: 0.95rem;
      }
      .cockpit-header-row {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
      }
      .cockpit-grid {
        grid-template-columns: 1fr;
      }
      .cockpit-grid-wrapper {
        padding: 1.25rem 1rem;
      }
      .topics-grid {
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
    { id: 'all', label: 'Todos los Temas', icon: '📁' },
    { id: 'operations', label: 'Operaciones & Logística', icon: '⚡' },
    { id: 'inventory', label: 'Inventario & Almacén', icon: '📦' },
    { id: 'sales', label: 'Ventas & CRM', icon: '💼' },
    { id: 'channels', label: 'Canales & Mercado Libre', icon: '🌐' },
    { id: 'payments', label: 'Pasarelas & Cobranza', icon: '💳' },
    { id: 'admin', label: 'Administración & TI', icon: '⚙️' },
    { id: 'support', label: 'Atención & Soporte', icon: '🛡️' }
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
