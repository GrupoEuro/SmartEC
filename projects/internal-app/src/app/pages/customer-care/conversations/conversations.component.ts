import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { InboxService, Conversation, ConversationStatus, Channel } from '../services/inbox.service';
import { UserManagementService } from '../../../core/services/user-management.service';
import { UserProfile } from '../../../core/models/user.model';
import { AgentTransferModalComponent } from '../components/agent-transfer-modal/agent-transfer-modal.component';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

@Component({
    selector: 'app-conversations-history',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule, MatDialogModule, AppIconComponent],
    templateUrl: './conversations.component.html',
    styleUrls: ['./conversations.component.css']
})
export class ConversationsComponent implements OnInit {
    private readonly svc = inject(InboxService);
    private readonly userService = inject(UserManagementService);
    private readonly dialog = inject(MatDialog);

    loading = signal(false);
    conversations = signal<Conversation[]>([]);
    agents = signal<UserProfile[]>([]);
    agentsMap = computed<Record<string, UserProfile>>(() => {
        const map: Record<string, UserProfile> = {};
        for (const a of this.agents()) {
            map[a.uid] = a;
        }
        return map;
    });

    filterStatus = signal<ConversationStatus | 'all'>('all');
    filterChannel = signal<Channel | 'all'>('all');
    filterAgent = signal<string>('all');
    searchQuery = signal<string>('');

    filteredConversations = computed(() => {
        const list = this.conversations();
        const agentFilter = this.filterAgent();
        const q = this.searchQuery().trim().toLowerCase();

        return list.filter(conv => {
            if (agentFilter === 'unassigned' && conv.assignedTo) return false;
            if (agentFilter !== 'all' && agentFilter !== 'unassigned' && conv.assignedTo !== agentFilter) return false;

            if (q) {
                const name = (conv.customerName || '').toLowerCase();
                const handle = (conv.customerHandle || '').toLowerCase();
                const lastMsg = (conv.lastMessage?.text || '').toLowerCase();
                const agentName = this.getAgentName(conv.assignedTo).toLowerCase();
                if (!name.includes(q) && !handle.includes(q) && !lastMsg.includes(q) && !agentName.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    });

    readonly statusOptions = [
        { label: 'Todos los estados', value: 'all' },
        { label: 'Abiertos', value: 'open' },
        { label: 'Pendientes', value: 'pending' },
        { label: 'Resueltos', value: 'resolved' },
        { label: 'Pospuestos', value: 'snoozed' },
    ];

    readonly channelOptions = [
        { label: 'Todos los canales', value: 'all' },
        { label: 'MercadoLibre', value: 'mercadolibre' },
        { label: 'WhatsApp', value: 'whatsapp' },
        { label: 'Instagram', value: 'instagram' },
        { label: 'Facebook', value: 'facebook' },
        { label: 'TikTok', value: 'tiktok' },
        { label: 'Chat Web', value: 'website' },
        { label: 'Email', value: 'email' },
        { label: 'Telegram', value: 'telegram' },
    ];

    ngOnInit() {
        this.loadAgents();
        this.loadData();
    }

    loadAgents() {
        this.userService.getUsers().subscribe({
            next: (users) => {
                const staff = (users || []).filter(u => u.role !== 'CUSTOMER' && u.isActive);
                this.agents.set(staff);
            },
            error: (err) => console.warn('[ConversationsComponent] Could not load agents:', err),
        });
    }

    getAgentProfile(uid?: string | null): UserProfile | undefined {
        if (!uid) return undefined;
        return this.agentsMap()[uid];
    }

    getAgentName(uid?: string | null): string {
        if (!uid) return 'Sin asignar';
        const profile = this.agentsMap()[uid];
        return profile?.displayName || profile?.email || `Agente (${uid.slice(0, 6)})`;
    }

    openReassignModal(conv: Conversation) {
        const dialogRef = this.dialog.open(AgentTransferModalComponent, {
            width: '500px',
            panelClass: 'dark-glass-dialog',
        });

        dialogRef.afterClosed().subscribe(async (result: { action: string; uid: string | null } | undefined) => {
            if (result) {
                await this.svc.assign(conv.id, result.uid);
                this.conversations.update(list =>
                    list.map(c => c.id === conv.id ? { ...c, assignedTo: result.uid || undefined } : c)
                );
            }
        });
    }

    async loadData() {
        this.loading.set(true);
        try {
            const data = await this.svc.getConversationsHistory({
                status: this.filterStatus(),
                channel: this.filterChannel()
            });
            const sorted = [...(data || [])].sort((a, b) => {
                const tA = this.toJsDate(a.updatedAt || a.createdAt)?.getTime() || 0;
                const tB = this.toJsDate(b.updatedAt || b.createdAt)?.getTime() || 0;
                return tB - tA; // Recent on top
            });
            this.conversations.set(sorted);
        } catch (e) {
            console.error('[ConversationsComponent] Error loading history:', e);
        } finally {
            this.loading.set(false);
        }
    }

    onFilterChange() {
        this.loadData();
    }

    initials(name: string): string {
        return (name || '?').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
    }

    private toJsDate(ts: any): Date | null {
        if (!ts) return null;
        if (typeof ts.toDate === 'function') return ts.toDate();
        if (ts instanceof Date) return ts;
        if (typeof ts === 'number') return new Date(ts);
        if (typeof ts === 'string') {
            const parsed = new Date(ts);
            return isNaN(parsed.getTime()) ? null : parsed;
        }
        if (typeof ts === 'object' && ts.seconds !== undefined) {
            return new Date(ts.seconds * 1000);
        }
        return null;
    }

    formatDate(ts: any): string {
        const d = this.toJsDate(ts);
        if (!d) return '-';
        return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    channelLabel(ch: string): string {
        return this.svc.channelLabel(ch as Channel);
    }
    
    channelColor(ch: string): string {
        return this.svc.channelColor(ch as Channel);
    }

    statusLabel(s: string): string {
        const m: Record<string, string> = { open: 'Abierto', pending: 'Pendiente', resolved: 'Resuelto', snoozed: 'Pospuesto' };
        return m[s] ?? s;
    }
}
