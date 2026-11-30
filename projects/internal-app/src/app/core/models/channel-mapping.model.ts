export type ChannelId = 'WEB' | 'MELI_CLASSIC' | 'MELI_FULL' | 'AMAZON_MFN' | 'AMAZON_FBA' | 'POS';

export type SyncStatus = 'SYNCED' | 'ORPHAN';

export interface BundleComponent {
    sku: string;
    qty: number;
    title?: string;
    weightPct?: number;
}

export interface SatReadinessInfo {
    isReady: boolean;
    claveProdServ?: string;
    claveUnidad?: string;
    missingFields: string[];
}

export interface ChannelListingItem {
    id: string;
    channelId: ChannelId;
    channelName: string;
    channelIcon: string;
    channelBadgeColor: string;
    
    externalListingId: string;
    title: string;
    price: number;
    thumbnail?: string;
    sellerSku?: string;
    gtin?: string;
    asin?: string;

    // Mapping Info
    syncStatus: SyncStatus;
    mappedType: 'SINGLE_SKU' | 'BUNDLE' | 'NONE';
    mappedSku?: string;
    mappedBundle?: BundleComponent[];
    mappedProductId?: string;
    
    // Sat Invoicing Status
    satReadiness: SatReadinessInfo;

    updatedAt?: any;
}

export interface MasterSkuItem {
    id: string;
    sku: string;
    title: string;
    brand?: string;
    price: number;
    costPrice?: number;
    thumbnail?: string;
    
    // SAT CFDI 4.0 Attributes
    sat_claveProdServ: string;
    sat_claveUnidad: string;
    sat_objetoImp: string;
    sat_tasaIva: number;
    sat_descripcion?: string;

    isSatReady: boolean;
    linkedListingsCount: number;
}
