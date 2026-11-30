import { Component, signal, inject, HostListener, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { InboxService } from '../services/inbox.service';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { CUSTOMER_CARE_NAVIGATION_CONFIG } from '../../../core/config/customer-care-navigation.config';

import { UserProfileModalComponent } from '../../../shared/components/user-profile-modal/user-profile-modal.component';

@Component({
    selector: 'app-customer-care-layout',
    standalone: true,
    imports: [CommonModule, RouterModule, AppIconComponent, UserProfileModalComponent],
    template: `
<div class="cc-layout" [style.--cc-sidebar-w.px]="sidebarWidth()" [class.is-resizing]="isResizing()">

    <!-- ── Sidebar ──────────────────────────────────────────────────────────── -->
    <aside class="cc-sidebar" [class.collapsed]="isSidebarCollapsed()">

        <!-- Brand -->
        <div class="cc-sidebar-header">
            <div class="cc-brand">
                <div class="cc-brand-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                </div>
                <div class="cc-brand-text" [class.hidden]="isSidebarCollapsed()">
                    <span class="cc-brand-name">Atención al Cliente</span>
                    <span class="cc-brand-sub">Universal Inbox</span>
                </div>
            </div>
            <button class="cc-toggle-btn" (click)="toggleSidebar()">
                <app-icon [name]="isSidebarCollapsed() ? 'menu' : 'arrow-left'" [size]="18"></app-icon>
            </button>
        </div>

        <!-- Navigation -->
        <nav class="cc-nav">
            <ng-container *ngFor="let item of navigationItems">

                <!-- Single item -->
                <div *ngIf="!item.children" class="cc-nav-single">
                    <a [routerLink]="item.route"
                       [queryParams]="item.queryParams || {}"
                       routerLinkActive="cc-nav-active"
                       class="cc-nav-item"
                       [title]="isSidebarCollapsed() ? item.title : ''">
                        <app-icon [name]="item.icon" [size]="19" class="cc-nav-icon"></app-icon>
                        <span class="cc-nav-label" [class.hidden]="isSidebarCollapsed()">{{ item.title }}</span>
                        <span *ngIf="item.id === 'cc_inbox' && totalUnreadCount() > 0 && !isSidebarCollapsed()"
                              class="cc-badge cc-badge-live">
                            {{ totalUnreadCount() }} sin leer
                        </span>
                        <span *ngIf="(item.id !== 'cc_inbox' || totalUnreadCount() === 0) && item.badge && !isSidebarCollapsed()"
                              class="cc-badge" [style.background]="badgeBg(item.badge.color)">
                            {{ item.id === 'cc_inbox' && totalOpenCount() > 0 ? (totalOpenCount() + ' abiertos') : item.badge.text }}
                        </span>
                    </a>
                </div>

                <!-- Section with children -->
                <div *ngIf="item.children" class="cc-nav-section">
                    <button class="cc-section-header" (click)="toggleSection(item.id)"
                            [title]="isSidebarCollapsed() ? item.title : ''">
                        <app-icon *ngIf="isSidebarCollapsed()" [name]="item.icon" [size]="20" class="cc-section-icon-collapsed"></app-icon>
                        <span [class.hidden]="isSidebarCollapsed()">{{ item.title }}</span>
                        <app-icon *ngIf="!isSidebarCollapsed()"
                                  [name]="isExpanded(item.id) ? 'chevron-down' : 'chevron-right'"
                                  [size]="13" class="cc-chevron">
                        </app-icon>
                    </button>

                    <div class="cc-section-items"
                         [class.expanded]="isExpanded(item.id)"
                         [class.hidden]="isSidebarCollapsed() && !isExpanded(item.id)">
                        <ng-container *ngFor="let child of item.children">
                            <a [routerLink]="child.route"
                               [queryParams]="child.queryParams || {}"
                               routerLinkActive="cc-nav-active"
                               class="cc-nav-item cc-nav-child"
                               [title]="isSidebarCollapsed() ? child.title : ''">
                                <app-icon [name]="child.icon" [size]="17" class="cc-nav-icon"></app-icon>
                                <span class="cc-nav-label" [class.hidden]="isSidebarCollapsed()">{{ child.title }}</span>
                                <ng-container *ngIf="!isSidebarCollapsed()">
                                    <span *ngIf="getChannelUnread(child.queryParams?.['channel']) > 0"
                                          class="cc-badge cc-badge-unread"
                                          [title]="getChannelUnread(child.queryParams?.['channel']) + ' mensajes sin leer'">
                                        {{ getChannelUnread(child.queryParams?.['channel']) }}
                                    </span>
                                    <span *ngIf="getChannelUnread(child.queryParams?.['channel']) === 0 && getChannelOpen(child.queryParams?.['channel']) > 0"
                                          class="cc-badge cc-badge-open"
                                          [title]="getChannelOpen(child.queryParams?.['channel']) + ' conversaciones abiertas'">
                                        {{ getChannelOpen(child.queryParams?.['channel']) }}
                                    </span>
                                    <span *ngIf="getChannelUnread(child.queryParams?.['channel']) === 0 && getChannelOpen(child.queryParams?.['channel']) === 0 && child.badge"
                                          class="cc-badge" [style.background]="badgeBg(child.badge.color)">
                                        {{ child.badge.text }}
                                    </span>
                                </ng-container>
                            </a>
                        </ng-container>
                    </div>
                </div>

            </ng-container>
        </nav>

        <!-- Sidebar Footer -->
        <div class="cc-sidebar-footer">
            <button class="cc-collapse-btn" (click)="toggleSidebar()" [title]="isSidebarCollapsed() ? 'Expandir menú' : 'Colapsar menú'">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                     [class.rotated]="isSidebarCollapsed()">
                    <polyline points="15 18 9 12 15 6"/>
                </svg>
                <span [class.hidden]="isSidebarCollapsed()">Colapsar menú</span>
            </button>
        </div>

        <!-- Drag-to-resize handle -->
        <div *ngIf="!isSidebarCollapsed()"
             class="cc-sidebar-resizer"
             [class.active]="isResizing()"
             (mousedown)="startResize($event)"
             (dblclick)="resetSidebarWidth()"
             title="Arrastra para ajustar el ancho (doble clic para restablecer)">
        </div>

    </aside>

    <!-- ── Main ──────────────────────────────────────────────────────────────── -->
    <main class="cc-main" [class.expanded]="isSidebarCollapsed()">
        <header class="cc-topbar">
            <!-- Live Queue Operational Pulse -->
            <div class="cc-topbar-pulse">
                <a routerLink="/customer-care/inbox" class="pulse-pill pulse-open" title="Ir a Bandeja Universal">
                    <span class="pulse-dot dot-emerald"></span>
                    <span><strong>{{ totalOpenCount() }}</strong> Abiertas</span>
                </a>
                @if (totalUnreadCount() > 0) {
                    <a routerLink="/customer-care/inbox" class="pulse-pill pulse-unread" title="Mensajes sin leer en cola">
                        <span class="pulse-dot dot-red"></span>
                        <span><strong>{{ totalUnreadCount() }}</strong> Sin leer</span>
                    </a>
                } @else {
                    <span class="pulse-pill pulse-clear" title="Todos los mensajes leídos">
                        <app-icon name="check-circle" [size]="13"></app-icon>
                        <span>Bandeja al día</span>
                    </span>
                }

                <!-- Active channel mini-indicators -->
                <div class="pulse-channels">
                    @for (ch of activeChannelPills(); track ch.id) {
                        <a routerLink="/customer-care/inbox" [queryParams]="{ channel: ch.id }"
                           class="pulse-ch-chip" [title]="ch.label + ': ' + ch.open + ' abiertas'">
                            <app-icon [name]="ch.icon" [size]="12"></app-icon>
                            <span>{{ ch.open }}</span>
                            @if (ch.unread > 0) {
                                <span class="pulse-ch-unread">{{ ch.unread }}</span>
                            }
                        </a>
                    }
                </div>
            </div>

            <div class="cc-topbar-spacer"></div>

            <div class="cc-topbar-actions">
                <!-- Quick Hub Switcher -->
                <nav class="cc-hub-switcher" aria-label="Cambiar de Hub">
                    <a routerLink="/operations/dashboard" class="hub-pill" title="Ir a Operaciones">
                        <app-icon name="package" [size]="13"></app-icon>
                        <span>Operaciones</span>
                    </a>
                    <a routerLink="/marketing/dashboard" class="hub-pill" title="Ir a Marketing Hub">
                        <app-icon name="megaphone" [size]="13"></app-icon>
                        <span>Marketing</span>
                    </a>
                    <a routerLink="/command-center/dashboard" class="hub-pill" title="Ir a Command Center">
                        <app-icon name="bar-chart-2" [size]="13"></app-icon>
                        <span>Command</span>
                    </a>
                    <a routerLink="/portal" class="hub-pill hub-pill-portal" title="Portal Principal">
                        <app-icon name="grid" [size]="13"></app-icon>
                    </a>
                </nav>
                @if ((userProfile$ | async) || authService.currentProfile(); as profile) {
                    <button class="cc-avatar-btn" (click)="isUserMenuOpen = !isUserMenuOpen"
                            [title]="profile.displayName || authService.currentUser()?.email || profile.email || ''">
                        @if (profile.photoURL || authService.currentUser()?.photoURL) {
                            <img [src]="profile.photoURL || authService.currentUser()?.photoURL" [alt]="profile.displayName || ''">
                        } @else {
                            <div class="cc-avatar-placeholder">
                                <app-icon name="user" [size]="16"></app-icon>
                            </div>
                        }
                    </button>
                    @if (isUserMenuOpen) {
                        <div class="cc-user-dropdown">
                            <div class="dd-header">
                                <span class="dd-name">{{ profile.displayName || authService.currentUser()?.displayName || 'Admin' }}</span>
                                <span class="dd-email">{{ profile.email || authService.currentUser()?.email }}</span>
                            </div>
                            <div class="dd-divider"></div>
                            <button class="dd-item" (click)="isProfileModalOpen = true; isUserMenuOpen = false">
                                <app-icon name="user" [size]="15"></app-icon>
                                Editar Mi Perfil
                            </button>
                            <a routerLink="/portal" class="dd-item" (click)="isUserMenuOpen=false">
                                <app-icon name="layout-dashboard" [size]="15"></app-icon>
                                Portal principal
                            </a>
                            @if (!authService.currentUser()) {
                                <a routerLink="/admin/login" class="dd-item" (click)="isUserMenuOpen=false">
                                    <app-icon name="key" [size]="15"></app-icon>
                                    Iniciar Sesión Firebase
                                </a>
                            }
                            <div class="dd-divider"></div>
                            <button class="dd-item dd-danger" (click)="logout()">
                                <app-icon name="log-out" [size]="15"></app-icon>
                                Cerrar sesión
                            </button>
                        </div>
                    }
                }
            </div>
        </header>
        <div class="cc-content">
            <router-outlet></router-outlet>
        </div>
    </main>

</div>

<app-user-profile-modal [isOpen]="isProfileModalOpen" (close)="isProfileModalOpen = false"></app-user-profile-modal>
    `,
    styles: [`
        :host {
            --cc-accent:       #10b981;   /* emerald — customer care green */
            --cc-accent-light: #6ee7b7;
            --cc-accent-glow:  rgba(16, 185, 129, .15);
            --cc-sidebar-w:    252px;
            --cc-sidebar-collapsed-w: 62px;
            --cc-topbar-h:     56px;
            --cc-bg:           #0f172a; /* slate-900 */
            --cc-surface:      #1e293b; /* slate-800 */
            --cc-sidebar-bg:   #020617; /* slate-950 */
            --cc-border:       #334155; /* slate-700 */
            --cc-text:         #f8fafc; /* slate-50 */
            --cc-text-dim:     #94a3b8; /* slate-400 */
            --cc-transition:   .25s cubic-bezier(.4,0,.2,1);
        }

        .cc-layout { display: flex; min-height: 100vh; background: var(--cc-bg); font-family: 'Inter', system-ui, sans-serif; }

        /* Sidebar */
        .cc-sidebar {
            width: var(--cc-sidebar-w); flex-shrink: 0;
            position: fixed; top: 0; left: 0; height: 100vh;
            display: flex; flex-direction: column;
            background: var(--cc-sidebar-bg);
            border-right: 1px solid var(--cc-border);
            overflow: hidden; z-index: 1000;
            transition: width var(--cc-transition);
            box-shadow: 4px 0 24px rgba(0,0,0,.4);
        }
        .cc-sidebar.collapsed { width: var(--cc-sidebar-collapsed-w); }

        .cc-sidebar-header {
            padding: 1rem .875rem;
            border-bottom: 1px solid var(--cc-border);
            display: flex; align-items: center; justify-content: space-between;
            flex-shrink: 0;
            background: linear-gradient(135deg, rgba(16,185,129,.08) 0%, transparent 100%);
        }
        .cc-brand { display: flex; align-items: center; gap: .75rem; overflow: hidden; }
        .cc-brand-icon {
            width: 34px; height: 34px; border-radius: 10px;
            background: var(--cc-accent-glow);
            border: 1px solid rgba(16,185,129,.3);
            display: flex; align-items: center; justify-content: center;
            flex-shrink: 0; color: var(--cc-accent-light);
        }
        .cc-brand-icon svg { width: 17px; height: 17px; }
        .cc-brand-text { display: flex; flex-direction: column; gap: .05rem; overflow: hidden; }
        .cc-brand-name { font-size: .88rem; font-weight: 800; color: var(--cc-text); white-space: nowrap; letter-spacing: -.01em; }
        .cc-brand-sub { font-size: .62rem; color: var(--cc-accent-light); font-weight: 600; text-transform: uppercase; letter-spacing: .05em; white-space: nowrap; opacity: .8; }
        .cc-toggle-btn { background: transparent; border: none; cursor: pointer; padding: 6px; border-radius: 7px; color: var(--cc-text-dim); transition: all .2s; display: flex; align-items: center; flex-shrink: 0; }
        .cc-toggle-btn:hover { color: var(--cc-text); background: rgba(255,255,255,.06); }

        /* Nav */
        .cc-nav { flex: 1; overflow-y: auto; padding: 1rem .75rem; display: flex; flex-direction: column; gap: .125rem; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.06) transparent; }
        .cc-nav-single { margin-bottom: .125rem; }
        .cc-nav-item { display: flex; align-items: center; gap: .65rem; padding: .55rem .75rem; border-radius: 9px; color: var(--cc-text-dim); text-decoration: none; font-size: .85rem; font-weight: 500; transition: all .18s; white-space: nowrap; cursor: pointer; }
        .cc-nav-item:hover { color: var(--cc-text); background: rgba(255,255,255,.05); }
        .cc-nav-child { margin-left: .5rem; }
        .cc-nav-active { color: var(--cc-accent-light) !important; background: var(--cc-accent-glow) !important; border-left: 2.5px solid var(--cc-accent); }
        .cc-nav-icon { flex-shrink: 0; transition: color .18s; }
        .cc-nav-item:hover .cc-nav-icon { color: var(--cc-accent-light); }
        .cc-nav-active .cc-nav-icon { color: var(--cc-accent-light); }
        .cc-nav-label { flex: 1; overflow: hidden; text-overflow: ellipsis; }
        .cc-badge { margin-left: auto; font-size: .6rem; font-weight: 700; padding: .15rem .4rem; border-radius: 4px; color: #fff; flex-shrink: 0; letter-spacing: .03em; }
        .cc-badge-live { border-radius: 999px; padding: .12rem .45rem; font-size: .62rem; font-weight: 800; line-height: 1.1; }
        .cc-badge-unread { background: #ef4444; color: #fff; box-shadow: 0 0 8px rgba(239,68,68,.4); }
        .cc-badge-open { background: rgba(16,185,129,.18); color: #6ee7b7; border: 1px solid rgba(16,185,129,.35); }

        /* Resizer Handle */
        .cc-sidebar-resizer {
            position: absolute; top: 0; right: 0; width: 6px; height: 100%;
            cursor: col-resize; z-index: 1010; background: transparent;
            transition: background .15s ease;
        }
        .cc-sidebar-resizer:hover, .cc-layout.is-resizing .cc-sidebar-resizer {
            background: rgba(16, 185, 129, 0.45);
        }
        .cc-layout.is-resizing { user-select: none; cursor: col-resize; }
        .cc-layout.is-resizing .cc-sidebar, .cc-layout.is-resizing .cc-main { transition: none !important; }

        .cc-nav-section { margin-bottom: .25rem; }
        .cc-section-header { width: 100%; display: flex; align-items: center; gap: .5rem; padding: .5rem .75rem; background: transparent; border: none; cursor: pointer; color: var(--cc-text-dim); font-size: .68rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; transition: color .18s; }
        .cc-section-header:hover { color: var(--cc-text); }
        .cc-section-header span { flex: 1; text-align: left; }
        .cc-chevron { opacity: .5; flex-shrink: 0; }
        .cc-section-icon-collapsed { color: var(--cc-text-dim); }
        .cc-section-items { max-height: 0; overflow: hidden; transition: max-height var(--cc-transition); }
        .cc-section-items.expanded { max-height: 500px; }

        /* Footer */
        .cc-sidebar-footer { border-top: 1px solid var(--cc-border); padding: .625rem .75rem; flex-shrink: 0; display: flex; flex-direction: column; gap: .35rem; }
        .cc-collapse-btn {
            display: flex; align-items: center; gap: .6rem;
            width: 100%; padding: .5rem .75rem; border-radius: 8px;
            background: transparent; border: none; cursor: pointer;
            color: var(--cc-text-dim); font-size: .8rem; font-weight: 500;
            transition: all .18s; white-space: nowrap;
        }
        .cc-collapse-btn:hover { color: var(--cc-text); background: rgba(255,255,255,.05); }
        .cc-collapse-btn svg { width: 16px; height: 16px; flex-shrink: 0; transition: transform var(--cc-transition); }
        .cc-collapse-btn svg.rotated { transform: rotate(180deg); }
        .cc-sidebar.collapsed .cc-collapse-btn { justify-content: center; padding: .5rem; }
        .cc-user-row { display: flex; align-items: center; gap: .65rem; padding: .35rem .5rem; border-radius: 8px; overflow: hidden; }
        .cc-avatar-sm { width: 30px; height: 30px; border-radius: 50%; background: var(--cc-accent-glow); border: 1px solid rgba(16,185,129,.3); display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; color: var(--cc-accent-light); }
        .cc-avatar-sm img { width: 100%; height: 100%; object-fit: cover; }
        .cc-user-info { display: flex; flex-direction: column; gap: .05rem; overflow: hidden; }
        .cc-user-name { font-size: .78rem; font-weight: 600; color: var(--cc-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cc-user-email { font-size: .65rem; color: var(--cc-text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cc-logout-btn { display: flex; align-items: center; gap: .6rem; padding: .5rem .75rem; border-radius: 8px; background: transparent; border: none; cursor: pointer; color: var(--cc-text-dim); font-size: .82rem; font-weight: 500; width: 100%; transition: all .18s; }
        .cc-logout-btn:hover { color: #f87171; background: rgba(248,113,113,.08); }

        /* Main */
        .cc-main { margin-left: var(--cc-sidebar-w); flex: 1; display: flex; flex-direction: column; min-height: 100vh; transition: margin-left var(--cc-transition); background: var(--cc-bg); }
        .cc-main.expanded { margin-left: var(--cc-sidebar-collapsed-w); }
        .cc-topbar { height: var(--cc-topbar-h); background: rgba(2,6,23,.85); backdrop-filter: blur(12px); border-bottom: 1px solid var(--cc-border); display: flex; align-items: center; justify-content: space-between; padding: 0 1.25rem; position: sticky; top: 0; z-index: 100; flex-shrink: 0; gap: 1rem; }
        .cc-topbar-spacer { flex: 1; }
        .cc-topbar-actions { display: flex; align-items: center; gap: .75rem; position: relative; }

        /* Topbar Operational Pulse */
        .cc-topbar-pulse { display: flex; align-items: center; gap: .5rem; overflow-x: auto; scrollbar-width: none; }
        .cc-topbar-pulse::-webkit-scrollbar { display: none; }
        .pulse-pill { display: inline-flex; align-items: center; gap: .4rem; padding: .3rem .65rem; border-radius: 999px; font-size: .74rem; font-weight: 600; text-decoration: none; white-space: nowrap; transition: all .18s; border: 1px solid transparent; }
        .pulse-open { background: rgba(16,185,129,.12); color: #6ee7b7; border-color: rgba(16,185,129,.28); }
        .pulse-open:hover { background: rgba(16,185,129,.22); }
        .pulse-unread { background: rgba(239,68,68,.15); color: #fca5a5; border-color: rgba(239,68,68,.35); animation: pulse-glow 2.2s infinite; }
        .pulse-unread:hover { background: rgba(239,68,68,.25); }
        .pulse-clear { background: rgba(255,255,255,.04); color: #94a3b8; border-color: rgba(255,255,255,.08); }
        .pulse-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
        .dot-emerald { background: #10b981; box-shadow: 0 0 6px #10b981; }
        .dot-red { background: #ef4444; box-shadow: 0 0 8px #ef4444; }
        @keyframes pulse-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0); } 50% { box-shadow: 0 0 10px 1px rgba(239,68,68,.25); } }

        .pulse-channels { display: flex; align-items: center; gap: .35rem; margin-left: .25rem; padding-left: .5rem; border-left: 1px solid rgba(255,255,255,.1); }
        .pulse-ch-chip { display: inline-flex; align-items: center; gap: .3rem; padding: .24rem .5rem; border-radius: 8px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); color: #cbd5e1; font-size: .7rem; font-weight: 700; text-decoration: none; transition: all .15s; }
        .pulse-ch-chip:hover { background: rgba(255,255,255,.1); color: #fff; border-color: rgba(255,255,255,.2); }
        .pulse-ch-unread { background: #ef4444; color: #fff; font-size: .6rem; font-weight: 800; padding: .05rem .32rem; border-radius: 999px; line-height: 1.1; }

        /* Quick Hub Switcher */
        .cc-hub-switcher { display: flex; align-items: center; gap: .3rem; background: rgba(15,23,42,.75); border: 1px solid var(--cc-border); border-radius: 10px; padding: .2rem; }
        .hub-pill { display: inline-flex; align-items: center; gap: .35rem; padding: .3rem .6rem; border-radius: 7px; color: var(--cc-text-dim); font-size: .73rem; font-weight: 600; text-decoration: none; transition: all .18s; white-space: nowrap; }
        .hub-pill:hover { color: var(--cc-text); background: rgba(255,255,255,.07); }
        .hub-pill-portal { padding: .3rem .45rem; color: var(--cc-accent-light); }
        @media (max-width: 1024px) { .cc-hub-switcher span { display: none; } .pulse-channels { display: none; } }
        .cc-avatar-btn { width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid rgba(16,185,129,.4); background: var(--cc-accent-glow); overflow: hidden; cursor: pointer; padding: 0; display: flex; align-items: center; justify-content: center; transition: border-color .2s; }
        .cc-avatar-btn:hover { border-color: var(--cc-accent); }
        .cc-avatar-btn img { width: 100%; height: 100%; object-fit: cover; }
        .cc-avatar-placeholder { color: var(--cc-accent-light); display: flex; }
        .cc-user-dropdown { position: absolute; top: calc(100% + 8px); right: 0; min-width: 220px; background: #18181b; border: 1px solid var(--cc-border); border-radius: 12px; box-shadow: 0 16px 48px rgba(0,0,0,.6); overflow: hidden; z-index: 300; }
        .dd-header { padding: .9rem 1rem; display: flex; flex-direction: column; gap: .2rem; }
        .dd-name { font-size: .85rem; font-weight: 700; color: var(--cc-text); }
        .dd-email { font-size: .72rem; color: var(--cc-text-dim); }
        .dd-divider { height: 1px; background: var(--cc-border); }
        .dd-item { display: flex; align-items: center; gap: .6rem; padding: .65rem 1rem; background: transparent; border: none; text-decoration: none; font-size: .82rem; color: var(--cc-text-dim); cursor: pointer; transition: all .18s; width: 100%; }
        .dd-item:hover { background: rgba(255,255,255,.04); color: var(--cc-text); }
        .dd-danger:hover { background: rgba(248,113,113,.08); color: #f87171; }
        .cc-content { flex: 1; overflow: hidden; }

        .hidden { display: none !important; }
        @media (max-width: 768px) { .cc-sidebar { width: var(--cc-sidebar-collapsed-w); } .cc-main { margin-left: var(--cc-sidebar-collapsed-w); } }
        .cc-nav::-webkit-scrollbar { width: 4px; }
        .cc-nav::-webkit-scrollbar-thumb { background: rgba(255,255,255,.08); border-radius: 2px; }
    `]
})
export class CustomerCareLayoutComponent implements OnDestroy {
    isSidebarCollapsed = signal(false);
    sidebarWidth = signal<number>(252);
    isResizing = signal<boolean>(false);
    isUserMenuOpen = false;
    isProfileModalOpen = false;

    totalOpenCount = signal<number>(0);
    totalUnreadCount = signal<number>(0);
    channelCounts = signal<Record<string, { open: number; unread: number }>>({});

    user$ = inject(AuthService).user$;
    userProfile$ = inject(AuthService).userProfile$;
    private inboxService = inject(InboxService);
    private firestore = inject(Firestore);

    navigationItems = CUSTOMER_CARE_NAVIGATION_CONFIG;
    expandedSections = new Set<string>();

    private readonly STORAGE_COLLAPSED = 'cc-sidebar-collapsed';
    private readonly STORAGE_SECTIONS = 'cc-expanded-sections';
    private readonly STORAGE_WIDTH = 'cc-sidebar-width';
    private readonly MIN_WIDTH = 200;
    private readonly MAX_WIDTH = 420;
    private readonly DEFAULT_WIDTH = 252;

    private currentUid: string | null = null;
    private profileSub?: Subscription;
    private inboxSub?: Subscription;

    constructor(
        public authService: AuthService,
        public languageService: LanguageService,
        private router: Router,
    ) {
        const collapsed = localStorage.getItem(this.STORAGE_COLLAPSED);
        if (collapsed) this.isSidebarCollapsed.set(collapsed === 'true');

        const savedWidth = localStorage.getItem(this.STORAGE_WIDTH);
        if (savedWidth) {
            const parsed = parseInt(savedWidth, 10);
            if (!isNaN(parsed) && parsed >= this.MIN_WIDTH && parsed <= this.MAX_WIDTH) {
                this.sidebarWidth.set(parsed);
            }
        }

        try {
            const saved = localStorage.getItem(this.STORAGE_SECTIONS);
            if (saved) {
                this.expandedSections = new Set(JSON.parse(saved));
            } else {
                this.navigationItems.forEach(item => {
                    if (item.children) this.expandedSections.add(item.id);
                });
            }
        } catch { /* noop */ }

        // Subscribe to real-time open conversations for live unread/open badges per channel
        this.inboxSub = this.inboxService.getConversations('open', undefined, 250).subscribe({
            next: (convs) => {
                let totalOpen = 0;
                let totalUnread = 0;
                const map: Record<string, { open: number; unread: number }> = {};

                for (const c of convs) {
                    totalOpen++;
                    const unread = c.unreadCount || 0;
                    if (unread > 0) totalUnread += unread;

                    const ch = c.channel;
                    if (!map[ch]) map[ch] = { open: 0, unread: 0 };
                    map[ch].open++;
                    if (unread > 0) map[ch].unread += unread;
                }

                this.totalOpenCount.set(totalOpen);
                this.totalUnreadCount.set(totalUnread);
                this.channelCounts.set(map);
            },
            error: () => { /* ignore permission errors during logout */ }
        });

        // Hydrate & sync sidebar layout preferences from Firestore user profile
        this.profileSub = this.userProfile$.subscribe(profile => {
            if (!profile) {
                this.currentUid = null;
                return;
            }
            this.currentUid = profile.uid;
            const prefs = profile.uiPreferences;
            if (!prefs) return;

            if (typeof prefs.ccSidebarWidth === 'number' &&
                prefs.ccSidebarWidth >= this.MIN_WIDTH &&
                prefs.ccSidebarWidth <= this.MAX_WIDTH &&
                !this.isResizing()) {
                this.sidebarWidth.set(prefs.ccSidebarWidth);
                localStorage.setItem(this.STORAGE_WIDTH, String(prefs.ccSidebarWidth));
            }
            if (typeof prefs.ccSidebarCollapsed === 'boolean') {
                this.isSidebarCollapsed.set(prefs.ccSidebarCollapsed);
                localStorage.setItem(this.STORAGE_COLLAPSED, String(prefs.ccSidebarCollapsed));
            }
            if (Array.isArray(prefs.ccExpandedSections)) {
                this.expandedSections = new Set(prefs.ccExpandedSections);
                localStorage.setItem(this.STORAGE_SECTIONS, JSON.stringify(prefs.ccExpandedSections));
            }
        });
    }

    ngOnDestroy() {
        this.profileSub?.unsubscribe();
        this.inboxSub?.unsubscribe();
    }

    getChannelUnread(channel?: string): number {
        if (!channel) return 0;
        return this.channelCounts()[channel]?.unread || 0;
    }

    getChannelOpen(channel?: string): number {
        if (!channel) return 0;
        return this.channelCounts()[channel]?.open || 0;
    }

    activeChannelPills(): { id: string; label: string; icon: string; open: number; unread: number }[] {
        const meta: Record<string, { label: string; icon: string }> = {
            whatsapp: { label: 'WhatsApp', icon: 'message-circle' },
            mercadolibre: { label: 'MercadoLibre', icon: 'shopping-bag' },
            instagram: { label: 'Instagram', icon: 'instagram' },
            facebook: { label: 'Facebook', icon: 'facebook' },
            telegram: { label: 'Telegram', icon: 'send' },
            tiktok: { label: 'TikTok', icon: 'video' },
            email: { label: 'Email', icon: 'mail' },
            website: { label: 'Chat Web', icon: 'globe' },
        };
        const counts = this.channelCounts();
        return Object.entries(counts)
            .filter(([, v]) => v.open > 0)
            .map(([id, v]) => ({
                id,
                label: meta[id]?.label || id,
                icon: meta[id]?.icon || 'message-circle',
                open: v.open,
                unread: v.unread,
            }))
            .sort((a, b) => (b.unread - a.unread) || (b.open - a.open));
    }

    isExpanded(id: string): boolean { return this.expandedSections.has(id); }

    toggleSection(id: string) {
        if (this.expandedSections.has(id)) this.expandedSections.delete(id);
        else this.expandedSections.add(id);
        const arr = Array.from(this.expandedSections);
        localStorage.setItem(this.STORAGE_SECTIONS, JSON.stringify(arr));
        this.saveUiPreferences({ ccExpandedSections: arr });
    }

    toggleSidebar() {
        this.isSidebarCollapsed.update(v => {
            const next = !v;
            localStorage.setItem(this.STORAGE_COLLAPSED, String(next));
            this.saveUiPreferences({ ccSidebarCollapsed: next });
            return next;
        });
    }

    startResize(event: MouseEvent) {
        event.preventDefault();
        if (this.isSidebarCollapsed()) return;
        this.isResizing.set(true);
    }

    @HostListener('window:mousemove', ['$event'])
    onMouseMove(event: MouseEvent) {
        if (!this.isResizing()) return;
        const clamped = Math.max(this.MIN_WIDTH, Math.min(this.MAX_WIDTH, event.clientX));
        this.sidebarWidth.set(clamped);
    }

    @HostListener('window:mouseup')
    onMouseUp() {
        if (!this.isResizing()) return;
        this.isResizing.set(false);
        const w = this.sidebarWidth();
        localStorage.setItem(this.STORAGE_WIDTH, String(w));
        this.saveUiPreferences({ ccSidebarWidth: w });
    }

    resetSidebarWidth() {
        this.sidebarWidth.set(this.DEFAULT_WIDTH);
        localStorage.setItem(this.STORAGE_WIDTH, String(this.DEFAULT_WIDTH));
        this.saveUiPreferences({ ccSidebarWidth: this.DEFAULT_WIDTH });
    }

    private async saveUiPreferences(partialPrefs: Record<string, any>) {
        if (!this.currentUid) return;
        try {
            const userRef = doc(this.firestore, `users/${this.currentUid}`);
            await setDoc(userRef, { uiPreferences: partialPrefs }, { merge: true });
        } catch { /* non-blocking */ }
    }

    badgeBg(colorClass: string = 'bg-emerald-500'): string {
        const map: Record<string, string> = {
            'bg-emerald-500': '#10b981',
            'bg-purple-600': '#7c3aed',
            'bg-blue-500': '#3b82f6',
            'bg-sky-500': '#0ea5e9',
            'bg-indigo-600': '#4f46e5',
            'bg-amber-500': '#f59e0b',
            'bg-pink-600': '#db2777',
            'bg-violet-600': '#7c3aed',
        };
        return map[colorClass] ?? '#10b981';
    }

    async logout() { await this.authService.logout(); }
}
