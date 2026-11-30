import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { EmailCommunicationService, EmailTemplate } from '../../../../../core/services/email-communication.service';
import { UserManagementService } from '../../../../../core/services/user-management.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { SecretsService } from '../../../../../core/services/config/secrets.service';
import { UserProfile } from '../../../../../core/models/user.model';
import { AppIconComponent } from '../../../../../shared/components/app-icon/app-icon.component';

@Component({
    selector: 'app-email-communications',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, TranslateModule, AppIconComponent],
    templateUrl: './email-communications.component.html',
    styleUrls: ['./email-communications.component.css']
})
export class EmailCommunicationsComponent implements OnInit {
    private emailService = inject(EmailCommunicationService);
    private userService = inject(UserManagementService);
    private toast = inject(ToastService);
    private secrets = inject(SecretsService);
    private sanitizer = inject(DomSanitizer);

    // State Signals
    templates = signal<EmailTemplate[]>([]);
    selectedTemplateId = signal<string>('welcome_customer');
    
    // Form Inputs
    subjectInput = signal<string>('');
    htmlContentInput = signal<string>('');
    promoCodeInput = signal<string>('EURO10');
    targetAudience = signal<'all' | 'vip' | 'inactive' | 'new'>('all');
    
    // Test Email
    testRecipientEmail = signal<string>('saul@test.com');
    isSendingTest = signal<boolean>(false);
    
    // Campaign Execution
    customers = signal<UserProfile[]>([]);
    isSendingCampaign = signal<boolean>(false);
    campaignProgress = signal<{ sent: number; total: number; currentCustomer: string }>({ sent: 0, total: 0, currentCustomer: '' });
    
    // Provider Connection
    isConfigured = signal<boolean>(false);

    // Sample Customer for Live Preview
    sampleCustomer: Partial<UserProfile> = {
        displayName: 'Alberto Núñez Mora',
        email: 'alberto.nunez@example.com',
        phone: '4444116528',
        stats: {
            totalOrders: 4,
            totalSpend: 18450,
            averageOrderValue: 4612.5,
            lastOrderDate: new Date('2026-08-11'),
            pendingBalance: 0
        }
    };

    // Live HTML Preview
    renderedPreviewSubject = computed(() => {
        return this.emailService.renderTemplate(this.subjectInput(), this.sampleCustomer, this.promoCodeInput());
    });

    renderedPreviewHtml = computed<SafeHtml>(() => {
        const raw = this.emailService.renderTemplate(this.htmlContentInput(), this.sampleCustomer, this.promoCodeInput());
        return this.sanitizer.bypassSecurityTrustHtml(raw);
    });

    // Targeted Customer Count
    targetedCustomers = computed(() => {
        const all = this.customers();
        const aud = this.targetAudience();

        if (aud === 'all') return all;
        if (aud === 'vip') return all.filter(c => (c.stats?.totalSpend || 0) >= 15000);
        if (aud === 'inactive') {
            const sixtyDaysAgo = new Date();
            sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
            return all.filter(c => !c.stats?.lastOrderDate || new Date(c.stats.lastOrderDate as any) < sixtyDaysAgo);
        }
        if (aud === 'new') {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            return all.filter(c => c.createdAt && new Date(c.createdAt as any) >= thirtyDaysAgo);
        }
        return all;
    });

    availableMergeTags = [
        { tag: '{{customer.displayName}}', label: 'Nombre del Cliente', sample: 'Alberto Núñez' },
        { tag: '{{customer.email}}', label: 'Correo Electrónico', sample: 'alberto@example.com' },
        { tag: '{{customer.totalOrders}}', label: 'Total de Pedidos', sample: '4 pedidos' },
        { tag: '{{customer.totalSpend}}', label: 'Gasto Total Acumulado', sample: '$18,450.00 MXN' },
        { tag: '{{customer.lastOrderDate}}', label: 'Fecha de Último Pedido', sample: '11 de agosto de 2026' },
        { tag: '{{promo.couponCode}}', label: 'Código de Cupón Promo', sample: 'EURO10' },
        { tag: '{{company.name}}', label: 'Nombre de Empresa', sample: 'Importadora Euro / Eurollantas' }
    ];

    async ngOnInit() {
        const conf = await this.secrets.getConfig();
        this.isConfigured.set(!!(conf.email?.apiKey));

        const tmpls = this.emailService.getTemplates();
        this.templates.set(tmpls);

        if (tmpls.length > 0) {
            this.selectTemplate(tmpls[0].id);
        }

        this.loadCustomers();
    }

    loadCustomers() {
        this.userService.getCustomers().subscribe({
            next: (custs) => this.customers.set(custs),
            error: () => this.toast.error('Error al cargar lista de clientes')
        });
    }

    selectTemplate(templateId: string) {
        this.selectedTemplateId.set(templateId);
        const tmpl = this.templates().find(t => t.id === templateId);
        if (tmpl) {
            this.subjectInput.set(tmpl.subject);
            this.htmlContentInput.set(tmpl.html);
        }
    }

    insertTag(tag: string) {
        this.htmlContentInput.update(curr => curr + ' ' + tag);
    }

    async sendTestEmail() {
        if (!this.testRecipientEmail()) {
            this.toast.error('Ingresa un correo electrónico válido para la prueba');
            return;
        }

        this.isSendingTest.set(true);

        const res = await this.emailService.sendEmail({
            to: this.testRecipientEmail().trim(),
            subject: this.subjectInput(),
            html: this.htmlContentInput(),
            customer: this.sampleCustomer,
            promoCode: this.promoCodeInput()
        });

        this.isSendingTest.set(false);

        if (res.success) {
            this.toast.success(` Correo de prueba enviado exitosamente a ${this.testRecipientEmail()}`);
        } else {
            this.toast.error(`Error al enviar correo de prueba: ${res.error}`);
        }
    }

    async startCampaignBroadcast() {
        const recipients = this.targetedCustomers();
        if (recipients.length === 0) {
            this.toast.error('No hay clientes en el segmento seleccionado');
            return;
        }

        if (!confirm(`¿Estás seguro de enviar este correo a ${recipients.length} clientes seleccionados?`)) {
            return;
        }

        this.isSendingCampaign.set(true);
        this.campaignProgress.set({ sent: 0, total: recipients.length, currentCustomer: '' });

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < recipients.length; i++) {
            const cust = recipients[i];
            this.campaignProgress.set({
                sent: i + 1,
                total: recipients.length,
                currentCustomer: cust.displayName || cust.email
            });

            const res = await this.emailService.sendEmail({
                to: cust.email,
                subject: this.subjectInput(),
                html: this.htmlContentInput(),
                customer: cust,
                promoCode: this.promoCodeInput()
            });

            if (res.success) {
                successCount++;
            } else {
                failCount++;
            }

            // Small delay between API dispatches to prevent rate-limit throttling
            await new Promise(r => setTimeout(r, 200));
        }

        this.isSendingCampaign.set(false);
        this.toast.success(`Campaña completada: ${successCount} enviados exitosamente, ${failCount} fallidos.`);
    }
}
