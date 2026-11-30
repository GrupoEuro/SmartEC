import { Component, inject, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { TranslateModule } from '@ngx-translate/core';

import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { OPERATIONS_NAVIGATION_CONFIG } from '../../../core/config/operations-navigation.config';

import { UserProfileModalComponent } from '../../../shared/components/user-profile-modal/user-profile-modal.component';
import { NotificationBellComponent } from '../../../shared/components/notification-bell/notification-bell.component';

const DEFAULT_SIDEBAR_WIDTH = 280;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 420;
const COLLAPSED_SIDEBAR_WIDTH = 60;

@Component({
    selector: 'app-operations-layout',
    standalone: true,
    imports: [
        CommonModule,
        RouterModule,
        TranslateModule,
        AppIconComponent,
        UserProfileModalComponent,
        NotificationBellComponent
    ],
    templateUrl: './operations-layout.component.html',
    styleUrls: ['./operations-layout.component.css']
})
export class OperationsLayoutComponent {
    private firestore = inject(Firestore);
    private destroyRef = inject(DestroyRef);

    isSidebarCollapsed = signal(false);
    sidebarWidth = signal<number>(DEFAULT_SIDEBAR_WIDTH);
    isResizing = signal(false);

    effectiveSidebarWidth = computed(() =>
        this.isSidebarCollapsed() ? COLLAPSED_SIDEBAR_WIDTH : this.sidebarWidth()
    );

    isUserMenuOpen = false;
    isLangMenuOpen = false;
    isProfileModalOpen = false;

    user$ = this.authService.user$;
    userProfile$ = this.authService.userProfile$;
    private currentUid: string | null = null;

    // Source of Truth
    navigationItems = OPERATIONS_NAVIGATION_CONFIG;
    expandedSections = new Set<string>();

    constructor(
        public authService: AuthService,
        public languageService: LanguageService,
        private router: Router
    ) {
        this.initSidebarState();
    }

    private initSidebarState() {
        // 1. Instant restore from localStorage (0ms on hard refresh)
        const savedWidth = Number(localStorage.getItem('ops-sidebar-width'));
        if (!isNaN(savedWidth) && savedWidth >= MIN_SIDEBAR_WIDTH && savedWidth <= MAX_SIDEBAR_WIDTH) {
            this.sidebarWidth.set(savedWidth);
        }

        const collapsedState = localStorage.getItem('ops-sidebar-collapsed');
        if (collapsedState !== null) {
            this.isSidebarCollapsed.set(collapsedState === 'true');
        }

        // Restore expanded sections
        try {
            const savedSections = localStorage.getItem('ops-expanded-sections');
            if (savedSections) {
                this.expandedSections = new Set(JSON.parse(savedSections));
            } else {
                this.navigationItems.forEach(item => {
                    if (item.children) {
                        this.expandedSections.add(item.id);
                    }
                });
            }
        } catch (e) {
            console.warn('Failed to parse sidebar state', e);
        }

        // 2. Cloud sync from user's Firestore profile (persists across logins & devices)
        this.userProfile$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(profile => {
            if (!profile?.uid) return;
            this.currentUid = profile.uid;

            const userLocalWidth = Number(localStorage.getItem(`ops-sidebar-width:${profile.uid}`));
            const cloudWidth = profile.uiPreferences?.opsSidebarWidth;
            const targetWidth = (!isNaN(userLocalWidth) && userLocalWidth >= MIN_SIDEBAR_WIDTH && userLocalWidth <= MAX_SIDEBAR_WIDTH)
                ? userLocalWidth
                : (cloudWidth && cloudWidth >= MIN_SIDEBAR_WIDTH && cloudWidth <= MAX_SIDEBAR_WIDTH ? cloudWidth : null);

            if (targetWidth) {
                this.sidebarWidth.set(targetWidth);
                localStorage.setItem('ops-sidebar-width', String(targetWidth));
                localStorage.setItem(`ops-sidebar-width:${profile.uid}`, String(targetWidth));
            }

            if (typeof profile.uiPreferences?.opsSidebarCollapsed === 'boolean' && localStorage.getItem(`ops-sidebar-collapsed:${profile.uid}`) === null) {
                this.isSidebarCollapsed.set(profile.uiPreferences.opsSidebarCollapsed);
                localStorage.setItem('ops-sidebar-collapsed', String(profile.uiPreferences.opsSidebarCollapsed));
            }
        });
    }

    startResize(event: MouseEvent) {
        event.preventDefault();
        this.isResizing.set(true);

        const onMouseMove = (moveEvent: MouseEvent) => {
            const newX = moveEvent.clientX;
            if (newX < 120) {
                if (!this.isSidebarCollapsed()) {
                    this.isSidebarCollapsed.set(true);
                }
            } else {
                if (this.isSidebarCollapsed()) {
                    this.isSidebarCollapsed.set(false);
                }
                const clamped = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, newX));
                this.sidebarWidth.set(clamped);
            }
        };

        const onMouseUp = () => {
            this.isResizing.set(false);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            this.persistSidebarPreferences();
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    }

    resetSidebarWidth() {
        this.isSidebarCollapsed.set(false);
        this.sidebarWidth.set(DEFAULT_SIDEBAR_WIDTH);
        this.persistSidebarPreferences();
    }

    private persistSidebarPreferences() {
        const w = this.sidebarWidth();
        const c = this.isSidebarCollapsed();
        localStorage.setItem('ops-sidebar-width', String(w));
        localStorage.setItem('ops-sidebar-collapsed', String(c));
        if (this.currentUid) {
            localStorage.setItem(`ops-sidebar-width:${this.currentUid}`, String(w));
            localStorage.setItem(`ops-sidebar-collapsed:${this.currentUid}`, String(c));
            if (this.currentUid !== 'dev-admin-uid') {
                const userRef = doc(this.firestore, 'users', this.currentUid);
                setDoc(userRef, {
                    uiPreferences: {
                        opsSidebarWidth: w,
                        opsSidebarCollapsed: c,
                        opsExpandedSections: Array.from(this.expandedSections)
                    }
                }, { merge: true }).catch(err => console.warn('Could not sync sidebar width to profile', err));
            }
        }
    }

    isExpanded(itemId: string): boolean {
        return this.expandedSections.has(itemId);
    }

    toggleSection(itemId: string) {
        if (this.expandedSections.has(itemId)) {
            this.expandedSections.delete(itemId);
        } else {
            this.expandedSections.add(itemId);
        }
        this.saveState();
    }

    toggleSidebar() {
        this.isSidebarCollapsed.update(val => !val);
        this.persistSidebarPreferences();
    }

    private saveState() {
        localStorage.setItem('ops-expanded-sections', JSON.stringify(Array.from(this.expandedSections)));
        this.persistSidebarPreferences();
    }

    toggleUserMenu() {
        this.isUserMenuOpen = !this.isUserMenuOpen;
    }

    toggleLanguage() {
        const newLang = this.languageService.currentLang() === 'es' ? 'en' : 'es';
        this.languageService.setLanguage(newLang);
    }

    setLanguage(lang: 'en' | 'es') {
        this.languageService.setLanguage(lang);
        this.isLangMenuOpen = false;
    }

    getUserInitials(name: string | null | undefined): string {
        if (!name) return '?';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    async logout() {
        await this.authService.logout();
    }
}
