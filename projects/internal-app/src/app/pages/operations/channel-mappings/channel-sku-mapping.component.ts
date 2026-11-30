import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

import { ChannelMappingService } from '../../../core/services/channel-mapping.service';
import { ChannelListingItem, ChannelId, SyncStatus, BundleComponent } from '../../../core/models/channel-mapping.model';
import { Product } from '../../../core/models/catalog.model';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

@Component({
    selector: 'app-channel-sku-mapping',
    standalone: true,
    imports: [CommonModule, FormsModule, TranslateModule, AppIconComponent],
    templateUrl: './channel-sku-mapping.component.html',
    styleUrls: ['./channel-sku-mapping.component.css']
})
export class ChannelSkuMappingComponent implements OnInit {
    private mappingService = inject(ChannelMappingService);

    // Active View Tab
    activeViewTab = signal<'channel_listings' | 'master_skus'>('channel_listings');

    // Signals
    listings = signal<ChannelListingItem[]>([]);
    realSkus = signal<Product[]>([]);
    isLoading = signal<boolean>(true);
    isProcessing = signal<boolean>(false);

    // Channel Filters
    selectedChannel = signal<string>('ALL');
    selectedStatus = signal<string>('ALL');
    searchQuery = signal<string>('');

    // Master SKU Filters
    masterSearchQuery = signal<string>('');
    masterSatFilter = signal<string>('ALL');

    // Mapping Modal State
    isLinkModalOpen = signal<boolean>(false);
    isKitModalOpen = signal<boolean>(false);
    isSatModalOpen = signal<boolean>(false);

    selectedItem = signal<ChannelListingItem | null>(null);
    selectedMasterProd = signal<Product | null>(null);

    // Single / Kit Form Controls
    selectedTargetSku = signal<string>('');
    kitComponents = signal<BundleComponent[]>([]);
    newKitSku = signal<string>('');
    newKitQty = signal<number>(1);

    // SAT Form Controls
    satClaveProdServ = signal<string>('48101505');
    satClaveUnidad = signal<string>('H87');
    satObjetoImp = signal<string>('02');
    satTasaIva = signal<number>(0.16);
    satDescripcion = signal<string>('');

    // Computed Stats
    totalListings = computed(() => this.listings().length);
    syncedCount = computed(() => this.listings().filter(i => i.syncStatus === 'SYNCED').length);
    orphanCount = computed(() => this.listings().filter(i => i.syncStatus === 'ORPHAN').length);
    satReadyCount = computed(() => this.listings().filter(i => i.satReadiness.isReady).length);
    syncedPercentage = computed(() => this.totalListings() > 0 ? Math.round((this.syncedCount() / this.totalListings()) * 100) : 0);

    // Filtered Listings
    filteredListings = computed(() => {
        let items = this.listings();
        const ch = this.selectedChannel();
        const st = this.selectedStatus();
        const q = this.searchQuery().toLowerCase().trim();

        if (ch !== 'ALL') {
            items = items.filter(i => i.channelId === ch);
        }

        if (st !== 'ALL') {
            items = items.filter(i => i.syncStatus === st);
        }

        if (q) {
            items = items.filter(i =>
                i.title.toLowerCase().includes(q) ||
                i.externalListingId.toLowerCase().includes(q) ||
                (i.sellerSku && i.sellerSku.toLowerCase().includes(q)) ||
                (i.mappedSku && i.mappedSku.toLowerCase().includes(q))
            );
        }

        return items;
    });

    // Filtered Master SKUs
    filteredMasterSkus = computed(() => {
        let prods = this.realSkus();
        const q = this.masterSearchQuery().toLowerCase().trim();
        const satF = this.masterSatFilter();

        if (satF === 'READY') {
            prods = prods.filter(p => Boolean(p.sat_claveProdServ && p.sat_claveUnidad));
        } else if (satF === 'MISSING') {
            prods = prods.filter(p => !p.sat_claveProdServ || !p.sat_claveUnidad);
        }

        if (q) {
            prods = prods.filter(p =>
                (p.sku && p.sku.toLowerCase().includes(q)) ||
                (p.brand && p.brand.toLowerCase().includes(q)) ||
                (typeof p.name === 'object' && (p.name.es?.toLowerCase().includes(q) || p.name.en?.toLowerCase().includes(q))) ||
                (p.sat_claveProdServ && p.sat_claveProdServ.includes(q))
            );
        }

        return prods;
    });

    ngOnInit(): void {
        this.loadData();
    }

    async loadData(): Promise<void> {
        this.isLoading.set(true);
        try {
            const data = await this.mappingService.getChannelListings();
            this.listings.set(data.listings);
            this.realSkus.set(data.realSkus);
        } catch (e) {
            console.error('Failed to load channel listings:', e);
        } finally {
            this.isLoading.set(false);
        }
    }

    // Modal Trigger Handlers
    openLinkModal(item: ChannelListingItem): void {
        this.selectedItem.set(item);
        this.selectedTargetSku.set(item.mappedSku || '');
        this.isLinkModalOpen.set(true);
    }

    closeLinkModal(): void {
        this.isLinkModalOpen.set(false);
        this.selectedItem.set(null);
    }

    async saveSingleSkuLink(): Promise<void> {
        const item = this.selectedItem();
        const sku = this.selectedTargetSku();
        if (!item || !sku) return;

        this.isProcessing.set(true);
        try {
            await this.mappingService.mapListingToSku(item, sku);
            await this.loadData();
            this.closeLinkModal();
        } catch (e) {
            console.error('Failed to link SKU:', e);
        } finally {
            this.isProcessing.set(false);
        }
    }

    openKitModal(item: ChannelListingItem): void {
        this.selectedItem.set(item);
        this.kitComponents.set(item.mappedBundle ? [...item.mappedBundle] : []);
        this.newKitSku.set('');
        this.newKitQty.set(1);
        this.isKitModalOpen.set(true);
    }

    closeKitModal(): void {
        this.isKitModalOpen.set(false);
        this.selectedItem.set(null);
    }

    addKitComponent(): void {
        const sku = this.newKitSku();
        const qty = this.newKitQty();
        if (!sku || qty <= 0) return;

        const current = [...this.kitComponents()];
        const existingIdx = current.findIndex(c => c.sku === sku);

        if (existingIdx >= 0) {
            current[existingIdx].qty += qty;
        } else {
            current.push({ sku, qty });
        }

        this.kitComponents.set(current);
        this.newKitSku.set('');
        this.newKitQty.set(1);
    }

    removeKitComponent(index: number): void {
        const current = [...this.kitComponents()];
        current.splice(index, 1);
        this.kitComponents.set(current);
    }

    async saveKitMapping(): Promise<void> {
        const item = this.selectedItem();
        const comps = this.kitComponents();
        if (!item || comps.length === 0) return;

        this.isProcessing.set(true);
        try {
            await this.mappingService.mapListingToBundle(item, comps);
            await this.loadData();
            this.closeKitModal();
        } catch (e) {
            console.error('Failed to save kit mapping:', e);
        } finally {
            this.isProcessing.set(false);
        }
    }

    async runAutoMatch(): Promise<void> {
        this.isProcessing.set(true);
        try {
            const count = await this.mappingService.runAutoMatch(this.listings(), this.realSkus());
            alert(`Auto-Match Engine: Se vincularon ${count} publicaciones automáticamente por SKU de vendedor.`);
            await this.loadData();
        } catch (e) {
            console.error('Failed to run auto-match:', e);
        } finally {
            this.isProcessing.set(false);
        }
    }

    // SAT CFDI Modal Handlers
    openSatModal(product: Product): void {
        this.selectedMasterProd.set(product);
        this.satClaveProdServ.set(product.sat_claveProdServ || '48101505');
        this.satClaveUnidad.set(product.sat_claveUnidad || 'H87');
        this.satObjetoImp.set(product.sat_objetoImp || '02');
        this.satTasaIva.set(product.sat_tasaIva ?? 0.16);
        this.satDescripcion.set(product.sat_descripcion || '');
        this.isSatModalOpen.set(true);
    }

    closeSatModal(): void {
        this.isSatModalOpen.set(false);
        this.selectedMasterProd.set(null);
    }

    async saveSatData(): Promise<void> {
        const prod = this.selectedMasterProd();
        if (!prod || !prod.id) return;

        this.isProcessing.set(true);
        try {
            await this.mappingService.updateProductSatData(prod.id, {
                sat_claveProdServ: this.satClaveProdServ(),
                sat_claveUnidad: this.satClaveUnidad(),
                sat_objetoImp: this.satObjetoImp(),
                sat_tasaIva: Number(this.satTasaIva()),
                sat_descripcion: this.satDescripcion()
            });
            await this.loadData();
            this.closeSatModal();
        } catch (e) {
            console.error('Failed to save SAT data:', e);
        } finally {
            this.isProcessing.set(false);
        }
    }

    getChannelLabel(ch: string): string {
        switch (ch) {
            case 'WEB': return 'Web Storefront';
            case 'MELI_CLASSIC': return 'MercadoLibre Classic';
            case 'MELI_FULL': return 'MercadoLibre Full';
            case 'AMAZON_MFN': return 'Amazon MFN';
            case 'AMAZON_FBA': return 'Amazon FBA';
            case 'POS': return 'POS Directo';
            default: return ch;
        }
    }
}
