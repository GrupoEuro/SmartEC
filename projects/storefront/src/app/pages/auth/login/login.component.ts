import { Component, OnInit, OnDestroy, signal, effect, inject } from '@angular/core';
// Trigger rebuild
import { CommonModule, NgClass, NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '@lib/core';
import { TranslateModule } from '@ngx-translate/core';
import { trigger, state, style, transition, animate } from '@angular/animations';
import { AppIconComponent } from '@lib/ui-kit';
import { ToastService } from '@lib/core';

@Component({
    selector: 'app-login',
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
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.css']
})
export class LoginComponent {
    private auth = inject(AuthService);
    private fb = inject(FormBuilder);
    private router = inject(Router);

    private toast = inject(ToastService);

    isRegister = signal(false);
    isLoading = signal(false);

    loginForm: FormGroup;
    registerForm: FormGroup;

    constructor() {
        // If already logged in or impersonating, redirect
        if (this.auth.currentUser() || this.auth.isImpersonating) {
            this.router.navigate(['/account']);
        }

        this.loginForm = this.fb.group({
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(6)]]
        });

        this.registerForm = this.fb.group({
            displayName: ['', [Validators.required, Validators.minLength(2)]],
            email: ['', [Validators.required, Validators.email]],
            password: ['', [Validators.required, Validators.minLength(6)]],
            confirmPassword: ['', [Validators.required]]
        });
    }

    toggleMode() {
        this.isRegister.set(!this.isRegister());
    }

    authError = signal<string | null>(null);

    async onLogin() {
        this.authError.set(null);
        if (this.loginForm.invalid) {
            this.loginForm.markAllAsTouched();
            return;
        }

        this.isLoading.set(true);
        const { email, password } = this.loginForm.value;

        try {
            await this.auth.loginWithEmail(email, password);
        } catch (error: any) {
            let msg = error.message || 'An error occurred during login.';
            if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                msg = 'Invalid email or password. Please try again.';
            } else if (error.code === 'auth/too-many-requests') {
                msg = 'Access to this account has been temporarily disabled due to many failed login attempts. You can immediately restore it by resetting your password or you can try again later.';
            }
            this.authError.set(msg);
        } finally {
            this.isLoading.set(false);
        }
    }

    async onRegister() {
        if (this.registerForm.invalid) {
            this.registerForm.markAllAsTouched();
            return;
        }

        const { displayName, email, password, confirmPassword } = this.registerForm.value;

        if (password !== confirmPassword) {
            this.toast.error('Las contraseñas no coinciden');
            return;
        }

        this.isLoading.set(true);
        await this.auth.registerWithEmail(email, password, displayName);
        this.isLoading.set(false);
    }

    async onGoogleLogin() {
        this.isLoading.set(true);
        await this.auth.loginWithGoogle();
        this.isLoading.set(false);
    }
}
