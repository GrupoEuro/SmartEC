import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Auth, signOut } from '@angular/fire/auth';
import { AuthService } from '../services/auth.service';
import { map, switchMap, take } from 'rxjs/operators';
import { ToastService } from '../services/toast.service';

export const adminGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const auth = inject(Auth);
  const toast = inject(ToastService);

  const checkProfile = (profile: any) => {
    // 1. Not logged in
    if (!profile) {
      router.navigate(['/admin/login'], { queryParams: { returnUrl: state.url } });
      return false;
    }

    // 2. Logged in but is a customer with no portal access — force sign out
    const hasStaffAccess = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'OPERATIONS', 'EDITOR', 'MARKETING'].includes(profile.role) || (profile.allowedPortals && profile.allowedPortals.length > 0);
    if (!hasStaffAccess) {
      toast.error('Access denied. This portal is for internal staff only.');
      signOut(auth).then(() => router.navigate(['/admin/login']));
      return false;
    }

    // 3. Account deactivated
    if (!profile.isActive) {
      toast.error('Your account has been deactivated. Contact an administrator.');
      signOut(auth).then(() => router.navigate(['/admin/login']));
      return false;
    }

    return true;
  };

  // Fast path: if signals are already populated and Firebase user is present
  const syncProfile = authService.realAdminProfile?.() || authService.currentProfile();
  if (syncProfile !== null && authService.currentUser() !== null) {
    return checkProfile(syncProfile);
  }

  // Wait for Firebase Auth to fully resolve (including redirect result) before checking
  return authService.authReady$.pipe(
    switchMap(() => authService.userProfile$),
    take(1),
    map(profile => checkProfile(profile))
  );
};
