import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { CatalogDataService, VisualizerNode } from '../../../core/services/catalog-data.service';
import { AdminPageHeaderComponent } from '../shared/admin-page-header/admin-page-header.component';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';
import { Observable, tap } from 'rxjs';

@Component({
    selector: 'app-catalog-overview',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule, TranslateModule, AdminPageHeaderComponent, AppIconComponent],
    templateUrl: './catalog-overview.component.html',
    styleUrl: './catalog-overview.component.css'
})
export class CatalogOverviewComponent implements OnInit {
    private catalogService = inject(CatalogDataService);

    catalogData$: Observable<VisualizerNode[]> | null = null;
    rawNodes = signal<VisualizerNode[]>([]);
    searchQuery = signal('');
    typeFilter = signal<'all' | 'type' | 'brand' | 'category' | 'anomaly'>('all');

    // Computed KPIs
    totalProducts = computed(() => {
        return this.rawNodes()
            .filter(n => n.id !== 'anomalies-root')
            .reduce((sum, n) => sum + n.count, 0);
    });

    totalTypes = computed(() => {
        return this.rawNodes().filter(n => n.type === 'type').length;
    });

    totalAnomalies = computed(() => {
        const anomalyNode = this.rawNodes().find(n => n.id === 'anomalies-root');
        return anomalyNode ? anomalyNode.count : 0;
    });

    ngOnInit() {
        this.catalogData$ = this.catalogService.getUnifiedCatalog().pipe(
            tap(nodes => this.rawNodes.set(nodes))
        );
    }

    toggleNode(node: VisualizerNode) {
        node.expanded = !node.expanded;
    }

    expandAllNodes(nodes: VisualizerNode[]) {
        const setExpanded = (list: VisualizerNode[]) => {
            for (const n of list) {
                n.expanded = true;
                if (n.children?.length) setExpanded(n.children);
            }
        };
        setExpanded(nodes);
    }

    collapseAllNodes(nodes: VisualizerNode[]) {
        const setCollapsed = (list: VisualizerNode[]) => {
            for (const n of list) {
                n.expanded = false;
                if (n.children?.length) setCollapsed(n.children);
            }
        };
        setCollapsed(nodes);
    }

    matchesSearch(node: VisualizerNode, query: string): boolean {
        if (!query) return true;
        const q = query.toLowerCase();
        const name = (node.name || '').toLowerCase();
        if (name.includes(q)) return true;
        if (node.children?.length) {
            return node.children.some(c => this.matchesSearch(c, query));
        }
        return false;
    }
}
