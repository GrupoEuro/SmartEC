import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { TranslateModule } from '@ngx-translate/core';
import { trigger, transition, style, animate } from '@angular/animations';
import { AppIconComponent } from '@lib/ui-kit';
import { ToastService } from '@lib/core';

@Component({
    selector: 'app-forgot-password',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, RouterModule, TranslateModule, AppIconComponent],
    animations: [
        trigger('fadeSlide', [
            transition(':enter', [
                style({ opacity: 0, transform: 'translateY(20px)' }),
                animate('400ms cubic-bezier(0.25, 0.8, 0.25, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
            ])
        ])
    ],
    templateUrl: './forgot-password.component.html',
    styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent {
    private auth = inject(AuthService);
    private fb = inject(FormBuilder);
    private toast = inject(ToastService);

    forgotForm: FormGroup;
    isLoading = signal(false);
    isSubmitted = signal(false);
    submittedEmail = signal('');
    errorMessage = signal<string | null>(null);

    constructor() {
        this.forgotForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]]
        });
    }

    async onSubmit() {
        this.errorMessage.set(null);
        if (this.forgotForm.invalid) {
            this.forgotForm.markAllAsTouched();
            return;
        }

        const email = this.forgotForm.value.email?.trim() || '';
        this.isLoading.set(true);

        try {
            await this.auth.sendPasswordReset(email);
            this.submittedEmail.set(email);
            this.isSubmitted.set(true);
        } catch (error: any) {
            console.error('[ForgotPassword] Error:', error);
            this.errorMessage.set(error?.message || 'Error al enviar el enlace. Intenta nuevamente.');
        } finally {
            this.isLoading.set(false);
        }
    }
}
