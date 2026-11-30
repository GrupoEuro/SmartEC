import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Auth, signInWithCustomToken } from '@angular/fire/auth';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-admin-activate',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './admin-activate.component.html',
  styleUrl: './admin-activate.component.css'
})
export class AdminActivateComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private functions = inject(Functions);
  private auth = inject(Auth);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);

  activateForm!: FormGroup;
  token = '';
  isLoading = true;
  isValid = false;
  errorReason = '';
  isSubmitting = false;
  isSuccessActivated = false;
  showPassword = false;

  email = '';
  displayName = '';
  role = '';

  ngOnInit() {
    this.activateForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });

    this.token = this.route.snapshot.queryParams['token'] || '';

    if (!this.token) {
      this.isLoading = false;
      this.isValid = false;
      this.errorReason = 'TOKEN_MISSING';
      this.cdr.markForCheck();
      return;
    }

    this.verifyToken();
  }

  passwordMatchValidator(g: FormGroup) {
    const pwd = g.get('password')?.value;
    const confirm = g.get('confirmPassword')?.value;
    return pwd === confirm ? null : { mismatch: true };
  }

  async verifyToken() {
    this.isLoading = true;
    try {
      const callable = httpsCallable<{ token: string }, { valid: boolean; email?: string; displayName?: string; role?: string; reason?: string }>(this.functions, 'validateActivationToken');
      const res = await callable({ token: this.token });

      if (res.data && res.data.valid) {
        this.isValid = true;
        this.email = res.data.email || '';
        this.displayName = res.data.displayName || this.email.split('@')[0];
        this.role = res.data.role || 'EDITOR';
      } else {
        this.isValid = false;
        this.errorReason = res.data?.reason || 'TOKEN_INVALID';
      }
    } catch (err: any) {
      console.error('Error validating activation token:', err);
      this.isValid = false;
      this.errorReason = 'SERVER_ERROR';
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async onActivate() {
    if (this.activateForm.invalid || this.isSubmitting || this.isSuccessActivated) {
      this.toast.error('Las contraseñas deben coincidir y tener al menos 6 caracteres.');
      return;
    }

    this.isSubmitting = true;
    const { password } = this.activateForm.value;

    try {
      const callable = httpsCallable<{ token: string; password: string }, { success: boolean; customToken: string; email: string }>(this.functions, 'activateUserWithToken');
      const res = await callable({ token: this.token, password });

      if (res.data && res.data.customToken) {
        this.isSuccessActivated = true;
        this.toast.success(`¡Bienvenido! Tu cuenta ${res.data.email} ha sido activada con éxito.`);

        // Authenticate client using Custom Token
        await signInWithCustomToken(this.auth, res.data.customToken);
        await this.router.navigate(['/portal']);
      } else {
        this.toast.error('No se pudo completar la activación. Intenta nuevamente.');
        this.isSubmitting = false;
      }
    } catch (err: any) {
      console.error('Activation error:', err);
      this.toast.error(`Error activando cuenta: ${err.message || 'Intente nuevamente'}`);
      this.isSubmitting = false;
    } finally {
      this.cdr.detectChanges();
    }
  }

  loginWithGoogle() {
    this.authService.loginWithGoogle();
  }
}
