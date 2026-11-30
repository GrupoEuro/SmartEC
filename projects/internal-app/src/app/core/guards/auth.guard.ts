import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
    constructor(private authService: AuthService, private router: Router) { }

    canActivate(route: any, state: any): Observable<boolean | UrlTree> {
        const syncProfile = this.authService.currentProfile();
        if (syncProfile !== null) {
            return of(true);
        }

        return this.authService.authReady$.pipe(
            switchMap(() => this.authService.userProfile$),
            map(profile => {
                if (profile) return true;

                if (state.url.startsWith('/account')) {
                    return this.router.createUrlTree(['/login']);
                }
                return this.router.createUrlTree(['/admin/login']);
            })
        );
    }
}
