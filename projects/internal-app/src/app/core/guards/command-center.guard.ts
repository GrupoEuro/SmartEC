import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { map, switchMap, take } from 'rxjs/operators';

export const commandCenterGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const check = (user: any) => {
        if (!user) {
            router.navigate(['/admin/login'], { queryParams: { returnUrl: state.url } });
            return false;
        }
        if (authService.hasPortalAccess(user, 'command-center')) {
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
        map(user => check(user))
    );
};
