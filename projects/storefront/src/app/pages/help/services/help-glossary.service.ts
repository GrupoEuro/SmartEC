import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { SimulationConfig } from '../components/formula-simulator/formula-simulator.component';

export interface GlossaryTerm {
    id: string;
    term: string;
    acronym?: string;
    definition: string;
    category: 'Métricas & KPIs' | 'Procesos & Operación' | 'Aduana & Fiscal MX' | 'Inventario & Almacén' | 'Estrategia';
    formula?: string;
    formulaExplanation?: { [variable: string]: string };
    visual?: string;
    simulationConfig?: SimulationConfig;
    relatedTopics?: string[];
    tags?: string[];
}

@Injectable({
    providedIn: 'root'
})
export class HelpGlossaryService {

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
            tags: ['financiero', 'inventario', 'kpi', 'margen', 'rentabilidad']
        },
        {
            id: 'inventory-turnover',
            term: 'Tasa de Rotación de Inventario',
            acronym: 'Rotación',
            definition: 'Número de veces que el inventario total de llantas se vende y se reemplaza a lo largo de un año. Una mayor rotación minimiza la obsolescencia y optimiza el flujo de efectivo.',
            category: 'Métricas & KPIs',
            formula: '\\text{Rotación} = \\frac{\\text{Costo de Ventas (COGS)}}{\\text{Valor Promedio del Inventario}}',
            tags: ['inventario', 'eficiencia', 'rotacion', 'kpi']
        },
        {
            id: 'sell-through',
            term: 'Tasa de Venta Directa (Sell-Through Rate)',
            acronym: 'STR',
            definition: 'Porcentaje de unidades vendidas en un periodo específico en comparación con el stock total recibido.',
            category: 'Métricas & KPIs',
            formula: '\\text{Sell-Through} = \\frac{\\text{Unidades Vendidas}}{\\text{Unidades Vendidas} + \\text{Unidades en Mano}} \\times 100',
            tags: ['ventas', 'inventario', 'lotes', 'temporadas']
        },
        {
            id: 'codigo-dot',
            term: 'Código DOT (Fecha de Fabricación de la Llanta)',
            acronym: 'DOT',
            definition: 'Código normativo grabado en el costado de cada neumático. Los últimos cuatro dígitos indican semana y año de fabricación.',
            category: 'Inventario & Almacén',
            tags: ['dot', 'antiguedad', 'fecha', 'normativa', 'seguridad', 'llantas']
        },
        {
            id: 'landed-cost',
            term: 'Costo Landed (Costo Puesto en Almacén)',
            acronym: 'Landed Cost',
            definition: 'Costo total de una llanta puesto en almacén, integrando precio FOB, flete marítimo, seguros, aranceles aduanales y flete terrestre.',
            category: 'Métricas & KPIs',
            tags: ['costo', 'landed', 'importacion', 'margen']
        },
        {
            id: 'rma',
            term: 'RMA (Autorización de Retorno de Mercancía)',
            acronym: 'RMA',
            definition: 'Folio oficial asignado a un cliente para autorizar el retorno de una llanta por presunto defecto de fabricación para inspección técnica.',
            category: 'Procesos & Operación',
            tags: ['rma', 'garantia', 'devolucion', 'soporte']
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
                if (!category || category === 'Todos' || category === 'All') {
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
