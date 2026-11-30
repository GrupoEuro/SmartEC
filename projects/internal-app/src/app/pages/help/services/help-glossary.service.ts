import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { SimulationConfig } from '../components/formula-simulator/formula-simulator.component';

export interface GlossaryTerm {
    id: string;
    term: string;
    acronym?: string;
    definition: string;
    category: 'Métricas & KPIs' | 'Procesos & Operación' | 'Aduana & Fiscal MX' | 'Inventario & Almacén' | 'Estrategia';
    formula?: string; // LaTeX formula para KaTeX
    formulaExplanation?: { [variable: string]: string }; // Desglose de variables
    visual?: string; // Diagrama Mermaid
    simulationConfig?: SimulationConfig; // Simulador interactivo
    relatedTopics?: string[]; // IDs de HelpTopics relacionados
    tags?: string[];
}

@Injectable({
    providedIn: 'root'
})
export class HelpGlossaryService {

    /**
     * Glosario Maestro de Negocio, Operaciones, Normativa de Llantas y Fiscalidad Mexicana.
     * Escrito directamente en ESPAÑOL nativo para evitar claves de traducción sin resolver.
     */
    private readonly rawTerms: GlossaryTerm[] = [
        {
            id: 'gmroi',
            term: 'GMROI (Retorno de Margen Bruto sobre Inventario)',
            acronym: 'GMROI',
            definition: 'Mide la rentabilidad del capital invertido en inventario de llantas. Indica cuántos pesos de margen bruto genera cada peso invertido en stock.',
            category: 'Métricas & KPIs',
            formula: '\\text{GMROI} = \\frac{\\text{Margen Bruto Anual}}{\\text{Costo Promedio de Inventario}}',
            formulaExplanation: {
                "Margen Bruto Anual": "Ingresos totales por venta de llantas menos el costo de los bienes vendidos (COGS).",
                "Costo Promedio de Inventario": "Valor contable promedio de las llantas almacenadas en el periodo."
            },
            tags: ['financiero', 'inventario', 'kpi', 'margen', 'rentabilidad'],
            simulationConfig: {
                variables: [
                    { key: 'margin', label: 'Margen Bruto Anual ($ MXN)', value: 1500000, step: 50000 },
                    { key: 'inventory', label: 'Costo Promedio Inventario ($ MXN)', value: 500000, step: 25000 }
                ],
                calculate: (vals) => vals['margin'] / (vals['inventory'] || 1),
                resultLabel: 'Ratio GMROI',
                resultSuffix: 'x',
                interpretation: (val) => {
                    if (val >= 3.0) return { text: 'Excelente eficiencia de capital (Altamente rentable)', status: 'good' };
                    if (val >= 2.0) return { text: 'Rango saludable para distribución automotriz', status: 'good' };
                    if (val >= 1.0) return { text: 'Margen ajustado, requiere mejorar rotación o precios', status: 'warning' };
                    return { text: 'Destrucción de capital: el inventario cuesta más de lo que rinde', status: 'bad' };
                }
            }
        },
        {
            id: 'inventory-turnover',
            term: 'Tasa de Rotación de Inventario',
            acronym: 'Rotación',
            definition: 'Número de veces que el inventario total de llantas se vende y se reemplaza a lo largo de un año. Una mayor rotación minimiza la obsolescencia y optimiza el flujo de efectivo.',
            category: 'Métricas & KPIs',
            formula: '\\text{Rotación} = \\frac{\\text{Costo de Ventas (COGS)}}{\\text{Valor Promedio del Inventario}}',
            formulaExplanation: {
                "Costo de Ventas (COGS)": "Costo total de adquisición de las llantas comercializadas en el año.",
                "Valor Promedio del Inventario": "Capital promedio inmovilizado en llantas en almacén."
            },
            tags: ['inventario', 'eficiencia', 'rotacion', 'kpi'],
            visual: `graph LR
                A[Lento Movimiento<br/>(Menor a 1.5x)]:::red
                B[Saludable en Llantas<br/>(2.5x a 4.0x)]:::green
                C[Alta Rotación Scooter<br/>(Mayor a 4.5x)]:::blue
                
                D(Objetivo Grupo Euro: 3.5x):::pointer
                
                A --- B --- C
                D -.-> B
                
                classDef red fill:#ef4444,stroke:#ef4444,color:#fff
                classDef green fill:#22c55e,stroke:#22c55e,color:#fff
                classDef blue fill:#3b82f6,stroke:#3b82f6,color:#fff
                classDef pointer fill:#f59e0b,stroke:#f59e0b,color:#fff,stroke-width:4px`,
            simulationConfig: {
                variables: [
                    { key: 'cogs', label: 'Costo de Ventas Anual ($ MXN)', value: 8000000, step: 100000 },
                    { key: 'avg_inv', label: 'Inventario Promedio ($ MXN)', value: 2000000, step: 50000 }
                ],
                calculate: (vals) => vals['cogs'] / (vals['avg_inv'] || 1),
                resultLabel: 'Vueltas de Inventario / Año',
                resultSuffix: ' vueltas',
                interpretation: (val) => {
                    if (val >= 4.0) return { text: 'Excelente rotación (Estándar motos utilitarias)', status: 'good' };
                    if (val >= 2.5) return { text: 'Inventario saludable y equilibrado', status: 'good' };
                    if (val >= 1.5) return { text: 'Rotación lenta, revisar medidas obsoletas', status: 'warning' };
                    return { text: 'Riesgo crítico de stock muerto o sobreinventario', status: 'bad' };
                }
            }
        },
        {
            id: 'sell-through',
            term: 'Tasa de Venta Directa (Sell-Through Rate)',
            acronym: 'STR',
            definition: 'Porcentaje de unidades vendidas en un periodo específico en comparación con el stock total recibido. Permite evaluar la velocidad de venta de un lote de importación.',
            category: 'Métricas & KPIs',
            formula: '\\text{Sell-Through} = \\frac{\\text{Unidades Vendidas}}{\\text{Unidades Vendidas} + \\text{Unidades en Mano}} \\times 100',
            formulaExplanation: {
                "Unidades Vendidas": "Llantas vendidas y entregadas en el periodo analizado.",
                "Unidades en Mano": "Llantas disponibles actualmente en piso de almacén."
            },
            tags: ['ventas', 'inventario', 'lotes', 'temporadas'],
            simulationConfig: {
                variables: [
                    { key: 'sold', label: 'Unidades Vendidas en el Mes', value: 650, step: 25 },
                    { key: 'onHand', label: 'Unidades en Existencia (Stock)', value: 250, step: 25 }
                ],
                calculate: (vals) => (vals['sold'] / ((vals['sold'] + vals['onHand']) || 1)) * 100,
                resultLabel: 'Tasa Sell-Through',
                resultFormat: 'percent',
                interpretation: (val) => {
                    if (val >= 75) return { text: 'Alta demanda: programar resurtido inmediato con fábrica', status: 'good' };
                    if (val >= 50) return { text: 'Comportamiento de venta normal y balanceado', status: 'good' };
                    if (val >= 30) return { text: 'Desplazamiento lento: revisar precio o promoción', status: 'warning' };
                    return { text: 'Estancamiento: evaluar remate o paquete comercial', status: 'bad' };
                }
            }
        },
        {
            id: 'codigo-dot',
            term: 'Código DOT (Fecha de Fabricación de la Llanta)',
            acronym: 'DOT',
            definition: 'Código normativo grabado en el costado de cada neumático. Los últimos cuatro dígitos indican la semana y año de fabricación (ej. 1425 = Semana 14 del año 2025). Grupo Euro solo comercializa llantas con menos de 3 años de fabricación.',
            category: 'Inventario & Almacén',
            relatedTopics: ['inventory-receiving', 'modulo-2-catalogo-productos'],
            tags: ['dot', 'antiguedad', 'fecha', 'normativa', 'seguridad', 'inspeccion', 'llantas']
        },
        {
            id: 'pedimento-aduanal',
            term: 'Pedimento Aduanal de Importación',
            acronym: 'Pedimento',
            definition: 'Documento fiscal oficial expedido por la Agencia Nacional de Aduanas de México (ANAM) que ampara la legal estancia y pago de aranceles de los contenedores de llantas importadas en territorio nacional.',
            category: 'Aduana & Fiscal MX',
            relatedTopics: ['inventory-receiving', 'modulo-17-integraciones-ecosistema'],
            tags: ['pedimento', 'aduana', 'importacion', 'sat', 'comercio exterior', 'aranceles']
        },
        {
            id: 'dta',
            term: 'DTA (Derecho de Trámite Aduanero)',
            acronym: 'DTA',
            definition: 'Contribución que se paga a las autoridades aduaneras por el uso de las instalaciones aduanales y el procesamiento del pedimento de importación de las llantas.',
            category: 'Aduana & Fiscal MX',
            tags: ['dta', 'aduana', 'aranceles', 'costo importacion']
        },
        {
            id: 'nom-086',
            term: 'NOM-086-SCFI / Certificación de Neumáticos',
            acronym: 'NOM',
            definition: 'Norma Oficial Mexicana de seguridad para llantas nuevas de uso automotriz y motocicleta. Obligatoria para comercialización formal en México, certificando resistencia de rodamiento y frenado.',
            category: 'Aduana & Fiscal MX',
            tags: ['nom', 'certificacion', 'seguridad', 'normativa', 'mexico']
        },
        {
            id: 'asn',
            term: 'ASN (Aviso Anticipado de Embarque - Advanced Shipping Notice)',
            acronym: 'ASN',
            definition: 'Notificación electrónica enviada por el fabricante o proveedor antes del arribo del contenedor, detallando los SKUs, cantidades, medidas y números de serie incluidos en el embarque.',
            category: 'Procesos & Operación',
            relatedTopics: ['inventory-receiving'],
            tags: ['asn', 'embarque', 'proveedor', 'recepcion', 'logistica']
        },
        {
            id: 'grn',
            term: 'GRN (Nota de Recepción de Mercancía - Goods Receipt Note)',
            acronym: 'GRN',
            definition: 'Comprobante interno emitido por el almacén tras concluir el conteo ciego y la inspección física de un contenedor de llantas, autorizando el alta formal en el Kardex de inventario.',
            category: 'Procesos & Operación',
            relatedTopics: ['modulo-3-inventario-kardex'],
            tags: ['grn', 'recepcion', 'kardex', 'almacen', 'ingreso']
        },
        {
            id: 'fifo',
            term: 'FIFO (Primeras Entradas, Primeras Salidas)',
            acronym: 'FIFO',
            definition: 'Principio logístico y contable que exige que los lotes de llantas recibidos con mayor antigüedad sean los primeros en ser surtidos para la venta, garantizando que el cliente reciba producto con código DOT fresco.',
            category: 'Inventario & Almacén',
            relatedTopics: ['inventory-receiving', 'fulfillment-process'],
            tags: ['fifo', 'rotacion', 'peps', 'almacen', 'lotes', 'dot']
        },
        {
            id: 'putaway',
            term: 'Putaway (Ubicación Dirigida en Racks)',
            acronym: 'Putaway',
            definition: 'Proceso de traslado de las llantas desde la bahía de recepción hasta su ubicación definitiva en racks (pasillo, nivel y posición) para agilizar los recorridos de picking durante el surtido.',
            category: 'Inventario & Almacén',
            relatedTopics: ['inventory-receiving', 'fulfillment-process'],
            tags: ['putaway', 'racks', 'almacen', 'ubicacion', 'estiba']
        },
        {
            id: 'landed-cost',
            term: 'Costo Landed (Costo Puesto en Almacén)',
            acronym: 'Landed Cost',
            definition: 'Costo total y definitivo de una llanta puesto en el almacén de San Luis Potosí, integrando el precio FOB del fabricante, flete marítimo, seguros, aranceles aduanales, DTA y flete terrestre nacional.',
            category: 'Métricas & KPIs',
            formula: '\\text{Costo Landed} = \\text{Precio FOB} + \\text{Flete} + \\text{Seguro} + \\text{Arancel} + \\text{DTA} + \\text{Logística Local}',
            tags: ['costo', 'landed', 'importacion', 'margen', 'finanzas']
        },
        {
            id: 'rma',
            term: 'RMA (Autorización de Retorno de Mercancía)',
            acronym: 'RMA',
            definition: 'Folio oficial asignado a un cliente para autorizar el retorno de una llanta por presunto defecto de fabricación, activando la guía de retorno Skydropx y el peritaje técnico en almacén.',
            category: 'Procesos & Operación',
            relatedTopics: ['returns-rma'],
            tags: ['rma', 'garantia', 'devolucion', 'soporte', 'peritaje']
        },
        {
            id: 'abc-analysis',
            term: 'Análisis ABC de Inventario',
            acronym: 'ABC',
            definition: 'Clasificación del catálogo aplicando el principio de Pareto: A (20% de modelos que representan 80% de ventas), B (rotación intermedia 15%) y C (medidas exóticas 5%).',
            category: 'Estrategia',
            visual: `pie title Clasificación ABC de Llantas Grupo Euro
                "A: Alta Rotación (Scooter / Trabajo 125-250cc)" : 75
                "B: Rotación Regular (Doble Propósito / Sport)" : 20
                "C: Medidas Exóticas (Chopper / Custom)" : 5`,
            relatedTopics: ['modulo-15-reportes-command-center'],
            tags: ['abc', 'pareto', 'estrategia', 'clasificacion', 'skus']
        },
        {
            id: 'dead-stock',
            term: 'Stock Muerto (Lento Movimiento)',
            definition: 'Llantas almacenadas que registran cero ventas durante más de 90 a 180 días. Inmovilizan capital de trabajo, ocupan espacio en racks y corren riesgo de envejecimiento de compuesto.',
            category: 'Inventario & Almacén',
            relatedTopics: ['modulo-3-inventario-kardex', 'modulo-15-reportes-command-center'],
            tags: ['stock muerto', 'obsolescencia', 'remate', 'riesgo', 'inventario']
        },
        {
            id: 'stockout-risk',
            term: 'Riesgo de Desabasto (Stockout)',
            definition: 'Probabilidad de agotar existencias de una medida clave de llanta antes de la llegada del siguiente contenedor, derivando en ventas perdidas y penalizaciones en Mercado Libre.',
            category: 'Inventario & Almacén',
            formula: 'P(\\text{Desabasto}) = P(\\text{Demanda del Periodo} > \\text{Stock Disponible})',
            tags: ['desabasto', 'stockout', 'demanda', 'seguridad']
        },
        {
            id: 'safety-stock',
            term: 'Stock de Seguridad (Buffer)',
            definition: 'Cantidad de llantas de reserva destinadas a absorber picos imprevistos de demanda o demoras en la liberación aduanal de contenedores.',
            category: 'Inventario & Almacén',
            formula: '\\text{Stock Seguridad} = (\\text{Plazo Máx} \\times \\text{Demanda Máx}) - (\\text{Plazo Promedio} \\times \\text{Demanda Promedio})',
            tags: ['buffer', 'seguridad', 'reserva', 'almacen']
        },
        {
            id: 'sla',
            term: 'SLA (Acuerdo de Nivel de Servicio)',
            acronym: 'SLA',
            definition: 'Compromiso medible de entrega y atención. Para Grupo Euro: entrega nacional en 3 a 5 días hábiles y respuesta en Universal Inbox en menos de 5 minutos.',
            category: 'Procesos & Operación',
            relatedTopics: ['fulfillment-process', 'universal-inbox'],
            tags: ['sla', 'servicio', 'promesa', 'entrega', 'inbox']
        },
        {
            id: 'aov',
            term: 'Ticket Promedio (AOV - Average Order Value)',
            acronym: 'AOV',
            definition: 'Importe promedio de venta por cada orden completada en la tienda web Eurollantas y canales digitales B2C.',
            category: 'Métricas & KPIs',
            formula: '\\text{AOV} = \\frac{\\text{Ingresos Totales por Ventas}}{\\text{Número Total de Pedidos}}',
            formulaExplanation: {
                "Ingresos Totales por Ventas": "Suma monetaria neta de los pedidos pagados.",
                "Número Total de Pedidos": "Cantidad de órdenes únicas generadas en el periodo."
            },
            tags: ['aov', 'ticket', 'ventas', 'ecommerce', 'promedio']
        },
        {
            id: 'conversion-rate',
            term: 'Tasa de Conversión Web',
            acronym: 'CR',
            definition: 'Porcentaje de visitantes únicos de la tienda web que completan exitosamente la compra de llantas.',
            category: 'Métricas & KPIs',
            formula: '\\text{Tasa Conversión} = \\frac{\\text{Pedidos Pagados}}{\\text{Sesiones Únicas de Tienda}} \\times 100',
            tags: ['conversion', 'embudo', 'marketing', 'tienda web']
        },
        {
            id: 'cannibalization',
            term: 'Canibalización de Producto',
            definition: 'Efecto comercial en el cual el lanzamiento o descuento de un nuevo modelo de llanta reduce involuntariamente las ventas de un modelo tradicional ya establecido.',
            category: 'Estrategia',
            visual: `graph TD
                A[Modelo Consolidado (Praxis City)]:::existing
                B[Nuevo Modelo (Praxis Urban Pro)]:::new
                
                A --- C((Mismo Segmento de Mercado)):::cannibal
                B --- C
                
                classDef existing fill:#1e293b,stroke:#94a3b8,color:#fff
                classDef new fill:#0f766e,stroke:#2dd4bf,color:#fff
                classDef cannibal fill:#ef4444,stroke:#ef4444,color:#fff`,
            tags: ['canibalizacion', 'estrategia', 'marketing', 'precios']
        }
    ];

    getTerms(): Observable<GlossaryTerm[]> {
        return of(this.rawTerms);
    }

    searchTerms(query: string): Observable<GlossaryTerm[]> {
        return this.getTerms().pipe(
            map(terms => {
                const lowerQ = this.normalize(query);
                if (!lowerQ) return terms;
                return terms.filter(t =>
                    this.normalize(t.term).includes(lowerQ) ||
                    this.normalize(t.definition).includes(lowerQ) ||
                    (t.acronym && this.normalize(t.acronym).includes(lowerQ)) ||
                    t.tags?.some(tag => this.normalize(tag).includes(lowerQ))
                );
            })
        );
    }

    getTermsByCategory(category: string): Observable<GlossaryTerm[]> {
        return this.getTerms().pipe(
            map(terms => {
                if (!category || category === 'Todos') {
                    return terms;
                }
                return terms.filter(t => t.category === category);
            })
        );
    }

    private normalize(text: string): string {
        return (text || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
    }
}
