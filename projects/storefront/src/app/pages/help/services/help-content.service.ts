import { Injectable, inject } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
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

    getTopics(): Observable<HelpTopic[]> {
        return of(this.topicsData);
    }

    getTopicById(id: string): Observable<HelpTopic | undefined> {
        const topic = this.topicsData.find(t => t.id === id);
        return of(topic);
    }

    getTopicsByCategory(category: string): Observable<HelpTopic[]> {
        if (!category || category === 'all' || category === 'Todos') {
            return of(this.topicsData);
        }
        return of(this.topicsData.filter(t => t.category === category || t.categoryLabel === category));
    }

    private readonly topicsData: HelpTopic[] = [
        {
            id: 'guia-operacion-diaria',
            moduleNumber: 'RUTINA DIARIA',
            title: 'Guía Práctica del Día a Día: Rutina Operativa y Checklist de Turno',
            description: 'Manual de supervivencia y checklist secuencial para el arranque de turno, surtido de pedidos, empaque de llantas, guías y despacho vespertino.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'clipboard',
            estimatedReadTime: '4 min',
            targetRoles: ['OPERATIONS', 'CARE', 'SALES', 'MANAGER', 'STAFF'],
            tags: ['dia a dia', 'rutina', 'checklist', 'almacen', 'picking', 'packing', 'guias', 'oxxo', 'spei', 'meli'],
            workflowDefinition: `
                graph TD
                    Start[08:30 hrs: Apertura de Turno] --> A1[1. Revisar Notificaciones & Alertas]
                    A1 --> A2[2. Atender WhatsApp Oficial y MeLi]
                    A2 --> A3[3. Filtrar Pedidos en Preparación]
                    A3 --> A4[4. Imprimir Listas de Surtido & Validar DOT]
                    
                    A4 --> B1[11:00 hrs: Empaque & Flejado en Pares]
                    B1 --> B2[5. Generar Guías Térmicas Skydropx 4x6]
                    B2 --> B3[6. Auditoría de Despacho y Bahía de Salida]
                    
                    B3 --> C1[15:30 hrs: Recolección Courier FedEx/Estafeta]
                    C1 --> C2[7. Confirmar Estatus SHIPPED en Sistema]
                    C2 --> C3[8. Cierre de Jornada y Revisión de Stock Crítico]
                    
                    style Start fill:#3b82f6,stroke:#2563eb,color:#fff
                    style B1 fill:#0f766e,stroke:#14b8a6,color:#fff
                    style C1 fill:#7c3aed,stroke:#6d28d9,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>⚡ Propósito de esta Guía Rápida:</strong> Diseñada para que cualquier colaborador de Almacén, Ventas o Atención al Cliente ejecute la rutina diaria con exactitud, sin olvidos de pedidos y respetando los estándares de Grupo Euro.
                    </div>

                    <!-- Infografía / Captura de Referencia -->
                    <div class="screenshot-frame">
                        <div class="screenshot-bar">
                            <span class="screenshot-dot red"></span>
                            <span class="screenshot-dot yellow"></span>
                            <span class="screenshot-dot green"></span>
                            <span class="screenshot-title">circuito-operativo-diario.svg — Plataforma Grupo Euro</span>
                        </div>
                        <img src="assets/images/help/rutina-operativa-diaria.svg" alt="Rutina Operativa Diaria Grupo Euro" class="screenshot-img" />
                        <div class="screenshot-caption"><strong>Diagrama de Turno Diario:</strong> Fases secuenciales de Almacén, Ventas y Despacho.</div>
                    </div>

                    <h2>🌅 FASE 1: Rutina de Mañana (08:30 – 10:30 HRS) — Arranque y Picking</h2>
                    <p>El objetivo de la mañana es preparar todos los pedidos ingresados la tarde/noche anterior para que estén listos para empaque antes de mediodía.</p>
                    <ol class="step-list">
                        <li><strong>Revisión de Alertas:</strong> Diríjase a la campana superior en el Hub de Operaciones. Identifique si hay alertas de stock bajo (&lt; 4 unidades) o pagos retenidos.</li>
                        <li><strong>Desahogo del Universal Inbox (<code>/customer-care/inbox</code>):</strong> Responda primero los mensajes pendientes de WhatsApp Oficial (<code>+52 444 194 6502</code>) y preguntas nocturnas de Mercado Libre para mantener el SLA de respuesta menor a 5 minutos.</li>
                        <li><strong>Filtrar Cola de Pedidos (<code>/operations/orders</code>):</strong> Seleccione la pestaña <strong>«En Preparación»</strong>. Estas órdenes ya tienen el pago verificado por Stripe, Mercado Pago o SPEI.</li>
                        <li><strong>Impresión de Hoja de Surtido:</strong> Imprima las órdenes del lote matutino.</li>
                        <li><strong>Recolección en Racks (Picking Físico):</strong>
                            <ul class="bullet-list">
                                <li>Coteje físicamente el SKU y la medida milimétrica (ej. <em>120/70-17 Sport TT</em>).</li>
                                <li>Inspeccione el <strong>código DOT</strong> grabado en el costado: no debe tener más de 3 años de fabricación.</li>
                                <li>Compruebe que la ceja no presente fisuras ni deformaciones.</li>
                            </ul>
                        </li>
                    </ol>

                    <h2>📦 FASE 2: Rutina de Mediodía (11:00 – 14:00 HRS) — Empaque y Guías</h2>
                    <p>Durante esta fase las llantas se acondicionan para el transporte y se emiten las guías de paquetería correspondientes.</p>
                    <ol class="step-list">
                        <li><strong>Flejado y Acondicionamiento de Llantas:</strong>
                            <ul class="bullet-list">
                                <li>Las llantas se embalan habitualmente en pares flejados firmemente.</li>
                                <li>Utilice la cinta de seguridad oficial de Grupo Euro en el punto de unión.</li>
                            </ul>
                        </li>
                        <li><strong>Generación de Guías Skydropx (<code>/operations/orders/:id</code>):</strong>
                            <ul class="bullet-list">
                                <li>Haga clic en el botón <strong>«Generar Guía de Envío»</strong>.</li>
                                <li>El sistema selecciona automáticamente la paquetería óptima (FedEx, Paquetexpress, Estafeta, Redpack).</li>
                                <li>Imprima en la impresora térmica en formato estándar <strong>4x6 pulgadas</strong>.</li>
                                <li>Adhiera la etiqueta sobre la banda de rodamiento de la llanta empacada, asegurando que el código de barras quede totalmente plano y legible para los escáneres láser de los couriers.</li>
                            </ul>
                        </li>
                        <li><strong>Auditoría de Despacho y Registro:</strong> Valide que el número de rastreo y guía quede guardado en el pedido y que la remisión interna se archive en el expediente digital antes de mover el paquete a la bahía de salida.</li>
                    </ol>

                    <h2>🚚 FASE 3: Rutina de Tarde (15:00 – 18:30 HRS) — Despacho y Cierre</h2>
                    <p>Entrega a couriers, recepción de nuevos contenedores y balance del turno.</p>
                    <ol class="step-list">
                        <li><strong>Entrega a Paqueterías (Recolección Vespertina):</strong> Al arribar los operadores de FedEx, Estafeta o Paquetexpress, entregue los paquetes solicitando la firma en el manifiesto de recolección.</li>
                        <li><strong>Confirmación de Estatus:</strong> Verifique que los pedidos despachados cambien a estado <code>SHIPPED</code>. El comprador recibirá automáticamente la notificación con el enlace de rastreo en vivo.</li>
                        <li><strong>Recepción de Mercancía de Proveedores (si aplica):</strong> Si arriba un camión o contenedor, realice el conteo ciego, registre la nota de entrada (GRN) en <code>/operations/receiving</code> y actualice el Kardex.</li>
                        <li><strong>Cierre de Jornada:</strong>
                            <ul class="bullet-list">
                                <li>Asegúrese de que no queden pedidos pagados en estado huérfano sin atender.</li>
                                <li>Valide que los números de WhatsApp pendientes queden canalizados o atendidos.</li>
                                <li>Bloquee terminales de almacén y guarde las herramientas de flejado.</li>
                            </ul>
                        </li>
                    </ol>

                    <h2>🆘 Protocolo Rápido ante Contingencias Frecuentes</h2>
                    <table class="manual-table">
                        <thead>
                            <tr>
                                <th>Situación Imprevista</th>
                                <th>Acción Inmediata a Realizar</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td><strong>Paquetería reporta código postal sin cobertura</strong></td>
                                <td>En la ficha del pedido, seleccione proveedor alternativo en Skydropx (ej. si Redpack no tiene cobertura, cotice Paquetexpress o FedEx).</td>
                            </tr>
                            <tr>
                                <td><strong>Cliente reporta pago SPEI pero la orden sigue Pendiente</strong></td>
                                <td>Solicite el comprobante CEP de Banxico, verifique el depósito en la banca corporativa y presione <em>Validar Pago Manual</em> en la ficha del pedido.</td>
                            </tr>
                            <tr>
                                <td><strong>Discrepancia en código DOT durante el picking</strong></td>
                                <td>Si la llanta tiene más de 3 años, no la empaque. Sepárela, márquela como <em>Lote Antiguo</em> en el sistema y tome otra pieza del mismo SKU.</td>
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
            description: 'Estructura integral de los 20 módulos operativos y administrativos de la plataforma Importadora Euro.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'book',
            estimatedReadTime: '8 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'OPERATIONS', 'SALES', 'CARE'],
            tags: ['manual', 'indice', 'arquitectura', 'operacion', 'grupo euro', 'normativa'],
            workflowDefinition: `
                graph TD
                    A[Manual Maestro de Operación] --> B1[Bloque I: Seguridad y Accesos]
                    A --> B2[Bloque II: Catálogo e Inventario]
                    A --> B3[Bloque III: Operaciones y Logística]
                    A --> B4[Bloque IV: Canales y Mercado Libre]
                    A --> B5[Bloque V: Gobernanza y Reportes]

                    B1 --> M1[M1: Usuarios & Roles RBAC]
                    B2 --> M2[M2: Catálogo de Llantas]
                    B2 --> M3[M3: Inventario & Kardex]
                    B2 --> M4[M4: Precios & Cupones]
                    B3 --> M5[M5: Pedidos & Fulfillment]
                    B3 --> M12[M12: Pasarelas de Pago]
                    B3 --> M13[M13: Envíos & Guías]
                    B3 --> M14[M14: Devoluciones & RMA]
                    B4 --> M6[M6: Mercado Libre]
                    B4 --> M7[M7: Universal Inbox]
                    B5 --> M15[M15: Command Center]
                    B5 --> M19[M19: Matriz RACI]

                    style A fill:#3b82f6,stroke:#2563eb,color:#fff
                    style B3 fill:#0f766e,stroke:#14b8a6,color:#fff
                    style B4 fill:#eab308,stroke:#ca8a04,color:#fff
            `,
            content: `
                <div class="manual-section">
                    <div class="glass-alert info">
                        <strong>📌 Documento Oficial de Plataforma:</strong> Versión 2026.1 — Pre-Liberación Operativa de Importadora Euro / Grupo Euro. Uso interno exclusivo.
                    </div>

                    <h2>1. Propósito del Manual Maestro</h2>
                    <p>Este portal centraliza las políticas operativas, lineamientos técnicos y flujos estándar de trabajo para todo el personal de <strong>Importadora Euro</strong>, garantizando sincronía entre las áreas de Dirección, Almacén, Ventas, Finanzas, Atención a Clientes y Tecnologías de Información.</p>

                    <h2>2. Estructura por Bloques Operativos</h2>
                    <div class="module-index-grid">
                        <div class="index-card">
                            <h3>🔐 Bloque I: Seguridad, Accesos y Usuarios</h3>
                            <ul>
                                <li><strong>Módulo 1:</strong> Control de accesos basado en roles (RBAC), altas, activación por correo y desactivación de emergencia.</li>
                            </ul>
                        </div>
                        <div class="index-card">
                            <h3>📦 Bloque II: Catálogo, Inventario y Precios</h3>
                            <ul>
                                <li><strong>Módulo 2:</strong> Catálogo de llantas, rines, medidas técnicas, códigos DOT y fotografías.</li>
                                <li><strong>Módulo 3:</strong> Inventario en tiempo real, saldos por almacén y auditoría Kardex.</li>
                                <li><strong>Módulo 4:</strong> Constructor de precios, listas minorista/mayoreo y cupones QR.</li>
                            </ul>
                        </div>
                        <div class="index-card">
                            <h3>🚚 Bloque III: Operaciones, Pedidos y Logística</h3>
                            <ul>
                                <li><strong>Módulo 5:</strong> Flujo de ventas, cola de pedidos y picking/packing.</li>
                                <li><strong>Módulo 11:</strong> Directorio de clientes CRM y cuentas de distribuidor B2B.</li>
                                <li><strong>Módulo 12:</strong> Pasarelas de pago (Stripe, Mercado Pago, OXXO y SPEI).</li>
                                <li><strong>Módulo 13:</strong> Envíos nacionales con Skydropx, cálculo volumétrico y guías.</li>
                                <li><strong>Módulo 14:</strong> Devoluciones, garantías de fabricación y protocolo técnico RMA.</li>
                            </ul>
                        </div>
                        <div class="index-card">
                            <h3>🌐 Bloque IV: Omnicanal, Mercado Libre y Notificaciones</h3>
                            <ul>
                                <li><strong>Módulo 6:</strong> Integración bidireccional con Mercado Libre (OAuth, stock y preguntas).</li>
                                <li><strong>Módulo 7:</strong> Universal Inbox (WhatsApp Oficial, Meli, Messenger y tickets).</li>
                                <li><strong>Módulo 8:</strong> Reglas de sincronización multicanal para evitar sobreventa.</li>
                                <li><strong>Módulo 9:</strong> Alertas operativas y notificaciones en tiempo real.</li>
                                <li><strong>Módulo 16:</strong> Administración CMS del Storefront (banners, blog y PDFs).</li>
                                <li><strong>Módulo 17:</strong> Mapa de integraciones y APIs del ecosistema.</li>
                            </ul>
                        </div>
                        <div class="index-card">
                            <h3>📊 Bloque V: Gobernanza, Soporte y Continuidad</h3>
                            <ul>
                                <li><strong>Módulo 15:</strong> Command Center, KPIs, GMROI y rotación ABC.</li>
                                <li><strong>Módulo 18:</strong> Matriz de severidad de incidencias y soporte técnico.</li>
                                <li><strong>Módulo 19:</strong> Matriz RACI de responsabilidades operativas.</li>
                                <li><strong>Módulo 20:</strong> Políticas de respaldo, seguridad y plan de contingencia.</li>
                            </ul>
                        </div>
                    </div>
                </div>
            `
        },
        {
            id: 'modulo-1-usuarios-y-roles',
            moduleNumber: 'MÓDULO 01',
            title: 'Acceso, Usuarios y Roles de Plataforma (RBAC)',
            description: 'Matriz de permisos, procedimiento de alta de colaboradores, activación mediante enlace seguro y revocación inmediata.',
            category: 'admin',
            categoryLabel: 'Administración & TI',
            icon: 'shield',
            estimatedReadTime: '5 min',
            targetRoles: ['SUPER_ADMIN', 'ADMIN'],
            tags: ['usuarios', 'roles', 'rbac', 'staff', 'seguridad', 'permisos', 'activacion'],
            content: `
                <div class="manual-section">
                    <h2>1.1 Objetivo del Módulo</h2>
                    <p>Garantizar el control estricto de accesos, resguardar la confidencialidad de la información comercial y asegurar que cada colaborador de Importadora Euro opere con los permisos estrictamente necesarios para su función.</p>
                </div>
            `
        },
        {
            id: 'fulfillment-process',
            moduleNumber: 'MÓDULO 05',
            title: 'Pedidos y Flujo de Cumplimiento (Fulfillment)',
            description: 'Paso a paso del ciclo de vida del pedido: recepción, validación de pago, surtido con escáner, empaque en pares, guía y despacho.',
            category: 'operations',
            categoryLabel: 'Operaciones & Logística',
            icon: 'box',
            tourId: 'order-fulfillment-tour',
            estimatedReadTime: '7 min',
            targetRoles: ['OPERATIONS', 'MANAGER', 'ADMIN', 'CARE'],
            tags: ['pedidos', 'fulfillment', 'picking', 'packing', 'guias', 'skydropx', 'despacho'],
            workflowDefinition: `
                stateDiagram-v2
                    [*] --> PendientePago : Compra realizada
                    PendientePago --> PagoAprobado : Webhook Stripe / MP / SPEI
                    PendientePago --> Cancelado : Declinado o expirado
                    
                    PagoAprobado --> EnColaPicking : Asignado a Almacén
                    EnColaPicking --> EnPicking : Llantas recolectadas en rack
                    EnPicking --> Empacado : Flejado en pares y verificado
                    
                    Empacado --> EnGuia : Guía Skydropx adherida
                    EnGuia --> EntregadoTransportista : Recolección FedEx / Estafeta
                    EntregadoTransportista --> EntregadoCliente : Firma confirmada
                    
                    EntregadoCliente --> [*]
            `,
            content: `
                <div class="manual-section">
                    <h2>5.1 Ciclo de Vida del Pedido</h2>
                    <p>Todo pedido en la plataforma avanza por estados estrictos para garantizar trazabilidad y exactitud en el inventario.</p>
                </div>
            `
        },
        {
            id: 'inventory-receiving',
            moduleNumber: 'GUÍA OPERATIVA',
            title: 'Recepción de Llantas e Importaciones (ASN / GRN / DOT)',
            description: 'Procedimiento de descarga de contenedores, verificación de antigüedad de códigos DOT, pedimento aduanal y estibado vertical.',
            category: 'inventory',
            categoryLabel: 'Inventario & Almacén',
            icon: 'package',
            tourId: 'inventory-receiving',
            estimatedReadTime: '6 min',
            targetRoles: ['OPERATIONS', 'MANAGER', 'ADMIN'],
            tags: ['recepcion', 'asn', 'grn', 'dot', 'contenedores', 'importacion', 'estiba', 'aduana'],
            content: `
                <div class="manual-section">
                    <h2>1. Descarga y Verificación Física</h2>
                    <p>La correcta recepción de mercancía es vital para evitar discrepancias de inventario y comercializar únicamente producto fresco.</p>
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
            content: `
                <div class="manual-section">
                    <h2>14.1 Alcance de la Garantía Praxis / Importadora Euro</h2>
                    <p>Cobertura contra defectos de fabricación en compuestos de hule, desprendimiento de banda de rodamiento o deformaciones de fábrica.</p>
                </div>
            `
        }
    ];
}
