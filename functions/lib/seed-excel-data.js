"use strict";
/**
 * seed-excel-data.ts
 * Ingests validated Excel MercadoLibre mappings & SAP Master Articles into Firestore collections.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedExcelDataToFirestore = void 0;
const admin = require("firebase-admin");
const skuMappingJson = require('./sku-mapping-data.json');
async function seedExcelDataToFirestore() {
    const db = admin.firestore();
    const batch = db.batch();
    let listingsCount = 0;
    let masterSkusCount = 0;
    // 1. Seed MercadoLibre Listings to channel_listings
    for (const [key, item] of Object.entries(skuMappingJson)) {
        if (item.mlmId && item.components) {
            const docRef = db.collection('channel_listings').doc(item.mlmId);
            batch.set(docRef, {
                id: item.mlmId,
                listing_id: item.mlmId,
                channel_id: 'MLM',
                channel: 'MercadoLibre',
                title: item.title,
                pub_type: item.pubType || 'Clásica',
                listing_sku: item.listingSku || item.mlmId,
                mapped_bundle: item.components.map((c) => ({
                    sku: c.sapSku,
                    qty: c.qty || 1
                })),
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            listingsCount++;
            // Also seed components to master_skus
            for (const comp of item.components) {
                const skuRef = db.collection('master_skus').doc(comp.sapSku);
                batch.set(skuRef, {
                    sku: comp.sapSku,
                    description: `Llantas / Cámaras Eurollantas - ${comp.sapSku}`,
                    satClaveProdServ: '48101505',
                    satClaveUnidad: 'H87',
                    satObjetoImp: '02',
                    satTasaIva: 0.16,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
                masterSkusCount++;
            }
        }
    }
    await batch.commit();
    return { seededListings: listingsCount, seededMasterSkus: masterSkusCount };
}
exports.seedExcelDataToFirestore = seedExcelDataToFirestore;
//# sourceMappingURL=seed-excel-data.js.map