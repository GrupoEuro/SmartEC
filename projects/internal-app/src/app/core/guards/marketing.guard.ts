import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { map, switchMap, take } from 'rxjs/operators';

export const marketingGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router      = inject(Router);

    const check = (profile: any) => {
        if (!profile) {
            router.navigate(['/admin/login'], { queryParams: { returnUrl: state.url } });
            return false;
        }
        if (authService.hasPortalAccess(profile, 'marketing')) {
            return true;
        }
        router.navigate(['/portal']);
        return false;
    };

    const syncProfile = authService.currentProfile();
    if (syncProfile !== null && authService.currentUser() !== null) {
        return check(syncProfile);
    }

    return authService.authReady$.pipe(
        switchMap(() => authService.userProfile$),
        take(1),
        map(profile => check(profile))
    );
};
