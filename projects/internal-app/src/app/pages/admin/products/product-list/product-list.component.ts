import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable, of, BehaviorSubject, combineLatest } from 'rxjs';
import { map, catchError, startWith, take } from 'rxjs/operators';
import { TranslateModule } from '@ngx-translate/core';
import { ProductService } from '../../../../core/services/product.service';
import { BrandService } from '../../../../core/services/brand.service';
import { CategoryService } from '../../../../core/services/category.service';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Product } from '../../../../core/models/product.model';
import { Brand } from '../../../../core/models/catalog.model';
import { Category } from '../../../../core/models/catalog.model';
import { AdminPageHeaderComponent } from '../../shared/admin-page-header/admin-page-header.component';
import { PaginationComponent, PaginationConfig } from '../../shared/pagination/pagination.component';
import { ProductImportService } from '../../../../core/services/product-import.service';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ImportResultDialogComponent } from '../import-result-dialog/import-result-dialog.component';

type SortField = 'name' | 'price' | 'stock' | 'date';
type SortDirection = 'asc' | 'desc';

@Component({
    selector: 'app-product-list',
    standalone: true,
    imports: [CommonModule, RouterModule, FormsModule, TranslateModule, AdminPageHeaderComponent, PaginationComponent],
    templateUrl: './product-list.component.html',
    styleUrl: './product-list.component.css'
})
export class ProductListComponent implements OnInit {
    private productService = inject(ProductService);
    private brandService = inject(BrandService);
    private categoryService = inject(CategoryService);
    private confirmDialog = inject(ConfirmDialogService);
    private toast = inject(ToastService);

    // Data observables
    products$!: Observable<Product[]>;
    brands$!: Observable<Brand[]>;
    categories$!: Observable<Category[]>;

    // Filtered and paginated products
    displayedProducts$!: Observable<Product[]>;

    // Search and filters
    searchTerm = '';
    selectedCategory = '';
    selectedBrand = '';
    selectedStatus = '';
    selectedStockStatus = '';
    selectedPublishStatus = ''; // '' = all, 'published' = visible in catalog, 'draft' = hidden


    // Sorting
    sortField: SortField = 'date';
    sortDirection: SortDirection = 'desc';

    // Pagination
    paginationConfig: PaginationConfig = {
        currentPage: 1,
        itemsPerPage: 10,
        totalItems: 0
    };

    // Bulk selection
    selectedProducts = new Set<string>();
    selectAll = false;

    // State
    isDeleting = false;
    isTogglingActive = new Set<string>(); // tracks per-row pending state

    // Subjects for reactive filtering
    private filterSubject = new BehaviorSubject<void>(undefined);

    ngOnInit() {
        this.loadData();
        this.setupFiltering();
    }

    loadData() {
        // Load all products
        this.products$ = this.productService.getProducts({}, 'featured').pipe(
            catchError(error => {
                console.error('Error loading products:', error);
                return of([]);
            })
        );

        // Load brands for filter dropdown
        this.brands$ = this.brandService.getBrands().pipe(
            catchError(() => of([]))
        );

        // Load categories for filter dropdown
        this.categories$ = this.categoryService.getCategories().pipe(
            catchError(() => of([]))
        );
    }

    setupFiltering() {
        // Combine products with filter changes
        this.displayedProducts$ = combineLatest([
            this.products$,
            this.filterSubject
        ]).pipe(
            map(([products]) => {
                // Apply filters
                let filtered = this.applyFilters(products);

                // Apply sorting
                filtered = this.applySorting(filtered);

                // Update pagination total
                this.paginationConfig.totalItems = filtered.length;

                // Apply pagination
                return this.applyPagination(filtered);
            })
        );
    }

    parseDate(value: any): Date {
        if (!value) return new Date(0);
        if (value instanceof Date) return value;
        if (typeof value.toDate === 'function') return value.toDate();
        if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
        const parsed = new Date(value);
        return isNaN(parsed.getTime()) ? new Date(0) : parsed;
    }

    formatDate(value: any): string {
        const d = this.parseDate(value);
        if (d.getTime() === 0) return '—';
        return d.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    applyFilters(products: Product[]): Product[] {
        let filtered = products;

        // Search filter with safe accent-insensitive matching
        if (this.searchTerm && this.searchTerm.trim()) {
            const rawSearch = this.searchTerm.trim().toLowerCase();
            const searchLower = rawSearch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

            filtered = filtered.filter(p => {
                const nameEn = (typeof p.name === 'string' ? p.name : (p.name?.en || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                const nameEs = (typeof p.name === 'string' ? p.name : (p.name?.es || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                const brand = (p.brand || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                const sku = (p.sku || '').toLowerCase();
                const category = (p.category || p.categoryId || '').toLowerCase();
                const descriptionEn = (typeof p.description === 'string' ? p.description : (p.description?.en || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                const descriptionEs = (typeof p.description === 'string' ? p.description : (p.description?.es || '')).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                
                // Specifications matching (e.g. 205/55R16, width, aspect ratio, diameter)
                const specs = (p.specifications || {}) as Record<string, any>;
                const specString = `${specs['width'] || ''}/${specs['aspectRatio'] || ''}R${specs['diameter'] || ''} ${specs['loadIndex'] || ''}${specs['speedRating'] || ''}`.toLowerCase();

                return nameEn.includes(searchLower) ||
                       nameEs.includes(searchLower) ||
                       brand.includes(searchLower) ||
                       sku.includes(searchLower) ||
                       category.includes(searchLower) ||
                       descriptionEn.includes(searchLower) ||
                       descriptionEs.includes(searchLower) ||
                       specString.includes(searchLower);
            });
        }

        // Category filter
        if (this.selectedCategory) {
            filtered = filtered.filter(p => p.categoryId === this.selectedCategory || p.category === this.selectedCategory);
        }

        // Brand filter
        if (this.selectedBrand) {
            filtered = filtered.filter(p => p.brand === this.selectedBrand);
        }

        // Status filter
        if (this.selectedStatus === 'active') {
            filtered = filtered.filter(p => p.active);
        } else if (this.selectedStatus === 'inactive') {
            filtered = filtered.filter(p => !p.active);
        }

        // Publish status filter (storefront visibility)
        if (this.selectedPublishStatus === 'published') {
            filtered = filtered.filter(p => p.publishStatus === 'published');
        } else if (this.selectedPublishStatus === 'draft') {
            filtered = filtered.filter(p => !p.publishStatus || p.publishStatus === 'draft');
        } else if (this.selectedPublishStatus === 'archived') {
            filtered = filtered.filter(p => p.publishStatus === 'archived');
        }

        // Stock status filter
        if (this.selectedStockStatus === 'in-stock') {
            filtered = filtered.filter(p => p.inStock && p.stockQuantity > 5);
        } else if (this.selectedStockStatus === 'low-stock') {
            filtered = filtered.filter(p => p.inStock && p.stockQuantity <= 5 && p.stockQuantity > 0);
        } else if (this.selectedStockStatus === 'out-of-stock') {
            filtered = filtered.filter(p => !p.inStock || p.stockQuantity === 0);
        }

        return filtered;
    }

    applySorting(products: Product[]): Product[] {
        const sorted = [...products];

        sorted.sort((a, b) => {
            let comparison = 0;

            switch (this.sortField) {
                case 'name':
                    const nameA = typeof a.name === 'string' ? a.name : (a.name?.es || a.name?.en || '');
                    const nameB = typeof b.name === 'string' ? b.name : (b.name?.es || b.name?.en || '');
                    comparison = nameA.localeCompare(nameB);
                    break;
                case 'price':
                    comparison = a.price - b.price;
                    break;
                case 'stock':
                    comparison = a.stockQuantity - b.stockQuantity;
                    break;
                case 'date':
                    const dateA = this.parseDate(a.createdAt || a.updatedAt);
                    const dateB = this.parseDate(b.createdAt || b.updatedAt);
                    comparison = dateA.getTime() - dateB.getTime();
                    break;
            }

            return this.sortDirection === 'asc' ? comparison : -comparison;
        });

        return sorted;
    }

    getCategoryName(product: Product, categories: Category[] | null): string {
        let catName = product.category;
        if (!catName && product.categoryId && categories) {
            const found = categories.find(c => c.id === product.categoryId);
            if (found) {
                catName = found.name?.es || found.name?.en || found.slug;
            }
        }
        if (!catName || catName.toLowerCase() === 'neumáticos' || catName.toLowerCase() === 'neumaticos' || catName.toLowerCase() === 'tires') {
            return 'Llantas';
        }
        return catName;
    }

    getCategoryBadgeAttr(product: Product): string {
        const cat = (product.category || '').toLowerCase();
        if (!cat || cat === 'neumáticos' || cat === 'neumaticos' || cat === 'tires' || cat === 'llantas') {
            return 'Llantas';
        }
        return product.category || 'Llantas';
    }

    applyPagination(products: Product[]): Product[] {
        const start = (this.paginationConfig.currentPage - 1) * this.paginationConfig.itemsPerPage;
        const end = start + this.paginationConfig.itemsPerPage;
        return products.slice(start, end);
    }

    // Filter methods
    onSearchChange() {
        this.paginationConfig.currentPage = 1;
        this.filterSubject.next();
    }

    onFilterChange() {
        this.paginationConfig.currentPage = 1;
        this.filterSubject.next();
    }

    resetFilters() {
        this.searchTerm = '';
        this.selectedCategory = '';
        this.selectedBrand = '';
        this.selectedStatus = '';
        this.selectedStockStatus = '';
        this.selectedPublishStatus = '';
        this.onFilterChange();
    }

    onSortChange(field: SortField) {
        if (this.sortField === field) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortField = field;
            this.sortDirection = 'asc';
        }
        this.filterSubject.next();
    }

    // Pagination methods
    onPageChange(page: number) {
        this.paginationConfig.currentPage = page;
        this.filterSubject.next();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    onItemsPerPageChange(itemsPerPage: number) {
        this.paginationConfig.itemsPerPage = itemsPerPage;
        this.paginationConfig.currentPage = 1;
        this.filterSubject.next();
    }

    // Bulk selection methods
    toggleSelectAll(products: Product[]) {
        if (this.selectAll) {
            products.forEach(p => p.id && this.selectedProducts.add(p.id));
        } else {
            this.selectedProducts.clear();
        }
    }

    toggleProductSelection(productId: string | undefined) {
        if (!productId) return;
        if (this.selectedProducts.has(productId)) {
            this.selectedProducts.delete(productId);
        } else {
            this.selectedProducts.add(productId);
        }
        this.selectAll = false;
    }

    isProductSelected(productId: string | undefined): boolean {
        return productId ? this.selectedProducts.has(productId) : false;
    }

    get selectedCount(): number {
        return this.selectedProducts.size;
    }

    // Bulk actions
    async bulkActivate() {
        if (this.selectedProducts.size === 0) return;
        const confirmed = await this.confirmDialog.confirm({
            title: `¿Activar ${this.selectedProducts.size} producto(s)?`,
            message: 'Los productos serán visibles en el catálogo.',
            confirmText: 'Activar',
            type: 'info'
        });
        if (!confirmed) return;
        try {
            for (const id of this.selectedProducts) {
                await this.productService.updateProduct(id, { active: true });
            }
            this.toast.success(`${this.selectedProducts.size} producto(s) activado(s)`);
            this.selectedProducts.clear();
            this.selectAll = false;
            this.loadData();
        } catch (error) {
            console.error('Error activating products:', error);
            this.toast.error('Error al activar productos');
        }
    }

    async bulkDeactivate() {
        if (this.selectedProducts.size === 0) return;
        const confirmed = await this.confirmDialog.confirm({
            title: `¿Desactivar ${this.selectedProducts.size} producto(s)?`,
            message: 'Los productos quedarán ocultos del catálogo.',
            confirmText: 'Desactivar',
            type: 'warning'
        });
        if (!confirmed) return;
        try {
            for (const id of this.selectedProducts) {
                await this.productService.updateProduct(id, { active: false });
            }
            this.toast.success(`${this.selectedProducts.size} producto(s) desactivado(s)`);
            this.selectedProducts.clear();
            this.selectAll = false;
            this.loadData();
        } catch (error) {
            console.error('Error deactivating products:', error);
            this.toast.error('Error al desactivar productos');
        }
    }

    /** Bulk-publish: sets publishStatus='published' so products appear in storefront catalog */
    async bulkPublish() {
        if (this.selectedProducts.size === 0) return;
        const confirmed = await this.confirmDialog.confirm({
            title: `¿Publicar ${this.selectedProducts.size} producto(s) en el catálogo?`,
            message: 'Se establecerá publishStatus = published. Los productos activos serán visibles en el catálogo público.',
            confirmText: 'Publicar',
            type: 'info'
        });
        if (!confirmed) return;
        try {
            for (const id of this.selectedProducts) {
                await this.productService.updateProduct(id, {
                    publishStatus: 'published',
                    visibility: 'public'
                } as any);
            }
            this.toast.success(`${this.selectedProducts.size} producto(s) publicado(s) en el catálogo`);
            this.selectedProducts.clear();
            this.selectAll = false;
            this.loadData();
        } catch (error) {
            console.error('Error publishing products:', error);
            this.toast.error('Error al publicar productos');
        }
    }

    /** Quick-publish a single product from the table row */
    async publishSingle(product: Product) {
        if (!product.id) return;
        try {
            await this.productService.updateProduct(product.id, {
                publishStatus: 'published',
                visibility: 'public'
            } as any);
            this.toast.success(`"${product.name?.es || product.name?.en}" publicado en el catálogo`);
            this.loadData();
        } catch (error) {
            this.toast.error('Error al publicar producto');
        }
    }

    async bulkDelete() {
        if (this.selectedProducts.size === 0) return;
        const confirmed = await this.confirmDialog.confirm({
            title: `¿Eliminar ${this.selectedProducts.size} producto(s)?`,
            message: 'Esta acción no se puede deshacer.',
            confirmText: 'Eliminar',
            type: 'danger'
        });
        if (!confirmed) return;
        try {
            for (const id of this.selectedProducts) {
                await this.productService.deleteProduct(id);
            }
            this.toast.success(`${this.selectedProducts.size} producto(s) eliminado(s)`);
            this.selectedProducts.clear();
            this.selectAll = false;
            this.loadData();
        } catch (error) {
            console.error('Error deleting products:', error);
            this.toast.error('Error al eliminar productos');
        }
    }

    // ── Single product toggle active ────────────────────────────────────────
    async toggleActive(product: Product) {
        if (!product.id || this.isTogglingActive.has(product.id)) return;
        this.isTogglingActive.add(product.id);
        const newState = !product.active;
        try {
            await this.productService.updateProduct(product.id, { active: newState });
            this.toast.success(newState ? 'Producto activado' : 'Producto desactivado');
            this.loadData();
        } catch (err) {
            console.error('Error toggling product active state:', err);
            this.toast.error('Error al cambiar estado del producto');
        } finally {
            this.isTogglingActive.delete(product.id!);
        }
    }

    // Export handler (Excel)
    handleExport() {
        this.products$.pipe(take(1)).subscribe(products => {
            // Apply current filters to export only what's viewed/filtered
            const filtered = this.applyFilters(products);
            const sorted = this.applySorting(filtered);

            // Allow exporting only selected if any are checked
            const toExport = this.selectedProducts.size > 0
                ? sorted.filter(p => p.id && this.selectedProducts.has(p.id))
                : sorted;

            this.productImportService.exportProducts(toExport);
            this.toast.success(`Exporting ${toExport.length} products to Excel...`);
        });
    }

    // Delete single product
    async deleteProduct(product: Product) {
        if (!product.id) return;

        const confirmed = await this.confirmDialog.confirmDelete(
            product.name.en,
            'Product'
        );

        if (!confirmed) return;

        this.isDeleting = true;
        try {
            await this.productService.deleteProduct(product.id);
            this.toast.success('Product deleted successfully');
            this.loadData();
        } catch (error) {
            console.error('Error deleting product:', error);
            this.toast.error('Failed to delete product. Please try again.');
        } finally {
            this.isDeleting = false;
        }
    }

    // Services
    private productImportService = inject(ProductImportService);
    private dialog = inject(MatDialog);

    // Import State
    isImporting = false;
    importProgress = 0;

    // ... existing code ...

    /**
     * Trigger Template Download
     */
    downloadTemplate() {
        this.productImportService.downloadTemplate();
    }

    /**
     * Handle File Input Change
     */
    async onFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        if (!input.files || input.files.length === 0) return;

        const file = input.files[0];
        input.value = ''; // Reset input

        // 1. Validate File
        this.toast.info('Validating file...');
        try {
            const validationRules = await this.productImportService.validateImportFile(file);

            // 2. Show Result Dialog
            const dialogRef = this.dialog.open(ImportResultDialogComponent, {
                width: '600px',
                data: validationRules,
                disableClose: true,
                panelClass: 'custom-dialog-container'
            });

            dialogRef.afterClosed().subscribe(async (confirmed) => {
                if (confirmed) {
                    await this.runImport(validationRules.validRows);
                }
            });

        } catch (error) {
            console.error('Validation error:', error);
            this.toast.error('Failed to validate file. Please check the format.');
        }
    }

    /**
     * Run the actual import process
     */
    async runImport(rows: any[]) {
        this.isImporting = true;
        this.importProgress = 0;
        this.toast.info(`Starting import of ${rows.length} products...`);

        // Use a simple progress tracking for now
        // In a real scenario we might stream this, but here we await completion
        // or subscribe to an observable

        await this.productImportService.processImport(rows, (progress) => {
            this.importProgress = Math.round((progress.processed / progress.total) * 100);
        });

        this.isImporting = false;
        this.toast.success('Import completed successfully!');
        this.loadData();
    }
}
