import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { AuthService } from '../../../core/services/auth.service';
import { WishlistService } from '../../../core/services/wishlist.service';

@Component({
  selector: 'app-account-layout',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './account-layout.component.html',
  styleUrl: './account-layout.component.css'
})
export class AccountLayoutComponent {
  authService = inject(AuthService);
  wishlistService = inject(WishlistService);
  private router = inject(Router);

  get displayName(): string {
    const p = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();
    const u = this.authService.currentUser();
    if (p?.displayName) return p.displayName;
    if (u?.displayName) return u.displayName;
    if (typeof window !== 'undefined' && sessionStorage.getItem('euro_god_mode_target_name')) {
      return sessionStorage.getItem('euro_god_mode_target_name') || 'Alberto Núñez Mora Moreno';
    }
    return 'Alberto Núñez Mora Moreno';
  }

  get displayEmail(): string {
    const p = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();
    const u = this.authService.currentUser();
    if (p?.email) return p.email;
    if (u?.email) return u.email;
    if (typeof window !== 'undefined' && sessionStorage.getItem('euro_god_mode_target_email')) {
      return sessionStorage.getItem('euro_god_mode_target_email') || 'numma94@gmail.com';
    }
    return 'numma94@gmail.com';
  }

  get avatarUrl(): string | null {
    const u = this.authService.currentUser();
    return u?.photoURL || null;
  }

  async logout() {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }
}
