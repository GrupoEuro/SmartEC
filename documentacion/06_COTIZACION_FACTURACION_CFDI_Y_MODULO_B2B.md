# Propuesta Técnica y Cotización Económica

## Facturación SAT CFDI 4.0 Compliance y Módulo Mayorista B2B con Conexión SAP ERP

* **Cliente:** Importadora Euro / Grupo Euro
* **Proyecto:** Plataforma Digital E-Commerce & Portal B2B (`importadora-euro`)
* **Fecha de Emisión:** Octubre 2026
* **Tarifa Base de Referencia:** $400.00 MXN / Hora
* **Esquema de Pago:** 50% Anticipo / 50% Finiquito contra entrega
* **Versión:** 2.1 (Diagrama de Gantt Profesional & Esquema de Pagos Modular)

---

## 1. Resumen Ejecutivo y Objetivos del Proyecto

El presente documento establece el alcance técnico, arquitectura de software, estimación de esfuerzo, cronograma en Diagrama de Gantt y esquema de pagos para la implementación de dos pilares estratégicos en el ecosistema digital de **Importadora Euro**:

1. **Módulo 1: Facturación Electrónica SAT CFDI 4.0 Compliance:** Transición de un timbrado manual a una solución integral, autónoma y conforme al marco fiscal del SAT (Anexo 20), habilitando autofacturación en tienda pública (B2C), checkout fiscal transparente, emisión de Notas de Crédito (Egreso), Complementos de Pago (REP 2.0) y portal de consulta y descarga para el cliente.
2. **Módulo 2: Módulo Mayorista B2B + Conexión Bidireccional con SAP ERP:** Plataforma empresarial dedicada para distribuidores, llanteras, talleres y flotas comerciales. Este portal integrará catálogos con listas de precios personalizadas, pedidos masivos por matriz de medidas, verificación de líneas de crédito en tiempo real contra SAP Business One y automatización del circuito de pedidos y facturación corporativa.

> **Flexibilidad de Contratación:** La empresa puede optar por implementar **uno solo de los módulos de forma independiente** o contratar el **paquete integral de ambos módulos**, asegurando compatibilidad técnica en cualquier escenario.

---

## 2. Alcance Técnico Detallado

### Módulo 1: Facturación SAT CFDI 4.0 Compliance (End-to-End)

El objetivo es asegurar el cumplimiento fiscal estricto y eliminar la carga administrativa del personal de operaciones mediante flujos automatizados de autoservicio para el comprador.

* **1.1 Checkout Fiscal Inteligente (Storefront B2C):**
  * Opción *"¿Requieres Factura?"* dentro del embudo de compra.
  * Formulario con validación en tiempo real de reglas SAT 4.0:
    * RFC (Persona Física / Moral / Extranjero).
    * Nombre o Razón Social idéntico al registrado en la Cédula de Identificación Fiscal (CIF / Constancia del SAT), omitiendo regímenes societarios.
    * Código Postal del domicilio fiscal del receptor.
    * Matriz cruzada obligatoria de Régimen Fiscal y Uso de CFDI permitido por catálogo SAT.
  * Persistencia segura de datos fiscales en el perfil del cliente para compras recurrentes.

* **1.2 Portal de Autofacturación Pública (`/autofacturacion`):**
  * Portal web de autoservicio para clientes que realizaron compras sin registrarse, clientes de mostrador físico o compradores de canales como Mercado Libre y Amazon.
  * Validación por combinación de Folio de Pedido / Ticket + Importe Total + RFC.
  * Restricción por regla de negocio contable (bloqueo automático al cierre de mes fiscal o ventana de tolerancia configurada).
  * Timbrado en tiempo real vía PAC SW Sapien y descarga instantánea de archivos XML y representación impresa en PDF.

* **1.3 Área Privada de Clientes: "Mis Facturas" e Historial:**
  * Integración en el panel de cuenta del cliente (`/account/orders` y `/account/orders/details/:id`).
  * Indicador de estatus fiscal (`Timbrada`, `Pendiente de Facturar`, `Cancelada`).
  * Botones de descarga directa de XML y PDF timbrados sin intermediación del personal de soporte.

* **1.4 Notas de Crédito y Devoluciones (CFDI Tipo Egreso):**
  * Emisión automática o manual de CFDI de Egreso para bonificaciones, garantías, devoluciones parciales o ajustes contables sin requerir la cancelación de la factura de origen.
  * Relación fiscal automática de comprobantes (`TipoRelacion="01"` o `"03"`).

* **1.5 Protocolo Oficial de Cancelación ante el SAT:**
  * Implementación del estándar de cancelación CFDI 4.0 con motivos reglamentarios (01, 02, 03, 04) y UUID de sustitución.
  * Soporte para el flujo asíncrono del SAT cuando el comprobante requiere aceptación expresa del receptor (montos superiores a $1,000 MXN o con más de 24 horas de expedido).
  * Consulta periódica y actualización del estado de cancelación (`En Proceso`, `Aceptada`, `Rechazada`, `Plazo Vencido`).

* **1.6 Despacho Automatizado de Comprobantes por Correo:**
  * Microservicio transaccional para el envío inmediato de correos electrónicos al comprador adjuntando los archivos `.xml` y `.pdf` al emitirse el CFDI.
  * Función de reenvío con un solo clic desde el panel de administración.

* **1.7 Testing Fiscal, Sandbox PAC y Validación de Matriz de Errores SAT (20 hrs):**
  * 20 horas de pruebas exhaustivas: pruebas de timbrado en ambiente Sandbox de SW Sapien con RFCs de prueba oficiales del SAT, validación de desgloses de IVA (16%, exento, tasa 0), verificación de sellos digitales, cadena original, QR bidimensional y pruebas de estrés ante concurrencia.

---

### Módulo 2: Módulo Mayorista B2B con Conexión SAP ERP y Facturación Corporativa

El objetivo es dotar a Grupo Euro de un canal digital mayorista de alta eficiencia donde los distribuidores y flotas operen de forma autónoma con sus condiciones comerciales pactadas en SAP.

* **2.1 Onboarding y Gestión de Cuentas B2B:**
  * Formulario de registro mayorista para empresas: captura de Razón Social, RFC, subida de Constancia de Situación Fiscal (PDF), comprobante de domicilio, teléfono de compras y crédito solicitado.
  * Panel de revisión y aprobación en Internal App: validación documental, asignación de condiciones y vinculación directa al `CardCode` (Código de Socio de Negocio) de SAP Business One.
  * Gestión de múltiples direcciones de entrega por empresa (sucursales, talleres o bodegas).

* **2.2 Catálogo Mayorista y Precios Dinámicos:**
  * Vista de catálogo optimizada para compras en volumen (modo compacto con especificaciones técnicas de carga, velocidad y aplicación).
  * Conexión con listas de precios de SAP asignadas al cliente (Lista de Precios Base, Mayorista 1, Mayorista 2, Flotas, etc.).
  * Tablas de descuentos escalonados por volumen de llantas (ej. 4–7 piezas, 8–19 piezas, 20+ piezas).
  * Desglose claro de precio unitario neto, IVA y total por lote.

* **2.3 Stock Multi-Almacén en Vivo:**
  * Consulta en tiempo real de inventario disponible desglosado por CEDIS y almacén físico de Grupo Euro (CON01, LOG01, almacenes foráneos).
  * Separación transparente entre stock físico total y stock disponible (descontando pedidos comprometidos).

* **2.4 Pedido Rápido & Matriz de Medidas:**
  * Herramienta de captura veloz para pedidos recurrentes sin necesidad de navegar por todo el catálogo.
  * Buscador rápido por código SAP / SKU y medida (ej. `225/45R17`).
  * Módulo de importación masiva: carga de pedidos mediante archivo Excel o CSV estructurado con validación instantánea de códigos y existencias.

* **2.5 Generador de Cotizaciones B2B Formales (Quotes):**
  * Construcción de cotizaciones con vigencia configurable (ej. 7 a 15 días naturales) y precios unitarios garantizados durante dicho plazo.
  * Generación de cotización formal en PDF con membrete corporativo, especificaciones y términos de entrega.
  * Botón de un solo clic para *"Aprobar y Convertir en Pedido"* directo en el portal.

* **2.6 Checkout B2B y Gestión de Línea de Crédito:**
  * Consulta en vivo de la línea de crédito comercial contra SAP:
    * Verificación de saldo disponible (Límite de crédito menos saldo deudor actual).
    * Validación de bloqueo automático por facturas vencidas en mora.
  * Selección de términos de pago acordados en SAP (crédito a 15, 30, 45 o 60 días).
  * Carga obligatoria o sugerida del número u orden de compra interna (PO / Purchase Order) emitida por el cliente.
  * Opciones de pago de contado complementarias: Transferencia SPEI referenciada y pasarela bancaria.

* **2.7 Integración Técnica con Euro TI / SAP ERP:**
  * Consumo seguro a través de Cloud Functions (Service Layer o API REST intermedia de Grupo Euro `apib2c.grupoeuro.com.mx:40405`):
    * **Socios de Negocio (`OCRD`):** Sincronización de clientes, datos fiscales, límites de crédito, listas de precios y condiciones de pago.
    * **Inventario (`OITM` / `OITW`):** Sincronización continua de disponibilidad de artículos por almacén.
    * **Documentos de Venta (`ORDR`):** Creación automática de Pedidos de Venta en SAP con partidas, lotes, almacén de surtido, centros de costo y proyectos contables.
    * **Seguimiento de Surtido:** Lectura del estatus de la orden en SAP para informar al cliente en el portal (En Almacén, Empacado, En Ruta con número de guía de fletera, Entregado).

* **2.8 Facturación B2B & Complementos de Pago (REP 2.0):**
  * Timbrado automático de facturas B2B vinculadas al `CardCode` de SAP.
  * Emisión obligatoria bajo método **PPD (Pago en Parcialidades o Diferido)** con forma de pago **99 (Por definir)** para todas las compras realizadas a crédito.
  * Emisión automática del **Recibo Electrónico de Pago (REP 2.0 / Complemento de Pago)** en el momento en que SAP o tesorería confirme la liquidación de la factura.
  * **Portal de Estado de Cuenta B2B:**
    * Resumen de facturas vigentes, por vencer y vencidas.
    * Descarga consolidada de comprobantes en paquete `.ZIP` (todos los XMLs y PDFs del mes o de órdenes seleccionadas).
    * Exportación del historial financiero a formato Excel para conciliación contable del cliente.

* **2.9 Testing Integral B2B, Pruebas End-to-End y Homologación con Euro TI (32 hrs):**
  * 32 horas de pruebas integrales: pruebas de integración con el ambiente de Staging de SAP, validación de concurrencia en la reserva de stock, pruebas de estrés con pedidos masivos por Excel, verificación de alertas de crédito excedido, validación de trazabilidad de pedidos y pruebas de cobro/timbrado de complementos de pago.

---

## 3. Matriz de Cotización y Estimación de Horas

* **Tarifa de Referencia:** $400.00 MXN / Hora
* **Moneda:** Pesos Mexicanos (MXN)

### MÓDULO 1: Facturación SAT CFDI 4.0 Compliance

| ID | Entregable / Actividad | Horas | Subtotal (MXN) |
| :---: | :--- | :---: | :---: |
| **1.1** | Checkout Fiscal Storefront (Formulario CFDI 4.0, validaciones SAT en vivo, almacenamiento en perfil) | 16 h | $6,400.00 |
| **1.2** | Portal de Autofacturación Pública (`/autofacturacion` para compras web, mostrador y marketplaces) | 22 h | $8,800.00 |
| **1.3** | Área de Clientes: "Mis Facturas", visualizador y descarga directa de XML y PDF timbrados | 12 h | $4,800.00 |
| **1.4** | Emisión de Notas de Crédito (CFDI Tipo Egreso) para cancelaciones parciales y devoluciones | 14 h | $5,600.00 |
| **1.5** | Flujo Oficial de Cancelaciones SAT (Motivos 01–04, sustitución y aceptación del receptor) | 12 h | $4,800.00 |
| **1.6** | Servicio de Notificaciones por Correo (envío transaccional automático de XML + PDF adjuntos) | 8 h | $3,200.00 |
| **1.7** | Testing, Pruebas Fiscales en Sandbox y Validación de Matriz de Errores SAT *(Incluye +10h solicitadas)* | 20 h | $8,000.00 |
| **SUB** | **Total Módulo 1 (Facturación CFDI 4.0 Compliance)** | **104 h** | **$41,600.00 MXN** |

---

### MÓDULO 2: Módulo Mayorista B2B + Conexión SAP + Facturación B2B

| ID | Entregable / Actividad | Horas | Subtotal (MXN) |
| :---: | :--- | :---: | :---: |
| **2.1** | Onboarding B2B (Registro mayorista, carga de CSF, aprobación en Admin y vinculación a `CardCode`) | 20 h | $8,000.00 |
| **2.2** | Portal y Catálogo Mayorista (Layout profesional B2B, precios por lista SAP, descuentos por volumen) | 26 h | $10,400.00 |
| **2.3** | Pedido Rápido & Matriz de Medidas (Buscador por código SAP y carga masiva por archivo Excel/CSV) | 18 h | $7,200.00 |
| **2.4** | Generador de Cotizaciones B2B (PDF formal con vigencia y conversión directa a orden de compra) | 14 h | $5,600.00 |
| **2.5** | Checkout B2B y Gestión de Crédito (Validación de crédito y morosidad en SAP, carga de PO del cliente) | 22 h | $8,800.00 |
| **2.6** | Integración API con SAP ERP / Euro TI (Sincronización de Clientes, Inventario por Almacén y Creación de Pedidos `ORDR`) | 34 h | $13,600.00 |
| **2.7** | Trazabilidad y Sincronización de Estatus de Pedido desde SAP (Surtido, empaque y guía de fletera) | 12 h | $4,800.00 |
| **2.8** | Facturación B2B: Emisión PPD, Complemento de Pago (REP 2.0) y Portal de Estado de Cuenta con descarga ZIP | 24 h | $9,600.00 |
| **2.9** | Testing Integral B2B, Pruebas End-to-End y Homologación con Euro TI *(Incluye +16h solicitadas)* | 32 h | $12,800.00 |
| **SUB** | **Total Módulo 2 (Módulo B2B + Conexión SAP + Facturación B2B)** | **202 h** | **$80,800.00 MXN** |

---

## 4. Opciones de Contratación y Esquema de Pagos (50% / 50%)

Para otorgar certidumbre y flexibilidad financiera a Importadora Euro, se presentan las tres opciones de contratación con un esquema de pagos de **50% de anticipo al inicio de actividades** y **50% de liquidación contra entrega y puesta en producción**:

| Opción de Contratación | Alcance Incluido | Horas | Inversión Total | Anticipo Inicial (50%) | Finiquito contra Entrega (50%) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Opción A: Solo Facturación CFDI** | Módulo 1 Completo: Autofacturación, Checkout B2C, Notas de Crédito, Cancelaciones SAT y Testing (20h) | 104 h | **$41,600.00 MXN** | **$20,800.00 MXN** | **$20,800.00 MXN** |
| **Opción B: Solo Módulo B2B + SAP** | Módulo 2 Completo: Onboarding B2B, Catálogo Mayorista, Pedido Rápido, Cotizaciones, Crédito SAP, REP 2.0 y Testing (32h) | 202 h | **$80,800.00 MXN** | **$40,400.00 MXN** | **$40,400.00 MXN** |
| **Opción C: Proyecto Integral (Ambos)** | Módulos 1 + 2 Completos: Ecosistema total B2C + B2B con Facturación CFDI 4.0 y Conexión SAP ERP | 306 h | **$122,400.00 MXN** | **$61,200.00 MXN** | **$61,200.00 MXN** |

*Precios en Moneda Nacional (MXN). No incluyen IVA.*

---

## 5. Plan de Ejecución y Diagrama de Gantt

### 5.1 Métricas Clave del Proyecto (Opción Integral)

* **Duración Total Estimada:** 8 Semanas de desarrollo y pruebas.
* **Carga de Trabajo Total:** 306 Horas hombre.
* **Horas de Desarrollo e Ingeniería:** 254 Horas.
* **Horas de Testing y Homologación:** 52 Horas (20h en Facturación CFDI + 32h en B2B & SAP).
* **Hitos de Entrega:** 
  * **Hito 1 (Semana 3):** Puesta en marcha de Facturación SAT CFDI 4.0 Compliance.
  * **Hito 2 (Semana 8):** Puesta en marcha del Módulo Mayorista B2B con Conexión SAP ERP.

---

### 5.2 Diagrama Visual de Gantt (Semanas 1 a 8)

```mermaid
gantt
    title Plan Maestro de Implementación — Importadora Euro
    dateFormat  YYYY-MM-DD
    axisFormat  Sem %W
    
    section FASE 1: Facturación CFDI 4.0
    1.1 Checkout Fiscal Storefront              :done,    a1, 2026-10-15, 6d
    1.2 Portal de Autofacturación Pública       :active,  a2, 2026-10-18, 9d
    1.3 Área de Clientes & "Mis Facturas"       :         a3, 2026-10-23, 6d
    1.4 Notas de Crédito (CFDI Egreso)          :         a4, 2026-10-25, 7d
    1.5 Cancelaciones Oficiales SAT             :         a5, 2026-10-27, 8d
    1.6 Notificaciones Email Transaccional      :         a6, 2026-11-01, 5d
    1.7 Testing Sandbox PAC & Matriz SAT (20h)  :crit,    a7, 2026-10-31, 7d
    ★ HITO 1: Entrega Facturación CFDI          :milestone, m1, 2026-11-06, 0d

    section FASE 2: Experiencia B2B
    2.1 Onboarding & Perfiles Mayoristas        :         b1, 2026-11-07, 7d
    2.2 Catálogo B2B & Precios por Lista SAP    :         b2, 2026-11-11, 10d
    2.3 Pedido Rápido & Matriz de Medidas       :         b3, 2026-11-15, 7d
    2.4 Generador de Cotizaciones PDF Formal    :         b4, 2026-11-18, 7d

    section FASE 3: SAP ERP & Crédito
    2.5 Checkout B2B & Línea de Crédito SAP     :         b5, 2026-11-21, 8d
    2.6 Conexión API SAP (Clientes/Stock/ORDR)  :crit,    b6, 2026-11-24, 12d
    2.7 Trazabilidad & Estatus de Orden en SAP  :         b7, 2026-12-01, 6d

    section FASE 4: Facturación B2B & Homologación
    2.8 Facturación B2B (PPD, REP 2.0, ZIP)     :         b8, 2026-12-03, 8d
    2.9 Testing Integral B2B & Euro TI (32h)    :crit,    b9, 2026-12-05, 10d
    ★ HITO 2: Puesta en Producción B2B + SAP    :milestone, m2, 2026-12-15, 0d
```

---

### 5.3 Matriz Maestra de Gantt por Actividad y Semana

| ID / Actividad | Fase / Módulo | Horas | Sem 1 | Sem 2 | Sem 3 | Sem 4 | Sem 5 | Sem 6 | Sem 7 | Sem 8 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1.1 Checkout Fiscal Storefront** | M1 | 16 h | █ | | | | | | | |
| **1.2 Portal de Autofacturación** | M1 | 22 h | █ | █ | | | | | | |
| **1.3 Área de Clientes ("Mis Facturas")** | M1 | 12 h | | █ | | | | | | |
| **1.4 Notas de Crédito (Egreso)** | M1 | 14 h | | █ | | | | | | |
| **1.5 Cancelaciones Oficiales SAT** | M1 | 12 h | | █ | █ | | | | | |
| **1.6 Notificaciones Email Transaccional** | M1 | 8 h | | | █ | | | | | |
| **1.7 Testing Sandbox PAC & SAT (Testing 20h)** | M1 | 20 h | | | █ | | | | | |
| **★ HITO 1: LIBERACIÓN FACTURACIÓN CFDI** | **M1** | — | | | **★** | | | | | |
| **2.1 Onboarding & Perfiles Mayoristas** | M2 | 20 h | | | | █ | | | | |
| **2.2 Catálogo B2B & Precios Lista SAP** | M2 | 26 h | | | | █ | █ | | | |
| **2.3 Pedido Rápido & Matriz Medidas** | M2 | 18 h | | | | | █ | | | |
| **2.4 Generador de Cotizaciones PDF** | M2 | 14 h | | | | | █ | | | |
| **2.5 Checkout B2B & Crédito SAP** | M2 | 22 h | | | | | | █ | | |
| **2.6 Conexión API SAP (Clientes/Stock/PO)** | M2 | 34 h | | | | | | █ | █ | |
| **2.7 Trazabilidad & Estatus Orden SAP** | M2 | 12 h | | | | | | | █ | |
| **2.8 Facturación B2B (PPD, REP 2.0, ZIP)** | M2 | 24 h | | | | | | | █ | |
| **2.9 Testing B2B & Homologación Euro TI (32h)**| M2 | 32 h | | | | | | | | █ |
| **★ HITO 2: LIBERACIÓN B2B + SAP ERP** | **M2** | — | | | | | | | | **★** |

*Guía Visual:*
* Celdas con bloque azul (`█`): Semanas de trabajo activo de ingeniería y desarrollo.
* Celdas doradas con estrella (`★`): Hitos oficiales de entrega funcional y cobro del finiquito pactado.

---

### 5.4 Calendario Detallado de Sprints

* **Sprint 1 (Semanas 1 y 2 — 64 hrs):** 
  * Checkout fiscal inteligente en tienda pública (validación de RFC, Razón Social y régimen contra SAT).
  * Construcción del portal público de autofacturación (`/autofacturacion`).
  * Integración en panel de usuario: "Mis Facturas", visualizador y descarga directa de XML/PDF.
  * Módulo de emisión de Notas de Crédito (Tipo Egreso) y cancelaciones oficiales con motivo SAT.
* **Sprint 2 (Semana 3 — 40 hrs):** 
  * Automatización de notificaciones por correo con archivos adjuntos.
  * Pruebas intensivas de timbrado en Sandbox con el PAC SW Sapien (20 hrs de testing).
  * **Entrega Hito 1:** Facturación SAT CFDI 4.0 liberada en producción.
* **Sprint 3 (Semanas 4 y 5 — 78 hrs):** 
  * Portal de registro y onboarding para clientes mayoristas B2B con validación documental.
  * Catálogo empresarial con listas de precios dinámicas asociadas al socio de negocio en SAP.
  * Pedido rápido por código SAP / SKU y carga masiva mediante archivo Excel/CSV.
  * Generador de cotizaciones formales en PDF con congelación de precios por vigencia.
* **Sprint 4 (Semana 6 — 56 hrs):** 
  * Checkout corporativo con validación en tiempo real de línea de crédito y morosidad contra SAP.
  * Conexión con endpoints de Euro TI para inserción automática de pedidos de venta (`ORDR`).
  * Sincronización continua de inventario multi-almacén (existencias en CEDIS y bodegas).
* **Sprint 5 (Semanas 7 y 8 — 68 hrs):** 
  * Trazabilidad de pedidos y estatus logístico desde SAP hacia el portal web.
  * Facturación B2B: Emisión obligatoria PPD y Complementos de Pago (REP 2.0) al registrarse cobranza.
  * Portal de Estado de Cuenta B2B con descarga consolidada de comprobantes en paquete ZIP.
  * Homologación técnica y pruebas integrales de estrés junto a Euro TI (32 hrs de testing).
  * **Entrega Hito 2:** Puesta en producción del Módulo B2B y cierre de proyecto.

---

## 6. Requerimientos y Dependencias con Euro TI

Para el correcto desarrollo y cumplimiento del calendario de entregas, el área de Sistemas de Grupo Euro (Euro TI) deberá proporcionar:

1. **Acceso al Entorno de Desarrollo / Pruebas (Staging) de SAP Business One:**
   * Dirección URL y puerto del servicio (Service Layer o API REST intermedia `apib2c.grupoeuro.com.mx:40405`).
   * API Key o credenciales de prueba con permisos de lectura y escritura en la base de datos de pruebas.
2. **Especificación / Contratos de Datos de Endpoints:**
   * **Clientes:** Formato de respuesta para consultar `CardCode`, listas de precios, saldo deudor y límite de crédito.
   * **Inventario:** Parámetros para consulta de stock por código de artículo y código de almacén (`CON01`, `LOG01`, etc.).
   * **Pedidos (`ORDR`):** Estructura requerida del JSON para la creación de pedidos desde la web.
   * **Cobranza:** Endpoint o webhook para recibir la confirmación de pago de facturas a crédito y disparar el timbrado del Complemento de Pago (REP).
3. **Credenciales del PAC SW Sapien:**
   * Confirmación de saldos de timbrado en producción y acceso al ambiente de pruebas para certificados CSD de prueba.

---

## 7. Términos y Garantía

* **Esquema de Pago:** 50% de anticipo para inicio de sprint y 50% al completar las pruebas de aceptación y liberación en producción de la opción contratada.
* **Garantía Técnica:** 30 días naturales posteriores al pase a producción para corrección de cualquier anomalía o defecto atribuible al código desarrollado sin costo adicional.
* **Vigencia de la Propuesta:** 30 días naturales a partir de la fecha de emisión.
