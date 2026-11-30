import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { ProductTypeTemplateService } from '../../../../core/services/product-type-template.service';
import { LanguageService } from '../../../../core/services/language.service';
import { ProductTypeTemplate } from '../../../../core/models/catalog.model';
import { AppIconComponent } from '../../../../shared/components/app-icon/app-icon.component';
import { AdminPageHeaderComponent } from '../../shared/admin-page-header/admin-page-header.component';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-product-type-list',
    standalone: true,
    imports: [CommonModule, RouterModule, AppIconComponent, FormsModule, TranslateModule, AdminPageHeaderComponent],
    templateUrl: './product-type-list.component.html',
    styleUrls: ['./product-type-list.component.css']
})
export class ProductTypeListComponent implements OnInit {
    private productTypeService = inject(ProductTypeTemplateService);
    private languageService = inject(LanguageService);
    private router = inject(Router);

    // State
    templates = signal<ProductTypeTemplate[]>([]);
    systemTemplates = signal<ProductTypeTemplate[]>([]);
    customTemplates = signal<ProductTypeTemplate[]>([]);
    loading = signal(true);
    searchQuery = signal('');

    // Summary Metrics
    totalCount = computed(() => this.templates().length);
    systemCount = computed(() => this.systemTemplates().length);
    customCount = computed(() => this.customTemplates().length);
    activeCount = computed(() => this.templates().filter(t => t.active).length);

    async ngOnInit() {
        await this.loadTemplates();
    }

    async loadTemplates() {
        try {
            this.loading.set(true);
            const allTemplates = await this.productTypeService.getAllTemplates();

            this.templates.set(allTemplates);
            // Sort alphabetically by localized name
            const currentLang = this.languageService.currentLang() as 'es' | 'en';
            const getName = (t: ProductTypeTemplate) => ((t.name as any)[currentLang] || t.name.es || t.name.en || '').toLowerCase();

            const sortedSystem = allTemplates.filter(t => t.isSystem).sort((a, b) => getName(a).localeCompare(getName(b)));
            const sortedCustom = allTemplates.filter(t => !t.isSystem).sort((a, b) => getName(a).localeCompare(getName(b)));

            this.systemTemplates.set(sortedSystem);
            this.customTemplates.set(sortedCustom);
        } catch (error) {
            console.error('Error loading templates:', error);
        } finally {
            this.loading.set(false);
        }
    }

    getLocalizedName(template: ProductTypeTemplate): string {
        const lang = this.languageService.currentLang() as 'es' | 'en';
        let name = (template.name as any)[lang] || template.name.es || template.name.en || template.id;
        if (name === 'Neumático' || name === 'Neumáticos') {
            name = 'Llantas';
        }
        return name;
    }

    getIconName(template: ProductTypeTemplate): string {
        const id = (template.id || '').toLowerCase();
        if (id === 'tire' || id.includes('llanta') || id.includes('neumatico')) return 'disc';
        if (id === 'helmet' || id.includes('casco')) return 'shield';
        if (id === 'battery' || id.includes('bateria')) return 'zap';
        if (id === 'part' || id.includes('repuesto') || id.includes('refaccion')) return 'tool';
        if (id === 'accessory' || id.includes('accesorio')) return 'shopping-bag';

        const validLucideIcons = ['layers', 'disc', 'circle', 'shield', 'zap', 'tool', 'shopping-bag', 'box', 'package', 'grid', 'sliders', 'database'];
        if (template.icon && validLucideIcons.includes(template.icon.toLowerCase())) {
            return template.icon.toLowerCase();
        }
        return 'layers';
    }

    getSpecCount(template: ProductTypeTemplate): number {
        if (template.schema) return template.schema.length;
        if ((template as any).fields) return (template as any).fields.length;
        return 0;
    }

    filteredSystemTemplates() {
        const query = this.searchQuery().toLowerCase();
        if (!query) return this.systemTemplates();

        return this.systemTemplates().filter(t =>
            this.getLocalizedName(t).toLowerCase().includes(query) ||
            t.name.en.toLowerCase().includes(query) ||
            t.name.es.toLowerCase().includes(query) ||
            t.id.toLowerCase().includes(query)
        );
    }

    filteredCustomTemplates() {
        const query = this.searchQuery().toLowerCase();
        if (!query) return this.customTemplates();

        return this.customTemplates().filter(t =>
            this.getLocalizedName(t).toLowerCase().includes(query) ||
            t.name.en.toLowerCase().includes(query) ||
            t.name.es.toLowerCase().includes(query) ||
            t.id.toLowerCase().includes(query)
        );
    }

    createNewType() {
        this.router.navigate(['/admin/product-types/new']);
    }

    editType(id: string) {
        this.router.navigate(['/admin/product-types/edit', id]);
    }

    async toggleActive(template: ProductTypeTemplate) {
        try {
            await this.productTypeService.toggleActive(template.id, !template.active);
            await this.loadTemplates();
        } catch (error: any) {
            console.error('Error toggling active:', error);
        }
    }

    async duplicateType(template: ProductTypeTemplate) {
        const newId = prompt('ID para el nuevo tipo duplicado (minúsculas, ej. llantas_deportivas):');
        if (!newId) return;

        const newNameEs = prompt('Nombre en Español (ej. Llantas Deportivas):');
        if (!newNameEs) return;

        const newNameEn = prompt('Nombre en Inglés (ej. Sport Tires):') || newNameEs;

        try {
            await this.productTypeService.duplicateTemplate(template.id, newId, { es: newNameEs, en: newNameEn });
            await this.loadTemplates();
        } catch (error: any) {
            alert(`Error: ${error.message}`);
        }
    }

    async deleteType(template: ProductTypeTemplate) {
        if (template.isSystem) return;
        if (!confirm(`¿Eliminar definitivamente el tipo "${this.getLocalizedName(template)}"?`)) return;

        try {
            await this.productTypeService.deleteTemplate(template.id);
            await this.loadTemplates();
        } catch (error: any) {
            alert(`Error: ${error.message}`);
        }
    }
}
