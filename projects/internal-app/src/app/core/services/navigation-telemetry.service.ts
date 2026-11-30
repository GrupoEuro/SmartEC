import { Injectable, inject } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AdminLogService } from './admin-log.service';
import { AdminLog } from '../models/admin-log.model';

@Injectable({
  providedIn: 'root'
})
export class NavigationTelemetryService {
  private router = inject(Router);
  private logService = inject(AdminLogService);

  private previousPath: string | undefined = undefined;
  private lastRouteTime: number = Date.now();

  init() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      const url = event.urlAfterRedirects || event.url;
      
      // Calculate time spent on previous page
      const now = Date.now();
      const timeSpentSeconds = Math.round((now - this.lastRouteTime) / 1000);
      this.lastRouteTime = now;

      // Extract portal section
      const portal = this.detectPortal(url);

      // Avoid logging login redirect loops or duplicate rapid triggers
      if (url !== this.previousPath && !url.includes('/login') && !url.includes('/auth')) {
        this.logService.logNavigation(
          portal,
          url,
          this.previousPath,
          this.previousPath ? timeSpentSeconds : undefined
        );
      }

      this.previousPath = url;
    });
  }

  private detectPortal(url: string): AdminLog['portal'] {
    if (url.startsWith('/admin')) return 'admin';
    if (url.startsWith('/operations')) return 'operations';
    if (url.startsWith('/marketing')) return 'marketing';
    if (url.startsWith('/customer-care')) return 'customer-care';
    if (url.startsWith('/command-center')) return 'command-center';
    return 'system';
  }
}
