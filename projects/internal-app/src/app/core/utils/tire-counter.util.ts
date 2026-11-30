import { SKU_MAPPING_DATA } from '../data/sku-mapping-data';

/**
 * Calculates real tire count (piezas reales de llanta) for an order item.
 * Publications in MercadoLibre or Web may represent a kit/combo (e.g. 2 tires + 2 inner tubes),
 * but for operational metrics and inventory, only actual tires (llantas) must be counted.
 *
 * @param item Order item containing SKU, publication ID, quantity, and title
 * @returns Real number of physical tires represented by this line item
 */
export function getOrderItemTireCount(item: any): number {
    if (!item) return 0;
    const itemQty = Number(item.quantity) || 1;

    // 1. Try resolving against verified SKU_MAPPING_DATA (236+ verified publications)
    const lookupKey = item.meliId || item.listingId || item.sku || item.id || item.seller_custom_field;
    let excelEntry = lookupKey ? SKU_MAPPING_DATA[lookupKey] : null;

    if (!excelEntry && item.sku) {
        excelEntry = SKU_MAPPING_DATA[item.sku];
    }
    if (!excelEntry && item.meliId) {
        excelEntry = SKU_MAPPING_DATA[item.meliId];
    }

    if (excelEntry && Array.isArray(excelEntry.components) && excelEntry.components.length > 0) {
        let tiresInPublication = 0;

        for (const c of excelEntry.components) {
            // Check if this component is a tire vs an inner tube (cámara) or valve
            // SAT Clave 25172500 = Neumáticos / llantas
            // SAT Clave 25272500 = Cámaras de aire / tubos
            const isInnerTube = c.satClaveProdServ === '25272500' ||
                                String(c.sapSku || '').toLowerCase().includes('camara') ||
                                String(c.sapSku || '').startsWith('PRA2');

            if (!isInnerTube) {
                tiresInPublication += Number(c.qty) || 1;
            }
        }

        if (tiresInPublication > 0) {
            return itemQty * tiresInPublication;
        }
    }

    // 2. Fallback heuristic: check product title / name for 2-pack or combo indicators
    const title = String(item.name || item.title || '').toLowerCase();
    if (
        title.includes('combo') ||
        title.includes('par de') ||
        title.includes('2 llantas') ||
        title.includes('juego de 2') ||
        title.includes('del/tras')
    ) {
        return itemQty * 2;
    }

    // 3. Single tire default
    return itemQty;
}

/**
 * Calculates total physical tires sold across all items in a list of orders.
 */
export function calculateOrderListTiresCount(orders: any[]): number {
    if (!orders || !Array.isArray(orders)) return 0;
    let totalTires = 0;

    for (const order of orders) {
        if (order && Array.isArray(order.items)) {
            for (const item of order.items) {
                totalTires += getOrderItemTireCount(item);
            }
        }
    }

    return totalTires;
}
