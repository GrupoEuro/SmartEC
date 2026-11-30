import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '@lib/core';
import { map, take } from 'rxjs/operators';

/**
 * Operations Guard
 * Allows access to users with OPERATIONS, ADMIN, or SUPER_ADMIN roles
 * Redirects unauthorized users to login
 */
export const operationsGuard: CanActivateFn = (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.userProfile$.pipe(
        take(1),
        map(profile => {
            const effectiveProfile = authService.realAdminProfile?.() || profile;
            if (!effectiveProfile) {
                router.navigate(['/admin/login'], {
                    queryParams: { returnUrl: state.url }
                });
                return false;
            }

            const allowedRoles = ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS', 'MANAGER', 'STAFF'];
            if (allowedRoles.includes(effectiveProfile.role)) {
                return true;
            }

            // User is logged in but doesn't have operations access
            router.navigate(['/']);
            return false;
        })
    );
};
