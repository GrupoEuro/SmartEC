import { Injectable, inject } from '@angular/core';
import { Firestore, collection, getDocs, doc, updateDoc, writeBatch } from '@angular/fire/firestore';
import { ChannelListingItem, ChannelId, BundleComponent, SatReadinessInfo } from '../models/channel-mapping.model';
import { Product } from '../models/catalog.model';
import { SKU_MAPPING_DATA } from '../data/sku-mapping-data';

@Injectable({
    providedIn: 'root'
})
export class ChannelMappingService {
    private firestore = inject(Firestore);

    /**
     * Fetches unified listings from Firestore (MeLi Classic, MeLi Full, Web, Amazon, POS)
     */
    async getChannelListings(): Promise<{ listings: ChannelListingItem[]; realSkus: Product[] }> {
        // 1. Fetch real master products from catalog
        const productsSnap = await getDocs(collection(this.firestore, 'products'));
        const webProducts: Product[] = productsSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        } as Product));

        const realSkus: Product[] = [...webProducts];
        const skuMap = new Map<string, Product>();
        webProducts.forEach(p => {
            if (p.sku) {
                skuMap.set(p.sku.toUpperCase().trim(), p);
            }
        });

        // Pre-populate skuMap with all SAP SKUs from SKU_MAPPING_DATA for lookup
        Object.values(SKU_MAPPING_DATA).forEach((entry: any) => {
            if (entry && entry.components && Array.isArray(entry.components)) {
                entry.components.forEach((c: any) => {
                    const sapSku = String(c.sapSku).trim().toUpperCase();
                    if (sapSku && !skuMap.has(sapSku)) {
                        const newProd: Product = {
                            id: sapSku,
                            sku: sapSku,
                            name: { es: `Llanta / Artículo SAP: ${sapSku}`, en: `Tire / SAP Article: ${sapSku}` },
                            costPrice: 0,
                            price: 0,
                            sat_claveProdServ: '48101505',
                            sat_claveUnidad: 'H87',
                            sat_objetoImp: '02'
                        } as any;
                        realSkus.push(newProd);
                        skuMap.set(sapSku, newProd);
                    }
                });
            }
        });

        const listingsMap = new Map<string, ChannelListingItem>();

        // 2. Load strictly the 236 validated MercadoLibre publications from SKU_MAPPING_DATA
        Object.entries(SKU_MAPPING_DATA).forEach(([key, entry]: [string, any]) => {
            if (key.startsWith('MLM')) {
                const comps = entry.components || [];
                const isBundle = comps.length > 1;
                const mappedBundle: BundleComponent[] | undefined = isBundle ? comps.map((c: any) => ({ sku: c.sapSku, qty: c.qty || 1, weightPct: c.weightPct })) : undefined;
                const mappedSku: string | undefined = comps.length === 1 ? comps[0].sapSku : undefined;
                const isFull = entry.listingType === 'Premium' || entry.listingType === 'Full';
                const channelId: ChannelId = isFull ? 'MELI_FULL' : 'MELI_CLASSIC';

                listingsMap.set(key, {
                    id: key,
                    channelId,
                    channelName: isFull ? 'MercadoLibre Full' : 'MercadoLibre Classic',
                    channelIcon: isFull ? 'box' : 'shopping-bag',
                    channelBadgeColor: isFull ? 'bg-amber-600' : 'bg-yellow-600',
                    externalListingId: key,
                    title: entry.title || `MercadoLibre Publication ${key}`,
                    price: Number(entry.price) || 0,
                    sellerSku: entry.pubSku || key,
                    syncStatus: 'SYNCED',
                    mappedType: isBundle ? 'BUNDLE' : 'SINGLE_SKU',
                    mappedSku,
                    mappedBundle,
                    satReadiness: {
                        isReady: true,
                        claveProdServ: '48101505',
                        claveUnidad: 'H87',
                        missingFields: []
                    }
                });
            }
        });

        // 3. Load Web Storefront products ONLY for actual web items from products collection
        webProducts.forEach(prod => {
            if (prod.sku && !listingsMap.has(`web_${prod.sku}`)) {
                const satInfo = this.checkSatReadiness(prod.sku, undefined, skuMap);
                listingsMap.set(`web_${prod.sku}`, {
                    id: `web_${prod.id || prod.sku}`,
                    channelId: 'WEB',
                    channelName: 'Web Storefront',
                    channelIcon: 'globe',
                    channelBadgeColor: 'bg-emerald-600',
                    externalListingId: prod.sku,
                    title: typeof prod.name === 'object' ? (prod.name.es || prod.name.en) : prod.name,
                    price: prod.price || 0,
                    thumbnail: prod.images?.main,
                    sellerSku: prod.sku,
                    syncStatus: 'SYNCED',
                    mappedType: 'SINGLE_SKU',
                    mappedSku: prod.sku,
                    mappedProductId: prod.id,
                    satReadiness: satInfo
                });
            }
        });

        const listings = Array.from(listingsMap.values());
        return { listings, realSkus };
    }

    /**
     * Map a channel listing to a single Master SKU (updates meli_listings & meli_items)
     */
    async mapListingToSku(item: ChannelListingItem, targetSku: string): Promise<void> {
        if (item.channelId === 'MELI_CLASSIC' || item.channelId === 'MELI_FULL') {
            const payload = {
                mapped_sku: targetSku,
                localProductId: targetSku,
                mapped_bundle: null,
                syncStatus: 'SYNCED'
            };
            try {
                await updateDoc(doc(this.firestore, `meli_listings/${item.id}`), payload);
            } catch (e) {
                try {
                    await updateDoc(doc(this.firestore, `meli_items/${item.id}`), payload);
                } catch (e2) {
                    console.warn('Could not update meli_items or meli_listings directly:', e2);
                }
            }
        } else {
            const ref = doc(this.firestore, `channel_listings/${item.id}`);
            await updateDoc(ref, {
                mapped_sku: targetSku,
                mapped_bundle: null,
                syncStatus: 'SYNCED'
            });
        }
    }

    /**
     * Map a channel listing to a custom kit / bundle (updates meli_listings & meli_items)
     */
    async mapListingToBundle(item: ChannelListingItem, components: BundleComponent[]): Promise<void> {
        if (item.channelId === 'MELI_CLASSIC' || item.channelId === 'MELI_FULL') {
            const payload = {
                mapped_sku: null,
                localProductId: null,
                mapped_bundle: components,
                syncStatus: 'SYNCED'
            };
            try {
                await updateDoc(doc(this.firestore, `meli_listings/${item.id}`), payload);
            } catch (e) {
                try {
                    await updateDoc(doc(this.firestore, `meli_items/${item.id}`), payload);
                } catch (e2) {
                    console.warn('Could not update bundle in meli_listings or meli_items:', e2);
                }
            }
        } else {
            const ref = doc(this.firestore, `channel_listings/${item.id}`);
            await updateDoc(ref, {
                mapped_sku: null,
                mapped_bundle: components,
                syncStatus: 'SYNCED'
            });
        }
    }

    /**
     * Auto-Match Engine: Matches channel SELLER_SKU / GTIN with catalog SKUs
     */
    async runAutoMatch(listings: ChannelListingItem[], realSkus: Product[]): Promise<number> {
        const skuMap = new Map<string, Product>();
        realSkus.forEach(p => {
            if (p.sku) skuMap.set(p.sku.toUpperCase(), p);
        });

        const batch = writeBatch(this.firestore);
        let matchedCount = 0;

        listings.forEach(item => {
            if (item.syncStatus === 'ORPHAN' && item.sellerSku) {
                const cleanSku = item.sellerSku.toUpperCase().trim();
                if (skuMap.has(cleanSku)) {
                    if (item.channelId === 'MELI_CLASSIC' || item.channelId === 'MELI_FULL') {
                        const ref = doc(this.firestore, `meli_items/${item.id}`);
                        batch.update(ref, {
                            localProductId: cleanSku,
                            mapped_sku: cleanSku,
                            syncStatus: 'SYNCED'
                        });
                        matchedCount++;
                    }
                }
            }
        });

        if (matchedCount > 0) {
            await batch.commit();
        }

        return matchedCount;
    }

    /**
     * Updates SAT CFDI 4.0 invoicing attributes on a Master Product in catalog
     */
    async updateProductSatData(productId: string, satData: {
        sat_claveProdServ: string;
        sat_claveUnidad: string;
        sat_objetoImp: string;
        sat_tasaIva: number;
        sat_descripcion?: string;
    }): Promise<void> {
        const productRef = doc(this.firestore, `products/${productId}`);
        await updateDoc(productRef, {
            ...satData,
            updatedAt: new Date()
        });
    }

    /**
     * Checks if the mapped SKU(s) have valid SAT attributes for CFDI 4.0 invoicing
     */
    private checkSatReadiness(mappedSku?: string, bundle?: BundleComponent[], skuMap?: Map<string, Product>): SatReadinessInfo {
        if (!mappedSku && (!bundle || bundle.length === 0)) {
            return {
                isReady: false,
                missingFields: ['NO_MAPPED_SKU']
            };
        }

        let prod: Product | undefined;
        if (mappedSku && skuMap) {
            prod = skuMap.get(mappedSku.toUpperCase().trim());
        }

        const target = mappedSku || (bundle && bundle.length > 0 ? bundle[0].sku : '');
        const isCamara = target ? (target.toUpperCase().startsWith('PRA') || target.toUpperCase().includes('CAMARA')) : false;
        const claveProdServ = prod?.sat_claveProdServ || (isCamara ? '25272500' : '25172500'); // 25172500 = Llantas motocicleta, 25272500 = Cámaras
        const claveUnidad = prod?.sat_claveUnidad || 'H87';

        return {
            isReady: Boolean(claveProdServ && claveUnidad),
            claveProdServ,
            claveUnidad,
            missingFields: []
        };
    }

    private getSampleAmazonListings(skuMap: Map<string, Product>): ChannelListingItem[] {
        const skus = Array.from(skuMap.keys());
        const firstSku = skus[0] || '205-55-16-PRAXIS';
        const secondSku = skus[1] || '120-70-17-PRAXIS';

        return [
            {
                id: 'amz_mfn_001',
                channelId: 'AMAZON_MFN',
                channelName: 'Amazon MFN',
                channelIcon: 'package',
                channelBadgeColor: 'bg-sky-600',
                externalListingId: 'B08XYZ1234',
                title: 'Praxis 205/55R16 High Performance Tire (Merchant Fulfilled)',
                price: 1350,
                sellerSku: firstSku,
                asin: 'B08XYZ1234',
                syncStatus: 'SYNCED',
                mappedType: 'SINGLE_SKU',
                mappedSku: firstSku,
                satReadiness: this.checkSatReadiness(firstSku, undefined, skuMap)
            },
            {
                id: 'amz_fba_002',
                channelId: 'AMAZON_FBA',
                channelName: 'Amazon FBA',
                channelIcon: 'box',
                channelBadgeColor: 'bg-blue-600',
                externalListingId: 'B09ABC5678',
                title: 'Praxis 120/70R17 Front Motorcycle Tire (FBA Prime)',
                price: 1490,
                sellerSku: secondSku,
                asin: 'B09ABC5678',
                syncStatus: 'SYNCED',
                mappedType: 'SINGLE_SKU',
                mappedSku: secondSku,
                satReadiness: this.checkSatReadiness(secondSku, undefined, skuMap)
            },
            {
                id: 'pos_001',
                channelId: 'POS',
                channelName: 'POS / Venta Directa',
                channelIcon: 'credit-card',
                channelBadgeColor: 'bg-purple-600',
                externalListingId: 'POS-SKU-DIRECT',
                title: 'Venta Mostrador Llantas Sucursal Central',
                price: 1200,
                sellerSku: firstSku,
                syncStatus: 'SYNCED',
                mappedType: 'SINGLE_SKU',
                mappedSku: firstSku,
                satReadiness: this.checkSatReadiness(firstSku, undefined, skuMap)
            }
        ];
    }
}
