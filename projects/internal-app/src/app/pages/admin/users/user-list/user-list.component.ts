import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { UserManagementService } from '../../../../core/services/user-management.service';
import { ToastService } from '../../../../core/services/toast.service';
import { TranslateModule } from '@ngx-translate/core';
import { UserProfile, UserRole, PORTAL_DEFINITIONS, PortalDefinition } from '../../../../core/models/user.model';
import { AuthService } from '../../../../core/services/auth.service';
import { Observable, firstValueFrom } from 'rxjs';
import { map } from 'rxjs/operators';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { AdminPageHeaderComponent } from '../../shared/admin-page-header/admin-page-header.component';
import { PaginationComponent, PaginationConfig } from '../../shared/pagination/pagination.component';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';

export function strictNoAccentsEmailValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
        const val = control.value;
        if (!val) return null;
        const str = String(val).trim();

        if (/[áéíóúÁÉÍÓÚñÑ]/.test(str)) {
            return { hasAccents: true };
        }

        const strictEmailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!strictEmailRegex.test(str)) {
            return { invalidEmail: true };
        }

        return null;
    };
}

@Component({
    selector: 'app-user-list',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormsModule, TranslateModule, AdminPageHeaderComponent, PaginationComponent, AppIconComponent],
    templateUrl: './user-list.component.html',
    styleUrls: ['./user-list.component.css']
})
export class UserListComponent implements OnInit {
    private userService = inject(UserManagementService);
    private toast = inject(ToastService);
    private fb = inject(FormBuilder);
    private authService = inject(AuthService);
    private cdr = inject(ChangeDetectorRef);

    // Data
    users: UserProfile[] = [];
    filteredUsers: UserProfile[] = [];
    paginatedUsers: UserProfile[] = [];

    // Check if current user is SUPER_ADMIN
    isSuperAdmin$: Observable<boolean> = this.authService.userProfile$.pipe(
        map(profile => profile?.role === 'SUPER_ADMIN')
    );

    // Modal State
    showInviteModal = false;
    inviteForm: FormGroup;
    isSubmitting = false;

    // Edit state
    editingUserId: string | null = null;
    editingName: string = '';

    roles: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'MANAGER', 'OPERATIONS'];

    // Portal Permissions Modal State
    portalDefinitions = PORTAL_DEFINITIONS;
    showPortalModal = false;
    portalModalUser: UserProfile | null = null;
    selectedPortalsMap: Record<string, boolean> = {};
    inviteSelectedPortals: Record<string, boolean> = {};
    isSavingPortals = false;

    // IT Support Direct Password Assignment Modal State
    showPasswordModal = false;
    passwordModalUser: UserProfile | null = null;
    assignedPassword = '';
    showAssignedPassword = false;
    isAssigningPassword = false;
    lastAssignedCredentialsCopied = false;

    // Filtering & Pagination
    searchTerm = '';
    selectedRole = '';
    selectedStatus = '';

    sortField: string = 'name';
    sortDirection: 'asc' | 'desc' = 'asc';

    paginationConfig: PaginationConfig = {
        currentPage: 1,
        itemsPerPage: 20,
        totalItems: 0
    };

    getUserPortalsCount(user: UserProfile): number {
        return this.portalDefinitions.filter(p => this.hasUserPortalAccess(user, p.id)).length;
    }

    getUserPortals(user: UserProfile): PortalDefinition[] {
        return this.portalDefinitions.filter(p => this.hasUserPortalAccess(user, p.id));
    }

    isLoading = true;

    constructor() {
        this.inviteForm = this.fb.group({
            email: ['', [Validators.required, strictNoAccentsEmailValidator()]],
            role: ['ADMIN', Validators.required]
        });
    }

    getEmailErrorMessage(): string | null {
        const control = this.inviteForm.get('email');
        if (!control || (!control.touched && !control.dirty && !control.value)) return null;

        const val = control.value || '';
        if (!val.trim() && (control.touched || control.dirty)) {
            return 'El correo electrónico es obligatorio.';
        }

        if (control.hasError('hasAccents') || /[áéíóúÁÉÍÓÚñÑ]/.test(val)) {
            return '❌ El correo no debe contener acentos o tildes (ej. usa "lider" en lugar de "líder").';
        }

        if (control.hasError('invalidEmail') || (val.trim() && control.invalid)) {
            return '⚠️ Formato de correo inválido (ej. usuario@dominio.com).';
        }

        return null;
    }

    ngOnInit() {
        this.loadUsers();
    }

    loadUsers() {
        this.isLoading = true;
        this.cdr.markForCheck(); // Signal update
        this.userService.getStaff().subscribe({
            next: (users) => {
                console.log('Staff loaded:', users.length, users);
                this.users = users || [];
                this.applyFilters();
                this.isLoading = false;
                this.cdr.detectChanges(); // Force update
            },
            error: (err) => {
                console.error('Error loading users:', err);
                this.toast.error('Failed to load users');
                this.isLoading = false;
                this.cdr.detectChanges();
            }
        });
    }

    applyFilters() {
        let filtered = [...this.users];

        // 1. Search
        if (this.searchTerm.trim()) {
            const searchLower = this.searchTerm.toLowerCase();
            filtered = filtered.filter(u =>
                (u.email && u.email.toLowerCase().includes(searchLower)) ||
                (u.displayName && u.displayName.toLowerCase().includes(searchLower))
            );
        }

        // 2. Role Filter
        if (this.selectedRole) {
            filtered = filtered.filter(u => u.role === this.selectedRole);
        }

        // 3. Status Filter
        if (this.selectedStatus) {
            const isActive = this.selectedStatus === 'active';
            filtered = filtered.filter(u => u.isActive === isActive);
        }

        // 4. Sort
        filtered = this.sortUsers(filtered);

        this.filteredUsers = filtered;
        this.paginationConfig.totalItems = filtered.length;
        this.applyPagination();
    }

    sortUsers(users: UserProfile[]): UserProfile[] {
        return users.sort((a, b) => {
            let comparison = 0;
            if (this.sortField === 'name') {
                const nameA = a.displayName || a.email || '';
                const nameB = b.displayName || b.email || '';
                comparison = nameA.localeCompare(nameB);
            } else if (this.sortField === 'lastLogin') {
                const dateA = a.lastLogin ? new Date(a.lastLogin).getTime() : 0;
                const dateB = b.lastLogin ? new Date(b.lastLogin).getTime() : 0;
                comparison = dateA - dateB;
            }
            return this.sortDirection === 'asc' ? comparison : -comparison;
        });
    }

    applyPagination() {
        const start = (this.paginationConfig.currentPage - 1) * this.paginationConfig.itemsPerPage;
        const end = start + this.paginationConfig.itemsPerPage;
        this.paginatedUsers = this.filteredUsers.slice(start, end);
        this.cdr.markForCheck();
    }

    // Modal Control
    openInviteModal() {
        this.inviteSelectedPortals = {};
        this.showInviteModal = true;
    }

    closeInviteModal() {
        this.showInviteModal = false;
        this.inviteForm.reset({ role: 'ADMIN' });
        this.inviteSelectedPortals = {};
    }

    toggleInvitePortal(portalId: string) {
        this.inviteSelectedPortals[portalId] = !this.inviteSelectedPortals[portalId];
        this.cdr.markForCheck();
    }

    async onInvite() {
        if (this.inviteForm.invalid) {
            this.toast.error('Por favor ingrese un correo electrónico válido (ej. correo@ejemplo.com).');
            return;
        }

        this.isSubmitting = true;
        const rawEmail = this.inviteForm.value.email || '';
        const role = this.inviteForm.value.role;
        const cleanEmail = rawEmail.trim().toLowerCase();
        const portals = Object.keys(this.inviteSelectedPortals).filter(id => this.inviteSelectedPortals[id]);

        try {
            await firstValueFrom(this.userService.inviteUser(cleanEmail, role, portals.length ? portals : undefined));
            
            // Trigger Firebase Auth password setup email directly to user's inbox
            try {
                await this.authService.sendPasswordReset(cleanEmail);
            } catch (e) {
                console.warn('Password setup email warning (user can still use Google SSO):', e);
            }

            this.toast.success(`Invitación creada y correo enviado a ${cleanEmail}`);
            this.closeInviteModal();
            this.loadUsers(); // Reload list
        } catch (error: any) {
            console.error('Error inviting user:', error);
            this.toast.error(`Error al enviar la invitación: ${error.message || 'Error de permisos'}`);
        } finally {
            this.isSubmitting = false;
            this.cdr.detectChanges();
        }
    }

    isInternalDomain(email?: string): boolean {
        if (!email) return false;
        const lower = email.toLowerCase().trim();
        return lower.endsWith('@importadoraeuro.com') || lower.endsWith('@eurollantas.com');
    }

    openPasswordModal(user: UserProfile) {
        this.passwordModalUser = user;
        this.assignedPassword = this.generateSecurePassword();
        this.showAssignedPassword = true;
        this.lastAssignedCredentialsCopied = false;
        this.showPasswordModal = true;
        this.cdr.markForCheck();
    }

    closePasswordModal() {
        this.showPasswordModal = false;
        this.passwordModalUser = null;
        this.assignedPassword = '';
        this.showAssignedPassword = false;
        this.lastAssignedCredentialsCopied = false;
        this.cdr.markForCheck();
    }

    generateSecurePassword(): string {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
        const specials = '!@#$*';
        let res = 'Euro.';
        for (let i = 0; i < 3; i++) {
            res += letters.charAt(Math.floor(Math.random() * letters.length));
        }
        res += specials.charAt(Math.floor(Math.random() * specials.length));
        res += Math.floor(100 + Math.random() * 900);
        return res;
    }

    regeneratePassword() {
        this.assignedPassword = this.generateSecurePassword();
        this.lastAssignedCredentialsCopied = false;
        this.cdr.markForCheck();
    }

    async copyAssignedCredentials() {
        if (!this.passwordModalUser) return;
        const email = this.passwordModalUser.email;
        const name = this.passwordModalUser.displayName || email.split('@')[0];
        const text = `Hola ${name}! 👋\n\nAquí tienes tus credenciales de acceso para el portal de Importadora Euro:\n\n🌐 Portal: https://app.importadoraeuro.com/admin/login\n📧 Usuario: ${email}\n🔑 Contraseña: ${this.assignedPassword}\n\n⚠️ Por favor guarda tus datos en un lugar seguro.`;

        try {
            await navigator.clipboard.writeText(text);
            this.lastAssignedCredentialsCopied = true;
            this.toast.success('¡Credenciales copiadas al portapapeles! Listo para enviar por WhatsApp o Teams.');
        } catch (e) {
            window.prompt('Copia tus credenciales:', text);
        }
        this.cdr.markForCheck();
    }

    async onConfirmAssignPassword() {
        if (!this.passwordModalUser || !this.assignedPassword) return;
        if (this.assignedPassword.length < 6) {
            this.toast.error('La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        this.isAssigningPassword = true;
        try {
            await this.userService.adminSetUserPassword(
                this.passwordModalUser.uid,
                this.passwordModalUser.email,
                this.assignedPassword
            );
            this.toast.success(`Contraseña asignada con éxito para ${this.passwordModalUser.email}`);
            await this.copyAssignedCredentials();
            this.closePasswordModal();
        } catch (error: any) {
            console.error('Error assigning password:', error);
            this.toast.error(`Error al asignar contraseña: ${error.message || 'Intente nuevamente'}`);
        } finally {
            this.isAssigningPassword = false;
            this.cdr.detectChanges();
        }
    }

    async resendEmailInvite(user: UserProfile) {
        if (!user.email) {
            this.toast.error('Este usuario no tiene un correo asignado.');
            return;
        }

        try {
            // First attempt 100% reliable reset dispatch via Resend
            const res = await this.userService.requestSelfPasswordReset(user.email, 'admin');
            this.toast.success(res?.message || `Correo de restablecimiento seguro enviado a ${user.email}`);
        } catch (err: any) {
            console.warn('Backend requestSelfPasswordReset failed, attempting authService fallback:', err);
            try {
                await this.authService.sendPasswordReset(user.email);
                this.toast.success(`Correo de acceso y restablecimiento enviado a ${user.email}`);
            } catch (fallbackErr: any) {
                console.error('Fallback error:', fallbackErr);
                if (fallbackErr?.code === 'auth/user-not-found' || fallbackErr?.message?.includes('user-not-found')) {
                    this.toast.warning(`Generando enlace de activación directo para WhatsApp...`);
                    await this.copyWhatsAppInviteLink(user);
                } else {
                    this.toast.error(`Error al enviar correo: ${fallbackErr?.message || 'Intente nuevamente'}`);
                }
            }
        }
    }

    private functions = inject(Functions);

    async copyWhatsAppInviteLink(user: UserProfile) {
        if (!user.email) {
            this.toast.error('Este usuario no tiene un correo asignado.');
            return;
        }

        const rawEmail = user.email.trim().toLowerCase();
        const cleanEmail = rawEmail.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        let activationUrl = `https://app.importadoraeuro.com/admin/login?email=${encodeURIComponent(cleanEmail)}`;

        try {
            const callable = httpsCallable<{ email: string }, { success: boolean; token: string }>(this.functions, 'createWhatsAppInviteToken');
            const res = await callable({ email: cleanEmail });

            if (res.data && res.data.token) {
                activationUrl = `https://app.importadoraeuro.com/admin/activate?token=${res.data.token}`;
            }
        } catch (e: any) {
            console.warn('Error generating WhatsApp activation token:', e);
        }

        const waText = `Hola! 👋 Te comparto tu enlace de activación para el portal de Importadora Euro:\n\n📧 Correo: ${cleanEmail}\n🔗 Enlace de Activación: ${activationUrl}\n\n⏳ Importante: Este enlace es seguro y vence en 4 horas.`;

        try {
            await navigator.clipboard.writeText(waText);
            this.toast.success('¡Enlace de activación copiado al portapapeles! Vence en 4 horas. Listo para pegar (Ctrl+V / Cmd+V).');
        } catch (err) {
            console.error('Clipboard copy failed:', err);
            window.prompt('Copia este mensaje para WhatsApp:', waText);
        }
    }

    // Portal Permissions Modal
    openPortalModal(user: UserProfile) {
        this.portalModalUser = user;
        this.selectedPortalsMap = {};
        const allowed = user.allowedPortals;

        for (const p of PORTAL_DEFINITIONS) {
            if (allowed && allowed.length > 0) {
                this.selectedPortalsMap[p.id] = allowed.includes(p.id);
            } else {
                this.selectedPortalsMap[p.id] = this.authService.hasPortalAccess(user, p.id);
            }
        }
        this.showPortalModal = true;
        this.cdr.markForCheck();
    }

    closePortalModal() {
        this.showPortalModal = false;
        this.portalModalUser = null;
        this.selectedPortalsMap = {};
    }

    togglePortalInModal(portalId: string) {
        this.selectedPortalsMap[portalId] = !this.selectedPortalsMap[portalId];
        this.cdr.markForCheck();
    }

    async savePortals() {
        if (!this.portalModalUser) return;
        this.isSavingPortals = true;
        const selected = Object.keys(this.selectedPortalsMap).filter(id => this.selectedPortalsMap[id]);

        try {
            await firstValueFrom(this.userService.updateUserPortals(this.portalModalUser.uid, selected));
            this.portalModalUser.allowedPortals = selected;
            this.toast.success(`Permisos de portales actualizados para ${this.portalModalUser.displayName || this.portalModalUser.email}`);
            this.closePortalModal();
            this.loadUsers();
        } catch (err) {
            console.error('Error saving portals:', err);
            this.toast.error('Error al actualizar permisos de portales');
        } finally {
            this.isSavingPortals = false;
            this.cdr.detectChanges();
        }
    }

    hasUserPortalAccess(user: UserProfile, portalId: string): boolean {
        return this.authService.hasPortalAccess(user, portalId);
    }

    async toggleStatus(user: UserProfile) {
        try {
            await this.userService.toggleUserStatus(user.uid, !user.isActive);
            user.isActive = !user.isActive; // Optimistic update
            this.toast.success(`User ${user.isActive ? 'activated' : 'deactivated'}`); // Fix logic text
            this.cdr.detectChanges();
        } catch (error) {
            this.toast.error('Failed to update status');
            // Revert if needed, or just reload
            this.loadUsers();
        }
    }

    async updateRoleFromModel(user: UserProfile, newRole: UserRole) {
        const originalRole = user.role;

        // Check if I am super admin
        this.isSuperAdmin$.subscribe(async (isSuper) => {
            if (!isSuper) {
                this.toast.error('Only Super Admins can change user roles');
                user.role = originalRole;
                this.cdr.detectChanges();
                return;
            }

            try {
                await this.userService.updateUserRole(user.uid, newRole);
                user.role = newRole; // Optimistic
                this.toast.success('Role updated');
            } catch (error) {
                this.toast.error('Failed to update role');
                user.role = originalRole;
            }
            this.cdr.detectChanges();
        });
    }

    startEdit(user: UserProfile) {
        this.editingUserId = user.uid;
        this.editingName = user.displayName || '';
    }

    cancelEdit() {
        this.editingUserId = null;
        this.editingName = '';
    }

    async saveDisplayName(user: UserProfile) {
        if (!this.editingName.trim()) {
            this.toast.error('Name cannot be empty');
            return;
        }

        try {
            await this.userService.updateDisplayName(user.uid, this.editingName.trim());
            this.toast.success('Name updated');
            user.displayName = this.editingName.trim(); // Optimistic
            this.editingUserId = null;
            this.editingName = '';
            this.cdr.detectChanges();
        } catch (error) {
            this.toast.error('Failed to update name');
        }
    }

    onSearchChange() {
        this.paginationConfig.currentPage = 1;
        this.applyFilters();
    }

    onFilterChange() {
        this.paginationConfig.currentPage = 1;
        this.applyFilters();
    }

    onSortChange(field: string) {
        if (this.sortField === field) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortField = field;
            this.sortDirection = 'asc';
        }
        this.applyFilters();
    }

    onPageChange(page: number) {
        this.paginationConfig.currentPage = page;
        this.applyPagination();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    onItemsPerPageChange(itemsPerPage: number) {
        this.paginationConfig.itemsPerPage = itemsPerPage;
        this.paginationConfig.currentPage = 1;
        this.applyFilters();
    }
}
