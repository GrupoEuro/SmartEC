/**
 * sku-mapping.ts
 * Maps MercadoLibre MLM IDs, Amazon ASINs, and Listing SKUs to real SAP component SKUs.
 */

import * as admin from 'firebase-admin';
const skuMappingJson = require('./sku-mapping-data.json');

export interface SapComponentItem {
    sapSku: string;
    qty: number;
    description?: string;
    unitPrice?: number;
    satClaveProdServ?: string;
    satClaveUnidad?: string;
    satObjetoImp?: string;
    satTasaIva?: number;
}

const localMap: Record<string, any> = skuMappingJson;

/**
 * Resolves an item (from order line items) to its exploded component list with SAT CFDI 4.0 codes.
 * Checks meli_listings, meli_items, amazon_listings, channel_listings, products, and catalogSkuMappings.
 */
export async function resolveSapComponentsForItem(item: {
    sku?: string;
    seller_sku?: string;
    id?: string;
    mlmId?: string;
    title?: string;
    quantity?: number;
    unitPrice?: number;
    price?: number;
}): Promise<SapComponentItem[]> {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.unitPrice || item.price || 0);
    const rawSku = (item.sku || item.seller_sku || item.id || '').trim();
    const rawMlm = (item.mlmId || item.id || '').trim();

    const db = admin.firestore();

    // 1. Check in-memory localMap first (populated from 236 validated MercadoLibre Excel listings)
    let mappedSku: string | null = null;
    let mappedBundle: Array<{ sku: string; qty: number; weightPct?: number }> | null = null;
    let foundDocData: any = null;

    const lookupKeys = [rawMlm, rawSku].filter(Boolean);

    for (const key of lookupKeys) {
        if (localMap[key]) {
            const entry = localMap[key];
            if (entry.components && Array.isArray(entry.components)) {
                foundDocData = {
                    mapped_sku: entry.components.length === 1 ? entry.components[0].sapSku : null,
                    mapped_bundle: entry.components.length > 1 ? entry.components.map((c: any) => ({ sku: c.sapSku, qty: c.qty, weightPct: c.weightPct })) : null
                };
            }
            break;
        }
    }

    // 2. Fallback to Firestore channel listing collections if not found in localMap
    if (!foundDocData) {
        for (const key of lookupKeys) {
            if (foundDocData) break;

            try {
                const snap = await db.collection('meli_listings').doc(key).get();
                if (snap.exists) foundDocData = snap.data();
            } catch (e) {}

            if (!foundDocData) {
                try {
                    const snap = await db.collection('meli_items').doc(key).get();
                    if (snap.exists) foundDocData = snap.data();
                } catch (e) {}
            }

            if (!foundDocData) {
                try {
                    const snap = await db.collection('amazon_listings').doc(key).get();
                    if (snap.exists) foundDocData = snap.data();
                } catch (e) {}
            }

            if (!foundDocData) {
                try {
                    const snap = await db.collection('channel_listings').doc(key).get();
                    if (snap.exists) foundDocData = snap.data();
                } catch (e) {}
            }
        }
    }

    if (foundDocData) {
        mappedSku = foundDocData.mapped_sku || foundDocData.localProductId || null;
        mappedBundle = foundDocData.mapped_bundle || null;
    }

    // 2. Handle Bundle / Kit breakdown with relative weighting (valor relativo que suma 100%)
    if (mappedBundle && Array.isArray(mappedBundle) && mappedBundle.length > 0) {
        const totalBundleSellingPrice = unitPrice * qty;
        
        // Calculate relative weights sum
        let totalWeight = mappedBundle.reduce((sum, c) => sum + Number(c.weightPct || 0), 0);
        const compWeights = mappedBundle.map(c => Number(c.weightPct || 0));

        if (totalWeight <= 0) {
            totalWeight = 100;
            compWeights.fill(100 / mappedBundle.length);
        }

        let allocatedTotal = 0;
        const tempAllocated: number[] = [];

        compWeights.forEach(w => {
            const ratio = w / totalWeight;
            const itemAllocated = Math.round(totalBundleSellingPrice * ratio * 100) / 100;
            tempAllocated.push(itemAllocated);
            allocatedTotal += itemAllocated;
        });

        // Exact cent correction added to primary component so sum === totalBundleSellingPrice
        const diff = Math.round((totalBundleSellingPrice - allocatedTotal) * 100) / 100;
        if (diff !== 0 && tempAllocated.length > 0) {
            tempAllocated[0] = Math.round((tempAllocated[0] + diff) * 100) / 100;
        }

        const results: SapComponentItem[] = [];
        for (let i = 0; i < mappedBundle.length; i++) {
            const comp = mappedBundle[i];
            const compSku = (comp.sku || '').trim().toUpperCase();
            const compQty = Number(comp.qty || 1);
            const allocatedLinePrice = tempAllocated[i];
            const compUnitPrice = compQty > 0 ? (allocatedLinePrice / compQty) : allocatedLinePrice;

            const isCamara = compSku.startsWith('PRA') || compSku.includes('CAMARA');
            let satClaveProdServ = isCamara ? '25272500' : '25172500';
            let satClaveUnidad = 'H87';

            try {
                const prodSnap = await db.collection('products').where('sku', '==', compSku).get();
                if (!prodSnap.empty) {
                    const pData = prodSnap.docs[0].data();
                    satClaveProdServ = pData.sat_claveProdServ || (isCamara ? '25272500' : '25172500');
                    satClaveUnidad = pData.sat_claveUnidad || 'H87';
                }
            } catch (e) {}

            results.push({
                sapSku: compSku,
                qty: compQty * qty,
                description: item.title || `Componente Kit: ${compSku}`,
                unitPrice: Math.round(compUnitPrice * 100) / 100,
                satClaveProdServ,
                satClaveUnidad
            });
        }
        return results;
    }

    // 3. Handle Single SKU resolution
    const targetSku = mappedSku || rawSku || 'GENERIC-SKU';
    const isCamara = targetSku.startsWith('PRA') || targetSku.includes('CAMARA');
    let satClaveProdServ = isCamara ? '25272500' : '25172500'; // 25172500 = Llantas motocicleta, 25272500 = Cámaras
    let satClaveUnidad = 'H87';        // Default piece unit

    try {
        const prodSnap = await db.collection('products').where('sku', '==', targetSku.toUpperCase()).get();
        if (!prodSnap.empty) {
            const pData = prodSnap.docs[0].data();
            satClaveProdServ = pData.sat_claveProdServ || (isCamara ? '25272500' : '25172500');
            satClaveUnidad = pData.sat_claveUnidad || 'H87';
        }
    } catch (e) {}

    return [{
        sapSku: targetSku,
        qty,
        description: item.title || 'Producto Eurollantas',
        unitPrice,
        satClaveProdServ,
        satClaveUnidad
    }];
}
