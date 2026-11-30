import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';

export interface HelpTopic {
    id: string;
    moduleNumber?: string;
    title: string;
    description: string;
    category: 'operations' | 'sales' | 'inventory' | 'admin' | 'billing' | 'channels' | 'support' | 'payments';
    categoryLabel: string;
    icon: string;
    estimatedReadTime?: string;
    targetRoles?: string[];
    workflowDefinition?: string;
    content: string;
    tourId?: string;
    tags: string[];
}

@Injectable({
    providedIn: 'root'
})
export class HelpContentService {
    private translate = inject(TranslateService);

    private readonly ALIASES: Record<string, string> = {
        'modulo-14-garantias-rma': 'returns-rma',
        'modulo-14-devoluciones-cambios-garantias': 'returns-rma',
        'modulo-5-pedidos-fulfillment': 'fulfillment-process',
        'modulo-6-mercado-libre': 'mercadolibre-sync',
        'modulo-7-universal-inbox': 'universal-inbox',
        'modulo-8-sincronizacion-canales': 'omnichannel-sync',
        'modulo-9-alertas-notificaciones': 'alerts-notifications',
        'modulo-13-envios-logistica': 'modulo-13-envios-logistica',
        'gestion-usuarios': 'guia-gestion-usuarios',
        'alta-productos': 'guia-alta-productos',
        'armado-kits': 'guia-armado-kits',
        'banners-promociones': 'guia-banners-promociones',
        'auditoria-logs': 'guia-auditoria-logs',
        'marketing': 'marketing-hub',
        'modulo-marketing': 'marketing-hub'
    };

    /**
     * Retorna la lista completa de temas y módulos operativos en Español 100% nativo.
     */
    getTopics(): Observable<HelpTopic[]> {
        return of(this.topicsData);
    }

    getTopicById(id: string): Observable<HelpTopic | undefined> {
        const resolvedId = this.ALIASES[id] || id;
        const topic = this.topicsData.find(t => t.id === resolvedId);
        return of(topic);
    }

    getTopicsByCategory(category: string): Observable<HelpTopic[]> {
        if (!category || category === 'all' || category === 'Todos') {
            return of(this.topicsData);
        }
        return of(this.topicsData.filter(t => t.category === category || t.categoryLabel === category));
    }

    getAdjacentTopics(currentId: string): Observable<{ prev?: HelpTopic; next?: HelpTopic }> {
        const resolvedId = this.ALIASES[currentId] || currentId;
        const index = this.topicsData.findIndex(t => t.id === resolvedId);
        if (index === -1) {
            return of({});
        }
        const prev = index > 0 ? this.topicsData[index - 1] : undefined;
        const next = index < this.topicsData.length - 1 ? this.topicsData[index + 1] : undefined;
        return of({ prev, next });
    }

    private readonly topicsData: HelpTopic[] = [
        {
            id: 'guia-operacion-diaria',
            moduleNumber: 'RUTINA DIARIA',
            title: 'Guía Práctica del Día a Día: Rutina Operativa y Checklist de Turno',
            description: 'Flujo operativo real para el corte de pedidos nocturnos (Mercado Libre, Amazon y Tienda Web), surtido físico en racks, empaque, guías y despacho.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'clipboard',
            estimatedReadTime: '5 min',
            targetRoles: ['OPERATIONS', 'CARE', 'SALES', 'MANAGER', 'STAFF'],
            tags: ['dia a dia', 'rutina', 'checklist', 'almacen', 'mercadolibre', 'amazon', 'web', 'picking', 'packing', 'guias'],
            workflowDefinition: `
flowchart TD
    subgraph S1["Fase 1: 08:30 - 09:15 | Corte de Pedidos Nocturnos"]
        A["Apertura de Almacén y Plataforma Euro"] --> B["Corte de Pedidos de Anoche: Web, Mercado Libre y Amazon"]
        B --> C["Validación de Pagos Aprobados y Priorización por Horario de Colecta"]
    end

    subgraph S2["Fase 2: 09:15 - 12:00 | Surtido Físico en Racks (Sin Escáner)"]
        C --> D["Impresión de Hoja de Surtido Consolidada"]
        D --> E["Recorrido por Pasillos y Ubicación Visual en Racks"]
        E --> F["Inspección Ocular: Marca, Medida Exacta, Tipo TL o TT y DOT"]
    end

    subgraph S3["Fase 3: 12:00 - 14:00 | Flejado y Generación de Etiquetas"]
        F --> G["Flejado Perimetral en Cruz (Individual o en Pares)"]
        G --> H["Impresión de Etiquetas: Mercado Envíos, Amazon y Skydropx"]
        H --> I["Pegado de Etiqueta Térmica sobre Banda de Rodamiento"]
    end

    subgraph S4["Fase 4: 14:00 - 16:30 | Despacho y Entrega a Choferes"]
        I --> J["Recepción de Colectas: Mercado Libre, Amazon y Paqueterías"]
        J --> K["Cotejo de Bultos y Firma de Manifiestos de Entrega"]
    end

    subgraph S5["Fase 5: 16:30 - 18:00 | Cierre y Conciliación Vespertina"]
        K --> L["Actualización de Guías y Estatus Enviado en Sistema"]
        L --> M["Revisión de Pagos Pendientes OXXO y SPEI del Día"]
    end

    style S1 fill:#1e293b,stroke:#3b82f6,stroke-width:2px,color:#fff
    style S2 fill:#1e293b,stroke:#10b981,stroke-width:2px,color:#fff
    style S3 fill:#1e293b,stroke:#f59e0b,stroke-width:2px,color:#fff
    style S4 fill:#1e293b,stroke:#8b5cf6,stroke-width:2px,color:#fff
    style S5 fill:#1e293b,stroke:#64748b,stroke-width:2px,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>🎯 Objetivo Operativo Real:</strong> Consolidar y despachar puntualmente todas las órdenes acumuladas durante la noche y madrugada provenientes de <strong>Mercado Libre</strong>, <strong>Amazon</strong> y la <strong>Tienda Web</strong>, asegurando inspección ocular estricta de medidas de llanta en racks y entrega a tiempo a los choferes de colecta.
                    </div>

                    <h2>Fase 1: Arranque de Turno y Corte Nocturno (08:30 - 09:15 hrs)</h2>
                    <p>Al llegar a bodega a primera hora, la prioridad número uno es revisar las compras generadas desde la tarde anterior:</p>
                    <ol class="step-list">
                        <li><strong>Apertura de la Plataforma:</strong> Iniciar sesión en el portal privado y dirigirse a la <strong>Cola de Pedidos</strong> (<code>/operations/orders</code>).</li>
                        <li><strong>Corte de Pedidos de Anoche:</strong> Filtrar todas las órdenes caídas entre las 18:00 hrs del día previo y las 08:30 hrs de la mañana:
                            <ul class="bullet-list">
                                <li><strong>Mercado Libre (Canal MeLi):</strong> Identificar pedidos pagados con etiqueta de Mercado Envíos lista para emitir.</li>
                                <li><strong>Amazon (Canal Amazon MFN):</strong> Revisar pedidos del marketplace con fecha límite de despacho para hoy.</li>
                                <li><strong>Tienda Web:</strong> Compras directas acreditadas con tarjeta o saldo en línea.</li>
                            </ul>
                        </li>
                        <li><strong>Validación de Estatus de Pago:</strong> Asegurar que las órdenes estén en estado <code>PAYMENT_APPROVED</code> (o <code>paid</code>). Las órdenes en <code>PENDING_PAYMENT</code> (SPEI pendiente de acreditar o código OXXO) no deben surtirse hasta que el pago quede formalmente confirmado.</li>
                        <li><strong>Priorización por Horario Límite de Colecta:</strong> Separar los pedidos según la hora de corte de cada courier (ej. camioneta matutina de Mercado Envíos o colecta de Amazon) para evitar penalizaciones por retraso en las cuentas oficiales de venta.</li>
                    </ol>

                    <h2>Fase 2: Surtido Físico en Racks — Sin Escáner (09:15 - 12:00 hrs)</h2>
                    <p><em>En Importadora Euro no se utilizan pistolas lectoras ni escáneres de código de barras.</em> La recolección se realiza mediante cotejo visual riguroso contra la hoja de pedidos:</p>
                    <ol class="step-list">
                        <li><strong>Impresión de Hoja de Surtido:</strong> Imprimir la lista de pedidos consolidados del día que detalla: SKU, marca (Praxis, Michelin), medida nominal, modelo y cantidad de piezas requeridas.</li>
                        <li><strong>Recorrido por Pasillos:</strong> El auxiliar de almacén acude a los pasillos y niveles de rack donde se estiban los modelos solicitados.</li>
                        <li><strong>Inspección Física y Ocular Obligatoria:</strong>
                            <ul class="bullet-list">
                                <li><strong>Marca y Modelo:</strong> Confirmar visualmente el grabado en el costado (ej. <em>Praxis Sport</em>, <em>Michelin City Extra</em>).</li>
                                <li><strong>Medida Nominal Exacta:</strong> Leer con atención el número moldeado en el flanco (ej. <code>120/70-17</code>, <code>90/90-18</code>, <code>130/70-12</code>, <code>110/90-16</code>). <em>Nunca asumir la medida por la posición en el rack.</em></li>
                                <li><strong>Tipo de Montaje:</strong> Verificar si la llanta es <code>TL</code> (Tubeless / Sin cámara) o <code>TT</code> (Tube Type / Con cámara), tal como lo solicitó el comprador.</li>
                                <li><strong>Código DOT (Semana y Año):</strong> Revisar el óvalo del DOT en la cara de la llanta (ej. <em>2425</em> = semana 24 de 2025). La llanta no debe rebasar 3 años de antigüedad respecto al año en curso.</li>
                                <li><strong>Inspección de Ceja y Talón:</strong> Comprobar al tacto y a la vista que las cejas de caucho no estén rotas, mordidas con barretas de montaje ni deformadas por estiba pesada.</li>
                            </ul>
                        </li>
                        <li>Tachar en la hoja de surtido cada llanta confirmada y trasladarla en diablo o carrito a la mesa de empaque.</li>
                    </ol>

                    <h2>Fase 3: Flejado, Protección y Generación de Etiquetas (12:00 - 14:00 hrs)</h2>
                    <p>Cada canal tiene su propio formato de etiqueta y requisitos de embalaje:</p>
                    <ol class="step-list">
                        <li><strong>Flejado de Seguridad:</strong>
                            <ul class="bullet-list">
                                <li><strong>Llantas Sueltas:</strong> Aplicar fleje perimetral cruzado en cruz (+) tensando adecuadamente.</li>
                                <li><strong>Pares o Juegos (Delantera + Trasera):</strong> Juntar ambas llantas cara con cara haciendo coincidir sus diámetros. Sujetar con mínimo 3 vueltas de fleje de polipropileno resistente bien tensado.</li>
                            </ul>
                        </li>
                        <li><strong>Impresión de Etiquetas por Canal:</strong>
                            <ul class="bullet-list">
                                <li><strong>Para Mercado Libre:</strong> Imprimir la etiqueta oficial de Mercado Envíos desde la plataforma.</li>
                                <li><strong>Para Amazon:</strong> Imprimir la etiqueta logística de Amazon correspondiente al transportista asignado.</li>
                                <li><strong>Para Tienda Web:</strong> Hacer clic en <strong>Generar Guía de Envío</strong> en la ficha del pedido en <code>/operations/orders/:id</code> para emitir la guía de Skydropx (FedEx, Estafeta, Paquetexpress, Redpack).</li>
                            </ul>
                        </li>
                        <li><strong>Colocación de la Etiqueta:</strong>
                            <p>Pegar la etiqueta térmica <strong>exclusivamente sobre la banda de rodamiento de la llanta</strong> (la parte plana con surcos) y protegerla con una tira de cinta transparente. <em>Nunca pegar etiquetas sobre los talones ni en el interior hueco de la llanta.</em></p>
                        </li>
                    </ol>

                    <h2>Fase 4: Despacho y Entrega a Choferes de Colecta (14:00 - 16:30 hrs)</h2>
                    <ol class="step-list">
                        <li><strong>Llegada de Choferes de Colecta:</strong>
                            <ul class="bullet-list">
                                <li>Camioneta de Colecta Mercado Libre (Mercado Envíos).</li>
                                <li>Colecta de Amazon Logistics / DHL Express.</li>
                                <li>Rutas vespertinas de couriers de Skydropx (FedEx, Estafeta, Paquetexpress).</li>
                            </ul>
                        </li>
                        <li><strong>Cotejo y Conteo Físico:</strong> Entregar las llantas bulto por bulto, verificando que el chofer escanee cada etiqueta con su terminal móvil de ruta.</li>
                        <li><strong>Firma Obligatoria del Manifiesto:</strong> Exigir la firma autógrafa, nombre legible, número de placa o unidad y hora exacta en el <strong>Manifiesto de Recolección</strong>. Guardar la copia física firmada como respaldo ante posibles reclamos de entrega.</li>
                    </ol>

                    <h2>Fase 5: Cierre de Turno y Conciliación Vespertina (16:30 - 18:00 hrs)</h2>
                    <ol class="step-list">
                        <li><strong>Confirmación de Pedidos Despachados:</strong> Verificar en la plataforma que todas las órdenes entregadas a choferes pasen al estado <code>SHIPPED</code> con su número de guía correspondiente.</li>
                        <li><strong>Revisión de Pagos Pendientes del Día:</strong> Filtrar órdenes en <code>PENDING_PAYMENT</code> (SPEI pendiente de comprobante o compras OXXO). Si el cliente compartió el comprobante CEP de Banxico vía WhatsApp al equipo de atención, validar el abono en la banca en línea y presionar <em>Validar Pago Manual</em> para dejar la orden lista para surtir al día siguiente.</li>
                        <li><strong>Orden en Almacén:</strong> Asegurar que los racks queden ordenados y la zona de empaque libre para el arranque de la siguiente jornada.</li>
                    </ol>

                    <h2>Matriz de Solución Rápida ante Incidencias Comunes</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Incidencia en Turno</th>
                                <th>Causa Frecuente</th>
                                <th>Solución Operativa Inmediata</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Guía de Mercado Libre no se genera</strong></td>
                                <td>Intermitencia momentánea en servidores de MeLi.</td>
                                <td>Espere 2 minutos y vuelva a pulsar generar, o ingrese al panel de publicaciones de Mercado Libre para descargar la etiqueta directamente.</td>
                            </tr>
                            <tr>
                                <td><strong>Medida solicitada no se encuentra en rack</strong></td>
                                <td>Desfase de conteo o llanta apartada en pedido anterior.</td>
                                <td>Consulte con el supervisor para verificar en el rack de reserva o revisar si llegó mercancía en la recepción de la semana.</td>
                            </tr>
                            <tr>
                                <td><strong>Chofer de colecta no llega a la hora fijada</strong></td>
                                <td>Retraso en la ruta del courier.</td>
                                <td>Notifique de inmediato al equipo de Atención a Clientes para solicitar reporte de recolección tardía ante la paquetería y evitar penalización de cuenta.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `
        },
        {
            id: 'manual-maestro-indice',
            moduleNumber: 'MANUAL MAESTRO',
            title: 'Manual Maestro de Operación y Administración (Índice Oficial)',
            description: 'Arquitectura completa de los 20 módulos operativos y administrativos de Grupo Euro / Importadora Euro. Uso interno exclusivo.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'book-open',
            estimatedReadTime: '6 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'OPERATIONS', 'CARE', 'SALES', 'MARKETING'],
            tags: ['manual maestro', 'indice', 'normativa', 'politicas', 'plataforma', 'modulos', '2026'],
            workflowDefinition: `
flowchart TD
    A["Manual Maestro de Operación"] --> B1["Bloque I: Seguridad y Accesos"]
    A --> B2["Bloque II: Catálogo y Precios"]
    A --> B3["Bloque III: Operaciones y Logística"]
    A --> B4["Bloque IV: Canales y Omnicanal"]
    A --> B5["Bloque V: Gobernanza y Continuidad"]

    B1 --> M1["M1: Acceso y Roles RBAC"]
    B2 --> M2["M2: Catálogo de Productos"]
    B2 --> M3["M3: Inventario y Kardex"]
    B2 --> M4["M4: Precios y Cupones QR"]
    B3 --> M5["M5: Pedidos y Fulfillment B2C"]
    B3 --> M11["M11: Clientes y CRM 360°"]
    B3 --> M12["M12: Pasarelas de Pago y SPEI"]
    B3 --> M13["M13: Envíos y Guías Skydropx"]
    B3 --> M14["M14: Devoluciones y RMA"]
    B4 --> M6["M6: Mercado Libre"]
    B4 --> M7["M7: Universal Inbox y WhatsApp"]
    B4 --> M8["M8: Sincronización de Canales"]
    B4 --> M9["M9: Alertas y Notificaciones"]
    B4 --> M16["M16: CMS Storefront y PDFs"]
    B4 --> M17["M17: Integraciones del Ecosistema"]
    B5 --> M15["M15: Command Center y KPIs"]
    B5 --> M18["M18: Soporte e Incidencias"]
    B5 --> M19["M19: Matriz RACI"]
    B5 --> M20["M20: Mantenimiento y Respaldos"]

    style A fill:#1e3a8a,stroke:#3b82f6,stroke-width:2px,color:#fff
    style B3 fill:#065f46,stroke:#10b981,stroke-width:2px,color:#fff
    style B4 fill:#854d0e,stroke:#eab308,stroke-width:2px,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>📌 Documento Oficial de Plataforma:</strong> Versión 2026.1 — Pre-Liberación Operativa de Importadora Euro / Grupo Euro. Uso interno exclusivo.
                    </div>

                    <h2>1. Propósito del Manual Maestro</h2>
                    <p>Este portal centraliza las políticas operativas, lineamientos técnicos y flujos estándar de trabajo para todo el personal de <strong>Importadora Euro</strong>, garantizando sincronía entre las áreas de Dirección, Almacén, Ventas, Finanzas, Atención a Clientes y Tecnologías de Información.</p>

                    <h2>⚡ Guías Rápidas de Administración y Tareas Frecuentes</h2>
                    <p>Instructivos paso a paso para las actividades cotidianas más importantes del equipo administrativo y de gestión:</p>

                    <div class="index-card">
                        <h3>🛠️ Guías Prácticas del Administrador</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/guia-gestion-usuarios" class="module-nav-item">
                                <span class="mod-pill">GUÍA RÁPIDA</span>
                                <div class="mod-info">
                                    <span class="mod-title">Gestión de Usuarios, Roles y Contraseñas Express</span>
                                    <span class="mod-desc">Altas de colaboradores, permisos por portal y asignación directa de contraseña por Soporte TI.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/guia-alta-productos" class="module-nav-item">
                                <span class="mod-pill">GUÍA RÁPIDA</span>
                                <div class="mod-info">
                                    <span class="mod-title">Alta, Ficha Técnica y Publicación de Llantas</span>
                                    <span class="mod-desc">Medidas de moto, rines, TL/TT, códigos DOT, precios multicanal, inventario y fotos WebP.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/guia-armado-kits" class="module-nav-item">
                                <span class="mod-pill">GUÍA RÁPIDA</span>
                                <div class="mod-info">
                                    <span class="mod-title">Armado de Kits y Paquetes de Llantas (Combos)</span>
                                    <span class="mod-desc">Configuración de paquetes delantero + trasero y descuento con deducción automática de inventario.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/guia-banners-promociones" class="module-nav-item">
                                <span class="mod-pill">GUÍA RÁPIDA</span>
                                <div class="mod-info">
                                    <span class="mod-title">Banners del Carrusel, Cupones y Códigos QR</span>
                                    <span class="mod-desc">Actualización del carrusel Home, creación de cupones de descuento y códigos QR oficiales.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/guia-auditoria-logs" class="module-nav-item">
                                <span class="mod-pill">GUÍA RÁPIDA</span>
                                <div class="mod-info">
                                    <span class="mod-title">Trazabilidad, Auditoría y Registro de Logs</span>
                                    <span class="mod-desc">Consulta de historial de modificaciones críticas: cambios de precios, cancelaciones y roles.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>

                    <h2>2. Estructura de los 20 Módulos Operativos</h2>
                    <p>Haga clic en cualquiera de los módulos para consultar su procedimiento detallado, políticas y flujos de trabajo:</p>

                    <div class="index-card">
                        <h3>🔐 Bloque I: Seguridad, Accesos y Usuarios</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/modulo-1-usuarios-y-roles" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 01</span>
                                <div class="mod-info">
                                    <span class="mod-title">Acceso y Usuarios (RBAC)</span>
                                    <span class="mod-desc">Altas de staff, activación por correo, roles y revocación de sesiones.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>

                    <div class="index-card">
                        <h3>📦 Bloque II: Catálogo, Inventario y Precios</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/modulo-2-catalogo-productos" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 02</span>
                                <div class="mod-info">
                                    <span class="mod-title">Alta, Baja y Modificación de Productos</span>
                                    <span class="mod-desc">Fichas técnicas de llantas, medidas, códigos DOT y galería fotográfica.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-3-inventario-kardex" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 03</span>
                                <div class="mod-info">
                                    <span class="mod-title">Inventario y Control de Existencias</span>
                                    <span class="mod-desc">Stock físico vs disponible, bitácora Kardex y conteos cíclicos.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-4-precios-promociones" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 04</span>
                                <div class="mod-info">
                                    <span class="mod-title">Precios, Descuentos y Promociones</span>
                                    <span class="mod-desc">Constructor de precios multicanal, cupones QR y campañas temporales.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>

                    <div class="index-card">
                        <h3>🚚 Bloque III: Operaciones, Pedidos, Pagos y Logística</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/fulfillment-process" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 05</span>
                                <div class="mod-info">
                                    <span class="mod-title">Pedidos y Flujo de Ventas</span>
                                    <span class="mod-desc">Ciclo de vida de órdenes, cola de surtido, picking y cancelaciones.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-11-crm-clientes" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 11</span>
                                <div class="mod-info">
                                    <span class="mod-title">Clientes y CRM 360°</span>
                                    <span class="mod-desc">Historial de compras particulares, LTV acumulado, vehículos, medidas preferidas y atención B2C.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-12-pasarelas-pago" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 12</span>
                                <div class="mod-info">
                                    <span class="mod-title">Pasarelas de Pago y Transacciones</span>
                                    <span class="mod-desc">Stripe, Mercado Pago, OXXO Pay, transferencias SPEI y reembolsos.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-13-envios-logistica" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 13</span>
                                <div class="mod-info">
                                    <span class="mod-title">Envíos, Logística y Guías Skydropx</span>
                                    <span class="mod-desc">Couriers nacionales, cálculo volumétrico, flejado y rastreo en vivo.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/returns-rma" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 14</span>
                                <div class="mod-info">
                                    <span class="mod-title">Devoluciones, Cambios y Garantías (RMA)</span>
                                    <span class="mod-desc">Peritaje técnico de llantas, profundidad de piso, ceja y reposiciones.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>

                    <div class="index-card">
                        <h3>🌐 Bloque IV: Canales, Mercado Libre, Omnicanal e Integraciones</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/mercadolibre-sync" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 06</span>
                                <div class="mod-info">
                                    <span class="mod-title">Mercado Libre y Publicaciones</span>
                                    <span class="mod-desc">Conexión OAuth 2.0, sincronización push de existencias y preguntas.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/universal-inbox" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 07</span>
                                <div class="mod-info">
                                    <span class="mod-title">Universal Inbox y WhatsApp</span>
                                    <span class="mod-desc">Bandeja unificada, envío de fichas técnicas en PDF y canalización CRM.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/omnichannel-sync" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 08</span>
                                <div class="mod-info">
                                    <span class="mod-title">Sincronización Multicanal</span>
                                    <span class="mod-desc">Tiempos de respuesta, prevención de sobrevendidos y reconexión.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/alerts-notifications" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 09</span>
                                <div class="mod-info">
                                    <span class="mod-title">Alertas y Notificaciones</span>
                                    <span class="mod-desc">Monitoreo de pedidos prioritarios, stock crítico y avisos sonoros.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/marketing-hub" class="module-nav-item">
                                <span class="mod-pill">MARKETING HUB</span>
                                <div class="mod-info">
                                    <span class="mod-title">Marketing Hub, Atribución y WhatsApp</span>
                                    <span class="mod-desc">Dashboard de conversión, recuperación de carritos, analítica de búsquedas y cupones QR.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-16-cms-storefront" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 16</span>
                                <div class="mod-info">
                                    <span class="mod-title">Administración CMS del Storefront</span>
                                    <span class="mod-desc">Banners promocionales, blog automotriz y biblioteca de PDFs.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-17-integraciones-ecosistema" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 17</span>
                                <div class="mod-info">
                                    <span class="mod-title">Integraciones del Ecosistema</span>
                                    <span class="mod-desc">Mapa de APIs, pruebas de conectividad y renovación segura de llaves.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>

                    <div class="index-card">
                        <h3>📊 Bloque V: Gobernanza, Reportes, Soporte y Continuidad</h3>
                        <div class="module-nav-grid">
                            <a href="/help/topic/modulo-15-reportes-command-center" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 15</span>
                                <div class="mod-info">
                                    <span class="mod-title">Reportes y Command Center</span>
                                    <span class="mod-desc">GMROI, margen bruto real, rotación ABC y exportación a Excel.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-18-soporte-incidencias" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 18</span>
                                <div class="mod-info">
                                    <span class="mod-title">Solución de Incidencias y Soporte</span>
                                    <span class="mod-desc">Matriz de severidad S1/S2/S3 y formato para reporte de bugs.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-19-matriz-raci" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 19</span>
                                <div class="mod-info">
                                    <span class="mod-title">Matriz RACI de Responsabilidades</span>
                                    <span class="mod-desc">Asignación formal de tareas operativas entre áreas y proveedores.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                            <a href="/help/topic/modulo-20-mantenimiento-seguridad" class="module-nav-item">
                                <span class="mod-pill">MÓDULO 20</span>
                                <div class="mod-info">
                                    <span class="mod-title">Mantenimiento, Respaldos y Continuidad</span>
                                    <span class="mod-desc">Respaldos diarios en Google Cloud, ventanas nocturnas y contingencias.</span>
                                </div>
                                <span class="mod-arrow">→</span>
                            </a>
                        </div>
                    </div>
                </div>
            `
        },
{
            id: 'guia-gestion-usuarios',
            moduleNumber: 'GUÍA RÁPIDA ADMIN',
            title: 'Gestión Integral de Usuarios, Roles y Contraseñas Express',
            description: 'Procedimiento paso a paso para dar de alta colaboradores, configurar permisos por portal y asignar o restablecer contraseñas directamente desde Soporte TI.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'shield',
            estimatedReadTime: '4 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
            tags: ['admin', 'usuarios', 'roles', 'contrasenas', 'staff', 'permisos', 'soporte express'],
            workflowDefinition: `
flowchart TD
    Admin["Super Admin ingresa a /admin/users"] --> Decision{"Acción a Realizar"}
    Decision -->|Invitar Nuevo Usuario| Form["Captura Nombre y Correo Institucional"]
    Form --> Matrix["Selecciona Rol y Marca Portales Autorizados"]
    Matrix --> InviteEmail["Envío de Invitación con Enlace Seguro /activate"]
    
    Decision -->|Asignar Contraseña Express| KeyBtn["Clic en Icono Llave (Asignar Contraseña)"]
    KeyBtn --> GenPass["Generación de Contraseña Temporal Robusta"]
    GenPass --> SavePass["Guardado Inmediato vía Cloud Function adminSetUserPassword"]
    SavePass --> CopyClip["Copia de Credenciales al Portapapeles"]

    Decision -->|Baja o Bloqueo Inmediato| SwitchOff["Switch de Estado: Activo a Inactivo"]
    SwitchOff --> RevokeAuth["Revocación de Sesiones en Firebase Auth en menos de 10s"]

    style Matrix fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style CopyClip fill:#065f46,stroke:#10b981,color:#fff
    style RevokeAuth fill:#991b1b,stroke:#ef4444,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1. Ubicación y Acceso a la Gestión de Usuarios</h2>
                    <p>En Importadora Euro existen dos puntos de gestión de usuarios:</p>
                    <ul class="bullet-list">
                        <li><strong>Usuarios Generales de la Plataforma:</strong> <code>/admin/users</code> (Acceso exclusivo para <code>SUPER_ADMIN</code>). Permite invitar usuarios, asignar contraseñas directamente, alternar acceso por portales y bloquear cuentas.</li>
                        <li><strong>Personal Interno y Colaboradores de Bodega:</strong> <code>/admin/staff</code> (Acceso para <code>ADMIN</code> y <code>MANAGER</code>). Permite registrar personal operativo, sucursal base y rol asignado.</li>
                    </ul>

                    <h2>2. Paso a Paso: Invitar y Dar de Alta un Nuevo Colaborador</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>Sistema > Usuarios</strong> (<code>/admin/users</code>).</li>
                        <li>Haga clic en el botón superior derecho <strong>+ Invitar Usuario</strong>.</li>
                        <li><strong>Validación Estricta de Correo:</strong> Ingrese el correo corporativo (ej. <code>juan.perez@importadoraeuro.com</code>). El validador rechaza estrictamente tildes o acentos para garantizar compatibilidad con los tokens de autenticación de Firebase.</li>
                        <li><strong>Selección del Rol Operativo (RBAC):</strong>
                            <ul class="bullet-list">
                                <li><code>SUPER_ADMIN</code>: Control total de la empresa, finanzas, llaves criptográficas y base de datos.</li>
                                <li><code>ADMIN</code>: Gestión de productos, precios, kits de llantas, staff y promociones B2C.</li>
                                <li><code>OPERATIONS</code>: Despacho, surtido visual en racks de almacén, empaque y control de inventario.</li>
                                <li><code>MANAGER</code>: Supervisión de pedidos, resolución de incidencias y reportes.</li>
                                <li><code>CARE</code>: Universal Inbox multicanal (WhatsApp, Mercado Libre, Messenger) y garantías RMA.</li>
                            </ul>
                        </li>
                        <li><strong>Configuración de Portales Autorizados:</strong>
                            <p>En la misma ventana, marque los portales a los que el colaborador tendrá acceso: <em>Admin</em>, <em>Operaciones</em>, <em>Atención al Cliente (Care)</em>, <em>Command Center</em> o <em>Marketing</em>.</p>
                        </li>
                        <li>Haga clic en <strong>Enviar Invitación</strong>. El sistema enviará un correo con un token único para que el colaborador cree su contraseña personal en <code>/activate</code>.</li>
                    </ol>

                    <h2>3. Asignación Directa de Contraseña (Soporte TI Express)</h2>
                    <p><em>¿Cuándo utilizarlo?</em> Cuando un colaborador no recibe el correo de activación, el cortafuegos de su red bloquea el mensaje, o se requiere habilitar una estación de trabajo de manera urgente sin esperar confirmación por correo.</p>
                    <ol class="step-list">
                        <li>En la tabla de usuarios de <code>/admin/users</code>, localice al usuario mediante el buscador.</li>
                        <li>Haga clic en el icono de <strong>Llave de Acceso (Asignar Contraseña)</strong>.</li>
                        <li>El sistema abrirá el modal de Soporte TI y generará automáticamente una contraseña temporal robusta (combinación de mayúsculas, minúsculas, números y símbolos).</li>
                        <li>Haga clic en <strong>Asignar Contraseña</strong>. La Cloud Function <code>adminSetUserPassword</code> actualizará de forma instantánea las credenciales en Firebase Auth y marcará la cuenta como verificada.</li>
                        <li>Haga clic en <strong>Copiar Credenciales</strong>. El correo y la contraseña temporal se copiarán al portapapeles para transmitirlos al colaborador por un canal seguro (WhatsApp privado o llamada telefónica).</li>
                    </ol>

                    <h2>4. Baja Inmediata y Revocación de Sesión</h2>
                    <p>Para deshabilitar a un usuario que ya no labora en la empresa:</p>
                    <ul class="bullet-list">
                        <li>Localice al usuario en la lista y cambie el interruptor de <strong>Estado</strong> de <em>Activo</em> a <em>Inactivo</em>.</li>
                        <li>El sistema revoca de inmediato el token de sesión de Firebase Auth en menos de 10 segundos, expulsando al usuario de cualquier pantalla abierta y bloqueando lecturas a la base de datos.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'guia-alta-productos',
            moduleNumber: 'GUÍA RÁPIDA ADMIN',
            title: 'Alta, Ficha Técnica y Publicación de Llantas',
            description: 'Guía paso a paso para dar de alta llantas de motocicleta, medidas estándar, rines, especificaciones técnicas (TL/TT, DOT), estructura de precios multicanal, inventario y fotos WebP.',
            category: 'inventory',
            categoryLabel: 'Inventario & Almacén',
            icon: 'tag',
            estimatedReadTime: '5 min',
            targetRoles: ['ADMIN', 'OPERATIONS', 'SALES', 'MARKETING'],
            tags: ['admin', 'productos', 'llantas', 'alta', 'fichas tecnicas', 'medidas', 'dot', 'media library'],
            workflowDefinition: `
flowchart TD
    Admin["Admin ingresa a /admin/products/new"] --> Basics["Captura Datos Básicos: Título, SKU y Marca"]
    Basics --> Specs["Ficha Técnica Moto: Medida, Rin, Tipo TL o TT y DOT"]
    Specs --> Pricing["Estructura de Precios: Costo, Menudeo, Oferta y Canales B2C"]
    Pricing --> Stock["Inventario Inicial y Ubicación en Racks de Almacén"]
    Stock --> Photos["Galería de Fotos: Subida WebP y Arrastre para Definir Portada"]
    Photos --> SEO["SEO Automático: Generación de Slug, Meta Título y Descripción"]
    SEO --> Status{"Estado de Publicación"}
    Status -->|Activo| Live["Visible de inmediato en Tienda Web y Sincronizado a Canales"]
    Status -->|Borrador| Draft["Guardado Interno para Validación de Datos o Fotos"]

    style Specs fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Live fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1. Acceso al Formulario de Alta</h2>
                    <p>Ingrese al panel en <strong>E-commerce > Productos</strong> (<code>/admin/products</code>) y haga clic en el botón superior derecho <strong>+ Nuevo Producto</strong> (<code>/admin/products/new</code>).</p>

                    <h2>2. Datos Básicos y Clasificación</h2>
                    <ul class="bullet-list">
                        <li><strong>Nombre Comercial del Producto:</strong> Utilice el estándar oficial: <code>[Marca] [Modelo] [Medida] [Tipo de Montaje] [Posición]</code> (ejemplo: <em>Praxis Raptor 120/70-17 TL Trasera</em>).</li>
                        <li><strong>SKU Único:</strong> Código alfanumérico sin espacios que identifica al producto en almacén y ventas (ejemplo: <code>PRX-RAP-1207017-TL</code>).</li>
                        <li><strong>Marca:</strong> Seleccione la marca correspondiente (Praxis Tires, Michelin, etc.). Si la marca no existe, debe crearse previamente en <code>/admin/brands</code>.</li>
                        <li><strong>Categoría:</strong> Asigne la categoría correcta (Llantas Deportivas, Trabajo/Urbana, Doble Propósito, Scooter o Cuatrimoto).</li>
                    </ul>

                    <h2>3. Ficha Técnica Especializada para Motocicletas</h2>
                    <p>Al seleccionar el tipo de producto <em>Llanta (Tire)</em>, el formulario despliega los campos técnicos obligatorios:</p>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Campo Técnico</th>
                                <th>Ejemplo de Captura</th>
                                <th>Significado y Relevancia</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Ancho de Sección</strong></td>
                                <td><code>120</code> mm</td>
                                <td>Ancho nominal de la banda de rodamiento de ceja a ceja.</td>
                            </tr>
                            <tr>
                                <td><strong>Perfil / Relación</strong></td>
                                <td><code>70</code> %</td>
                                <td>Altura del costado expresada como porcentaje del ancho.</td>
                            </tr>
                            <tr>
                                <td><strong>Diámetro de Rin</strong></td>
                                <td><code>17</code> pulgadas</td>
                                <td>Diámetro interno de la ceja para montaje en rin.</td>
                            </tr>
                            <tr>
                                <td><strong>Tipo de Construcción</strong></td>
                                <td><code>TL (Tubeless)</code> o <code>TT (Tube Type)</code></td>
                                <td><strong>TL:</strong> Sellomática (sin cámara). <strong>TT:</strong> Requiere cámara neumática.</td>
                            </tr>
                            <tr>
                                <td><strong>Posición</strong></td>
                                <td><code>Delantera</code>, <code>Trasera</code> o <code>Universal</code></td>
                                <td>Sentido de rotación y diseño de drenado de agua según el eje.</td>
                            </tr>
                            <tr>
                                <td><strong>Índices de Carga y Velocidad</strong></td>
                                <td><code>58W</code> o <code>54H</code></td>
                                <td>Capacidad máxima de peso por llanta y velocidad nominal garantizada.</td>
                            </tr>
                            <tr>
                                <td><strong>Código DOT / Año</strong></td>
                                <td><code>2025</code> o semana/año <code>1525</code></td>
                                <td>Fecha de fabricación del lote. Llantas mayores a 3 años requieren autorización especial.</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>4. Estructura de Precios Multicanal</h2>
                    <ul class="bullet-list">
                        <li><strong>Costo de Importación (Base):</strong> Costo unitario puesto en almacén. Solo visible para el equipo administrativo.</li>
                        <li><strong>Precio de Venta al Público (Menudeo):</strong> Precio oficial regular en la Tienda Web.</li>
                        <li><strong>Precio de Oferta:</strong> Precio rebajado con indicación de ahorro tachado. Opcionalmente puede asignarse fecha de vigencia.</li>
                        <li><strong>Precio en Canales y Marketplaces B2C:</strong> Margen optimizado para venta directa en Tienda Web, Mercado Libre y Amazon México.</li>
                    </ul>

                    <h2>5. Inventario y Localización en Bodega</h2>
                    <ul class="bullet-list">
                        <li><strong>Stock Inicial:</strong> Cantidad física de piezas ingresadas en la bodega matriz de San Luis Potosí.</li>
                        <li><strong>Umbral Mínimo (Alerta de Reorden):</strong> Nivel crítico de stock (ej. 8 llantas); al cruzarse genera alertas automáticas para el equipo de compras.</li>
                        <li><strong>Ubicación en Almacén:</strong> Código de anaquel (ej. <code>Pasillo B - Rack 02 - Nivel 3</code>) para facilitar el surtido visual del personal de piso.</li>
                    </ul>

                    <h2>6. Fotografía y Biblioteca de Medios (Media Library)</h2>
                    <ol class="step-list">
                        <li>Suba fotografías en formato <strong>WebP</strong> o <strong>PNG</strong> de alta resolución (mínimo 1000 × 1000 px) con fondo blanco neutro o transparente.</li>
                        <li>También puede hacer clic en <strong>Seleccionar de Biblioteca de Medios</strong> para reutilizar imágenes de llantas ya cargadas en el servidor.</li>
                        <li><strong>Reordenamiento Drag & Drop:</strong> Arrastre las miniaturas para ordenar la galería. La primera foto de la izquierda será la portada oficial del producto en la tienda y en los resultados de búsqueda.</li>
                    </ol>

                    <h2>7. SEO y Estado de Publicación</h2>
                    <p>El sistema genera automáticamente el <em>Slug</em> amigable (ej. <code>llanta-praxis-raptor-120-70-17-tl</code>) y las etiquetas Meta para posicionamiento en Google México. Finalmente, seleccione el estado:</p>
                    <ul class="bullet-list">
                        <li><strong>Activo:</strong> Se publica de inmediato en el catálogo de la tienda web y queda disponible para venta.</li>
                        <li><strong>Borrador:</strong> Guardado en el sistema pero oculto a clientes hasta que se completen las fotografías o datos técnicos.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'guia-armado-kits',
            moduleNumber: 'GUÍA RÁPIDA ADMIN',
            title: 'Armado de Kits y Paquetes de Llantas (Combos)',
            description: 'Procedimiento para crear paquetes comerciales combinados (delantera + trasera) con descuento promocional y deducción automática en Kardex de inventario unitario.',
            category: 'inventory',
            categoryLabel: 'Inventario & Almacén',
            icon: 'layers',
            estimatedReadTime: '4 min',
            targetRoles: ['ADMIN', 'SALES', 'MARKETING'],
            tags: ['admin', 'kits', 'combos', 'paquetes', 'delantera', 'trasera', 'promociones'],
            workflowDefinition: `
flowchart TD
    Admin["Admin ingresa a /admin/kits/new"] --> Name["Define Nombre Comercial y SKU del Kit"]
    Name --> Components["Selecciona Llanta Delantera y Llanta Trasera del Catálogo"]
    Components --> Price["Configura Precio de Combo con Descuento Atractivo"]
    Price --> Photo["Sube Imagen Compuesta con Ambos Neumáticos"]
    Photo --> Publish["Publica Kit en Tienda Web"]
    Publish --> Sale["Venta del Kit: Deducción Automática en Kardex de Ambas Llantas"]

    style Components fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Sale fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1. ¿Qué es un Kit en Importadora Euro?</h2>
                    <p>Un Kit agrupa dos o más llantas complementarias (por ejemplo: el juego para Bajaj Pulsar 200NS compuesto por una llanta delantera <em>100/80-17</em> y una trasera <em>130/70-17</em>).</p>
                    <p><strong>Ventaja Operativa Clave:</strong> El kit no requiere un inventario físico empaquetado por separado. El sistema calcula las existencias del kit con base en la disponibilidad en tiempo real de sus componentes individuales. Al registrarse la venta de un kit, el Kardex descuenta automáticamente una unidad de cada llanta individual.</p>

                    <h2>2. Paso a Paso para Crear un Kit</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>E-commerce > Kits</strong> (<code>/admin/kits</code>) y haga clic en <strong>+ Nuevo Kit</strong> (<code>/admin/kits/new</code>).</li>
                        <li><strong>Nombre del Kit:</strong> Capture un título comercial atractivo que incluya los modelos de moto compatibles (ejemplo: <em>Combo Italika 250Z — Praxis Raptor 110/70-17 + 140/60-17</em>).</li>
                        <li><strong>SKU del Paquete:</strong> Asigne un SKU distintivo (ejemplo: <code>KIT-250Z-PRX-RAPTOR</code>).</li>
                        <li><strong>Selección de Componentes:</strong>
                            <ul class="bullet-list">
                                <li>En el buscador, seleccione la <strong>Llanta Delantera</strong> y confirme cantidad: <code>1</code>.</li>
                                <li>Seleccione la <strong>Llanta Trasera</strong> y confirme cantidad: <code>1</code>.</li>
                            </ul>
                        </li>
                        <li><strong>Definición del Precio Combo:</strong>
                            <p>El sistema sumará el precio de lista individual de ambos neumáticos. Ingrese el precio promocional del kit aplicando un descuento (ejemplo: si individuales suman $2,450 MXN, fijar el precio del kit en $2,250 MXN para ofrecer $200 MXN de ahorro directo).</p>
                        </li>
                        <li><strong>Imagen del Combo:</strong> Suba una fotografía en formato WebP donde aparezcan ambos neumáticos en perspectiva diagonal limpia.</li>
                        <li>Haga clic en <strong>Guardar Kit</strong> y asegúrese de que el interruptor esté en <strong>Activo</strong>.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'guia-banners-promociones',
            moduleNumber: 'GUÍA RÁPIDA ADMIN',
            title: 'Banners del Carrusel, Cupones y Códigos QR',
            description: 'Actualización de imágenes promocionales en el Home Carousel del Storefront, creación de cupones de descuento y generación de códigos QR para campañas.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'image',
            estimatedReadTime: '4 min',
            targetRoles: ['ADMIN', 'MARKETING'],
            tags: ['admin', 'banners', 'carrusel', 'cupones', 'qr', 'marketing', 'promociones'],
            workflowDefinition: `
flowchart TD
    Marketing["Personal de Marketing ingresa a Admin"] --> Choice{"Tipo de Campaña"}
    Choice -->|Carrusel Home| Banners["Sube Banner WebP 1920x600 y Define Enlace a Catálogo"]
    Banners --> LiveBanner["Publicación Inmediata en el Home de la Tienda Web"]
    
    Choice -->|Cupón de Descuento| CouponForm["Define Código, Monto/Porcentaje y Vigencia"]
    CouponForm --> GenQR["Generación de Código QR con Cupón Precargado"]
    GenQR --> Print["Descarga de QR para Volantes, Redes y Eventos"]

    style LiveBanner fill:#065f46,stroke:#10b981,color:#fff
    style GenQR fill:#1e3a8a,stroke:#3b82f6,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1. Actualización de Banners del Carrusel Principal</h2>
                    <p>Los banners de la página de inicio se gestionan en <strong>Marketing > Banners / Promociones</strong> (<code>/admin/promotions</code> o <code>/admin/banners</code>):</p>
                    <ul class="bullet-list">
                        <li><strong>Resolución recomendada para computadoras (Desktop):</strong> <code>1920 × 600 px</code> en formato <strong>WebP</strong> (peso optimizado menor a 250 KB).</li>
                        <li><strong>Resolución recomendada para teléfonos (Mobile):</strong> <code>800 × 800 px</code> o <code>1080 × 1350 px</code> para pantallas verticales.</li>
                        <li><strong>Enlace de Destino (Call to Action):</strong> Defina la ruta a la que viajará el cliente al dar clic (ejemplo: <code>/tienda?categoria=kits</code> o <code>/tienda?marca=praxis</code>).</li>
                        <li><strong>Orden de diapositivas:</strong> Utilice el control numérico de posición para definir cuál banner se muestra en primer lugar.</li>
                    </ul>

                    <h2>2. Creación de Cupones Promocionales</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>Marketing > Cupones</strong> (<code>/admin/coupons</code>) y haga clic en <strong>+ Nuevo Cupón</strong>.</li>
                        <li><strong>Código del Cupón:</strong> Ingrese una palabra fácil de recordar en mayúsculas (ejemplo: <code>MOTOVERANO2026</code> o <code>EURO10</code>).</li>
                        <li><strong>Tipo de Descuento:</strong>
                            <ul class="bullet-list">
                                <li><em>Porcentual:</em> Descuenta un porcentaje (ej. 10% en el total del carrito).</li>
                                <li><em>Monto Fijo:</em> Descuenta una cantidad específica en pesos (ej. $150 MXN).</li>
                            </ul>
                        </li>
                        <li><strong>Reglas de Aplicación:</strong> Defina el monto mínimo de compra (ej. mínimo $1,200 MXN) y el límite máximo de usos totales (ej. válido para los primeros 100 clientes).</li>
                        <li><strong>Vigencia:</strong> Seleccione la fecha y hora exacta de vencimiento de la promoción.</li>
                    </ol>

                    <h2>3. Generación y Analítica de Códigos QR</h2>
                    <p>Cada cupón registrado cuenta con una herramienta integrada de códigos QR:</p>
                    <ul class="bullet-list">
                        <li>Haga clic en el botón <strong>Generar QR</strong> en la fila del cupón.</li>
                        <li>El sistema produce un código QR de alta resolución que enlaza a la tienda web con el cupón precargado en la sesión del comprador.</li>
                        <li>Descargue la imagen en formato PNG para imprimirla en volantes promocionales, lonas para eventos moteros o compartirla en historias de Instagram y Facebook.</li>
                        <li>En <code>/admin/coupons/:id/analytics</code> puede monitorear en tiempo real cuántos escaneos ha recibido cada QR y cuántas ventas efectivas se han cerrado con él.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'marketing-hub',
            moduleNumber: 'MARKETING HUB',
            title: 'Marketing Hub: Campañas, Atribución, WhatsApp y Analítica B2C',
            description: 'Guía integral del Marketing Hub: Tablero de conversión, atribución multicanal, recuperación de carritos abandonados, engagement por WhatsApp, analítica de búsquedas y cupones QR.',
            category: 'sales',
            categoryLabel: 'Ventas & Marketing',
            icon: 'shopping-bag',
            estimatedReadTime: '8 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MARKETING', 'SALES', 'MANAGER'],
            tags: ['marketing', 'campanas', 'atribucion', 'whatsapp', 'carritos', 'abandonados', 'busquedas', 'cupones', 'qr', 'analytics'],
            workflowDefinition: `
flowchart TD
    subgraph Adquisicion["Adquisición & Fuentes de Tráfico"]
        Org["Búsqueda Orgánica & SEO"]
        Soc["Redes Sociales & Campañas Digitales"]
        AI["Buscadores IA (ChatGPT, Perplexity, Gemini)"]
        QR["Códigos QR en Flyers, Talleres y Eventos"]
    end

    subgraph Hub["Marketing Hub Central (/marketing)"]
        Dash["Dashboard: Sesiones, Conversión & Ingresos"]
        Att["Atribución Multicanal (Primer Toque)"]
        Search["Análisis de Búsquedas & Brechas de Catálogo"]
        Carts["Recuperación de Carritos Abandonados"]
        WA["WhatsApp Engagement & Difusiones Meta"]
        Seg["Segmentación de Clientes por Medida y LTV"]
    end

    subgraph Acciones["Conversión & Fidelización"]
        Offer["Cupones con Descuento y QR Dinámico"]
        Push["Mensajes Interactivos WhatsApp (+52 444 194 6502)"]
        CartRec["Recordatorio de Compra con Carrito Pre-cargado"]
    end

    Adquisicion --> Hub
    Hub --> Acciones
    Acciones --> Sale["Venta Acreditada en Tienda Web Eurollantas"]

    style Adquisicion fill:#1e293b,stroke:#3b82f6,color:#fff
    style Hub fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Acciones fill:#065f46,stroke:#10b981,color:#fff
    style Sale fill:#047857,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>🚀 Centro de Crecimiento y Fidelización Digital:</strong> El <strong>Marketing Hub</strong> unifica todas las herramientas de atracción, conversión y analítica avanzada para maximizar las ventas directas al consumidor en la tienda web oficial y canales digitales de Grupo Euro.
                    </div>

                    <h2>1. Dashboard de Rendimiento de Marketing (<code>/marketing/dashboard</code>)</h2>
                    <p>El tablero principal consolida los indicadores de tracción comercial en tiempo real:</p>
                    <ul class="bullet-list">
                        <li><strong>Sesiones Únicas (Sessions):</strong> Cantidad total de visitantes que navegaron en el catálogo de llantas en el periodo seleccionado.</li>
                        <li><strong>Añadidos al Carrito (Cart Adds):</strong> Compradores que agregaron una o más llantas a su orden de compra.</li>
                        <li><strong>Órdenes Concretadas (Orders):</strong> Pedidos efectivamente pagados en línea (excluyendo cancelaciones).</li>
                        <li><strong>Ingresos Atribuidos (Revenue):</strong> Facturación total neta generada por las conversiones del periodo.</li>
                        <li><strong>Tasa de Conversión (CR):</strong> Porcentaje calculado mediante <code>(Órdenes / Sesiones) × 100</code>. El estándar óptimo para e-commerce automotriz es de 1.8% a 3.5%.</li>
                        <li><strong>Tasa de Abandono:</strong> Proporción de carritos no concluidos que requieren reactivación comercial.</li>
                        <li><strong>Comparativas Temporales:</strong> Filtros rápidos entre <em>MTD (Mes en curso)</em>, <em>Mes Anterior</em> y <em>YTD (Año acumulado)</em> con porcentaje de variación (Deltas +/-) respecto al ciclo anterior.</li>
                    </ul>

                    <h2>2. Inteligencia Artificial y Visibilidad Web (<code>/marketing/ai-analytics</code>)</h2>
                    <p>Monitorea a los compradores que descubren Eurollantas recomendados por motores de Inteligencia Artificial Generativa y asistentes virtuales:</p>
                    <ol class="step-list">
                        <li><strong>Fuentes Detectadas:</strong> Desglose de tráfico referido por ChatGPT Search, Perplexity AI, Google Gemini, Microsoft Copilot y Claude.</li>
                        <li><strong>Rutas de Aterrizaje (Landing Pages):</strong> Páginas de producto o medidas específicas que los modelos de IA citan con mayor frecuencia ante preguntas de usuarios (ej. <em>«¿cuál es la mejor llanta para Pulsar NS 200?»</em>).</li>
                        <li><strong>Perfil Técnico de la Audiencia:</strong> Clasificación por tipo de dispositivo (móvil vs escritorio), sistema operativo, navegador y ubicación geográfica en México.</li>
                    </ol>

                    <h2>3. Atribución Multicanal e Ingresos por Fuente (<code>/marketing/attribution</code>)</h2>
                    <p>Aplica el modelo de atribución de <strong>Primer Toque (First-Touch)</strong> para identificar con precisión qué esfuerzo de marketing trajo originalmente al cliente:</p>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Canal de Origen</th>
                                <th>Tipo de Tráfico</th>
                                <th>Medición en Plataforma</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Búsqueda Orgánica (SEO)</strong></td>
                                <td>Compradores que buscan medidas en Google</td>
                                <td>Tráfico sin costo publicitario hacia fichas de producto.</td>
                            </tr>
                            <tr>
                                <td><strong>Campañas Digitales (Paid Ads)</strong></td>
                                <td>Meta Ads (Facebook/Instagram) y Google Ads</td>
                                <td>Parámetros UTM rastreados en URL hasta el checkout.</td>
                            </tr>
                            <tr>
                                <td><strong>WhatsApp Corporativo</strong></td>
                                <td>Asesoría directa al +52 444 194 6502</td>
                                <td>Enlaces con carrito listo compartidos por asesores de venta.</td>
                            </tr>
                            <tr>
                                <td><strong>Códigos QR Impresos</strong></td>
                                <td>Flyers, carteles en talleres y eventos de motos</td>
                                <td>Parámetros de campaña codificados en el QR vectorial.</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>4. Recuperación de Carritos Abandonados (<code>/marketing/abandoned-carts</code>)</h2>
                    <p>Permite rescatar ventas de motociclistas que armaron su pedido pero abandonaron la página antes de pagar:</p>
                    <ol class="step-list">
                        <li><strong>Detección en Tiempo Real:</strong> El sistema identifica carritos inactivos con más de 1 hora sin interacción.</li>
                        <li><strong>Segmentación por Importe:</strong> Clasifica los carritos en tres niveles: <em>Bajo (menos de $1,500 MXN)</em>, <em>Medio ($1,500 a $4,000 MXN)</em> y <em>Alto (más de $4,000 MXN / Juegos completos)</em>.</li>
                        <li><strong>Visualización de la Trayectoria (Journey):</strong> El asesor puede ver exactamente qué llantas quedaron en la canasta, el método de pago que intentó usar y el punto de abandono.</li>
                        <li><strong>Acción de Rescate:</strong> Disparo de un mensaje de seguimiento con el enlace directo para retomar la compra en un clic, acompañado opcionalmente de un cupón de envío gratis o descuento express.</li>
                    </ol>

                    <h2>5. WhatsApp Engagement y Difusiones Meta (<code>/marketing/whatsapp</code>)</h2>
                    <p>Integración oficial con Meta Cloud API para medir el impacto de la mensajería corporativa:</p>
                    <ul class="bullet-list">
                        <li><strong>Tasa de Apertura y Lectura:</strong> Monitoreo de confirmaciones de entrega y lectura de mensajes enviados.</li>
                        <li><strong>Clics en Fichas de Llantas:</strong> Cantidad de compradores que hicieron clic en las ligas de producto compartidas por mensaje.</li>
                        <li><strong>Campañas de Temporada:</strong> Envío de promociones especiales (ej. <em>Buen Fin, Hot Sale, Descuentos de Primavera en Llantas de Lluvia</em>) respetando las políticas de consentimiento y opt-in de Meta.</li>
                    </ul>

                    <h2>6. Cupones Dinámicos y Códigos QR Vectoriales (<code>/marketing/coupons</code>)</h2>
                    <p>Administración y seguimiento de incentivos comerciales impresos y digitales:</p>
                    <ol class="step-list">
                        <li><strong>Creación del Cupón:</strong> Configure el código promocional (ej. <code>RODADA2026</code>), tipo de descuento (porcentaje o monto fijo en pesos) y fecha de vigencia.</li>
                        <li><strong>Descarga de Código QR en Alta Resolución:</strong> El sistema genera un archivo vectorial SVG y PNG en 300 DPI ideal para imprenta profesional (lonas, folletos, revistas o empaques).</li>
                        <li><strong>Métricas de Escaneo en Vivo (<code>/marketing/coupons/qr/:id</code>):</strong> Cada escaneo registra en tiempo real: fecha y hora, modelo de teléfono móvil, navegador, ubicación aproximada y si el usuario culminó en compra, calculando la tasa de redención del cupón.</li>
                    </ol>

                    <h2>7. Analítica de Búsquedas en Tienda y Detección de Brechas de Catálogo (<code>/marketing/busquedas</code>)</h2>
                    <p>Conexión analítica que revela lo que los motociclistas realmente intentan comprar en la tienda web:</p>
                    <ul class="bullet-list">
                        <li><strong>Términos Populares:</strong> Ranking de medidas, marcas y categorías más buscadas en la barra superior.</li>
                        <li><strong>Brechas de Catálogo (Búsquedas con CERO Resultados):</strong> <em>Esta es una de las herramientas más valiosas de la plataforma.</em> Lista las medidas o marcas que los visitantes teclean frecuentemente pero que no existen en el inventario actual. Permite al área de compras programar pedidos a fábrica basados en demanda real insatisfecha.</li>
                        <li><strong>Embudo de Conversión de Búsqueda:</strong> Mide cuántos usuarios que buscan una llanta terminan abriendo la ficha técnica y añadiéndola al carrito.</li>
                        <li><strong>Mapa de Calor Horario (Heatmap):</strong> Gráfica interactiva que indica los días de la semana y horas del día con mayor volumen de consultas.</li>
                    </ul>

                    <h2>8. Segmentación Inteligente de Clientes (<code>/marketing/segments</code>)</h2>
                    <p>Permite crear grupos de clientes según su comportamiento histórico para enviar ofertas altamente personalizadas:</p>
                    <ul class="bullet-list">
                        <li><strong>Por Tipo de Rodada / Uso:</strong> Segmentos para <em>Scooters urbanos</em>, <em>Motos de trabajo (mensajería)</em>, <em>Deportivas / Pista</em> y <em>Doble Propósito / Aventura</em>.</li>
                        <li><strong>Por Ciclo de Vida:</strong> Clientes nuevos (primera compra), Clientes recurrentes (2 o más pedidos al año) y Clientes en riesgo de inactividad (más de 10 meses sin comprar reposición de llanta).</li>
                        <li><strong>Campañas Personalizadas:</strong> Vinculación directa con el módulo de cupones para premiar lealtad y reactivar compradores dormidos.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'guia-auditoria-logs',
            moduleNumber: 'GUÍA RÁPIDA ADMIN',
            title: 'Trazabilidad, Auditoría y Registro de Logs',
            description: 'Monitoreo de actividad administrativa, historial inmutable de modificaciones de precios, cancelaciones de pedidos y cambios en roles de seguridad.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'activity',
            estimatedReadTime: '3 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN'],
            tags: ['admin', 'auditoria', 'logs', 'seguridad', 'trazabilidad', 'historial'],
            workflowDefinition: `
flowchart TD
    User["Colaborador Realiza Acción Crítica en Admin o App"] --> Action{"Tipo de Acción"}
    Action -->|Cambio de Precio| Log1["Registro Automático en AdminLogService"]
    Action -->|Cancelación de Orden| Log2["Registro con Motivo y Folio de Pedido"]
    Action -->|Modificación de Roles| Log3["Registro de Permisos Anteriores y Nuevos"]
    
    Log1 --> ImmutableDoc["Creación de Documento Inmutable en Firestore /admin_logs"]
    Log2 --> ImmutableDoc
    Log3 --> ImmutableDoc

    ImmutableDoc --> AuditView["Visualización y Filtrado en /admin/logs"]

    style ImmutableDoc fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style AuditView fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1. Importancia del Registro de Auditoría</h2>
                    <p>Para resguardar la seguridad comercial y técnica de Importadora Euro, todas las acciones críticas ejecutadas en el panel administrativo quedan registradas de manera inmutable con fecha, hora exacta, usuario responsable y dirección IP.</p>

                    <h2>2. Eventos Auditados Automáticamente</h2>
                    <ul class="bullet-list">
                        <li><strong>Catálogo y Precios:</strong> Cualquier cambio en precio de lista, costo de importación, precio de oferta o desactivación de una llanta.</li>
                        <li><strong>Órdenes y Pedidos:</strong> Cancelaciones, reembolsos manuales, cambio de estado de envío o reimpresión de guías.</li>
                        <li><strong>Seguridad y Usuarios:</strong> Asignación manual de contraseñas de soporte TI, revocación de cuentas, cambio de roles (ej. de OPERATIONS a ADMIN) y modificación de portales autorizados.</li>
                        <li><strong>Inventario:</strong> Conteo físico, ajustes manuales de stock y autorizaciones de merma o daño.</li>
                    </ul>

                    <h2>3. Consulta y Filtros en Pantalla (/admin/logs)</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>Sistema > Logs</strong> (<code>/admin/logs</code>).</li>
                        <li>Utilice los filtros superiores para acotar la búsqueda:
                            <ul class="bullet-list">
                                <li><strong>Por Colaborador:</strong> Ver todas las acciones realizadas por una persona en específico.</li>
                                <li><strong>Por Rango de Fechas:</strong> Inspeccionar movimientos ocurridos en el turno o semana deseada.</li>
                                <li><strong>Por Módulo Operativo:</strong> Filtrar exclusivamente por eventos de Usuarios, Productos o Pedidos.</li>
                            </ul>
                        </li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-1-usuarios-y-roles',
            moduleNumber: 'MÓDULO 01',
            title: 'Control de Accesos, Seguridad y Usuarios (RBAC)',
            description: 'Control estricto de accesos, matriz de permisos por roles, altas de colaboradores, activación mediante correo y baja inmediata.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'shield',
            estimatedReadTime: '6 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN'],
            tags: ['seguridad', 'usuarios', 'roles', 'rbac', 'staff', 'bajas', 'permisos'],
            workflowDefinition: `
flowchart TD
    Admin["Administrador ingresa a /admin/staff"] --> Form["Captura Datos del Colaborador"]
    Form --> Role{"Selección de Rol Operativo"}
    Role -->|SUPER_ADMIN| R1["Acceso Total a la Plataforma"]
    Role -->|OPERATIONS| R2["Almacén, Inventario y Fulfillment"]
    Role -->|CARE| R3["Universal Inbox y Clientes"]
    Role -->|SALES| R4["Catálogo, Ventas Web y Canales"]
    
    R1 --> SendMail["Envío Automático de Correo de Invitación"]
    R2 --> SendMail
    R3 --> SendMail
    R4 --> SendMail

    SendMail --> Activate["Colaborador accede a liga segura en /activate"]
    Activate --> Password["Define Contraseña Personal y Activa Cuenta"]
    Password --> ActiveSession["Sesión Habilitada en Plataforma"]

    style Role fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style ActiveSession fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>1.1 Objetivo del Módulo</h2>
                    <p>Garantizar el control estricto de accesos, resguardar la confidencialidad de la información comercial y asegurar que cada colaborador de Importadora Euro opere con los permisos acordes a sus funciones operativas.</p>

                    <h2>1.2 Direcciones Oficiales de Acceso</h2>
                    <ul class="bullet-list">
                        <li><strong>Portal de Acceso General:</strong> <code>https://app-importadora-euro.web.app/portal</code></li>
                        <li><strong>Inicio de Sesión:</strong> <code>https://app-importadora-euro.web.app/login</code></li>
                        <li><strong>Activación de Cuenta de Colaborador:</strong> <code>https://app-importadora-euro.web.app/activate</code></li>
                    </ul>

                    <h2>1.3 Matriz de Roles y Niveles de Permiso (RBAC)</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Rol en Plataforma</th>
                                <th>Código</th>
                                <th>Módulos Accesibles</th>
                                <th>Restricciones Específicas</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Super Administrador</strong></td>
                                <td><code>SUPER_ADMIN</code></td>
                                <td>Acceso irrestricto a todos los módulos: Admin, Operaciones, Command Center, Marketing, Care y Dev Tools.</td>
                                <td>Exclusivo para Dirección General y Liderazgo de TI.</td>
                            </tr>
                            <tr>
                                <td><strong>Administrador</strong></td>
                                <td><code>ADMIN</code></td>
                                <td>Catálogo, Pedidos, Clientes, Staff, Marketing, Almacenes y Configuración básica.</td>
                                <td>No puede alterar llaves API críticas ni bases de datos de producción.</td>
                            </tr>
                            <tr>
                                <td><strong>Operaciones / Almacén</strong></td>
                                <td><code>OPERATIONS</code></td>
                                <td>Cola de Pedidos B2C, Fulfillment (Picking/Packing), Control de Inventario y Kardex.</td>
                                <td>Sin acceso a estados financieros consolidados ni usuarios.</td>
                            </tr>
                            <tr>
                                <td><strong>Gerente Operativo</strong></td>
                                <td><code>MANAGER</code></td>
                                <td>Operaciones, Pedidos, Precios, Aprobaciones y Reportes de canal.</td>
                                <td>Sin modificación de permisos globales ni llaves criptográficas.</td>
                            </tr>
                            <tr>
                                <td><strong>Ventas / Comercial</strong></td>
                                <td><code>SALES</code></td>
                                <td>Catálogo de llantas, Clientes, Pedidos de Tienda Web y Canales Digitales.</td>
                                <td>Solo lectura en costos de importación y sin acceso a configuración.</td>
                            </tr>
                            <tr>
                                <td><strong>Atención a Clientes</strong></td>
                                <td><code>CARE</code></td>
                                <td>Universal Inbox (WhatsApp, Mercado Libre, Messenger), Clientes y Garantías RMA.</td>
                                <td>Sin acceso a edición de precios ni pagos.</td>
                            </tr>
                            <tr>
                                <td><strong>Marketing Digital</strong></td>
                                <td><code>MARKETING</code></td>
                                <td>Banners, Blog, Cupones QR, Campañas, SEO y analítica de conversión.</td>
                                <td>Sin acceso a despacho de mercancía ni alteración de stock físico.</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>1.4 Procedimiento de Alta de Colaboradores (Staff)</h2>
                    <ol class="step-list">
                        <li>Inicie sesión con un usuario con rol <code>SUPER_ADMIN</code> o <code>ADMIN</code>.</li>
                        <li>En el menú lateral, seleccione <strong>Staff</strong> (<code>/admin/staff</code>).</li>
                        <li>Haga clic en el botón superior <strong>+ Nuevo Colaborador</strong>.</li>
                        <li>Complete el formulario con:
                            <ul class="bullet-list">
                                <li><strong>Nombre completo:</strong> (ej. <em>Juan Pérez Gómez</em>).</li>
                                <li><strong>Correo institucional:</strong> Correo corporativo <code>@importadoraeuro.com</code> o el autorizado.</li>
                                <li><strong>Teléfono / WhatsApp:</strong> Para verificación y avisos operativos.</li>
                                <li><strong>Rol asignado:</strong> Seleccionar según la matriz RBAC.</li>
                                <li><strong>Almacén predeterminado:</strong> (ej. <em>Matriz San Luis Potosí</em>).</li>
                            </ul>
                        </li>
                        <li>Haga clic en <strong>Guardar y Enviar Invitación</strong>.</li>
                        <li>El sistema genera automáticamente un enlace seguro de activación por correo electrónico.</li>
                        <li>El colaborador ingresa al enlace, define su contraseña personal (mínimo 8 caracteres, al menos una mayúscula y un número) y queda habilitado de inmediato.</li>
                    </ol>

                    <h2>1.5 Procedimiento de Baja o Desactivación Inmediata</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>Staff</strong> (<code>/admin/staff</code>).</li>
                        <li>Localice al colaborador mediante el buscador rápido por nombre o correo.</li>
                        <li>En la columna de acciones, haga clic en el icono de <strong>Opciones (⋮)</strong> y seleccione <strong>Desactivar Cuenta</strong>.</li>
                        <li>El sistema solicitará confirmación: <em>«¿Está seguro de revocar inmediatamente el acceso a [Nombre]?»</em>. Confirme la acción.</li>
                        <li>El sistema revocará las sesiones activas en Firebase Auth y deshabilitará los tokens de acceso en menos de 10 segundos, impidiendo cualquier lectura o modificación adicional.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-2-catalogo-productos',
            moduleNumber: 'MÓDULO 02',
            title: 'Alta, Baja y Modificación de Productos y Catálogo',
            description: 'Gestión de fichas técnicas de llantas de moto, medidas nominales, códigos DOT, rines, índices de carga/velocidad y galería fotográfica.',
            category: 'inventory',
            categoryLabel: 'Inventario & Almacén',
            icon: 'tag',
            estimatedReadTime: '7 min',
            targetRoles: ['ADMIN', 'OPERATIONS', 'SALES', 'MARKETING'],
            tags: ['catalogo', 'productos', 'llantas', 'medidas', 'dot', 'rin', 'imagenes', 'altas'],
            workflowDefinition: `
flowchart TD
    Admin["Admin accede a /admin/products"] --> NewBtn["Clic en + Nuevo Producto"]
    NewBtn --> Fields["Captura de Medidas Técnicas"]
    Fields --> Upload["Subida de Fotos WebP Fondo Neutro"]
    Upload --> State{"Selección de Estado"}
    State -->|Activo| Live["Visible de inmediato en Tienda Web y Canales"]
    State -->|Borrador| Draft["En revisión interna, oculto a clientes"]
    State -->|Desactivado| Hidden["Fuera de temporada, preserva histórico"]

    style Fields fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Live fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>2.1 Navegación en Pantalla</h2>
                    <ul class="bullet-list">
                        <li><strong>Listado Maestro:</strong> Menú Lateral > <strong>Productos</strong> (<code>/admin/products</code>).</li>
                        <li><strong>Creación:</strong> Botón <strong>+ Nuevo Producto</strong> (<code>/admin/products/new</code>).</li>
                        <li><strong>Edición:</strong> Clic sobre cualquier SKU o botón de lápiz en la tabla (<code>/admin/products/:id/edit</code>).</li>
                    </ul>

                    <h2>2.2 Estructura y Campos Obligatorios de Llantas</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Campo</th>
                                <th>Obligatorio</th>
                                <th>Descripción y Ejemplo</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>SKU / Código Interno</strong></td>
                                <td>Sí</td>
                                <td>Identificador único alfanumérico (ej. <code>PRX-1207017-SPT</code>). No puede repetirse.</td>
                            </tr>
                            <tr>
                                <td><strong>Nombre del Producto</strong></td>
                                <td>Sí</td>
                                <td>Nombre comercial completo (ej. <em>Llanta Praxis 120/70-17 Sport TT</em>).</td>
                            </tr>
                            <tr>
                                <td><strong>Marca</strong></td>
                                <td>Sí</td>
                                <td>Seleccionar de la lista autorizada (ej. <em>Praxis</em>, <em>Michelin</em>).</td>
                            </tr>
                            <tr>
                                <td><strong>Categoría Principal</strong></td>
                                <td>Sí</td>
                                <td>Uso operativo: <em>Deportiva, Doble Propósito, Scooter, Trabajo/Urbana, Turismo</em>.</td>
                            </tr>
                            <tr>
                                <td><strong>Ancho de Llanta</strong></td>
                                <td>Sí</td>
                                <td>Medida milimétrica nominal (ej. <code>120</code>).</td>
                            </tr>
                            <tr>
                                <td><strong>Perfil / Serie</strong></td>
                                <td>Sí</td>
                                <td>Relación de aspecto porcentual (ej. <code>70</code>).</td>
                            </tr>
                            <tr>
                                <td><strong>Diámetro de Rin</strong></td>
                                <td>Sí</td>
                                <td>Medida en pulgadas nominal del rin (ej. <code>17</code>).</td>
                            </tr>
                            <tr>
                                <td><strong>Índice de Carga & Velocidad</strong></td>
                                <td>Sí</td>
                                <td>Código de capacidad certificada (ej. <code>58W</code>).</td>
                            </tr>
                            <tr>
                                <td><strong>Tipo de Montaje</strong></td>
                                <td>Sí</td>
                                <td><code>TL</code> (Tubeless / Sin cámara) o <code>TT</code> (Tube Type / Con cámara).</td>
                            </tr>
                            <tr>
                                <td><strong>Posición</strong></td>
                                <td>Sí</td>
                                <td><em>Delantera (Front)</em>, <em>Trasera (Rear)</em> o <em>Ambas</em>.</td>
                            </tr>
                            <tr>
                                <td><strong>Imágenes del Producto</strong></td>
                                <td>Sí</td>
                                <td>Mínimo 1 imagen principal con fondo blanco o transparente neutro (formato WebP o PNG optimizado, máx. 1200x1200px).</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>2.3 Subida y Gestión de Fotografías de Producto</h2>
                    <ol class="step-list">
                        <li>En el formulario del producto, localice el bloque <strong>Galería de Medios</strong>.</li>
                        <li>Arrastre las imágenes directamente al área punteada o selecciónelas de la biblioteca de medios.</li>
                        <li>La primera imagen con la insignia <strong>Principal</strong> será la portada en la tienda web y en el listado de Mercado Libre.</li>
                        <li>Puede reordenar las imágenes secundarias arrastrándolas lateralmente.</li>
                    </ol>

                    <h2>2.4 Estados del Producto y Política de Desactivación</h2>
                    <ul class="bullet-list">
                        <li><strong>Activo:</strong> Visible para compra en la tienda web y disponible para sincronización omnicanal.</li>
                        <li><strong>Borrador (Draft):</strong> Guardado para revisión técnica interna, no visible para clientes.</li>
                        <li><strong>Desactivado:</strong> Para modelos agotados temporalmente o fuera de temporada. Mantiene el historial de ventas previas sin mostrarse en catálogo público.</li>
                        <li><span class="glass-alert warning">⚠️ <strong>Regla crítica:</strong> No elimine físicamente productos que cuenten con pedidos históricos asociados para preservar la integridad de reportes contables. Utilice siempre el estado <strong>Desactivado</strong>.</span></li>
                    </ul>
                </div>
            `
        },
        {
            id: 'modulo-3-inventario-kardex',
            moduleNumber: 'MÓDULO 03',
            title: 'Inventario en Tiempo Real, Kardex y Conteos Cíclicos',
            description: 'Monitoreo de existencias en tiempo real, saldo físico vs comprometido, auditoría inmutable de movimientos en Kardex y cuadre físico.',
            category: 'inventory',
            categoryLabel: 'Inventario & Almacén',
            icon: 'layers',
            estimatedReadTime: '6 min',
            targetRoles: ['OPERATIONS', 'MANAGER', 'ADMIN'],
            tags: ['inventario', 'kardex', 'conteos', 'stock', 'almacen', 'existencias', 'auditoria'],
            content: `
                <div class="manual-section">
                    <h2>3.1 Consulta de Existencias en Tiempo Real</h2>
                    <p>En <strong>Operaciones > Inventario</strong> (<code>/operations/inventory</code>), la plataforma muestra las existencias divididas en cuatro niveles:</p>
                    <ul class="bullet-list">
                        <li><strong>Stock Físico:</strong> Llantas presentes físicamente en los racks y bodegas de la empresa.</li>
                        <li><strong>Stock Comprometido:</strong> Llantas de pedidos web o Mercado Libre en proceso de preparación.</li>
                        <li><strong>Stock Disponible para Venta:</strong> <code>Físico - Comprometido</code>. Este es el valor publicado en la tienda.</li>
                        <li><strong>En Tránsito:</strong> Mercancía en órdenes de compra a proveedor que aún no arriba a almacén.</li>
                    </ul>

                    <h2>3.2 Auditoría por Kardex Inmutable</h2>
                    <p>En la ficha de cualquier producto, haga clic en el botón <strong>Kardex</strong> (<code>/operations/inventory/kardex/:productId</code>) para consultar la bitácora inmutable de movimientos:</p>
                    <ul class="bullet-list">
                        <li>Fecha y hora exacta del movimiento.</li>
                        <li>Tipo de movimiento: <em>Entrada por Compra, Salida por Venta Web, Salida por Mercado Libre, Ajuste de Conteo, Devolución</em>.</li>
                        <li>Folio de pedido o recepción asociado.</li>
                        <li>Cantidad movida y saldo resultante.</li>
                        <li>Nombre del usuario responsable del movimiento.</li>
                    </ul>

                    <h2>3.3 Conteos Cíclicos y Cuadre Físico en Racks</h2>
                    <ol class="step-list">
                        <li>Acceda a <strong>Operaciones > Conteos Cíclicos</strong> (<code>/operations/cycle-counting</code>).</li>
                        <li>Haga clic en <strong>+ Nuevo Conteo Cíclico</strong> y seleccione el pasillo o familia a auditar (ej. <em>Llantas Scooter Rines 10-12</em>).</li>
                        <li>El personal de almacén ingresa el conteo físico ciego pieza por pieza cotejando directamente en rack.</li>
                        <li>El sistema compara el conteo contra el saldo teórico del sistema y genera el reporte de variaciones.</li>
                        <li>Una vez validado por el Gerente de Operaciones, se pulsa <strong>Aprobar y Asentar Ajuste</strong>, actualizando el stock y asentando la diferencia en el Kardex.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-4-precios-promociones',
            moduleNumber: 'MÓDULO 04',
            title: 'Precios, Descuentos, Cupones QR y Promociones',
            description: 'Constructor de precios multicanal B2C (PVP Tienda Web Eurollantas, Mercado Libre, Amazon), configuración de cupones con QR descargable y promociones.',
            category: 'sales',
            categoryLabel: 'Ventas & CRM',
            icon: 'percent',
            estimatedReadTime: '6 min',
            targetRoles: ['ADMIN', 'MANAGER', 'SALES', 'MARKETING'],
            tags: ['precios', 'descuentos', 'cupones', 'qr', 'promociones', 'constructor', 'margen'],
            content: `
                <div class="manual-section">
                    <h2>4.1 Administración y Constructor de Precios Multicanal</h2>
                    <p>En <strong>Operaciones > Pricing > Constructor de Precios</strong> (<code>/operations/pricing/constructor</code>) se configuran los esquemas de venta:</p>
                    <ul class="bullet-list">
                        <li><strong>Precio de Lista (PVP Web):</strong> Precio al consumidor final en la tienda web con IVA incluido.</li>
                        <li><strong>Precio Promocional / Oferta Web:</strong> Descuento especial directo al consumidor final con indicación visual de precio tachado y ahorro.</li>
                        <li><strong>Precio Mercado Libre:</strong> Calculado dinámicamente contemplando la comisión de venta y el subsidio de envío.</li>
                    </ul>

                    <h2>4.2 Configuración de Cupones de Descuento y Códigos QR</h2>
                    <ol class="step-list">
                        <li>Ingrese a <strong>Admin > Cupones</strong> (<code>/admin/coupons</code>) o <strong>Marketing > Cupones & QR</strong>.</li>
                        <li>Haga clic en <strong>+ Nuevo Cupón</strong> y capture los parámetros comerciales:
                            <ul class="bullet-list">
                                <li><strong>Código del cupón:</strong> (ej. <code>BUENFIN2026</code>, <code>EUROBIENVENIDO</code>).</li>
                                <li><strong>Tipo de descuento:</strong> Porcentaje (ej. 10%) o Monto fijo en MXN (ej. $200 MXN).</li>
                                <li><strong>Monto mínimo de compra:</strong> (ej. $1,500 MXN).</li>
                                <li><strong>Límite de redenciones:</strong> Por usuario o global.</li>
                                <li><strong>Vigencia:</strong> Fecha y hora exacta de inicio y fin.</li>
                                <li><strong>Generar Código QR:</strong> Al activar esta casilla, el sistema genera automáticamente un QR vectorial en alta resolución para flyers, carteles y publicaciones en redes.</li>
                            </ul>
                        </li>
                        <li>Haga clic en <strong>Crear Cupón</strong>.</li>
                    </ol>

                    <h2>4.3 Promociones Temporales Automatizadas</h2>
                    <p>En <code>/admin/promotions</code> se programan descuentos masivos por categoría (ej. <em>15% en toda la línea Deportiva durante el fin de semana</em>). Al llegar la fecha y hora de vencimiento, el motor de precios restablece los importes regulares sin intervención humana.</p>
                </div>
            `
        },
        {
            id: 'fulfillment-process',
            moduleNumber: 'MÓDULO 05',
            title: 'Pedidos, Cola de Preparación y Fulfillment',
            description: 'Gestión secuencial de órdenes pagadas de Tienda Web, Mercado Libre y Amazon México; visualización en cola, surtido físico en bodega y empaque.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'box',
            estimatedReadTime: '7 min',
            targetRoles: ['OPERATIONS', 'MANAGER', 'CARE', 'ADMIN'],
            tags: ['pedidos', 'fulfillment', 'picking', 'packing', 'cola', 'cancelacion', 'surtido', 'mercadolibre', 'amazon', 'web'],
            workflowDefinition: `
flowchart TD
    subgraph Origenes["Canales de Venta B2C"]
        W["Tienda Web Eurollantas (Stripe / MP / SPEI / OXXO)"]
        M["Mercado Libre (Mercado Envíos)"]
        A["Amazon México (Amazon MFN)"]
    end

    W --> Q["Cola Unificada de Pedidos (/operations/orders)"]
    M --> Q
    A --> Q

    Q --> Pick["Surtido Físico en Racks (Inspección Visual de Medidas)"]
    Pick --> Pack["Mesa de Empaque: Flejado en Cruz"]
    Pack --> Label{"Emisión de Etiquetas de Envío"}

    Label -->|Tienda Web| L1["Guía Skydropx (FedEx / Estafeta / Paquetexpress)"]
    Label -->|Mercado Libre| L2["Etiqueta Térmica Mercado Envíos"]
    Label -->|Amazon| L3["Etiqueta Amazon Logistics / DHL"]

    L1 --> Desp["Despacho y Entrega a Colecta con Manifiesto Firmado"]
    L2 --> Desp
    L3 --> Desp

    style Origenes fill:#1e293b,stroke:#3b82f6,color:#fff
    style Q fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Desp fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>📦 Canales de Entrada Integrados:</strong> La cola de preparación concentra en tiempo real los pedidos de compra directa de nuestros 3 canales principales: <strong>Tienda Web Eurollantas</strong>, <strong>Mercado Libre Oficial</strong> y <strong>Amazon México</strong>.
                    </div>

                    <h2>5.1 Ciclo de Vida del Pedido Multicanal</h2>
                    <p>Todo pedido registrado en el sistema transita por los siguientes estados controlados:</p>
                    <ul class="bullet-list">
                        <li><code>PENDING_PAYMENT</code>: Pedido web en espera de acreditación bancaria (OXXO Pay o SPEI). En marketplaces (MeLi y Amazon) los pedidos solo ingresan al sistema una vez aprobados.</li>
                        <li><code>PAYMENT_APPROVED</code>: Pago verificado automáticamente en pasarela o conciliado en banco. Listo para preparación física.</li>
                        <li><code>PROCESSING</code>: Auxiliar de almacén asignado recolectando piezas en racks mediante cotejo visual.</li>
                        <li><code>PACKED</code>: Llantas empacadas, flejadas y pesadas, en espera de impresión de guía.</li>
                        <li><code>SHIPPED</code>: Etiqueta generada y entregada al chofer de la paquetería con manifiesto de colecta firmado.</li>
                        <li><code>DELIVERED</code>: Confirmación de entrega al cliente final vía webhook de la paquetería o marketplace.</li>
                        <li><code>CANCELLED</code>: Pedido cancelado con reintegro automático de existencias al Kardex.</li>
                    </ul>

                    <h2>5.2 Operación de la Cola de Pedidos y Filtro por Canal</h2>
                    <p>En <strong>Operaciones > Pedidos</strong> (<code>/operations/orders</code>), las órdenes se organizan en pestañas dinámicas por estado y permiten filtrado rápido por canal de venta:</p>
                    <ul class="bullet-list">
                        <li><strong>Filtro «Tienda Web»:</strong> Muestra compras realizadas en eurollantas.com.mx con pasarelas Stripe, Mercado Pago, SPEI u OXXO. Requieren generación de guía vía Skydropx.</li>
                        <li><strong>Filtro «Mercado Libre»:</strong> Órdenes del marketplace identificadas con el icono oficial y el número de venta de MeLi. Su guía de Mercado Envíos se imprime directamente.</li>
                        <li><strong>Filtro «Amazon México»:</strong> Órdenes bajo esquema MFN (cumplimiento desde bodega San Luis Potosí) con etiqueta de Amazon Logistics o transportista asignado.</li>
                    </ul>
                    <p>Al hacer clic en un pedido se abre la vista detallada de <strong>Fulfillment</strong> (<code>/operations/orders/:id</code>) con:</p>
                    <ul class="bullet-list">
                        <li>Datos completos del comprador: nombre, teléfono, código postal y referencias domiciliarias.</li>
                        <li>Llantas ordenadas: fotografía de piso, medida grabada (ej. 120/70-17), SKU y ubicación en pasillo/rack.</li>
                        <li>Canal de origen y comprobante o identificador de cobro.</li>
                    </ul>

                    <h2>5.3 Protocolo de Surtido y Empaque (Sin Escáner)</h2>
                    <ol class="step-list">
                        <li><strong>Inspección Visual en Rack:</strong> El auxiliar acude al pasillo y nivel indicado y comprueba visualmente la medida en el costado de la llanta, tipo (TL/TT), código DOT y que las cejas no presenten daño.</li>
                        <li><strong>Flejado en Cruz:</strong> En la mesa de trabajo se coloca fleje de polipropileno resistente en cruz (+) en llantas individuales, o 3 vueltas de fleje firme para pares delantera/trasera.</li>
                        <li><strong>Pegado de Etiqueta:</strong> La etiqueta térmica 4x6 se adhiere <strong>únicamente sobre la banda de rodamiento</strong> protegida con cinta transparente. Nunca sobre el hueco interior ni sobre las cejas.</li>
                    </ol>

                    <h2>5.4 Modificación y Cancelación Justificada</h2>
                    <ol class="step-list">
                        <li><strong>Cambio de Domicilio:</strong> Si el pedido aún no tiene guía generada (únicamente pedidos de Tienda Web), haga clic en <strong>Modificar Dirección</strong> y capture los nuevos datos. En Mercado Libre y Amazon el domicilio no puede modificarse por políticas de seguridad del marketplace.</li>
                        <li><strong>Cancelación de Pedido:</strong>
                            <ul class="bullet-list">
                                <li>Haga clic en <strong>Opciones del Pedido > Cancelar Pedido</strong>.</li>
                                <li>Seleccione el motivo estandarizado: <em>Cancelación solicitada por cliente, Detección de fraude, Falta de stock físico</em>.</li>
                                <li>Al confirmar, el sistema libera automáticamente las unidades apartadas en el Kardex y notifica al área de pagos o dispara el webhook de cancelación hacia el canal correspondiente.</li>
                            </ul>
                        </li>
                    </ol>
                </div>
            `
        },
        {
            id: 'mercadolibre-sync',
            moduleNumber: 'MÓDULO 06',
            title: 'Mercado Libre, Publicaciones y Sincronización Push',
            description: 'Conexión OAuth 2.0 con la API oficial de Mercado Libre, sincronización push de stock, atención de preguntas en tiempo real y minería de ventas.',
            category: 'channels',
            categoryLabel: 'Canales & Mercado Libre',
            icon: 'shopping-bag',
            estimatedReadTime: '6 min',
            targetRoles: ['ADMIN', 'OPERATIONS', 'CARE', 'SALES'],
            tags: ['mercadolibre', 'meli', 'canales', 'sincronizacion', 'oauth', 'publicaciones'],
            workflowDefinition: `
sequenceDiagram
    autonumber
    participant Web as Plataforma Euro
    participant Meli as API Mercado Libre
    participant Cust as Comprador en Mercado Libre
    
    Cust->>Meli: Realiza pregunta en publicación
    Meli->>Web: Webhook notifica nueva pregunta
    Web->>Web: Se visualiza en Universal Inbox
    Web->>Meli: Asesor responde desde el Inbox
    Meli-->>Cust: Publica respuesta en MeLi
    Cust->>Meli: Compra llanta en Mercado Libre
    Meli->>Web: Webhook envía orden de compra
    Web->>Web: Descuenta stock en Almacén Central
            `,
            content: `
                <div class="manual-section">
                    <h2>6.1 Arquitectura de la Conexión</h2>
                    <p>La plataforma se comunica de manera bidireccional con la API oficial de Mercado Libre mediante autenticación segura OAuth 2.0:</p>
                    <ul class="bullet-list">
                        <li><strong>Panel de Control:</strong> <strong>Operaciones > Canales > Mercado Libre</strong> (<code>/operations/channels/mercadolibre</code>).</li>
                        <li><strong>Mapeo de SKUs:</strong> <strong>Operaciones > Mapeo por Canal</strong> (<code>/operations/channel-listings</code>).</li>
                    </ul>

                    <h2>6.2 Sincronización Push de Stock</h2>
                    <p>Cada publicación en Mercado Libre (Item ID ej. <code>MLM123456789</code>) se vincula al SKU maestro de Importadora Euro. Cuando ocurre una venta en la tienda web o en mostrador, el sistema despacha una solicitud push a la API de Mercado Libre actualizando el stock disponible para evitar sobreventas (overselling).</p>

                    <h2>6.3 Atención de Preguntas de Publicaciones</h2>
                    <p>Las preguntas de compradores en Mercado Libre ingresan de inmediato al <strong>Universal Inbox</strong> (<code>/customer-care/inbox</code>). Los agentes pueden responder con plantillas aprobadas o pulsar el botón <strong>«Marcar como atendido»</strong> si la duda ya fue desahogada.</p>

                    <h2>6.4 Mapeo de Estatus de Órdenes de Mercado Libre</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Estatus MeLi</th>
                                <th>Estatus en Plataforma</th>
                                <th>Acción en Sistema</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><code>paid</code></td>
                                <td><code>PAYMENT_APPROVED</code></td>
                                <td>Genera orden en cola de preparación y aparta el stock en almacén.</td>
                            </tr>
                            <tr>
                                <td><code>shipped</code></td>
                                <td><code>SHIPPED</code></td>
                                <td>Asocia folio de rastreo de Mercado Envíos.</td>
                            </tr>
                            <tr>
                                <td><code>delivered</code></td>
                                <td><code>DELIVERED</code></td>
                                <td>Concluye pedido y registra el ingreso comercial neto.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `
        },
        {
            id: 'universal-inbox',
            moduleNumber: 'MÓDULO 07',
            title: 'Universal Inbox Omnicanal y WhatsApp Oficial',
            description: 'Bandeja centralizada para WhatsApp Oficial (+52 444 194 6502), Mercado Libre, Messenger y Chat Web; envío de fichas técnicas PDF y asesoría técnica personalizada B2C.',
            category: 'support',
            categoryLabel: 'Atención & Soporte',
            icon: 'message-circle',
            estimatedReadTime: '5 min',
            targetRoles: ['CARE', 'SALES', 'MANAGER', 'ADMIN'],
            tags: ['inbox', 'whatsapp', 'soporte', 'chat', 'atencion', 'mercadolibre', 'clientes'],
            workflowDefinition: `
flowchart LR
    WA["WhatsApp Oficial"] --> Inbox["Universal Inbox Central"]
    MeLi["Preguntas Mercado Libre"] --> Inbox
    Web["Chat Tienda Web"] --> Inbox
    FB["Messenger y Redes"] --> Inbox

    Inbox --> QuickTools{"Acciones del Asesor"}
    QuickTools --> PDF["Enviar Ficha Técnica PDF"]
    QuickTools --> Precios["Enviar Lista de Precios"]
    QuickTools --> CartLink["Enviar Enlace con Carrito Listo"]
    QuickTools --> Recom["Recomendación de Medida y Par Ideal"]

    style Inbox fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style Recom fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>7.1 Bandeja Omnicanal Centralizada</h2>
                    <p>Ubicada en <strong>Atención al Cliente > Inbox</strong> (<code>/customer-care/inbox</code>), unifica en una sola pantalla de alto rendimiento:</p>
                    <ul class="bullet-list">
                        <li><strong>WhatsApp Oficial de Ventas:</strong> Línea corporativa <code>+52 444 194 6502</code> con plantillas aprobadas por Meta Cloud API.</li>
                        <li><strong>Mercado Libre:</strong> Preguntas previas a la compra y mensajería posventa de pedidos.</li>
                        <li><strong>Facebook Messenger & Instagram Direct:</strong> Mensajes de las páginas oficiales de marca.</li>
                        <li><strong>Chat Web:</strong> Consultas directas de compradores navegando en la tienda pública.</li>
                    </ul>

                    <h2>7.2 SLA de Respuesta Rápida</h2>
                    <p>El estándar operativo exige un tiempo de primera respuesta <strong>inferior a 5 minutos</strong> durante el horario laboral (08:30 a 18:30 hrs). Para apoyar al asesor, la barra de herramientas inferior incluye:</p>
                    <ol class="step-list">
                        <li><strong>Envío de Ficha Técnica PDF:</strong> Seleccione el modelo de llanta y adjunte la ficha con especificaciones de compuesto, surcos y carga.</li>
                        <li><strong>Compartir Catálogo Completo:</strong> Envía el catálogo general Praxis o la lista de precios oficial.</li>
                        <li><strong>Generar Enlace de Compra:</strong> Crea un link personalizado que añade la llanta y la cantidad acordada al carrito del cliente con un solo clic.</li>
                    </ol>

                    <h2>7.3 Tipificación de Consultas y Asesoría de Medidas B2C</h2>
                    <p>Cada conversación se tipifica como: <em>Venta Minorista, Duda de Compatibilidad / Rin, Seguimiento de Envío, Asesoría de Par Delantero/Trasero o Garantía RMA</em>. Esto permite analizar los patrones de demanda de los compradores particulares y resolver dudas de rodamiento en tiempo real.</p>
                </div>
            `
        },
        {
            id: 'omnichannel-sync',
            moduleNumber: 'MÓDULO 08',
            title: 'Sincronización Multicanal y Prevención de Sobrevendidos',
            description: 'Reglas de actualización en tiempo real, prevención de sobreventa entre tienda web, sucursales y marketplaces externos.',
            category: 'channels',
            categoryLabel: 'Canales & Mercado Libre',
            icon: 'refresh-cw',
            estimatedReadTime: '5 min',
            targetRoles: ['OPERATIONS', 'ADMIN', 'MANAGER'],
            tags: ['sincronizacion', 'omnicanal', 'stock', 'tienda', 'marketplaces', 'tiempos'],
            content: `
                <div class="manual-section">
                    <h2>8.1 Tiempos y Mecanismos de Sincronización</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Canal / Operación</th>
                                <th>Tiempo de Sincronización</th>
                                <th>Mecanismo Técnico</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Tienda Web Eurollantas</strong></td>
                                <td>Menor a 2 segundos</td>
                                <td>Disparadores reactivos en tiempo real con Firestore y Cloud Functions.</td>
                            </tr>
                            <tr>
                                <td><strong>Mercado Libre (MeLi)</strong></td>
                                <td>Menor a 15 segundos</td>
                                <td>Webhooks oficiales de Mercado Libre OAuth 2.0 y actualización push de stock.</td>
                            </tr>
                            <tr>
                                <td><strong>Amazon México (Amazon MFN)</strong></td>
                                <td>Menor a 30 segundos</td>
                                <td>Conector de Amazon Selling Partner API (SP-API) con notificación de órdenes.</td>
                            </tr>
                            <tr>
                                <td><strong>Push de Stock hacia Canales</strong></td>
                                <td>Inmediato tras cada venta</td>
                                <td>Cloud Function descuenta stock del Almacén Central y envía existencias a MeLi y Amazon.</td>
                            </tr>
                            <tr>
                                <td><strong>Barrido Preventivo de Conciliación</strong></td>
                                <td>Cada 15 minutos</td>
                                <td>Tarea programada en la nube que audita inventario y corrige cualquier discrepancia.</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>8.2 Prevención de Sobrevendidos (Buffer de Seguridad)</h2>
                    <p>Para proteger el inventario ante compras simultáneas en <strong>Tienda Web</strong>, <strong>Mercado Libre</strong> y <strong>Amazon México</strong>, el sistema implementa una regla de <em>Stock de Reserva</em> (por defecto 2 unidades por SKU):</p>
                    <ul class="bullet-list">
                        <li>Si el inventario físico en bodega de un modelo es de 5 llantas, el sistema reporta automáticamente 3 piezas disponibles a Mercado Libre y Amazon.</li>
                        <li>Las 2 piezas de reserva aseguran que compras directas concurrentes en la tienda web no generen quiebres de inventario ni cancelaciones forzadas que penalicen la reputación de la cuenta en marketplaces.</li>
                    </ul>

                    <h2>8.3 Manejo de Errores y Reconexión Automática</h2>
                    <p>Si la API de Mercado Libre o Skydropx experimenta intermitencias temporales, el sistema encola las peticiones pendientes con un algoritmo de reintento exponencial (exponential backoff). Las fallas no resueltas tras 5 reintentos generan una alerta prioritaria en <code>/admin/logs</code>.</p>
                </div>
            `
        },
        {
            id: 'alerts-notifications',
            moduleNumber: 'MÓDULO 09',
            title: 'Alertas y Centro de Notificaciones Operativas',
            description: 'Monitoreo de eventos prioritarios, alertas sonoras y visuales para nuevos pedidos web, bajo inventario y mensajes de compradores.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'bell',
            estimatedReadTime: '4 min',
            targetRoles: ['OPERATIONS', 'CARE', 'SALES', 'MANAGER'],
            tags: ['alertas', 'notificaciones', 'campana', 'prioridad', 'pedidos', 'urgente'],
            content: `
                <div class="manual-section">
                    <h2>9.1 Campana de Notificaciones en Barra Superior</h2>
                    <p>El componente de notificaciones ubicado en la cabecera del sistema alerta al personal mediante un contador visual rojo/ámbar y señal acústica en los siguientes eventos:</p>
                    <ul class="bullet-list">
                        <li><strong>Nuevo Pedido Pagado:</strong> Redirige con un clic a la orden en la cola de surtido (<code>/operations/orders</code>).</li>
                        <li><strong>Mensaje Entrante en WhatsApp / MeLi:</strong> Alerta inmediata para mantener el SLA de respuesta menor a 5 minutos.</li>
                        <li><strong>Pregunta Urgente de Comprador:</strong> Aviso para responder antes del corte de despacho o para asesorar al cliente antes de que cierre la compra en Mercado Libre.</li>
                        <li><strong>Stock Crítico:</strong> Dispara aviso cuando un modelo de alta rotación tiene menos de 4 unidades disponibles.</li>
                        <li><strong>Error de Guía de Envío:</strong> Notifica de inmediato si una paquetería reporta código postal sin cobertura.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'modulo-11-crm-clientes',
            moduleNumber: 'MÓDULO 11',
            title: 'Clientes Particulares, Expediente 360° y Fidelización B2C',
            description: 'Directorio de clientes compradores particulares, métricas reales de compra (LTV y pedidos completados), historial de medidas de moto y atención posventa B2C.',
            category: 'sales',
            categoryLabel: 'Ventas & CRM',
            icon: 'users',
            estimatedReadTime: '5 min',
            targetRoles: ['SALES', 'ADMIN', 'CARE', 'MANAGER'],
            tags: ['clientes', 'crm', 'compradores', 'ltv', 'fidelizacion', 'historial', 'b2c'],
            content: `
                <div class="manual-section">
                    <h2>11.1 Expediente 360° del Cliente</h2>
                    <p>En <strong>Admin > Clientes</strong> (<code>/admin/customers</code>) y <strong>Operaciones > Clientes</strong>, cada comprador cuenta con una ficha unificada:</p>
                    <ul class="bullet-list">
                        <li><strong>Historial de Compras Verificado:</strong> Muestra únicamente los pedidos con pago confirmado y entregados, excluyendo cancelados o rechazados para brindar métricas contables limpias.</li>
                        <li><strong>Valor de Vida del Cliente (LTV):</strong> Monto total acumulado de compras realizadas.</li>
                        <li><strong>Libreta de Direcciones:</strong> Ubicaciones frecuentes validadas con código postal y referencias.</li>
                        <li><strong>Datos Comerciales Guardados:</strong> Facilita compras recurrentes sin volver a capturar información de entrega.</li>
                    </ul>

                    <h2>11.2 Preferencias de Compra y Vehículos Registrados (B2C)</h2>
                    <p>En el comercio electrónico minorista de llantas, conocer el tipo de vehículo del cliente permite brindar asesoría técnica precisa:</p>
                    <ul class="bullet-list">
                        <li><strong>Registro de Medidas Habituales:</strong> Consulta de combinaciones comunes por cliente particular (ej. 120/70-17 delantera y 160/60-17 trasera).</li>
                        <li><strong>Recomendación Proactiva de Par:</strong> Si el comprador adquiere solo la llanta delantera, el asesor puede sugerirle la llanta trasera compatible con compuesto uniforme.</li>
                        <li><strong>Fidelización y Cupones de Recompra:</strong> Creación de cupones exclusivos vinculados a su cuenta para premiar su preferencia tras periodos de rodamiento.</li>
                    </ul>
                </div>
            `
        },
        {
            id: 'modulo-12-pasarelas-pago',
            moduleNumber: 'MÓDULO 12',
            title: 'Pasarelas de Pago y Conciliación Transaccional',
            description: 'Operación con Stripe, Mercado Pago, tiendas OXXO y transferencias interbancarias SPEI; verificación de comprobantes y reembolsos.',
            category: 'payments',
            categoryLabel: 'Pasarelas & Cobranza',
            icon: 'credit-card',
            estimatedReadTime: '6 min',
            targetRoles: ['ADMIN', 'MANAGER', 'OPERATIONS'],
            tags: ['pagos', 'stripe', 'mercadopago', 'oxxo', 'spei', 'transferencias', 'conciliacion'],
            content: `
                <div class="manual-section">
                    <h2>12.1 Métodos de Pago Disponibles en Plataforma</h2>
                    <div class="payment-methods-grid">
                        <div class="payment-box">
                            <h4>💳 Tarjetas (Stripe y Mercado Pago)</h4>
                            <p>Tarjetas Visa, Mastercard y American Express con protocolo antifraude 3D Secure 2.0 y acreditación inmediata.</p>
                        </div>
                        <div class="payment-box">
                            <h4>🏪 Efectivo en Tiendas (OXXO Pay)</h4>
                            <p>Generación de código de barras numérico. Vigencia de 48 horas. Acreditación automática vía Webhook.</p>
                        </div>
                        <div class="payment-box">
                            <h4>🏦 Transferencia SPEI Referenciada</h4>
                            <p>CLABE única por pedido o depósito a cuenta fiscal de Importadora Euro con validación de clave de rastreo Banxico.</p>
                        </div>
                    </div>

                    <h2>12.2 Protocolo de Validación para Pagos SPEI Manuales</h2>
                    <ol class="step-list">
                        <li>El cliente sube su comprobante bancario (formato CEP Banxico o PDF de banca en línea).</li>
                        <li>El área de Finanzas valida el abono en la banca electrónica corporativa de Grupo Euro.</li>
                        <li>Ingrese al pedido en <code>/operations/orders/:id</code>, haga clic en <strong>Validar Pago Manual</strong>, capture la clave de rastreo y confirme la orden para enviarla a preparación.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-13-envios-logistica',
            moduleNumber: 'MÓDULO 13',
            title: 'Envíos Nacionales, Logística y Generación de Guías Skydropx',
            description: 'Conexión con couriers nacionales (FedEx, Estafeta, Paquetexpress, Redpack), cálculo volumétrico de llantas y rastreo en vivo.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'truck',
            estimatedReadTime: '6 min',
            targetRoles: ['OPERATIONS', 'MANAGER', 'ADMIN'],
            tags: ['envios', 'logistica', 'guias', 'skydropx', 'fedex', 'estafeta', 'paquetexpress'],
            workflowDefinition: `
flowchart LR
    A["Pedido Empacado"] --> B["Generar Guía Skydropx"]
    B --> C{"Cotización de Couriers"}
    C -->|Mejor Cobertura y Tarifa| D["FedEx / Paquetexpress / Estafeta"]
    D --> E["Impresión Etiqueta Térmica 4x6"]
    E --> F["Pegar sobre Banda de Rodamiento"]
    F --> G["Notificación con Rastreo al Cliente"]
    
    style D fill:#1e3a8a,stroke:#3b82f6,color:#fff
    style G fill:#065f46,stroke:#10b981,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>13.1 Promesa de Entrega al Cliente</h2>
                    <p>La promesa de servicio estándar de Grupo Euro para la tienda web es de <strong>3 a 5 días hábiles</strong> a nivel nacional a partir de la confirmación del pago.</p>

                    <h2>13.2 Generación de Guías con Skydropx para Tienda Web</h2>
                    <p>Para pedidos levantados en la tienda web pública, la emisión de guías se realiza de forma directa en <code>/operations/orders/:id</code>:</p>
                    <ol class="step-list">
                        <li>Verifique los bultos a despachar y las dimensiones de las llantas agrupadas (ej. bulto individual o par flejado).</li>
                        <li>Haga clic en <strong>Generar Guía de Envío</strong>. El sistema cotiza en tiempo real con Skydropx y selecciona automáticamente la paquetería con mejor tiempo de tránsito para el código postal destino (FedEx, Estafeta, Paquetexpress o Redpack).</li>
                        <li>Imprima la guía en la impresora térmica en formato estándar 4x6 pulgadas.</li>
                        <li>Adhiera la etiqueta sobre la banda de rodamiento protegida con cinta transparente.</li>
                        <li>El sistema despacha automáticamente un correo y mensaje de WhatsApp al cliente con su enlace de rastreo en vivo.</li>
                    </ol>

                    <h2>13.3 Comparativa de Etiquetas de Envío por Canal</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Canal de Venta</th>
                                <th>Tipo de Guía / Proveedor</th>
                                <th>Forma de Recolección</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Tienda Web Eurollantas</strong></td>
                                <td>Guía multicarrier Skydropx (FedEx, Estafeta, Paquetexpress)</td>
                                <td>Ruta diaria de colecta de paqueterías en almacén central San Luis Potosí.</td>
                            </tr>
                            <tr>
                                <td><strong>Mercado Libre</strong></td>
                                <td>Etiqueta oficial Mercado Envíos (ZPL o PDF térmico 4x6)</td>
                                <td>Camioneta de Colecta Mercado Libre que acude diariamente a bodega.</td>
                            </tr>
                            <tr>
                                <td><strong>Amazon México</strong></td>
                                <td>Etiqueta logística Amazon Logistics / DHL Express</td>
                                <td>Unidad de recolección de Amazon con horario de corte asignado.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `
        },
        {
            id: 'returns-rma',
            moduleNumber: 'MÓDULO 14',
            title: 'Devoluciones, Cambios y Garantías de Fabricación (RMA)',
            description: 'Protocolo técnico de inspección de llantas (profundidad de piso, ceja, DOT), dictamen de garantía y notas de crédito.',
            category: 'support',
            categoryLabel: 'Atención & Soporte',
            icon: 'rotate-ccw',
            estimatedReadTime: '6 min',
            targetRoles: ['CARE', 'OPERATIONS', 'MANAGER', 'ADMIN'],
            tags: ['devoluciones', 'garantias', 'rma', 'inspeccion', 'dot', 'desgaste', 'reembolso'],
            workflowDefinition: `
flowchart TD
    Sol["Reporte de Cliente con Fotos y DOT"] --> Eval{"Evaluación Preliminar"}
    Eval -->|Improcedente: Daño por banquetazo/clavo| Rechazo["Dictamen Técnico de Rechazo"]
    Eval -->|Procedente: Posible Defecto de Fábrica| GuiaRetorno["Generación Guía Retorno Skydropx"]
    
    GuiaRetorno --> Almacen["Arribo a Almacén San Luis Potosí"]
    Almacen --> Peritaje{"Inspección Técnica de Llanta"}
    Peritaje -->|Fallo de Fabricación Aprobado| Reposicion["Envío de Llanta Nueva o Reembolso"]
    Peritaje -->|Mal Montaje / Daño Operativo| NotifRechazo["Notificación Documentada al Cliente"]
    
    style Reposicion fill:#065f46,stroke:#10b981,color:#fff
    style Rechazo fill:#991b1b,stroke:#ef4444,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <h2>14.1 Alcance de la Garantía Praxis / Importadora Euro</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Causa Cubierta por Garantía</th>
                                <th>Causa No Cubierta (Uso / Operativo)</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Desprendimiento de banda de rodamiento de fábrica.</td>
                                <td>Pinchaduras por clavos, tornillos o cortes con cristales.</td>
                            </tr>
                            <tr>
                                <td>Deformaciones o chipotes en cara lateral sin impacto visible.</td>
                                <td>Banquetazos, impactos o deformación de rin por baches.</td>
                            </tr>
                            <tr>
                                <td>Porosidad en el compuesto de caucho que cause fuga.</td>
                                <td>Montaje inadecuado sin equipo profesional (ceja rota con barreta).</td>
                            </tr>
                            <tr>
                                <td>Fisuras prematuras con código DOT menor a 3 años.</td>
                                <td>Desgaste irregular por falta de alineación o presión indebida.</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>14.2 Protocolo de Dictamen Técnico en Almacén</h2>
                    <ol class="step-list">
                        <li>El cliente envía fotos nítidas del número DOT, área dañada y comprobante de compra vía WhatsApp (<code>+52 444 194 6502</code>).</li>
                        <li>Si el caso califica, el equipo de Atención a Clientes genera una guía de retorno prepagada con Skydropx.</li>
                        <li>Al recibir la llanta en el almacén de San Luis Potosí, el perito técnico mide la profundidad de piso y examina la ceja.</li>
                        <li>Si se dictamina <strong>Garantía Aprobada</strong>: Se envía llanta nueva sin costo o se emite Nota de Crédito / reembolso. La llanta dañada se da de baja del inventario bajo concepto <em>Garantía - Scrap</em>.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-15-reportes-command-center',
            moduleNumber: 'MÓDULO 15',
            title: 'Reportes, Estadísticas y Command Center Ejecutivo',
            description: 'Tableros de control directivo: GMROI, rotación de llantas, clasificación ABC de catálogo y exportación analítica a Excel.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'trending-up',
            estimatedReadTime: '6 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
            tags: ['reportes', 'command center', 'kpis', 'gmroi', 'rotacion', 'abc', 'analitica'],
            content: `
                <div class="manual-section">
                    <h2>15.1 Tablero de Control Directivo (Command Center)</h2>
                    <p>Accesible en <code>/command-center/dashboard</code> y <code>/command-center/mission-control</code>, consolida los principales indicadores de rentabilidad:</p>
                    <ul class="bullet-list">
                        <li><strong>Ventas Brutas vs Netas:</strong> Desglose en tiempo real de ingresos brutos, descuentos y devoluciones.</li>
                        <li><strong>Margen Bruto Real:</strong> Calculado contrastando el costo de importación landed contra el precio de venta final.</li>
                        <li><strong>Comparativa de Canales B2C:</strong> Rendimiento comercial Tienda Web Eurollantas vs Mercado Libre Platinum vs Amazon México.</li>
                        <li><strong>Ticket Promedio y Unidades por Orden:</strong> Indicador de compras individuales vs pares o juegos completos.</li>
                    </ul>

                    <h2>15.2 Análisis ABC de Catálogo de Llantas</h2>
                    <p>En <code>/operations/abc-analysis</code> se clasifica el portafolio en tres segmentos estratégicos:</p>
                    <ul class="bullet-list">
                        <li><strong>Artículos Clase A (80% de ventas):</strong> Top 20% de medidas de alta rotación (ej. 120/70-17, 180/55-17, llantas scooter 10-12"). Deben mantener stock profundo y reposición prioritaria.</li>
                        <li><strong>Artículos Clase B (15% de ventas):</strong> Llantas de rotación regular (doble propósito, intermedias).</li>
                        <li><strong>Artículos Clase C (5% de ventas):</strong> Medidas exóticas o chopper/custom. Se administran bajo regla de pedido sobre demanda para evitar stock muerto.</li>
                    </ul>

                    <h2>15.3 Exportación a Excel / CSV</h2>
                    <p>En todos los reportes operativos y analíticos se cuenta con el botón <strong>Exportar Reporte</strong>, permitiendo descargar los datos crudos filtrados en pantalla para conciliaciones contables.</p>
                </div>
            `
        },
        {
            id: 'modulo-16-cms-storefront',
            moduleNumber: 'MÓDULO 16',
            title: 'Administración CMS del Storefront Web y Biblioteca PDF',
            description: 'Actualización de banners promocionales de inicio, artículos de blog automotriz, enlaces oficiales y biblioteca descargable.',
            category: 'channels',
            categoryLabel: 'Canales & Mercado Libre',
            icon: 'layout',
            estimatedReadTime: '5 min',
            targetRoles: ['ADMIN', 'MARKETING'],
            tags: ['cms', 'banners', 'storefront', 'blog', 'pdfs', 'descargas', 'marketing'],
            content: `
                <div class="manual-section">
                    <h2>16.1 Gestión de Banners y Sliders</h2>
                    <p>En <strong>Admin > Temas / Configuración</strong> (<code>/admin/themes</code>, <code>/admin/settings</code>), los editores actualizan la apariencia de la tienda web pública:</p>
                    <ul class="bullet-list">
                        <li><strong>Dimensiones recomendadas:</strong> 1920x600 px para computadoras de escritorio y 800x800 px para smartphones.</li>
                        <li><strong>Peso optimizado:</strong> Archivos en formato WebP con peso inferior a 350 KB para mantener velocidad de carga de primer nivel.</li>
                        <li><strong>Llamados a la Acción (CTAs):</strong> Enlace directo a la categoría o promoción correspondiente.</li>
                    </ul>

                    <h2>16.2 Biblioteca Oficial de PDFs Descargables</h2>
                    <p>Los clientes y el equipo de soporte pueden consultar o descargar los documentos técnicos oficiales desde la biblioteca pública (<code>/biblioteca</code>) o en el panel:</p>
                    <ol class="step-list">
                        <li><strong>Catálogo General de Llantas Praxis 2026</strong> (<code>catalogo-praxis-2026.pdf</code>).</li>
                        <li><strong>Fichero de Aplicaciones y Medidas por Modelo de Moto</strong> (<code>fichero-aplicaciones-praxis-2026.pdf</code>).</li>
                        <li><strong>Fichas Técnicas Oficiales de Compuesto y Rendimiento</strong> (<code>fichas-tecnicas-llantas.pdf</code>).</li>
                        <li><strong>Guía de Presión de Inflado, Cuidado y Mantenimiento</strong> (<code>guia-mantenimiento-llantas.pdf</code>).</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-17-integraciones-ecosistema',
            moduleNumber: 'MÓDULO 17',
            title: 'Integraciones del Ecosistema y Diagnóstico de APIs',
            description: 'Mapa de servicios conectados (Firebase, Stripe, Mercado Pago, Skydropx, SW Sapien, Mercado Libre) y renovación de llaves.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'cpu',
            estimatedReadTime: '5 min',
            targetRoles: ['SUPER_ADMIN'],
            tags: ['integraciones', 'apis', 'ecosistema', 'llaves', 'diagnostico', 'ping', 'sistemas'],
            content: `
                <div class="manual-section">
                    <h2>17.1 Mapa de Integraciones Activas</h2>
                    <p>En <strong>Admin > Integraciones</strong> (<code>/admin/integrations</code>) se monitorea el estado en vivo de los siguientes conectores:</p>
                    <ul class="bullet-list">
                        <li><strong>Firebase / Google Cloud:</strong> Base de datos reactiva Firestore, Cloud Functions y almacenamiento Cloud Storage.</li>
                        <li><strong>Pasarelas de Pago:</strong> Conectores de Stripe y Mercado Pago con webhooks securizados.</li>
                        <li><strong>Multicourier Skydropx:</strong> Cotización en tiempo real y emisión de etiquetas térmicas para pedidos de Tienda Web (FedEx, Estafeta, Paquetexpress, Redpack).</li>
                        <li><strong>Mercado Libre:</strong> Autenticación OAuth 2.0, sincronización push de existencias, recepción de órdenes pagadas y preguntas en tiempo real.</li>
                        <li><strong>Amazon México (SP-API):</strong> Conexión oficial de Seller Central para procesamiento de órdenes FBM y sincronización continua de inventario de llantas.</li>
                        <li><strong>Meta Cloud API:</strong> Integración oficial para atención de clientes y envío de confirmaciones vía WhatsApp corporativo (+52 444 194 6502).</li>
                    </ul>

                    <h2>17.2 Pruebas de Diagnóstico (Ping) y Renovación Segura</h2>
                    <p>Cada conector dispone de una consola de prueba de diagnóstico (ej. <code>skydropx-debug</code>, <code>mp-debug</code>). Al actualizar credenciales en producción, se ejecuta la prueba de conexión (Ping HTTP 200) para garantizar que la comunicación funcione antes de asentar los cambios.</p>
                </div>
            `
        },
        {
            id: 'modulo-18-soporte-incidencias',
            moduleNumber: 'MÓDULO 18',
            title: 'Solución de Incidencias y Soporte Técnico de Plataforma',
            description: 'Matriz de severidad de fallas (S1 Crítica, S2 Operativa, S3 Menor), protocolo de levantamiento de tickets y tiempos de resolución.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'alert-triangle',
            estimatedReadTime: '5 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF'],
            tags: ['soporte', 'incidencias', 'tickets', 'severidad', 'sla', 'errores', 'ti'],
            content: `
                <div class="manual-section">
                    <h2>18.1 Matriz Oficial de Severidad</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Nivel de Severidad</th>
                                <th>Definición Operativa</th>
                                <th>Ejemplo Real</th>
                                <th>Tiempo Máximo de Respuesta</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>S1 — Crítica</strong></td>
                                <td>Plataforma completamente inaccesible o interrupción total en cobros / pedidos.</td>
                                <td>Tienda web caída, pasarelas de pago rechazan 100% de transacciones.</td>
                                <td>Menor a 1 hora</td>
                            </tr>
                            <tr>
                                <td><strong>S2 — Operativa</strong></td>
                                <td>Funcionalidad relevante degradada pero existen alternativas manuales para operar.</td>
                                <td>Falla temporal al emitir guías con un courier específico, demora en sincronización de mensajes de Mercado Libre.</td>
                                <td>Menor a 4 horas</td>
                            </tr>
                            <tr>
                                <td><strong>S3 — Menor</strong></td>
                                <td>Inconveniente visual o de contenido que no impide la venta ni la operación logística.</td>
                                <td>Error tipográfico en un banner, desajuste visual menor en móviles.</td>
                                <td>Menor a 24 horas</td>
                            </tr>
                        </tbody>
                    </table>

                    <h2>18.2 Formato Estándar para Reportar Incidencias a TI</h2>
                    <ol class="step-list">
                        <li><strong>URL exacta:</strong> Dirección donde ocurrió el problema (ej. <code>/operations/orders/ORD-2026-0042</code>).</li>
                        <li><strong>Usuario y Rol:</strong> Quién estaba operando el sistema.</li>
                        <li><strong>Folio Afectado:</strong> SKU de llanta, número de pedido o ID de cliente.</li>
                        <li><strong>Captura de Pantalla:</strong> Foto nítida o captura donde se aprecie el mensaje de error arrojado.</li>
                        <li><strong>Pasos para Reproducir:</strong> Secuencia breve de clics realizados antes de la falla.</li>
                    </ol>
                </div>
            `
        },
        {
            id: 'modulo-19-matriz-raci',
            moduleNumber: 'MÓDULO 19',
            title: 'Matriz RACI de Responsabilidades Operativas',
            description: 'Delimitación formal de responsabilidades (Responsible, Accountable, Consulted, Informed) entre los departamentos de Grupo Euro y TI.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'check-square',
            estimatedReadTime: '7 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
            tags: ['raci', 'responsabilidades', 'gobernanza', 'roles', 'operacion', 'areas'],
            content: `
                <div class="manual-section">
                    <h2>19.1 Definición de la Metodología RACI</h2>
                    <ul class="bullet-list">
                        <li><strong>R (Responsible):</strong> Quien ejecuta físicamente la actividad operativa.</li>
                        <li><strong>A (Accountable):</strong> Quien aprueba y rinde cuentas del resultado final ante Dirección.</li>
                        <li><strong>C (Consulted):</strong> Quien aporta información técnica o validación especializada.</li>
                        <li><strong>I (Informed):</strong> Quien recibe notificación del estatus o resultado del proceso.</li>
                    </ul>

                    <h2>19.2 Matriz Operativa de Grupo Euro</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Actividad Operativa</th>
                                <th>MKT / Web</th>
                                <th>Ventas B2C / Canales</th>
                                <th>Almacén</th>
                                <th>Finanzas</th>
                                <th>TI Interno</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Alta y actualización de llantas en catálogo</td>
                                <td><strong>R / A</strong></td>
                                <td>C</td>
                                <td>I</td>
                                <td>I</td>
                                <td>C</td>
                            </tr>
                            <tr>
                                <td>Fijación de precios y cupones de descuento</td>
                                <td>C</td>
                                <td><strong>R</strong></td>
                                <td>I</td>
                                <td><strong>A</strong></td>
                                <td>I</td>
                            </tr>
                            <tr>
                                <td>Surtido físico y empaque de llantas</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                                <td>I</td>
                                <td>I</td>
                            </tr>
                            <tr>
                                <td>Generación de guías y despacho a paqueterías</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                                <td>I</td>
                                <td>C</td>
                            </tr>
                            <tr>
                                <td>Atención del Universal Inbox y WhatsApp</td>
                                <td>C</td>
                                <td><strong>R</strong></td>
                                <td>C</td>
                                <td>I</td>
                                <td>C</td>
                            </tr>
                            <tr>
                                <td>Atención y asesoría técnica a compradores</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                                <td>I</td>
                                <td>C</td>
                                <td>I</td>
                            </tr>
                            <tr>
                                <td>Control de existencias y conteo cíclico en racks</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                                <td>C</td>
                                <td>I</td>
                            </tr>
                            <tr>
                                <td>Peritaje de llantas por garantía RMA</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R</strong></td>
                                <td><strong>A</strong></td>
                                <td>I</td>
                            </tr>
                            <tr>
                                <td>Altas, bajas y permisos de colaboradores</td>
                                <td>I</td>
                                <td>I</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                            </tr>
                            <tr>
                                <td>Monitoreo de servidores y bases de datos</td>
                                <td>I</td>
                                <td>I</td>
                                <td>I</td>
                                <td>I</td>
                                <td><strong>R / A</strong></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `
        },
        {
            id: 'modulo-20-mantenimiento-seguridad',
            moduleNumber: 'MÓDULO 20',
            title: 'Mantenimiento, Respaldos y Continuidad Operativa',
            description: 'Políticas de respaldos diarios automáticos en Google Cloud, ventanas nocturnas de mantenimiento y plan de contingencia ante fallas.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'database',
            estimatedReadTime: '5 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN'],
            tags: ['respaldos', 'backups', 'seguridad', 'mantenimiento', 'contingencia', 'nube', 'google cloud'],
            content: `
                <div class="manual-section">
                    <h2>20.1 Política de Respaldos de Información (Backups)</h2>
                    <ul class="bullet-list">
                        <li><strong>Base de Datos Operativa (Cloud Firestore):</strong> Se ejecutan copias de seguridad automáticas diarias gestionadas por Google Cloud con recuperación en un punto del tiempo (Point-in-Time Recovery).</li>
                        <li><strong>Archivos e Imágenes (Cloud Storage):</strong> Almacenamiento multirregional con redundancia geográfica para garantizar que las fotos de catálogo y manuales nunca se extravíen.</li>
                    </ul>

                    <h2>20.2 Ventanas Oficiales de Mantenimiento Nocturno</h2>
                    <p>Las actualizaciones de software y migraciones se liberan en horarios de bajo tráfico comercial: entre las <strong>23:00 hrs y las 04:00 hrs</strong> (tiempo del centro de México). Las intervenciones programadas se notifican al personal con mínimo 24 horas de anticipación.</p>

                    <h2>20.3 Plan de Contingencia y Continuidad</h2>
                    <p>En caso de caída temporal en el servicio de Internet en bodega o fallas de paqueterías:</p>
                    <ol class="step-list">
                        <li>Los pedidos entrantes se resguardan en la nube sin pérdida de información.</li>
                        <li>Los pagos procesados permanecen acreditados en las cuentas de Stripe y Mercado Pago.</li>
                        <li>Al restablecerse la conexión, el sistema sincroniza automáticamente las órdenes acumuladas, permitiendo retomar el empaque sin duplicidades.</li>
                    </ol>
                </div>
            `
        }
    ];
}
