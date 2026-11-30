import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

@Component({
    selector: 'app-project-stats',
    standalone: true,
    imports: [CommonModule, AppIconComponent],
    templateUrl: './project-stats.component.html',
    styleUrls: ['./project-stats.component.css']
})
export class ProjectStatsComponent {
    // Snapshot metrics (Updated Oct 2026 — v2.0.0)
    stats = {
        loc: 112480,
        components: 246,
        services: 88,
        modules: 18, // Portals & Domain Feature Sets
        routes: 68,  // Storefront + Admin + Ops + Marketing + Customer Care + Command Center + DevTools

        // Calculated
        estimatedHours: 3750, // ~30 LOC/hr
        devDays: 468, // Assuming 8h days

        // Distribution
        techStack: [
            { label: 'TypeScript', pct: 64, color: '#3178C6' },
            { label: 'HTML Templates', pct: 22, color: '#E44D26' },
            { label: 'CSS / Tailwind', pct: 14, color: '#264DE4' }
        ]
    };

    get formattedLoc() {
        return new Intl.NumberFormat().format(this.stats.loc);
    }
}
