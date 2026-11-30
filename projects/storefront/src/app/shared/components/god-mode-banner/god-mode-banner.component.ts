import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { CustomerImpersonationService } from '../../../core/services/customer-impersonation.service';
import { UserProfile } from '../../../core/models/user.model';
import { AppIconComponent } from '../app-icon/app-icon.component';

@Component({
  selector: 'app-god-mode-banner',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, AppIconComponent],
  template: `
    <!-- Case 1: Active Impersonation Top Bar -->
    <div *ngIf="impersonation.isImpersonating()" class="god-mode-bar-container">
      <div class="god-mode-bar">
        <!-- Status Badge -->
        <div class="status-badge">
          <span class="pulse-dot"></span>
          <span class="god-title">⚡ MODO DIOS ACTIVO</span>
          <span class="role-tag">Vista Cliente Real</span>
        </div>

        <!-- Customer Identity Info -->
        <div class="customer-info" *ngIf="impersonation.impersonatedProfile() as customer">
          <div class="avatar-circle">
            {{ (customer.displayName || customer.email || 'C')[0] | uppercase }}
          </div>
          <div class="details">
            <span class="customer-name">{{ customer.displayName || 'Cliente Sin Nombre' }}</span>
            <span class="customer-email">{{ customer.email }}</span>
          </div>
          <div class="stats-pill" *ngIf="cartService.cartCount() > 0">
            <app-icon name="shopping-bag" [size]="14"></app-icon>
            <span>{{ cartService.cartCount() }} en carrito</span>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="actions">
          <!-- Switch Customer Button -->
          <button (click)="toggleSearchModal()" class="action-btn switch-btn" title="Buscar y cambiar a otro cliente">
            <app-icon name="users" [size]="15"></app-icon>
            <span>Cambiar Cliente</span>
          </button>

          <!-- Open CRM Link -->
          <a [href]="getCrmUrl()" target="_blank" class="action-btn crm-btn" title="Abrir expediente del cliente en Admin">
            <app-icon name="external-link" [size]="15"></app-icon>
            <span>Ficha CRM</span>
          </a>

          <!-- Exit God Mode Button -->
          <button (click)="exitGodMode()" class="action-btn exit-btn" title="Salir del Modo Dios y volver a vista Admin">
            <app-icon name="x-circle" [size]="16"></app-icon>
            <span>Salir</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Case 2: Standby Floating Trigger Pill for Admins / Devs -->
    <div *ngIf="!impersonation.isImpersonating() && impersonation.canAccessGodMode()" class="god-mode-launcher-fab">
      <button (click)="toggleSearchModal()" class="fab-btn" title="Activar Modo Dios — Previsualizar storefront como cualquier cliente">
        <span class="fab-pulse"></span>
        <span class="fab-text">⚡ MODO DIOS</span>
      </button>
    </div>

    <!-- Quick Switcher Modal / Dropdown -->
    <div *ngIf="showSearchModal()" class="switcher-overlay" (click)="toggleSearchModal()">
      <div class="switcher-modal" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h3><app-icon name="user-check" [size]="20"></app-icon> Seleccionar Cliente (Modo Dios)</h3>
          <button (click)="toggleSearchModal()" class="close-modal">&times;</button>
        </div>
        <div class="modal-body">
          <div class="search-input-wrapper">
            <app-icon name="search" class="search-icon" [size]="18"></app-icon>
            <input
              type="text"
              [(ngModel)]="searchQuery"
              (ngModelChange)="onSearchChange($event)"
              placeholder="Buscar por nombre, correo o UID del cliente..."
              class="search-input"
            />
          </div>

          <div class="search-results">
            <div *ngIf="isSearching()" class="loading-state">
              <span class="spinner"></span> Buscando clientes en la base de datos...
            </div>

            <div *ngIf="!isSearching() && searchResults().length === 0 && searchQuery.length >= 2" class="empty-results">
              No se encontraron clientes que coincidan con "{{ searchQuery }}".
            </div>

            <div *ngIf="!isSearching() && searchQuery.length < 2 && searchResults().length === 0" class="help-hint">
              Ingresa al menos 2 letras del nombre, correo o ID para buscar.
            </div>

            <div
              *ngFor="let cust of searchResults()"
              class="customer-card"
              [class.active]="cust.uid === impersonation.impersonatedUid()"
              (click)="selectCustomer(cust.uid)"
            >
              <div class="cust-avatar">{{ (cust.displayName || cust.email)[0] | uppercase }}</div>
              <div class="cust-details">
                <span class="cust-name">{{ cust.displayName || 'Cliente' }}</span>
                <span class="cust-email">{{ cust.email }}</span>
              </div>
              <span class="cust-select-badge">Ver Vista &rarr;</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .god-mode-bar-container {
      position: sticky;
      top: 0;
      z-index: 9999;
      width: 100%;
      background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 2px solid #F59E0B;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4), 0 0 15px rgba(245, 158, 11, 0.2);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    .god-mode-bar {
      max-width: 1400px;
      margin: 0 auto;
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      color: #F8FAFC;
    }

    .status-badge {
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(245, 158, 11, 0.15);
      border: 1px solid rgba(245, 158, 11, 0.4);
      padding: 6px 14px;
      border-radius: 20px;
    }

    .pulse-dot {
      width: 10px;
      height: 10px;
      background-color: #F59E0B;
      border-radius: 50%;
      box-shadow: 0 0 10px #F59E0B;
      animation: pulse-glow 1.5s infinite;
    }

    @keyframes pulse-glow {
      0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7); }
      70% { transform: scale(1.1); box-shadow: 0 0 0 8px rgba(245, 158, 11, 0); }
      100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
    }

    .god-title {
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 0.5px;
      color: #FBBF24;
      text-transform: uppercase;
    }

    .role-tag {
      font-size: 11px;
      color: #94A3B8;
      background: rgba(255, 255, 255, 0.08);
      padding: 2px 8px;
      border-radius: 10px;
    }

    .customer-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .avatar-circle {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: linear-gradient(135deg, #06B6D4, #3B82F6);
      color: #FFF;
      font-weight: 700;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 8px rgba(6, 182, 212, 0.4);
    }

    .details {
      display: flex;
      flex-direction: column;
    }

    .customer-name {
      font-weight: 700;
      font-size: 14px;
      color: #F8FAFC;
    }

    .customer-email {
      font-size: 12px;
      color: #94A3B8;
    }

    .stats-pill {
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(6, 182, 212, 0.15);
      border: 1px solid rgba(6, 182, 212, 0.3);
      color: #38BDF8;
      padding: 4px 10px;
      border-radius: 14px;
      font-size: 12px;
      font-weight: 600;
    }

    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .action-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
      text-decoration: none;
      border: none;
    }

    .switch-btn {
      background: rgba(255, 255, 255, 0.1);
      color: #E2E8F0;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }

    .switch-btn:hover {
      background: rgba(255, 255, 255, 0.2);
      color: #FFF;
    }

    .crm-btn {
      background: rgba(59, 130, 246, 0.2);
      color: #60A5FA;
      border: 1px solid rgba(59, 130, 246, 0.4);
    }

    .crm-btn:hover {
      background: rgba(59, 130, 246, 0.35);
      color: #93C5FD;
    }

    .exit-btn {
      background: rgba(239, 68, 68, 0.2);
      color: #FCA5A5;
      border: 1px solid rgba(239, 68, 68, 0.4);
    }

    .exit-btn:hover {
      background: rgba(239, 68, 68, 0.35);
      color: #FFF;
    }

    /* Floating Standby Launcher FAB */
    .god-mode-launcher-fab {
      position: fixed;
      bottom: 24px;
      left: 24px;
      z-index: 9990;
    }

    .fab-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #0F172A;
      border: 2px solid #F59E0B;
      color: #FBBF24;
      padding: 10px 18px;
      border-radius: 30px;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5), 0 0 15px rgba(245, 158, 11, 0.4);
      transition: all 0.25s ease;
    }

    .fab-btn:hover {
      transform: translateY(-2px) scale(1.04);
      background: #1E293B;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6), 0 0 25px rgba(245, 158, 11, 0.6);
    }

    .fab-pulse {
      width: 8px;
      height: 8px;
      background: #F59E0B;
      border-radius: 50%;
      animation: pulse-glow 1.5s infinite;
    }

    /* Modal / Overlay */
    .switcher-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(6px);
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .switcher-modal {
      width: 100%;
      max-width: 560px;
      background: #0F172A;
      border: 1px solid rgba(245, 158, 11, 0.4);
      border-radius: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
      overflow: hidden;
    }

    .modal-header {
      padding: 16px 20px;
      background: rgba(30, 41, 59, 0.8);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .modal-header h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #F59E0B;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .close-modal {
      background: none;
      border: none;
      color: #94A3B8;
      font-size: 24px;
      cursor: pointer;
    }

    .modal-body {
      padding: 20px;
    }

    .search-input-wrapper {
      position: relative;
      margin-bottom: 16px;
    }

    .search-icon {
      position: absolute;
      left: 14px;
      top: 50%;
      transform: translateY(-50%);
      color: #64748B;
    }

    .search-input {
      width: 100%;
      padding: 12px 14px 12px 42px;
      background: #1E293B;
      border: 1px solid #334155;
      border-radius: 10px;
      color: #F8FAFC;
      font-size: 14px;
      outline: none;
      box-sizing: border-box;
    }

    .search-input:focus {
      border-color: #F59E0B;
      box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
    }

    .search-results {
      max-height: 320px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .loading-state, .empty-results, .help-hint {
      text-align: center;
      padding: 24px;
      color: #94A3B8;
      font-size: 14px;
    }

    .customer-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: #1E293B;
      border: 1px solid #334155;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .customer-card:hover {
      background: #334155;
      border-color: #F59E0B;
    }

    .customer-card.active {
      border-color: #06B6D4;
      background: rgba(6, 182, 212, 0.15);
    }

    .cust-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #3B82F6;
      color: #FFF;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }

    .cust-details {
      display: flex;
      flex-direction: column;
      flex: 1;
      margin-left: 12px;
    }

    .cust-name {
      font-weight: 600;
      font-size: 14px;
      color: #F8FAFC;
    }

    .cust-email {
      font-size: 12px;
      color: #94A3B8;
    }

    .cust-select-badge {
      font-size: 12px;
      font-weight: 600;
      color: #F59E0B;
    }
  `]
})
export class GodModeBannerComponent {
  authService = inject(AuthService);
  cartService = inject(CartService);
  impersonation = inject(CustomerImpersonationService);

  showSearchModal = signal(false);
  searchQuery = '';
  searchResults = signal<UserProfile[]>([]);
  isSearching = signal(false);

  toggleSearchModal() {
    this.showSearchModal.set(!this.showSearchModal());
    if (this.showSearchModal()) {
      this.searchQuery = '';
      this.searchResults.set([]);
    }
  }

  async onSearchChange(term: string) {
    if (!term || term.trim().length < 2) {
      this.searchResults.set([]);
      return;
    }
    this.isSearching.set(true);
    try {
      const results = await this.impersonation.searchCustomers(term);
      this.searchResults.set(results);
    } finally {
      this.isSearching.set(false);
    }
  }

  async selectCustomer(uid: string) {
    await this.impersonation.startImpersonation(uid, this.authService.realAdminProfile());
    this.showSearchModal.set(false);
  }

  getCrmUrl(): string {
    const uid = this.impersonation.impersonatedUid();
    return `http://localhost:4200/operations/customers/${uid || ''}`;
  }

  exitGodMode() {
    this.impersonation.stopImpersonation();
  }
}
