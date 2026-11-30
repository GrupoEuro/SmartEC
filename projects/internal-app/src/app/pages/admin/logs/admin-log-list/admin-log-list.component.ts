import { Component, inject, OnInit, ChangeDetectorRef, signal, computed } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Firestore, collection, query, orderBy, limit, getDocs, Timestamp } from '@angular/fire/firestore';
import { AdminLog } from '../../../../core/models/admin-log.model';
import { TranslateModule } from '@ngx-translate/core';
import { AdminPageHeaderComponent } from '../../shared/admin-page-header/admin-page-header.component';
import { PaginationComponent, PaginationConfig } from '../../shared/pagination/pagination.component';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-admin-log-list',
  standalone: true,
  imports: [CommonModule, DatePipe, TranslateModule, AdminPageHeaderComponent, PaginationComponent, AppIconComponent, FormsModule],
  templateUrl: './admin-log-list.component.html',
  styleUrl: './admin-log-list.component.css'
})
export class AdminLogListComponent implements OnInit {
  private firestore = inject(Firestore);
  private cdr = inject(ChangeDetectorRef);
  private toast = inject(ToastService);

  // Data State
  allLogs = signal<AdminLog[]>([]);
  filteredLogs: AdminLog[] = [];
  displayedLogs: AdminLog[] = [];

  loading = true;
  error = false;

  // Filter State
  activeTab = signal<'all' | 'audit' | 'telemetry' | 'security'>('all');
  expandedLogId = signal<string | null>(null);
  searchTerm = '';
  selectedModule = '';
  selectedAction = '';
  selectedUser = '';

  // Unique values for filter dropdowns
  modules: string[] = [];
  actions: string[] = [];
  users: string[] = [];

  // Metrics
  totalEvents = computed(() => this.allLogs().length);
  auditCount = computed(() => this.allLogs().filter(l => ['CREATE', 'UPDATE', 'DELETE'].includes(l.action)).length);
  telemetryCount = computed(() => this.allLogs().filter(l => l.action === 'PAGE_VIEW' || l.module === 'NAV').length);
  securityCount = computed(() => this.allLogs().filter(l => ['LOGIN', 'LOGOUT', 'REGISTER', 'UNAUTHORIZED'].includes(l.action) || l.module === 'SECURITY').length);

  // Pagination Configuration
  paginationConfig: PaginationConfig = {
    currentPage: 1,
    itemsPerPage: 15,
    totalItems: 0
  };

  async ngOnInit() {
    await this.loadLogs();
  }

  async loadLogs() {
    this.loading = true;
    this.cdr.markForCheck();

    try {
      const colRef = collection(this.firestore, 'admin_logs');
      const q = query(colRef, orderBy('timestamp', 'desc'), limit(150));
      const querySnapshot = await getDocs(q);

      const logs = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          timestamp: data['timestamp'] instanceof Timestamp
            ? (data['timestamp'] as Timestamp).toDate()
            : (data['timestamp'] ? new Date(data['timestamp']) : new Date())
        } as AdminLog;
      });

      this.allLogs.set(logs);
      this.extractFilterOptions();
      this.applyFilters();
      this.loading = false;
    } catch (err) {
      console.error('❌ Error loading logs:', err);
      this.error = true;
      this.loading = false;
      this.toast.error('Error cargando logs del sistema');
    }
    this.cdr.detectChanges();
  }

  extractFilterOptions() {
    const logs = this.allLogs();
    const uniqueModules = new Set(logs.map(log => log.module).filter(m => !!m));
    const uniqueActions = new Set(logs.map(log => log.action).filter(a => !!a));
    const uniqueUsers = new Set(logs.map(log => log.userEmail).filter(u => !!u));

    this.modules = Array.from(uniqueModules).sort();
    this.actions = Array.from(uniqueActions).sort();
    this.users = Array.from(uniqueUsers).sort();
  }

  setTab(tab: 'all' | 'audit' | 'telemetry' | 'security') {
    this.activeTab.set(tab);
    this.applyFilters();
  }

  toggleExpand(logId: string) {
    this.expandedLogId.set(this.expandedLogId() === logId ? null : logId);
  }

  applyFilters() {
    let result = [...this.allLogs()];

    // 1. Tab Filter
    const tab = this.activeTab();
    if (tab === 'audit') {
      result = result.filter(l => ['CREATE', 'UPDATE', 'DELETE'].includes(l.action));
    } else if (tab === 'telemetry') {
      result = result.filter(l => l.action === 'PAGE_VIEW' || l.module === 'NAV');
    } else if (tab === 'security') {
      result = result.filter(l => ['LOGIN', 'LOGOUT', 'REGISTER', 'UNAUTHORIZED'].includes(l.action) || l.module === 'SECURITY');
    }

    // 2. User Filter
    if (this.selectedUser) {
      result = result.filter(log => log.userEmail === this.selectedUser);
    }

    // 3. Module Filter
    if (this.selectedModule) {
      result = result.filter(log => log.module === this.selectedModule);
    }

    // 4. Action Filter
    if (this.selectedAction) {
      result = result.filter(log => log.action === this.selectedAction);
    }

    // 5. Search Filter
    if (this.searchTerm && this.searchTerm.trim() !== '') {
      const term = this.searchTerm.toLowerCase().trim();
      result = result.filter(log =>
        (log.userEmail?.toLowerCase().includes(term)) ||
        (log.userName?.toLowerCase().includes(term)) ||
        (log.displayName?.toLowerCase().includes(term)) ||
        (log.details?.toLowerCase().includes(term)) ||
        (log.ipAddress?.includes(term)) ||
        (log.path?.toLowerCase().includes(term))
      );
    }

    this.filteredLogs = result;
    this.paginationConfig.totalItems = result.length;
    this.paginationConfig.currentPage = 1;
    this.updateDisplayedLogs();
  }

  updateDisplayedLogs() {
    const startIndex = (this.paginationConfig.currentPage - 1) * this.paginationConfig.itemsPerPage;
    const endIndex = startIndex + this.paginationConfig.itemsPerPage;
    this.displayedLogs = this.filteredLogs.slice(startIndex, endIndex);
    this.cdr.markForCheck();
  }

  getUserLabel(log: AdminLog): string {
    if (log.displayName) return log.displayName;
    if (log.userName) return log.userName;
    if (log.userEmail) {
      const parts = log.userEmail.split('@');
      return parts[0] ? parts[0] : log.userEmail;
    }
    return 'Usuario';
  }

  onSearchChange() {
    this.applyFilters();
  }

  onFilterChange() {
    this.applyFilters();
  }

  clearFilters() {
    this.searchTerm = '';
    this.selectedAction = '';
    this.selectedModule = '';
    this.applyFilters();
  }

  onPageChange(page: number) {
    this.paginationConfig.currentPage = page;
    this.updateDisplayedLogs();
  }

  onItemsPerPageChange(itemsPerPage: number) {
    this.paginationConfig.itemsPerPage = itemsPerPage;
    this.paginationConfig.currentPage = 1;
    this.applyFilters();
  }

  getActionIcon(action: string): string {
    switch (action) {
      case 'CREATE': return 'plus';
      case 'UPDATE': return 'edit-2';
      case 'DELETE': return 'trash-2';
      case 'LOGIN': return 'user-check';
      case 'LOGOUT': return 'log-out';
      case 'PAGE_VIEW': return 'eye';
      case 'UNAUTHORIZED': return 'alert-triangle';
      default: return 'activity';
    }
  }

  getPortalLabel(portal?: string): string {
    switch (portal) {
      case 'admin': return 'Admin';
      case 'operations': return 'Operaciones';
      case 'marketing': return 'Marketing';
      case 'customer-care': return 'Atención';
      case 'command-center': return 'Command Center';
      default: return 'Sistema';
    }
  }
}
