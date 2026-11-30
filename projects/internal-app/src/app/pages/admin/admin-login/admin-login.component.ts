import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.css'
})
export class AdminLoginComponent implements OnInit {
  authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private toast = inject(ToastService);
  
  loginForm!: FormGroup;
  showPassword = false;

  ngOnInit() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });

    this.route.queryParams.subscribe(params => {
      if (params['email']) {
        const rawEmail = String(params['email']).trim();
        this.loginForm.patchValue({ email: rawEmail });
      }
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async loginWithEmail() {
    if (this.loginForm.valid) {
      const { email, password } = this.loginForm.value;
      await this.authService.loginWithEmail(email, password);
    }
  }

  async handleForgotPassword(event?: Event) {
    if (event) event.preventDefault();
    const email = this.loginForm.get('email')?.value || '';
    if (!email.trim()) {
      this.toast.error('Por favor ingresa tu correo electrónico para recibir el enlace de acceso / contraseña.');
      return;
    }
    await this.authService.sendPasswordReset(email.trim());
  }

  loginWithGoogle() {
    this.authService.loginWithGoogle();
  }
}
