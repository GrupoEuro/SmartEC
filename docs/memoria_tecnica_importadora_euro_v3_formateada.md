<a id="top"></a>

# MEMORIA TÉCNICA Y MANUAL DE OPERACIÓN DEL SISTEMA

## Plataforma Integral de Comercio Electrónico y Administración Omnicanal

### Importadora Euro / TiendaPraxis

| Campo | Detalle |
| :--- | :--- |
| **Versión** | 1.0.0 — Producción |
| **Fecha** | Septiembre 2026 |
| **Destinatarios** | Sistemas · Infraestructura · Operaciones · Dirección General |
| **Proyecto Firebase / GCP** | `tiendapraxis` |
| **Stack** | Angular 17 · Firebase Cloud Functions (Node.js 22) · Firestore · BigQuery |
| **Funciones de servidor documentadas** | **117** (ver nota en la [sección 11](#s11)) |

---

<a id="indice"></a>

## Índice General

| # | Sección | Contenido clave |
| :-: | :--- | :--- |
| 1 | [Código fuente, monorepo y dependencias](#s1) | Estructura de carpetas, módulos backend, versiones |
| 2 | [Accesos administrativos y matriz de roles](#s2) | Jerarquía de roles y capacidades |
| 3 | [Links, URLs y ambientes](#s3) | Producción, consolas, feeds |
| 4 | [Especificaciones técnicas y arquitectura](#s4) | Capas y tecnologías |
| 5 | [Base de datos (Firestore y BigQuery)](#s5) | Colecciones, dataset y tablas |
| 6 | [Manual técnico y de administración](#s6) | Configuración, flujos, mantenimiento, incidentes |
| 7 | [Instalación y despliegue multi-ambiente](#s7) | Requisitos y pasos de deploy |
| 8 | [Protocolo de credenciales y seguridad](#s8) | Reglas de custodia de secretos |
| 9 | [Integraciones externas, APIs y webhooks](#s9) | Catálogo de 10 integraciones |
| 10 | [Anexo: matriz omnicanal y catálogo de funciones](#s10) | 25 módulos, 117 funciones |
| 11 | [Observaciones de la revisión](#s11) | Inconsistencias detectadas en el documento original |

### Subíndice de la sección 6

| Sub-sección | Tema |
| :--- | :--- |
| [6.1](#s6-1) | Configuración inicial y parámetros de entorno |
| [6.2.1](#s6-2-1) | Ciclo de vida y gestión de pedidos unificados |
| [6.2.2](#s6-2-2) | Despacho logístico multicarrier y fulfillment |
| [6.2.3](#s6-2-3) | Facturación electrónica CFDI 4.0 y sincronización SAP |
| [6.2.4](#s6-2-4) | Atención al cliente omnicanal (Unified Inbox y CRM) |
| [6.2.5](#s6-2-5) | Venta asistida / pedidos "On Behalf" y mostrador |
| [6.2.6](#s6-2-6) | Cancelaciones, devoluciones y reembolsos |
| [6.2.7](#s6-2-7) | Catálogo maestro, almacenes e inventarios |
| [6.2.8](#s6-2-8) | Motor de costos, simulación de precios y ETL masivo |
| [6.3](#s6-3) | Mantenimiento preventivo y tareas periódicas |
| [6.4](#s6-4) | Monitoreo, diagnóstico y manejo de incidentes |

### Subíndice del anexo (sección 10)

| Módulo | Nombre | Archivo(s) | Funciones | Números |
| :-: | :--- | :--- | :-: | :-: |
| 1 | [Agentes de Inteligencia Artificial (EuroMind AI)](#mod-1) | `ai-agents.ts` | 7 | 1–7 |
| 2 | [Analítica y Proyecciones Predictivas](#mod-2) | `analytics.ts` | 2 | 8–9 |
| 3 | [Inteligencia Competitiva de Mercado](#mod-3) | `competitor-intelligence.ts` | 4 | 10–13 |
| 4 | [Estadísticas de SKU y Reposición MeLi Full](#mod-4) | `meli-orders-sync.ts` | 2 | 14–15 |
| 5 | [Autenticación y Tokens de Mercado Libre](#mod-5) | `meli-auth.ts` | 3 | 16–18 |
| 6 | [Gestión y Sincronización de Órdenes MeLi](#mod-6) | `meli-orders.ts` | 5 | 19–23 |
| 7 | [Inventarios, Publicaciones y Precios MeLi](#mod-7) | `meli-inventory.ts` | 7 | 24–30 |
| 8 | [Webhooks y Eventos en Tiempo Real MeLi](#mod-8) | `meli-webhook.ts` | 6 | 31–36 |
| 9 | [Conciliación Financiera y Liquidaciones MeLi](#mod-9) | `meli-reconciliator.ts` | 3 | 37–39 |
| 10 | [Inversión Publicitaria Mercado Ads](#mod-10) | `meli-ads.ts` | 2 | 40–41 |
| 11 | [Mensajería y Postventa MeLi](#mod-11) | `meli-inbox-sync.ts` | 2 | 42–43 |
| 12 | [Pasarela de Pagos (Mercado Pago)](#mod-12) | `payments.ts` | 8 | 44–51 |
| 13 | [Logística Multicarrier (Skydropx)](#mod-13) | `skydropx.ts` | 5 | 52–56 |
| 14 | [Gestión de Usuarios, Roles e Invitaciones](#mod-14) | `user-claims.ts` | 6 | 57–62 |
| 15 | [Conectividad con Amazon México (SP-API)](#mod-15) | `amazon.ts` | 3 | 63–65 |
| 16 | [Automatizaciones de Carrito, Pedidos y Reseñas](#mod-16) | `cart-hooks.ts` | 5 | 66–70 |
| 17 | [Tareas Programadas y Agregación Analítica](#mod-17) | `analytics-cron.ts` | 9 | 71–79 |
| 18 | [Pauta Publicitaria y Métricas de Rendimiento](#mod-18) | `paid-media.ts` | 3 | 80–82 |
| 19 | [SEO, Buscadores y Google Shopping](#mod-19) | `seo.ts` | 4 | 83–86 |
| 20 | [Facturación Electrónica SAT CFDI 4.0 y SAP ERP](#mod-20) | `invoice.ts`, `invoice-cron.ts`, `sap.ts`, `cfdi-pipeline-test.ts` | 12 | 87–98 |
| 21 | [Data Lake y Analítica en BigQuery](#mod-21) | `bq-analytics.ts` | 3 | 99–101 |
| 22 | [Bandeja Omnicanal y Mensajería Universal](#mod-22) | `inbox.ts` | 5 | 102–106 |
| 23 | [Telemetría de Búsquedas Web](#mod-23) | `search-analytics.ts` | 3 | 107–109 |
| 24 | [Segmentación de Clientes y Cohortes](#mod-24) | `customer-analytics.ts` | 6 | 110–115 |
| 25 | [Motor de Precios y ETL Masivo](#mod-25) | `pricing.ts` | 2 | 116–117 |
| | **Total** | | **117** | 1–117 |

---

<a id="s1"></a>

## 1. Código fuente, estructura del monorepo y dependencias

El proyecto es un **monorepo Angular 17 + Firebase Functions**, organizado en proyectos y librerías desacopladas.

### 1.1 Estructura del repositorio

```text
importadora-euro/
├── .firebaserc                     # Proyectos y targets de Firebase
├── firebase.json                   # Hosting rewrites, headers, CSP, funciones y reglas
├── firestore.rules                 # Reglas de seguridad declarativas de Firestore
├── firestore.indexes.json          # Índices compuestos de base de datos
├── storage.rules                   # Control de acceso a Cloud Storage
├── angular.json                    # Workspace monorepo Angular CLI
├── package.json                    # Dependencias globales del monorepo
├── functions/                      # Backend serverless (Firebase Cloud Functions)
│   ├── package.json                # Dependencias Node.js del backend
│   ├── tsconfig.json               # Compilador TypeScript del backend
│   └── src/                        # Código fuente modular (ver tabla 1.2)
└── projects/
    ├── storefront/                 # Aplicación pública de venta (E-Commerce)
    ├── internal-app/               # Aplicación interna (Admin, Operaciones, Command Center)
    ├── core/                       # Librería Angular compartida (modelos, servicios base)
    └── ui-kit/                     # Sistema de diseño, componentes UI y directivas
```

### 1.2 Proyectos del monorepo

| Proyecto | Tipo | Responsabilidad |
| :--- | :--- | :--- |
| `projects/storefront` | Aplicación | Tienda pública: catálogo, carrito, checkout y portal de clientes |
| `projects/internal-app` | Aplicación | Admin, operaciones y Command Center |
| `projects/core` | Librería | Modelos y servicios base compartidos |
| `projects/ui-kit` | Librería | Sistema de diseño, componentes UI y directivas |
| `functions/` | Backend | Cloud Functions en TypeScript (Node.js 22) |

### 1.3 Módulos del backend (`functions/src/`)

| Archivo | Responsabilidad | Módulo del anexo | Funciones |
| :--- | :--- | :-: | :-: |
| `ai-agents.ts` | Agentes de IA EuroMind | [1](#mod-1) | 7 |
| `analytics.ts` | Proyecciones y modelos analíticos | [2](#mod-2) | 2 |
| `analytics-cron.ts` | Agregación diaria/mensual y tareas programadas | [17](#mod-17) | 9 |
| `competitor-intelligence.ts` | Scraping y análisis de precios de competidores | [3](#mod-3) | 4 |
| `meli-auth.ts` | OAuth2 y refresco de tokens Mercado Libre | [5](#mod-5) | 3 |
| `meli-orders.ts` | Sincronización y auditoría de órdenes MeLi | [6](#mod-6) | 5 |
| `meli-orders-sync.ts` | KPIs de SKU y reposición | [4](#mod-4) | 2 |
| `meli-inventory.ts` | Catálogo y MeLi Full | [7](#mod-7) | 7 |
| `meli-webhook.ts` | Webhooks en tiempo real MeLi | [8](#mod-8) | 6 |
| `meli-reconciliator.ts` | Conciliación financiera y liquidaciones MeLi | [9](#mod-9) | 3 |
| `meli-ads.ts` | Inversión publicitaria Mercado Ads | [10](#mod-10) | 2 |
| `meli-inbox-sync.ts` | Mensajería y postventa de Mercado Libre | [11](#mod-11) | 2 |
| `payments.ts` | Mercado Pago (checkout transparente, links, webhooks) | [12](#mod-12) | 8 |
| `skydropx.ts` | Cotización multicarrier, guías y rastreo | [13](#mod-13) | 5 |
| `user-claims.ts` | Custom Claims y tokens de activación | [14](#mod-14) | 6 |
| `amazon.ts` | Amazon Selling Partner API (SP-API) | [15](#mod-15) | 3 |
| `cart-hooks.ts` | Carritos abandonados y solicitudes de reseñas | [16](#mod-16) | 5 |
| `paid-media.ts` | Métricas de pauta (Meta Ads / Google Ads) | [18](#mod-18) | 3 |
| `seo.ts` | Sitemap dinámico, Google Shopping Feed, IndexNow | [19](#mod-19) | 4 |
| `invoice.ts` | Facturación CFDI 4.0 con SW Sapien | [20](#mod-20) | (ver módulo 20) |
| `invoice-cron.ts` | Timbrado automático nocturno de factura global | [20](#mod-20) | (ver módulo 20) |
| `sap.ts` | Proxy y conexión con SAP ERP Service Layer | [20](#mod-20) | (ver módulo 20) |
| `bq-analytics.ts` | Exportación y consultas a BigQuery | [21](#mod-21) | 3 |
| `inbox.ts` | Webhooks omnicanal (WhatsApp, Telegram, Email) | [22](#mod-22) | 5 |
| `search-analytics.ts` | Analítica de búsquedas y términos sin resultados | [23](#mod-23) | 3 |
| `customer-analytics.ts` | Segmentación RFM y cohortes | [24](#mod-24) | 6 |
| `pricing.ts` | ETL de simulación y actualización de precios masivos | [25](#mod-25) | 2 |
| `sw-sapien-client.ts` | Cliente HTTP del PAC SW Sapien | — | — |
| `shared.ts` | Instancias singleton (Firestore Admin, BigQuery) | — | — |
| `index.ts` | Entrypoint y re-exportación de funciones | — | — |

> **Archivos de soporte sin funciones exportadas directamente:** `index.ts` (entrypoint que re-exporta todas las funciones), `shared.ts` (instancias singleton de Firestore Admin y BigQuery) y `sw-sapien-client.ts` (cliente HTTP del PAC SW Sapien).

### 1.4 Dependencias principales y versiones

**Frontend / Monorepo**

| Categoría | Paquete | Versión |
| :--- | :--- | :--- |
| Framework | Angular (Core, Common, Router, Forms, CDK, Material) | `17.3.0` |
| Firebase | Firebase Web SDK | `10.14.1` |
| Firebase | AngularFire | `17.1.0` |
| Tablas | `ag-grid-angular` | `^31.3.4` |
| Gráficas | `chart.js` | `^4.5.1` |
| Gráficas | `ng2-charts` | `^8.0.0` |
| PDF | `jspdf` | `^3.0.4` |
| PDF | `jspdf-autotable` | `^5.0.2` |
| PDF | `ngx-extended-pdf-viewer` | `^25.6.4` |
| i18n | `@ngx-translate/core` | `^15.0.0` |
| Estilos | `tailwindcss` | `^3.4.10` |
| Utilidades | `crypto-js` | `^4.2.0` |
| Utilidades | `dompurify` | `^3.3.1` |

**Backend / Cloud Functions**

| Categoría | Paquete | Versión |
| :--- | :--- | :--- |
| Runtime | Node.js | `22` |
| Firebase | Firebase Admin SDK | `11.8.0` |
| Firebase | Firebase Functions | `4.9.0` |
| Data Warehouse | `@google-cloud/bigquery` | `^8.1.1` |
| IA | `@google/generative-ai` | `^0.24.1` |
| IA | `@google-cloud/vertexai` | `^1.12.0` |
| Pagos | `mercadopago` | `^2.0.1` |
| HTTP | `node-fetch` | `^2.7.0` |
| Archivos | `adm-zip` | `^0.6.0` |

[↑ Volver al índice](#indice)

---

<a id="s2"></a>

## 2. Accesos administrativos y matriz de roles

La plataforma aplica seguridad por capas: **Firebase Authentication**, **Custom Claims** criptográficos en el JWT y reglas de validación en tiempo de ejecución en **Firestore Security Rules**.

### 2.1 Jerarquía de roles

| Rol | Ámbito | Capacidades principales |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Sistemas / Dirección | Acceso irrestricto, configuración de integraciones, borrado de registros, cambio de roles, simulación de costos y acceso a BigQuery |
| `ADMIN` | Gerencia General | Catálogo de productos, promociones, reglas de precios, gestión de personal, aprobación de descuentos especiales |
| `MANAGER` | Jefes de Operaciones | Aprobación de solicitudes de compra, gestión de almacenes, auditoría de devoluciones y reportes de SLA |
| `STAFF` / `OPERATIONS` | Operadores / Empaque | Tablero de órdenes, preparación de envíos, impresión de etiquetas térmicas ZPL/PDF, escaneo de inventario |
| `MARKETING` | Crecimiento / Pauta | Banners, campañas, blog, carritos abandonados, cupones y pauta publicitaria |
| `CUSTOMER` | Clientes de la tienda | Cuenta propia, historial de pedidos, facturas de compras propias, seguimiento de envíos |

### 2.2 Restricción por rol documentada en el backend

| Función | Rol requerido | Efecto |
| :--- | :--- | :--- |
| `commitPricingSimulation` | `SUPER_ADMIN` | Publica precios masivos en Firestore, Mercado Libre, Amazon y web |

[↑ Volver al índice](#indice)

---

<a id="s3"></a>

## 3. Links, URLs y ambientes operativos

| Componente | Ambiente | URL de acceso | Descripción |
| :--- | :--- | :--- | :--- |
| **Storefront (tienda pública)** | Producción | <https://tiendapraxis.web.app> | Catálogo de llantas, carrito, checkout transparente y portal de clientes |
| **Internal App (Admin Portal)** | Producción | <https://app-importadora-euro.web.app> | Command Center, inventarios, facturación, atención omnicanal y configuración |
| **Backend API (Functions)** | Producción | <https://us-central1-tiendapraxis.cloudfunctions.net> | Endpoints HTTP, webhooks y callables |
| **Consola Firebase** | Infraestructura | <https://console.firebase.google.com/project/tiendapraxis> | Monitoreo de BD, funciones, storage y reglas |
| **Google Cloud Console** | Infraestructura | <https://console.cloud.google.com/home/dashboard?project=tiendapraxis> | BigQuery, Vertex AI, APIs e IAM |
| **Feed Google Shopping** | Feed automatizado | <https://tiendapraxis.web.app/google-shopping-feed.xml> | XML para Merchant Center |
| **Sitemap dinámico** | SEO | <https://tiendapraxis.web.app/sitemap.xml> | Mapeo dinámico de productos para buscadores |
| **Logs de GCP** | Monitoreo | <https://console.cloud.google.com/logs/query?project=tiendapraxis> | Consulta de logs de Cloud Functions |

[↑ Volver al índice](#indice)

---

<a id="s4"></a>

## 4. Especificaciones técnicas y arquitectura

| Capa | Tecnología | Características |
| :--- | :--- | :--- |
| **Arquitectura** | Serverless event-driven | Orientada a eventos, sin servidores dedicados |
| **Frontend** | Angular 17 SPA | Standalone components y Angular Signals |
| **Backend** | Firebase Cloud Functions (v1/v2) sobre Google Cloud Run | Microservicios serverless en Node.js 22 |
| **Base de datos operativa** | Cloud Firestore | NoSQL transaccional de baja latencia, sincronización en tiempo real vía WebSockets |
| **Data warehouse** | Google BigQuery | Histórico y analítica de alto volumen |
| **Archivos** | Google Cloud Storage + CDN global | Fotografías, PDFs, facturas XML y respaldos |

```mermaid
flowchart LR
  subgraph Clientes
    SF["Storefront (Angular)"]
    IA["Internal App (Angular)"]
  end
  subgraph Firebase
    FN["Cloud Functions (Node.js 22)"]
    FS[("Cloud Firestore")]
    ST[("Cloud Storage")]
  end
  BQ[("BigQuery: euro_analytics")]
  EXT["Integraciones externas: MeLi, Amazon, Mercado Pago, Skydropx, SW Sapien, SAP, Meta, Telegram, Gemini"]
  SF --> FS
  IA --> FS
  SF --> FN
  IA --> FN
  FN --> FS
  FN --> ST
  FN --> BQ
  FN <--> EXT
```

[↑ Volver al índice](#indice)

---

<a id="s5"></a>

## 5. Documentación de base de datos (Firestore y BigQuery)

### 5.1 Colecciones principales en Firestore

| # | Colección | Contenido |
| :-: | :--- | :--- |
| 1 | `products` | Catálogo maestro de llantas, rines y paquetes (medidas, carga, velocidad, costo base, márgenes y fotos) |
| 2 | `orders` | Registro unificado de pedidos de Storefront, Mercado Libre, Amazon y ventas asistidas (*on behalf*) |
| 3 | `inventory_balances` / `inventory_ledger` | Kardex de inventario por almacén físico, bodega central y bodegas remotas Full |
| 4 | `meli_listings` / `meli_fbm_inventory` | Mapeo de IDs de publicación en Mercado Libre y stock en bodegas Full |
| 5 | `customer_conversations` (+ subcolección `messages`) | Bandeja omnicanal unificada (WhatsApp, Telegram, correo, Mercado Libre, web) |
| 6 | `config/integrations` | Parámetros públicos de conexión (IDs de cliente, llaves públicas de tracking y pasarelas) |
| 7 | `invoices` | Timbrados CFDI 4.0 (UUID fiscal, URLs de XML y PDF, RFC receptor) |
| 8 | `analytics_daily` / `analytics_monthly` | Documentos preagregados para reportería instantánea sin barridos masivos |

### 5.2 Estructura en Google BigQuery

**Dataset:** `euro_analytics` · **Ubicación:** `us-central1`

| Tabla | Descripción |
| :--- | :--- |
| `orders` | Exportación particionada por fecha de venta para análisis de GMV, utilidad bruta, costos de flete y comisiones de marketplace |
| `search_events` | Telemetría de búsquedas para detectar demanda insatisfecha |

[↑ Volver al índice](#indice)

---

<a id="s6"></a>

## 6. Manual técnico y de administración del sistema

Procedimientos técnicos, operativos y de soporte para el mantenimiento, actualización y resolución de incidencias.

<a id="s6-1"></a>

### 6.1 Configuración inicial y parámetros de entorno

#### 6.1.1 Variables de entorno en Cloud Functions

> **Regla:** las credenciales de servicios externos **no se versionan** en el repositorio. Se configuran en Firebase Secrets o en `functions.config()`.

| Variable | Servicio | Propósito |
| :--- | :--- | :--- |
| `MERCADOLIBRE_APP_ID` | Mercado Libre | ID de la app en Mercado Libre Developers |
| `MERCADOLIBRE_SECRET_KEY` | Mercado Libre | Secret de la app en Mercado Libre Developers |
| `MERCADOPAGO_ACCESS_TOKEN` | Mercado Pago | Token de acceso para pagos web y links de cobro |
| `MERCADOPAGO_PUBLIC_KEY` | Mercado Pago | Llave pública de la pasarela |
| `SW_SAPIEN_USER` | SW Sapien (PAC) | Usuario para timbrado CFDI 4.0 |
| `SW_SAPIEN_PASSWORD` | SW Sapien (PAC) | Contraseña para timbrado CFDI 4.0 |
| `SAP_SERVICE_LAYER_URL` | SAP ERP | URL del Service Layer |
| `SAP_COMPANY_DB` | SAP ERP | Base de datos de la compañía |
| `SAP_USERNAME` | SAP ERP | Usuario de conexión |
| `SAP_PASSWORD` | SAP ERP | Contraseña de conexión |
| `SKYDROPX_API_KEY` | Skydropx | Cotización y generación de guías |
| `META_WA_TOKEN` | WhatsApp Cloud API | Token de acceso |
| `META_PHONE_NUMBER_ID` | WhatsApp Cloud API | ID del número de teléfono |
| `META_VERIFY_TOKEN` | WhatsApp Cloud API | Token de verificación del webhook |
| `GEMINI_API_KEY` | Google Generative AI / Vertex AI | Acceso a EuroMind |

#### 6.1.2 Parámetros públicos en Firestore (`config/integrations`)

Documento de lectura pública. Contiene **únicamente** IDs y llaves públicas necesarias en el navegador.

| Campo | Uso |
| :--- | :--- |
| `mercadopagoPublicKey` | Llave pública que usa MercadoPago.js para tokenizar tarjetas |
| `googleAnalyticsId` | ID de medición de Google Analytics 4 |
| `metaPixelId` | Identificador del píxel de Meta para eventos de conversión |

---

<a id="s6-2"></a>

### 6.2 Flujos operativos del sistema

<a id="s6-2-1"></a>

#### 6.2.1 Ciclo de vida y gestión de pedidos unificados

Toda orden entra a la colección central `orders`, sin importar el canal de venta.

| Origen | Disparador | Secuencia | `sourceChannel` |
| :--- | :--- | :--- | :--- |
| **Storefront Web** | Checkout del cliente | 1. Carrito y checkout → 2. Orden `pending_payment` → 3. `processPayment` → 4. `mpWebhook` marca `paid`, aparta inventario y detona `onOrderCompleted` | — |
| **Mercado Libre** | Llamada HTTP a `meliWebhook` | 1. Compra en MeLi → 2. `meliWebhook` → 3. `parseAndSaveMeliOrder` registra orden, entrega y comisiones | `mercadolibre` |
| **Amazon** | Cron `amazonSyncCron` (cada 15 min) | 1. Consulta pedidos `Unshipped` → 2. Crea la orden en Firestore | `amazon` |
| **Venta asistida / On Behalf** | Captura manual en `/admin/orders/create` | Ver [6.2.5](#s6-2-5) | según canal |

```mermaid
flowchart LR
  W["Storefront Web"] --> O[("orders")]
  M["Mercado Libre"] --> O
  A["Amazon"] --> O
  V["Venta asistida"] --> O
  O --> C["onOrderCompleted"]
  C --> K["Descuento de inventario"]
  C --> R["Solicitud de reseña"]
  O --> L["Guía / Etiqueta"]
  O --> F["Facturación CFDI"]
  O --> B["BigQuery"]
```

**Estados de una orden web**

```mermaid
stateDiagram-v2
  [*] --> pending_payment
  pending_payment --> paid: mpWebhook (pago aprobado)
  pending_payment --> cancelled: cancelOrder o cleanupAbandonedCheckouts
  paid --> refunded: refundOrder
```

<a id="s6-2-2"></a>

#### 6.2.2 Despacho logístico multicarrier y fulfillment

| Tipo de orden | Quién actúa | Acción en pantalla | Función(es) | Resultado |
| :--- | :--- | :--- | :--- | :--- |
| **Almacén local** (Web / On Behalf) | Personal de almacén en `/operations/orders` | **"Generar Guía"** | `skydropxCreateLabel` | Guía (Estafeta, Redpack, FedEx, DHL), descuento de saldo Skydropx, PDF y tracking adjuntos a la orden. El operador imprime y escanea el código al empacar |
| **Mercado Libre Colecta** | Personal de almacén | **"Imprimir Etiqueta MeLi"** | `meliGetShippingLabel` o `meliRenderZplPreview` | Rótulo térmico oficial de Mercado Envíos |
| **Mercado Libre Full** | Automático (surte el CD de MeLi) | — | `meliSyncFullInventory` (cron) | Existencias Full actualizadas |

<a id="s6-2-3"></a>

#### 6.2.3 Facturación electrónica SAT CFDI 4.0 y sincronización SAP ERP

| Modalidad | Disparador | Función(es) | Proceso |
| :--- | :--- | :--- | :--- |
| **Individual nominativa** | Solicitud del cliente (portal) o del operador (admin) | `generateInvoice` → `buildCfdi40Xml` → `stampCfdiXml` → `syncInvoiceToSap` | El cliente captura RFC, razón social, CP, régimen fiscal y uso de CFDI. Se presiona **"Timbrar Factura"**; se construye el XML (Anexo 20), se timbra con SW Sapien, se guardan XML y PDF en Cloud Storage y se actualiza la orden con el UUID. Si SAP está configurado, se empuja la póliza y el folio fiscal al Service Layer |
| **Por lotes** | Contabilidad selecciona varias órdenes con RFC | `generateBatchInvoices` | Timbrado masivo de facturas nominativas |
| **Global diaria** ("Público en General") | Automático, **23:30 h** | `scheduledNightlyInvoicing` | Toma las ventas pagadas del día sin factura individual y genera un único CFDI 4.0 global con RFC genérico `XAXX010101000` |
| **Cancelación ante el SAT** | Operador de contabilidad | `cancelInvoice` | Se elige el motivo oficial del SAT (ej. `02: Comprobante emitido con errores sin relación`) |

```mermaid
flowchart LR
  D["Datos fiscales"] --> X["buildCfdi40Xml"]
  X --> S["stampCfdiXml (SW Sapien)"]
  S --> ST[("Cloud Storage: XML y PDF")]
  S --> U["UUID en la orden"]
  U --> P["syncInvoiceToSap"]
```

<a id="s6-2-4"></a>

#### 6.2.4 Atención al cliente omnicanal (Unified Inbox y CRM)

| Etapa | Función(es) | Descripción |
| :--- | :--- | :--- |
| **1. Recepción centralizada** | `metaInboxWebhook` (WhatsApp/IG/FB), `telegramInboxWebhook`, `emailInboxWebhook`, `syncMeliToInbox` | Todos los mensajes llegan a `customer_conversations` |
| **2. Ruteo y asistente IA** | `inboxMessageRouter` → `agentOrchestrator` (Gemini Pro) | Fuera de horario o ante dudas frecuentes sobre llantas, EuroMind responde con datos de catálogo en tiempo real |
| **3. Atención humana** | `agentHandoff` | Si el cliente pide hablar con una persona, se pausa la IA y se notifica al personal |
| **4. Respuesta** | `sendInboxReply` | El operador responde desde `/admin/inbox`; la función detecta el canal de origen y envía por WhatsApp, Telegram, correo o Mercado Libre |

```mermaid
flowchart LR
  WA["WhatsApp / IG / FB"] --> C[("customer_conversations")]
  TG["Telegram"] --> C
  EM["Correo"] --> C
  ML["Mercado Libre"] --> C
  C --> R["inboxMessageRouter"]
  R -->|"Bot"| AI["agentOrchestrator"]
  R -->|"Humano"| H["/admin/inbox"]
  AI -->|"agentHandoff"| H
  H --> S["sendInboxReply"]
```

<a id="s6-2-5"></a>

#### 6.2.5 Venta asistida / pedidos "On Behalf" y mostrador

Para clientes que llaman por teléfono, escriben por WhatsApp o visitan el mostrador:

| Paso | Actor | Acción |
| :-: | :--- | :--- |
| 1 | Asesor | Entra a `/operations/orders` y usa el formulario de creación rápida |
| 2 | Sistema | Guarda la orden con `onBehalfMetadata` (ver tabla siguiente) |
| 3 | Asesor | Presiona **"Generar Liga de Pago"** → `createPaymentLink` |
| 4 | Sistema | Devuelve enlace corto de Mercado Pago o código QR |
| 5 | Cliente | Paga desde su teléfono |
| 6 | Sistema | `mpWebhook` actualiza la orden; el almacén procede a empacar |

**Metadatos `onBehalfMetadata`**

| Campo | Contenido |
| :--- | :--- |
| `enteredByName` | Vendedor que atendió |
| Canal de origen | WhatsApp, Teléfono o Mostrador |
| `sourceNote` | Notas del acuerdo de entrega |

<a id="s6-2-6"></a>

#### 6.2.6 Cancelaciones, devoluciones y reembolsos

| Caso | Disparador | Función | Efecto |
| :--- | :--- | :--- | :--- |
| **Falta de pago** (cotización asistida o apartado web sin liquidar en 24 h) | Automático o manual | `cleanupAbandonedCheckouts` / `cancelOrder` | Anula el pedido y libera inventario |
| **Reembolso** (orden pagada cancelada por el cliente) | Operador | `refundOrder` | Contacta la API de Mercado Pago, regresa el dinero a la tarjeta y marca la orden `refunded` |

<a id="s6-2-7"></a>

#### 6.2.7 Gestión de catálogo maestro, almacenes e inventarios

| Proceso | Ruta | Detalle |
| :--- | :--- | :--- |
| **Alta y edición de productos** | `/admin/products` | Medida (ej. `205/55R16`), marca, índice de carga/velocidad, costo base, precio sugerido y compatibilidades |
| **Almacenes físicos** | `/admin/warehouses` | Zonificación de racks, pasillos y estantes |
| **Kardex** | Automático | Cada entrada o salida genera un asiento en `inventory_ledger` y actualiza `inventory_balances` |

<a id="s6-2-8"></a>

#### 6.2.8 Motor de costos, simulación de precios y ETL masivo (OmniEuro)

| Paso | Actor | Acción | Función |
| :-: | :--- | :--- | :--- |
| 1 | Analista comercial | Sube la lista de precios de proveedores (Excel) a `/admin/pricing` | — |
| 2 | Sistema | El archivo se guarda en Cloud Storage (`etl-pricing-imports/`) | `processPricingUpload` |
| 3 | Sistema | Procesa renglones y calcula el margen mínimo considerando comisiones de MeLi y fletes | `processPricingUpload` |
| 4 | Director | Revisa la simulación y presiona **"Aplicar Precios"** | `commitPricingSimulation` |
| 5 | Sistema | Actualiza Firestore y empuja precios a Mercado Libre y Amazon simultáneamente | `commitPricingSimulation` |

---

<a id="s6-3"></a>

### 6.3 Mantenimiento preventivo y tareas periódicas

| Frecuencia | Tarea | Función / procedimiento |
| :--- | :--- | :--- |
| **Cada 10 min** | Polling de respaldo de órdenes MeLi | `meliSyncOrdersCron` (evita pérdida de pedidos si un webhook se retrasa) |
| **Cada 15 min** | Polling de órdenes Amazon SP-API | `amazonSyncCron` |
| **Cada hora** | Detección de carritos abandonados | `detectAbandonedCarts` |
| **Cada 4 horas** | Renovación de token Mercado Libre | `meliRefreshTokenScheduled` (automático; si falla, reautorizar en `/admin/settings/integrations`) |
| **Diario 00:05** | Cierre contable y analítico | `aggregateDailyStats` (genera `analytics_daily`) |
| **Diario 23:30** | Factura global diaria | `scheduledNightlyInvoicing` |
| **Semanal** | Depuración de historial de precios | `prunePriceHistory` |
| **Semanal** | Reporte ejecutivo con IA | `euromindWeeklyReport` (guarda en `euromind_reports`) |
| **Mensual** | Auditoría contable contra Excel MeLi | `meliXlsAudit` desde el panel de conciliación |

> El catálogo completo de tareas programadas (todas las funciones *scheduled*) está en la [sección 10.4](#s10-4).

---

<a id="s6-4"></a>

### 6.4 Monitoreo de salud, diagnóstico y manejo de incidentes

#### 6.4.1 Monitoreo de logs

| Vía | Comando / enlace |
| :--- | :--- |
| Consola GCP | <https://console.cloud.google.com/logs/query?project=tiendapraxis> |
| Terminal | `firebase functions:log` |

#### 6.4.2 Guía de incidentes

| Incidencia | Diagnóstico | Acción / función |
| :--- | :--- | :--- |
| **Una orden de Mercado Libre no aparece** | Buscar el número de orden de MeLi en el buscador de soporte del admin | `meliResyncOrder({ orderId: '...' })` |
| **Falla en timbrado de factura** | 1. Validar que el PAC no tenga degradación y que haya saldo de timbres. 2. Verificar que la razón social del receptor coincida exactamente con su Constancia de Situación Fiscal (CSF). 3. Verificar que el CP fiscal coincida | `testSwSapienConnection` |
| **Falla de conexión con SAP Business One** | Verificar que el Service Layer esté activo y que el certificado SSL de la IP del servidor SAP no haya vencido | `testSapConnection` |

[↑ Volver al índice](#indice)

---

<a id="s7"></a>

## 7. Guía de instalación, configuración y despliegue multi-ambiente

### 7.1 Requisitos previos

| Herramienta | Versión |
| :--- | :--- |
| Node.js | `20.x` o `22.x` |
| Angular CLI | `17.3.17` |
| Firebase Tools | `13.x` o superior (`npm i -g firebase-tools`) |

### 7.2 Pasos de despliegue

| Paso | Objetivo | Comandos |
| :-: | :--- | :--- |
| 1 | Clonar e instalar dependencias | `git clone <URL_REPOSITORIO>` · `cd importadora-euro` · `npm install` · `cd functions && npm install && cd ..` |
| 2 | Compilar frontends | `npm run build:admin` · `npm run build:store` |
| 3 | Compilar backend | `cd functions && npm run build && cd ..` |
| 4 | Desplegar | `firebase use tiendapraxis` → reglas e índices → funciones → hosting |

```bash
# 1. Clonar repositorio e instalar dependencias
git clone <URL_REPOSITORIO>
cd importadora-euro
npm install
cd functions && npm install && cd ..

# 2. Compilar aplicaciones frontend
npm run build:admin
npm run build:store

# 3. Compilar backend TypeScript
cd functions && npm run build && cd ..

# 4. Despliegue a Firebase
firebase use tiendapraxis
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only functions
firebase deploy --only hosting
```

[↑ Volver al índice](#indice)

---

<a id="s8"></a>

## 8. Protocolo de credenciales y accesos administrativos

| # | Regla | Descripción |
| :-: | :--- | :--- |
| 1 | **Cero secretos en cliente** | Ninguna llave secreta (Secret Key, Client Secret, passwords de API) reside en el bundle web ni en documentos Firestore de lectura pública |
| 2 | **Firebase Functions Config / Secret Manager** | Todas las credenciales se inyectan como variables de entorno seguras (`process.env.*` / `functions.config()`) |
| 3 | **Entrega a Sistemas** | Las llaves maestras de cuentas raíz deben transferirse al Administrador de Sistemas en bóveda cifrada (KeePass o 1Password) |

**Cuentas raíz cuyas llaves maestras se entregan a Sistemas**

| Cuenta | Cuenta | Cuenta |
| :--- | :--- | :--- |
| Firebase Console | Mercado Pago | Mercado Libre Dev Portal |
| Skydropx | SW Sapien PAC | SAP ERP |

[↑ Volver al índice](#indice)

---

<a id="s9"></a>

## 9. Documentación de integraciones externas

| # | Integración | Tipo / autenticación | Uso en la plataforma |
| :-: | :--- | :--- | :--- |
| 1 | **Mercado Libre API** | OAuth 2.0 · REST · Webhooks HTTP con firma de validación | Órdenes, envíos, inventario Full, tiempo real |
| 2 | **Amazon SP-API** | Selling Partner API | Descarga de órdenes y sincronización de inventario |
| 3 | **Mercado Pago** | SDK Checkout Pro · API de pagos transparentes | Cobro con tarjeta, OXXO y SPEI |
| 4 | **SW Sapien PAC** | Web Services REST | Timbrado CFDI 4.0, validación de CSD y cancelación ante el SAT |
| 5 | **SAP Business One / ERP** | Service Layer REST | Alta de facturas, clientes y lotes de producto |
| 6 | **Skydropx API** | REST | Cotización y guías (Estafeta, FedEx, Redpack, DHL) |
| 7 | **Meta Cloud API** (WhatsApp Business, Messenger, Instagram) | Webhooks verificados | Mensajes entrantes y respuestas |
| 8 | **Telegram Bot API** | Bot interactivo | Atención al cliente y pedidos |
| 9 | **SendGrid / Mailgun** (Inbound Email Parsing) | Webhooks | Ingesta de correos al buzón omnicanal |
| 10 | **Google Vertex AI / Gemini** | API de modelo fundacional | Asistente EuroMind e insights operativos |

[↑ Volver al índice](#indice)

---

<a id="s10"></a>

## 10. Anexo especial: matriz de omnicanalidad y catálogo de funciones de servidor

<a id="s10-1"></a>

### 10.1 Matriz de arquitectura omnicanal

| Capa | Canal / componente | Funciones clave |
| :--- | :--- | :--- |
| **Canales de venta** | Mercado Libre (Full y Colecta) | `meliSyncOrders`, `meliWebhook`, `meliSyncFullInventory` |
| | Amazon México (SP-API) | `amazonManualSync`, `amazonSyncCron` |
| | Tienda propia (Storefront Web) | `processPayment`, `mpWebhook`, `onCartAbandoned` |
| | Ventas asistidas / On Behalf | `createPaymentLink`, `cancelOrder`, `refundOrder` |
| **Atención y comunicación** | Recepción WhatsApp / IG / FB | `metaInboxWebhook` |
| | Recepción Telegram | `telegramInboxWebhook` |
| | Recepción correo electrónico | `emailInboxWebhook` |
| | Recepción mensajería MeLi | `syncMeliToInbox`, `backfillMeliToInbox` |
| | Ruteo inteligente y asistente IA | `inboxMessageRouter`, `agentOrchestrator`, `agentHandoff` |
| | Envío de respuestas unificadas | `sendInboxReply` |
| **Transversal a todos los canales** | Logística multicarrier | `skydropxGetRates`, `skydropxCreateLabel` |
| | Facturación fiscal CFDI 4.0 | `generateInvoice`, `generateGlobalInvoice`, `cancelInvoice` |
| | Conectividad ERP SAP | `sapProxy`, `testSapConnection` |
| | Matriz de precios centralizada | `processPricingUpload`, `commitPricingSimulation` |

<a id="s10-2"></a>

### 10.2 Resumen del catálogo

**Por tipo de trigger**

| Tipo | Funciones | % |
| :--- | :-: | :-: |
| 🟦 Callable | 70 | 60% |
| 🟦🌐 Callable + HTTP | 5 | 4% |
| 🟦⏰ Callable + Scheduled | 4 | 3% |
| ⏰ Scheduled | 18 | 15% |
| 🌐 HTTP | 12 | 10% |
| 🔥 Firestore | 6 | 5% |
| 🗄️ Storage | 1 | 1% |
| ⚙️ Interno | 1 | 1% |
| **Total** | **117** | 100% |

**Por módulo**

| Módulo | Callable | Scheduled | HTTP | Firestore | Storage/Otros | Total |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| 1. Agentes de Inteligencia Artificial (EuroMind AI) | 4 | 2 | · | 1 | · | **7** |
| 2. Analítica y Proyecciones Predictivas | 1 | 1 | · | · | · | **2** |
| 3. Inteligencia Competitiva de Mercado | 3 | 1 | · | · | · | **4** |
| 4. Estadísticas de SKU y Reposición MeLi Full | 1 | 1 | · | · | · | **2** |
| 5. Autenticación y Tokens de Mercado Libre | 1 | 1 | 1 | · | · | **3** |
| 6. Gestión y Sincronización de Órdenes MeLi | 5 | · | 1 | · | · | **5** |
| 7. Inventarios, Publicaciones y Precios MeLi | 5 | 3 | 1 | · | · | **7** |
| 8. Webhooks y Eventos en Tiempo Real MeLi | 2 | 1 | 4 | · | · | **6** |
| 9. Conciliación Financiera y Liquidaciones MeLi | 3 | 1 | · | · | · | **3** |
| 10. Inversión Publicitaria Mercado Ads | 2 | 1 | · | · | · | **2** |
| 11. Mensajería y Postventa MeLi | 2 | 1 | · | · | · | **2** |
| 12. Pasarela de Pagos (Mercado Pago) | 6 | · | 2 | · | · | **8** |
| 13. Logística Multicarrier (Skydropx) | 5 | · | · | · | · | **5** |
| 14. Gestión de Usuarios, Roles e Invitaciones | 6 | · | · | · | · | **6** |
| 15. Conectividad con Amazon México (SP-API) | 1 | 1 | 1 | · | · | **3** |
| 16. Automatizaciones de Carrito, Pedidos y Reseñas | · | 2 | · | 3 | · | **5** |
| 17. Tareas Programadas y Agregación Analítica | 5 | 4 | · | · | · | **9** |
| 18. Pauta Publicitaria y Métricas de Rendimiento | 2 | 1 | · | · | · | **3** |
| 19. SEO, Buscadores y Google Shopping | 1 | · | 2 | 1 | · | **4** |
| 20. Facturación Electrónica SAT CFDI 4.0 y SAP ERP | 11 | 1 | 2 | · | · | **12** |
| 21. Data Lake y Analítica en BigQuery | 2 | · | · | · | 1 | **3** |
| 22. Bandeja Omnicanal y Mensajería Universal | 2 | · | 3 | · | · | **5** |
| 23. Telemetría de Búsquedas Web | 2 | · | · | 1 | · | **3** |
| 24. Segmentación de Clientes y Cohortes | 6 | · | · | · | · | **6** |
| 25. Motor de Precios y ETL Masivo | 1 | · | · | · | 1 | **2** |

> Las funciones híbridas (*Callable + Scheduled* / *Callable + HTTP*) se cuentan en ambas columnas de la tabla por módulo, por lo que las sumas de columnas pueden exceder el total.

<a id="s10-3"></a>

### 10.3 Cómo leer el catálogo

| Columna | Significado |
| :--- | :--- |
| **#** | Número consecutivo de la función en `functions/src/index.ts` |
| **Función** | Nombre exportado |
| **Trigger** | Tipo de disparador: `Callable` (HTTPS OnCall), `Scheduled` (PubSub Cron), `HTTP` (endpoint/webhook), `Firestore`, `Storage` o `Interno` |
| **Detalle** | Frecuencia, ruta o condición del trigger |
| **Ámbito omnicanal** | Canal o dominio al que sirve |
| **Descripción** | Objetivo operacional |

<a id="s10-4"></a>

### 10.4 Catálogo de tareas programadas (Scheduled)

Total de funciones con ejecución programada: **22**.

| Frecuencia | # | Función | Ámbito | Propósito |
| :--- | :-: | :--- | :--- | :--- |
| Cada 10 min | 30 | `meliSyncOrdersCron` | Canal Mercado Libre — Resiliencia | Respaldo periódico que busca órdenes recientes por si algún webhook sufrió desconexión temporal. |
| Cada 15 min | 64 | `amazonSyncCron` | Canal Amazon México — Sincronización Automática | Tarea automática que consulta la Selling Partner API de Amazon para importar pedidos e igualar stock. |
| Cada 30 min | 67 | `processRecoveryQueue` | Atención Omnicanal — Envío de Recuperación | Envía mensajes de WhatsApp o correos automáticos con incentivos para cerrar carritos web abandonados. |
| Cada 4 h | 18 | `meliRefreshTokenScheduled` | Canal Mercado Libre — OAuth | Renueva de manera desatendida el token de acceso de Mercado Libre antes de su vencimiento para mantener la integración 100% activa. |
| Cada hora | 71 | `detectAbandonedCarts` | Canal Web — Carritos | Revisa periódicamente carritos y marca el estado de abandono. |
| Diario 00:05 | 74 | `aggregateDailyStats` | Cierre Contable Omnicanal | Cierre diario que consolida ventas en dinero, piezas y ticket promedio por cada canal de venta. |
| Diario 23:30 | 96 | `scheduledNightlyInvoicing` | Cierre Fiscal Omnicanal | Cierre fiscal nocturno desatendido que ensambla y timbra la factura global diaria de todas las ventas del día. |
| Diario | 8 | `snapshotProjections` | Control Central Omnicanal | Toma una fotografía diaria de la tasa de ventas (run-rate) y calcula la proyección de ingresos del mes combinando todos los canales. |
| Diario | 69 | `processReviewRequests` | Fidelización Omnicanal | Solicita reseñas a los clientes días después de que sus llantas fueron entregadas. |
| Diario | 80 | `syncPaidMediaSnapshots` | Atracción y Pauta — Meta Ads / Google Ads | Descarga costos por adquisición (CPA) y gasto publicitario de Meta Ads y Google Ads. |
| Nocturno | 15 | `scheduledMeliSkuStats` | Canal Mercado Libre — Inventario Full | Proceso nocturno que actualiza masivamente las recomendaciones de reabastecimiento hacia bodegas de Mercado Envíos Full. |
| Nocturno | 75 | `cleanupAbandonedCheckouts` | Mantenimiento de BD | Libera reservas de inventario de carritos web o ventas asistidas vencidas. |
| Semanal (domingo) | 6 | `euromindWeeklyReport` | Gestión Ejecutiva Omnicanal | Compila los resultados semanales de todos los canales (Web, MeLi, Amazon, Mostrador) y redacta automáticamente un informe ejecutivo integral. |
| Semanal | 29 | `prunePriceHistory` | Mantenimiento de BD | Depura historiales viejos de precios para optimizar el almacenamiento en Firestore. |
| Semanal | 76 | `meliEnrichInventoryVelocity` | Canal Mercado Libre — Rotación | Clasifica productos en alta, media y baja rotación según velocidad de venta. |
| Programada (frecuencia no especificada) | 4 | `analyzeMeliInsights` | Canal Mercado Libre — Analítica IA | Evalúa periódicamente con IA las métricas de Mercado Libre para detectar anomalías en cancelaciones, quejas o caídas de conversión en publicaciones específicas. |
| Programada (frecuencia no especificada) | 10 | `meliCompetitorScanCron` | Canal Mercado Libre — Monitoreo de Precios | Rastrea automáticamente precios de publicaciones de competidores directos en Mercado Libre para medidas de alta rotación. |
| Programada (frecuencia no especificada) | 28 | `meliPriceScan` | Canal Mercado Libre — Precios | Escanea los precios publicados y los contrasta contra las reglas de margen para alertar desvíos. |
| Programada (frecuencia no especificada) | 35 | `meliShipmentPoller` | Canal Mercado Libre — Rastreo | Consulta el estatus de entrega de pedidos en ruta con paqueterías de Mercado Envíos. |
| Programada (frecuencia no especificada) | 37 | `meliReconciliator` | Canal Mercado Libre — Conciliación Bancaria | Cruza comisiones, retenciones y fletes cobrados por Mercado Libre contra el total de cada orden. |
| Programada (frecuencia no especificada) | 40 | `meliSyncAdsSpend` | Canal Mercado Libre — Publicidad y Pauta | Descarga diariamente la inversión en Product Ads de Mercado Libre. |
| Programada (frecuencia no especificada) | 42 | `syncMeliToInbox` | Atención Omnicanal — Ingesta Mensajería MeLi | Descarga preguntas de compradores y mensajes postventa de Mercado Libre hacia la bandeja unificada. |

<a id="s10-5"></a>

### 10.5 Catálogo de funciones por módulo

<a id="mod-1"></a>

#### Módulo 1: Agentes de Inteligencia Artificial (EuroMind AI)

**Archivo(s):** `ai-agents.ts` · **Funciones:** 7 (#1–#7)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `inboxMessageRouter` | 🔥 Firestore | `customer_conversations/{convId}/messages/{msgId}` | Atención Omnicanal — Ruteo Inteligente | Intercepta en milisegundos todo mensaje entrante de clientes (WhatsApp, Telegram, correo o Mercado Libre), analiza el horario comercial y enruta la conversación hacia el bot de IA o hacia la cola de asesores humanos. |
| 2 | `agentOrchestrator` | 🟦 Callable | — | Atención Omnicanal — Asistente EuroMind | Cerebro conversacional de EuroMind con Gemini Pro. Recupera el contexto del cliente y la base de conocimiento (`ai_knowledge`) para generar respuestas certeras sobre medidas y existencias de llantas. |
| 3 | `agentHandoff` | 🟦 Callable | — | Atención Omnicanal — Derivación a Humanos | Permite transferir la conversación de la IA a un agente humano en el portal de atención, pausando la respuesta automatizada y notificando al personal. |
| 4 | `analyzeMeliInsights` | ⏰ Scheduled | — | Canal Mercado Libre — Analítica IA | Evalúa periódicamente con IA las métricas de Mercado Libre para detectar anomalías en cancelaciones, quejas o caídas de conversión en publicaciones específicas. |
| 5 | `testAnalyzeMeliInsights` | 🟦 Callable | pruebas | Canal Mercado Libre — Diagnóstico | Endpoint de prueba para que Sistemas valide los prompts de IA y la extracción de datos de Mercado Libre bajo demanda. |
| 6 | `euromindWeeklyReport` | ⏰ Scheduled | dominical | Gestión Ejecutiva Omnicanal | Compila los resultados semanales de todos los canales (Web, MeLi, Amazon, Mostrador) y redacta automáticamente un informe ejecutivo integral. |
| 7 | `askEuroMind` | 🟦 Callable | — | Gestión Ejecutiva Omnicanal | Chatbot ejecutivo interno que responde en lenguaje natural a directivos sobre ventas, utilidad, mejores marcas y existencias consolidadas. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-2"></a>

#### Módulo 2: Analítica y Proyecciones Predictivas

**Archivo(s):** `analytics.ts` · **Funciones:** 2 (#8–#9)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 8 | `snapshotProjections` | ⏰ Scheduled | diario | Control Central Omnicanal | Toma una fotografía diaria de la tasa de ventas (run-rate) y calcula la proyección de ingresos del mes combinando todos los canales. |
| 9 | `backfillDailyForecasts` | 🟦 Callable | — | Control Central Omnicanal | Recalcula de manera retroactiva los pronósticos de ventas y líneas base cuando se corrigen datos históricos. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-3"></a>

#### Módulo 3: Inteligencia Competitiva de Mercado

**Archivo(s):** `competitor-intelligence.ts` · **Funciones:** 4 (#10–#13)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 10 | `meliCompetitorScanCron` | ⏰ Scheduled | — | Canal Mercado Libre — Monitoreo de Precios | Rastrea automáticamente precios de publicaciones de competidores directos en Mercado Libre para medidas de alta rotación. |
| 11 | `meliCompetitorScanManual` | 🟦 Callable | — | Canal Mercado Libre — Monitoreo de Precios | Permite forzar un escaneo inmediato de precios de competidores para un SKU o medida de llanta específica. |
| 12 | `getCompetitorIntelligence` | 🟦 Callable | — | Canal Mercado Libre — Monitoreo de Precios | Retorna la información analítica de precios de la competencia para visualizar comparativas en el portal de administración. |
| 13 | `updateCompetitorConfig` | 🟦 Callable | — | Canal Mercado Libre — Configuración | Configura los vendedores competidores que deben ser monitoreados y los límites porcentuales de alerta. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-4"></a>

#### Módulo 4: Estadísticas de SKU y Reposición MeLi Full

**Archivo(s):** `meli-orders-sync.ts` · **Funciones:** 2 (#14–#15)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 14 | `computeMeliSkuStats` | 🟦 Callable | — | Canal Mercado Libre — Inventario Full | Calcula en tiempo real la velocidad de venta a 7, 30 y 90 días y días de cobertura para evitar quiebres de stock en bodegas Full. |
| 15 | `scheduledMeliSkuStats` | ⏰ Scheduled | nocturno | Canal Mercado Libre — Inventario Full | Proceso nocturno que actualiza masivamente las recomendaciones de reabastecimiento hacia bodegas de Mercado Envíos Full. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-5"></a>

#### Módulo 5: Autenticación y Tokens de Mercado Libre

**Archivo(s):** `meli-auth.ts` · **Funciones:** 3 (#16–#18)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 16 | `meliAuthUrl` | 🟦 Callable | — | Canal Mercado Libre — OAuth | Genera la URL con parámetros OAuth2 para conectar o reconectar la cuenta comercial de Mercado Libre. |
| 17 | `meliCallback` | 🌐 HTTP | Request/Response | Canal Mercado Libre — OAuth | Endpoint receptor de redirección OAuth de Mercado Libre; recibe el código de autorización y guarda de forma segura los tokens en Firestore. |
| 18 | `meliRefreshTokenScheduled` | ⏰ Scheduled | cada 4 horas | Canal Mercado Libre — OAuth | Renueva de manera desatendida el token de acceso de Mercado Libre antes de su vencimiento para mantener la integración 100% activa. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-6"></a>

#### Módulo 6: Gestión y Sincronización de Órdenes MeLi

**Archivo(s):** `meli-orders.ts` · **Funciones:** 5 (#19–#23)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 19 | `meliSyncOrders` | 🟦🌐 Callable + HTTP | invocable y HTTP | Canal Mercado Libre — Órdenes | Descarga pedidos recientes de Mercado Libre y los guarda unificados en la colección `orders` de Firestore. |
| 20 | `meliBackfillShippingCosts` | 🟦 Callable | — | Canal Mercado Libre — Costos de Envío | Rellena los costos y descuentos reales de envío cobrados por Mercado Envíos para el cálculo preciso del margen neto. |
| 21 | `meliAnalyzeHistoricalSync` | 🟦 Callable | — | Canal Mercado Libre — Auditoría | Compara pedidos registrados contra la API de Mercado Libre en periodos anteriores para detectar órdenes faltantes. |
| 22 | `meliSyncHistorical` | 🟦 Callable | — | Canal Mercado Libre — Órdenes | Descarga masiva por lotes de pedidos de meses pasados para poblar la base histórica. |
| 23 | `meliRenderZplPreview` | 🟦 Callable | — | Canal Mercado Libre — Empaque y Despacho | Convierte el código ZPL de etiquetas térmicas de Mercado Libre a imágenes y vistas previas en pantalla para el personal de almacén. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-7"></a>

#### Módulo 7: Inventarios, Publicaciones y Precios MeLi

**Archivo(s):** `meli-inventory.ts` · **Funciones:** 7 (#24–#30)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 24 | `testMeliApi` | 🟦🌐 Callable + HTTP | invocable y HTTP | Canal Mercado Libre — Salud de Conexión | Valida la conectividad con Mercado Libre y comprueba la validez del token y los permisos activos. |
| 25 | `meliGetShippingLabel` | 🟦 Callable | — | Canal Mercado Libre — Etiquetas de Envío | Descarga la guía oficial de envío en formato PDF o ZPL para su impresión física en almacén. |
| 26 | `meliSyncFullInventory` | 🟦 Callable | — | Canal Mercado Libre — Stock Full FBM | Sincroniza el inventario físico en las bodegas de Mercado Libre Full para reflejar las piezas disponibles en tiempo real. |
| 27 | `meliSyncListings` | 🟦 Callable | — | Canal Mercado Libre — Catálogo | Sincroniza publicaciones activas, títulos, fotos y precios desde Mercado Libre hacia Firestore. |
| 28 | `meliPriceScan` | 🟦⏰ Callable + Scheduled | invocable y programada | Canal Mercado Libre — Precios | Escanea los precios publicados y los contrasta contra las reglas de margen para alertar desvíos. |
| 29 | `prunePriceHistory` | ⏰ Scheduled | semanal | Mantenimiento de BD | Depura historiales viejos de precios para optimizar el almacenamiento en Firestore. |
| 30 | `meliSyncOrdersCron` | ⏰ Scheduled | cada 10 min | Canal Mercado Libre — Resiliencia | Respaldo periódico que busca órdenes recientes por si algún webhook sufrió desconexión temporal. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-8"></a>

#### Módulo 8: Webhooks y Eventos en Tiempo Real MeLi

**Archivo(s):** `meli-webhook.ts` · **Funciones:** 6 (#31–#36)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 31 | `meliWebhook` | 🌐 HTTP | Webhook público | Canal Mercado Libre — Ingesta en Tiempo Real | Endpoint público que recibe notificaciones de compras, cancelaciones, cambios de envío y reclamos de Mercado Libre. |
| 32 | `getMeliRawOrderDebug` | 🌐 HTTP | Diagnóstico | Canal Mercado Libre — Depuración | Vuelca la respuesta cruda en JSON de una orden de Mercado Libre para inspección técnica. |
| 33 | `meliCheckOrders` | 🌐 HTTP | Verificación | Canal Mercado Libre — Verificación | Chequeo del estado de procesamiento de órdenes encoladas. |
| 34 | `meliBackfillReadyToShip` | 🟦🌐 Callable + HTTP | invocable y HTTP | Canal Mercado Libre — Alistamiento | Actualiza órdenes pendientes de surtido al estado `ready_to_ship` cuando la guía ya fue emitida. |
| 35 | `meliShipmentPoller` | ⏰ Scheduled | — | Canal Mercado Libre — Rastreo | Consulta el estatus de entrega de pedidos en ruta con paqueterías de Mercado Envíos. |
| 36 | `meliResyncOrder` | 🟦 Callable | — | Canal Mercado Libre — Re-sincronización | Permite a un operador forzar la re-sincronización manual de un pedido individual desde el panel de control. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-9"></a>

#### Módulo 9: Conciliación Financiera y Liquidaciones MeLi

**Archivo(s):** `meli-reconciliator.ts` · **Funciones:** 3 (#37–#39)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 37 | `meliReconciliator` | 🟦⏰ Callable + Scheduled | invocable y programada | Canal Mercado Libre — Conciliación Bancaria | Cruza comisiones, retenciones y fletes cobrados por Mercado Libre contra el total de cada orden. |
| 38 | `meliForceResync` | 🟦 Callable | — | Canal Mercado Libre — Conciliación Bancaria | Re-ejecuta la conciliación contable profunda para un periodo específico de facturación. |
| 39 | `meliXlsAudit` | 🟦 Callable | — | Canal Mercado Libre — Conciliación Bancaria | Audita el archivo Excel de liquidaciones bancarias de Mercado Libre contra las órdenes de Firestore para identificar descuadres de centavos. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-10"></a>

#### Módulo 10: Inversión Publicitaria Mercado Ads

**Archivo(s):** `meli-ads.ts` · **Funciones:** 2 (#40–#41)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 40 | `meliSyncAdsSpend` | 🟦⏰ Callable + Scheduled | invocable y programada | Canal Mercado Libre — Publicidad y Pauta | Descarga diariamente la inversión en Product Ads de Mercado Libre. |
| 41 | `meliGetAdsSummary` | 🟦 Callable | — | Canal Mercado Libre — Publicidad y Pauta | Entrega métricas de ROAS y ACOS para los tableros de rendimiento comercial. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-11"></a>

#### Módulo 11: Mensajería y Postventa MeLi

**Archivo(s):** `meli-inbox-sync.ts` · **Funciones:** 2 (#42–#43)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 42 | `syncMeliToInbox` | 🟦⏰ Callable + Scheduled | invocable y programada | Atención Omnicanal — Ingesta Mensajería MeLi | Descarga preguntas de compradores y mensajes postventa de Mercado Libre hacia la bandeja unificada. |
| 43 | `backfillMeliToInbox` | 🟦 Callable | — | Atención Omnicanal — Ingesta Mensajería MeLi | Migra el histórico de mensajes de clientes de Mercado Libre al CRM unificado. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-12"></a>

#### Módulo 12: Pasarela de Pagos (Mercado Pago)

**Archivo(s):** `payments.ts` · **Funciones:** 8 (#44–#51)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 44 | `processPayment` | 🟦 Callable | — | Canal Web — Checkout Transparente | Procesa pagos con tarjeta en el checkout web utilizando tokens seguros de MercadoPago.js. |
| 45 | `createPaymentLink` | 🟦 Callable | — | Canal Venta Asistida "On Behalf" / Mostrador | Genera enlaces de cobro y códigos QR para pedidos creados *on behalf* vía WhatsApp o mostrador. |
| 46 | `cancelOrder` | 🟦 Callable | — | Venta Asistida "On Behalf" & Web — Liberación de Stock | Cancela una orden pendiente y libera el inventario retenido. |
| 47 | `refundOrder` | 🟦 Callable | — | Atención Omnicanal — Reembolsos | Ejecuta reembolsos parciales o totales ante la API de Mercado Pago y actualiza la orden. |
| 48 | `mpWebhook` | 🌐 HTTP | Webhook público | Canal Web & Venta Asistida — Confirmación de Pagos | Recibe notificaciones IPN de Mercado Pago sobre pagos aprobados o rechazados. |
| 49 | `mpAuthUrl` | 🟦 Callable | — | Pasarela de Pago — Configuración | Genera URL OAuth para conectar cuentas comerciales de Mercado Pago. |
| 50 | `mpCallback` | 🌐 HTTP | — | Pasarela de Pago — Configuración | Captura las credenciales autorizadas de Mercado Pago. |
| 51 | `mpDiag` | 🟦 Callable | — | Pasarela de Pago — Diagnóstico | Comprueba el estado de la conexión y llaves con Mercado Pago. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-13"></a>

#### Módulo 13: Logística Multicarrier (Skydropx)

**Archivo(s):** `skydropx.ts` · **Funciones:** 5 (#52–#56)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 52 | `skydropxTestConnection` | 🟦 Callable | — | Logística Transversal | Valida la conectividad y saldo con la API de Skydropx. |
| 53 | `skydropxGetRates` | 🟦 Callable | — | Canal Web & Venta Asistida — Cotizador de Envíos | Cotiza tarifas en tiempo real entre Estafeta, FedEx, Redpack y DHL para llantas según C.P. de origen y destino. |
| 54 | `skydropxRawTest` | 🟦 Callable | debug | Logística Transversal — Depuración | Prueba cruda de peticiones para depuración logística. |
| 55 | `skydropxCreateLabel` | 🟦 Callable | — | Canal Web & Venta Asistida — Emisión de Guías | Emite la guía de paquetería oficial, genera el número de rastreo y guarda el PDF para su impresión. |
| 56 | `skydropxGetTracking` | 🟦 Callable | — | Canal Web & Venta Asistida — Rastreo | Consulta en tiempo real las etapas de entrega del paquete en camino con la paquetería. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-14"></a>

#### Módulo 14: Gestión de Usuarios, Roles e Invitaciones

**Archivo(s):** `user-claims.ts` · **Funciones:** 6 (#57–#62)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 57 | `syncUserClaims` | 🟦 Callable | — | Seguridad y Roles | Sincroniza roles de usuario en el JWT de Firebase Auth (`customClaims`) para validación inmediata de permisos. |
| 58 | `backfillUserClaims` | 🟦 Callable | — | Seguridad y Roles | Asignación masiva de Custom Claims para todos los empleados. |
| 59 | `claimUserInvitation` | 🟦 Callable | — | Onboarding de Personal | Valida el token de invitación para el registro de nuevos operadores. |
| 60 | `createWhatsAppInviteToken` | 🟦 Callable | — | Canal WhatsApp — Activación de Clientes y Staff | Crea tokens seguros de un solo uso para invitar colaboradores o clientes B2B por WhatsApp. |
| 61 | `validateActivationToken` | 🟦 Callable | — | Activación de Cuentas | Verifica la validez y expiración de un token de activación. |
| 62 | `activateUserWithToken` | 🟦 Callable | — | Activación de Cuentas | Concluye el alta del usuario tras verificar su token. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-15"></a>

#### Módulo 15: Conectividad con Amazon México (SP-API)

**Archivo(s):** `amazon.ts` · **Funciones:** 3 (#63–#65)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 63 | `amazonManualSync` | 🟦 Callable | — | Canal Amazon México — Sincronización Inmediata | Sincroniza bajo demanda las ventas y pedidos de Amazon México. |
| 64 | `amazonSyncCron` | ⏰ Scheduled | cada 15 min | Canal Amazon México — Sincronización Automática | Tarea automática que consulta la Selling Partner API de Amazon para importar pedidos e igualar stock. |
| 65 | `amazonOAuthCallback` | 🌐 HTTP | — | Canal Amazon México — OAuth | Callback de redirección para la autorización de Amazon Developer Central. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-16"></a>

#### Módulo 16: Automatizaciones de Carrito, Pedidos y Reseñas

**Archivo(s):** `cart-hooks.ts` · **Funciones:** 5 (#66–#70)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 66 | `onCartAbandoned` | 🔥 Firestore | `carts/{cartId} / guestCarts/{sessionId}` | Canal Web — Recuperación de Venta | Detecta carritos inactivos en la web por más de 60 minutos y los encola para recuperación. |
| 67 | `processRecoveryQueue` | ⏰ Scheduled | cada 30 min | Atención Omnicanal — Envío de Recuperación | Envía mensajes de WhatsApp o correos automáticos con incentivos para cerrar carritos web abandonados. |
| 68 | `onOrderCompleted` | 🔥 Firestore | `orders/{orderId}` | Núcleo Transaccional Omnicanal | Se detona al pagarse una orden de cualquier canal; descuenta existencias definitivas y programa solicitudes de reseña. |
| 69 | `processReviewRequests` | ⏰ Scheduled | diario | Fidelización Omnicanal | Solicita reseñas a los clientes días después de que sus llantas fueron entregadas. |
| 70 | `onReferralOrderCompleted` | 🔥 Firestore | `orders/{orderId}` | Canal Web & Embajadores | Acredita puntos y comisiones cuando se concreta una venta mediante código de embajador. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-17"></a>

#### Módulo 17: Tareas Programadas y Agregación Analítica

**Archivo(s):** `analytics-cron.ts` · **Funciones:** 9 (#71–#79)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 71 | `detectAbandonedCarts` | ⏰ Scheduled | cada hora | Canal Web — Carritos | Revisa periódicamente carritos y marca el estado de abandono. |
| 72 | `detectAbandonedCartsHttp` | 🟦 Callable | — | Canal Web — Carritos | Ejecuta la detección de carritos abandonados bajo demanda. |
| 73 | `backfillMonthlyStats` | 🟦 Callable | — | Reportería Omnicanal | Agrega ventas mensuales pasadas en la colección `monthly_stats`. |
| 74 | `aggregateDailyStats` | ⏰ Scheduled | a las 00:05 horas | Cierre Contable Omnicanal | Cierre diario que consolida ventas en dinero, piezas y ticket promedio por cada canal de venta. |
| 75 | `cleanupAbandonedCheckouts` | ⏰ Scheduled | nocturno | Mantenimiento de BD | Libera reservas de inventario de carritos web o ventas asistidas vencidas. |
| 76 | `meliEnrichInventoryVelocity` | ⏰ Scheduled | semanal | Canal Mercado Libre — Rotación | Clasifica productos en alta, media y baja rotación según velocidad de venta. |
| 77 | `meliEnrichInventoryVelocityCallable` | 🟦 Callable | — | Canal Mercado Libre — Rotación | Disparo manual para calcular velocidad de inventario. |
| 78 | `backfillAnalytics` | 🟦 Callable | — | Reportería Omnicanal | Reconstruye datos agregados para reportes históricos. |
| 79 | `meliPriceScanDiag` | 🟦 Callable | — | Canal Mercado Libre — Diagnóstico | Diagnóstico del monitor de precios y catálogo. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-18"></a>

#### Módulo 18: Pauta Publicitaria y Métricas de Rendimiento

**Archivo(s):** `paid-media.ts` · **Funciones:** 3 (#80–#82)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 80 | `syncPaidMediaSnapshots` | ⏰ Scheduled | diario | Atracción y Pauta — Meta Ads / Google Ads | Descarga costos por adquisición (CPA) y gasto publicitario de Meta Ads y Google Ads. |
| 81 | `triggerPaidMediaSync` | 🟦 Callable | — | Atracción y Pauta — Meta Ads / Google Ads | Sincronización manual de datos de pauta digital. |
| 82 | `getPaidMediaInsights` | 🟦 Callable | — | Atracción y Pauta — Rentabilidad | Calcula el MER global (Marketing Efficiency Ratio) y rentabilidad combinada. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-19"></a>

#### Módulo 19: SEO, Buscadores y Google Shopping

**Archivo(s):** `seo.ts` · **Funciones:** 4 (#83–#86)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 83 | `sitemapXml` | 🌐 HTTP | sitemap.xml | Canal Web — Posicionamiento Orgánico | Genera en tiempo real el sitemap XML dinámico para indexación en Google. |
| 84 | `googleShoppingFeed` | 🌐 HTTP | google-shopping-feed.xml | Canal Web — Google Merchant Center | Genera el feed de productos XML/RSS requerido por Google Merchant Center. |
| 85 | `notifyIndexNow` | 🟦 Callable | — | Canal Web — Indexación Instantánea | Avisa a Bing/IndexNow de cambios inmediatos en precios y productos. |
| 86 | `onProductWriteIndexNow` | 🔥 Firestore | `products/{productId}` | Canal Web — Indexación Instantánea | Notifica a motores de búsqueda al modificarse cualquier producto del catálogo web. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-20"></a>

#### Módulo 20: Facturación Electrónica SAT CFDI 4.0 y SAP ERP

**Archivo(s):** `invoice.ts`, `invoice-cron.ts`, `sap.ts`, `cfdi-pipeline-test.ts` · **Funciones:** 12 (#87–#98)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 87 | `generateInvoice` | 🟦 Callable | — | Facturación Transversal — Venta Individual | Timbra con SW Sapien el CFDI 4.0 individual para cualquier orden (Web, MeLi, Amazon, Asistida) y genera su XML y PDF oficial. |
| 88 | `generateBatchInvoices` | 🟦 Callable | — | Facturación Transversal — Lotes | Timbra por lotes múltiples facturas de clientes con RFC nominativo seleccionadas por contabilidad. |
| 89 | `generateGlobalInvoice` | 🟦 Callable | — | Facturación Transversal — Factura Global Diaria | Emite la Factura Global Diaria a "Público en General" consolidando ventas no facturadas de todos los canales. |
| 90 | `cancelInvoice` | 🟦 Callable | — | Facturación Transversal — Cancelación SAT | Tramita la cancelación fiscal oficial de un CFDI ante el SAT especificando el motivo reglamentario. |
| 91 | `testMeliBilling` | 🟦 Callable | — | Canal Mercado Libre — Validación Fiscal | Valida la estructura y régimen fiscal de los datos provistos por compradores en Mercado Libre. |
| 92 | `testSwSapienConnection` | 🟦 Callable | — | PAC SW Sapien — Conexión | Comprueba el estado de servicio y saldo de timbres con el PAC SW Sapien. |
| 93 | `testSwSapienStamp` | 🟦 Callable | pruebas | PAC SW Sapien — Pruebas | Prueba de timbrado en ambiente de pruebas (sandbox) para verificar la validez de los certificados CSD. |
| 94 | `testSapConnection` | 🟦 Callable | — | ERP SAP Business One — Conectividad | Valida la conexión y token JWT con el Service Layer de SAP Business One. |
| 95 | `searchFirestoreSapConfig` | 🟦 Callable | — | ERP SAP Business One — Configuración | Consulta la configuración activa de conexión con el ERP SAP. |
| 96 | `scheduledNightlyInvoicing` | ⏰ Scheduled | a las 23:30 horas | Cierre Fiscal Omnicanal | Cierre fiscal nocturno desatendido que ensambla y timbra la factura global diaria de todas las ventas del día. |
| 97 | `sapProxy` | 🟦🌐 Callable + HTTP | invocable y HTTP | ERP SAP Business One — Proxy de Datos | Enrutador seguro que comunica al portal web con la red interna de SAP sin exponer credenciales. |
| 98 | `cfdiPipelineTest` | 🟦🌐 Callable + HTTP | invocable y HTTP | Facturación Transversal — Pipeline Test | Suite de prueba que valida la generación de XML, firmado CSD, timbrado y renderizado de PDF en staging. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-21"></a>

#### Módulo 21: Data Lake y Analítica en BigQuery

**Archivo(s):** `bq-analytics.ts` · **Funciones:** 3 (#99–#101)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 99 | `queryMetrics` | 🟦 Callable | — | Data Warehouse Omnicanal | Ejecuta consultas SQL de alto rendimiento en BigQuery para desglosar ventas y márgenes históricos por canal. |
| 100 | `backfillOrdersToBigQuery` | 🟦 Callable | — | Data Warehouse Omnicanal | Vuelca el catálogo histórico de órdenes de Firestore hacia las tablas analíticas de BigQuery. |
| 101 | `appendOrdersToBQForDate` | ⚙️ Interno | exportación interna | Data Warehouse Omnicanal | Inserta las órdenes cerradas del día directamente en las particiones de fecha de BigQuery. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-22"></a>

#### Módulo 22: Bandeja Omnicanal y Mensajería Universal

**Archivo(s):** `inbox.ts` · **Funciones:** 5 (#102–#106)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 102 | `metaInboxWebhook` | 🌐 HTTP | Webhook público | Atención Omnicanal — Ingesta WhatsApp / IG / FB | Receptor de mensajes de clientes provenientes de **WhatsApp Cloud API**, **Instagram Direct** y **Facebook Messenger**. |
| 103 | `telegramInboxWebhook` | 🌐 HTTP | Webhook público | Atención Omnicanal — Ingesta Telegram | Receptor de mensajes entrantes del Bot oficial de soporte y ventas en **Telegram**. |
| 104 | `emailInboxWebhook` | 🌐 HTTP | Webhook SendGrid / Mailgun | Atención Omnicanal — Ingesta Correo Electrónico | Procesa correos electrónicos entrantes enviados a los buzones de soporte y ventas, abriendo un ticket interactivo en el CRM. |
| 105 | `applyInboxChannelConfig` | 🟦 Callable | — | Atención Omnicanal — Configuración de Canales | Modifica llaves de API, saludos y configuraciones de enrutamiento por canal. |
| 106 | `sendInboxReply` | 🟦 Callable | — | Atención Omnicanal — Despacho de Respuestas Unificado | **Despachador unificado**. El operador escribe una sola respuesta en el panel y la función la despacha a través de la API del canal nativo donde escribió el cliente (WhatsApp, Telegram, Mercado Libre o correo). |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-23"></a>

#### Módulo 23: Telemetría de Búsquedas Web

**Archivo(s):** `search-analytics.ts` · **Funciones:** 3 (#107–#109)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 107 | `onSearchEventCreated` | 🔥 Firestore | `search_events/{eventId}` | Canal Web — Intención de Compra | Registra medidas de llantas y términos buscados en la tienda web para detectar intención de compra. |
| 108 | `backfillSearchEventsToBigQuery` | 🟦 Callable | — | Canal Web — Intención de Compra | Exporta eventos de búsqueda a BigQuery para minería de datos. |
| 109 | `querySearchAnalytics` | 🟦 Callable | — | Canal Web — Demanda Insatisfecha | Retorna la lista de términos más buscados y medidas solicitadas que tuvieron cero resultados de inventario. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-24"></a>

#### Módulo 24: Segmentación de Clientes y Cohortes

**Archivo(s):** `customer-analytics.ts` · **Funciones:** 6 (#110–#115)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 110 | `queryCustomerInsights` | 🟦 Callable | — | CRM Omnicanal — Modelo RFM | Calcula Recencia, Frecuencia y Valor Monetario (RFM) consolidando compras de Web, MeLi, Amazon y Mostrador. |
| 111 | `queryCohortAnalysis` | 🟦 Callable | — | CRM Omnicanal — Retención | Genera matrices de retención mes a mes para medir la lealtad y ciclo de recompra de clientes. |
| 112 | `queryCustomerMetrics` | 🟦 Callable | — | CRM Omnicanal — KPIs | Provee indicadores globales de recompra, clientes nuevos vs recurrentes y LTV. |
| 113 | `queryCustomerSegmentation` | 🟦 Callable | — | CRM Omnicanal — Segmentación | Segmenta la cartera en clientes VIP, Recurrentes, En Riesgo y Perdidos. |
| 114 | `queryPeriodData` | 🟦 Callable | — | CRM Omnicanal — Comparativa | Compara el comportamiento de la clientela entre dos ventanas temporales. |
| 115 | `queryGrowthMetrics` | 🟦 Callable | — | CRM Omnicanal — Crecimiento | Mide la tasa de adquisición de compradores y expansión de la base de clientes. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="mod-25"></a>

#### Módulo 25: Motor de Precios y ETL Masivo

**Archivo(s):** `pricing.ts` · **Funciones:** 2 (#116–#117)

| # | Función | Trigger | Detalle | Ámbito omnicanal | Descripción |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 116 | `processPricingUpload` | 🗄️ Storage | escucha `etl-pricing-imports/` | Precios Omnicanal — ETL Masivo | Se detona al subir una lista de costos de proveedores en Excel a Cloud Storage; calcula el suelo de margen mínimo por canal considerando comisiones de MeLi y fletes. |
| 117 | `commitPricingSimulation` | 🟦 Callable | requiere `SUPER_ADMIN` | Precios Omnicanal — Publicación Masiva | Aplica masivamente una simulación de precios aprobada, actualizando Firestore y empujando los nuevos precios a las APIs de Mercado Libre, Amazon y la tienda web simultáneamente. |

[↑ Índice del anexo](#s10) · [↑ Índice general](#indice)

---

<a id="s10-6"></a>

### 10.6 Índice alfabético de funciones

| Función | # | Módulo | Trigger |
| :--- | :-: | :-: | :--- |
| `activateUserWithToken` | 62 | [14](#mod-14) | 🟦 Callable |
| `agentHandoff` | 3 | [1](#mod-1) | 🟦 Callable |
| `agentOrchestrator` | 2 | [1](#mod-1) | 🟦 Callable |
| `aggregateDailyStats` | 74 | [17](#mod-17) | ⏰ Scheduled |
| `amazonManualSync` | 63 | [15](#mod-15) | 🟦 Callable |
| `amazonOAuthCallback` | 65 | [15](#mod-15) | 🌐 HTTP |
| `amazonSyncCron` | 64 | [15](#mod-15) | ⏰ Scheduled |
| `analyzeMeliInsights` | 4 | [1](#mod-1) | ⏰ Scheduled |
| `appendOrdersToBQForDate` | 101 | [21](#mod-21) | ⚙️ Interno |
| `applyInboxChannelConfig` | 105 | [22](#mod-22) | 🟦 Callable |
| `askEuroMind` | 7 | [1](#mod-1) | 🟦 Callable |
| `backfillAnalytics` | 78 | [17](#mod-17) | 🟦 Callable |
| `backfillDailyForecasts` | 9 | [2](#mod-2) | 🟦 Callable |
| `backfillMeliToInbox` | 43 | [11](#mod-11) | 🟦 Callable |
| `backfillMonthlyStats` | 73 | [17](#mod-17) | 🟦 Callable |
| `backfillOrdersToBigQuery` | 100 | [21](#mod-21) | 🟦 Callable |
| `backfillSearchEventsToBigQuery` | 108 | [23](#mod-23) | 🟦 Callable |
| `backfillUserClaims` | 58 | [14](#mod-14) | 🟦 Callable |
| `cancelInvoice` | 90 | [20](#mod-20) | 🟦 Callable |
| `cancelOrder` | 46 | [12](#mod-12) | 🟦 Callable |
| `cfdiPipelineTest` | 98 | [20](#mod-20) | 🟦🌐 Callable + HTTP |
| `claimUserInvitation` | 59 | [14](#mod-14) | 🟦 Callable |
| `cleanupAbandonedCheckouts` | 75 | [17](#mod-17) | ⏰ Scheduled |
| `commitPricingSimulation` | 117 | [25](#mod-25) | 🟦 Callable |
| `computeMeliSkuStats` | 14 | [4](#mod-4) | 🟦 Callable |
| `createPaymentLink` | 45 | [12](#mod-12) | 🟦 Callable |
| `createWhatsAppInviteToken` | 60 | [14](#mod-14) | 🟦 Callable |
| `detectAbandonedCarts` | 71 | [17](#mod-17) | ⏰ Scheduled |
| `detectAbandonedCartsHttp` | 72 | [17](#mod-17) | 🟦 Callable |
| `emailInboxWebhook` | 104 | [22](#mod-22) | 🌐 HTTP |
| `euromindWeeklyReport` | 6 | [1](#mod-1) | ⏰ Scheduled |
| `generateBatchInvoices` | 88 | [20](#mod-20) | 🟦 Callable |
| `generateGlobalInvoice` | 89 | [20](#mod-20) | 🟦 Callable |
| `generateInvoice` | 87 | [20](#mod-20) | 🟦 Callable |
| `getCompetitorIntelligence` | 12 | [3](#mod-3) | 🟦 Callable |
| `getMeliRawOrderDebug` | 32 | [8](#mod-8) | 🌐 HTTP |
| `getPaidMediaInsights` | 82 | [18](#mod-18) | 🟦 Callable |
| `googleShoppingFeed` | 84 | [19](#mod-19) | 🌐 HTTP |
| `inboxMessageRouter` | 1 | [1](#mod-1) | 🔥 Firestore |
| `meliAnalyzeHistoricalSync` | 21 | [6](#mod-6) | 🟦 Callable |
| `meliAuthUrl` | 16 | [5](#mod-5) | 🟦 Callable |
| `meliBackfillReadyToShip` | 34 | [8](#mod-8) | 🟦🌐 Callable + HTTP |
| `meliBackfillShippingCosts` | 20 | [6](#mod-6) | 🟦 Callable |
| `meliCallback` | 17 | [5](#mod-5) | 🌐 HTTP |
| `meliCheckOrders` | 33 | [8](#mod-8) | 🌐 HTTP |
| `meliCompetitorScanCron` | 10 | [3](#mod-3) | ⏰ Scheduled |
| `meliCompetitorScanManual` | 11 | [3](#mod-3) | 🟦 Callable |
| `meliEnrichInventoryVelocity` | 76 | [17](#mod-17) | ⏰ Scheduled |
| `meliEnrichInventoryVelocityCallable` | 77 | [17](#mod-17) | 🟦 Callable |
| `meliForceResync` | 38 | [9](#mod-9) | 🟦 Callable |
| `meliGetAdsSummary` | 41 | [10](#mod-10) | 🟦 Callable |
| `meliGetShippingLabel` | 25 | [7](#mod-7) | 🟦 Callable |
| `meliPriceScan` | 28 | [7](#mod-7) | 🟦⏰ Callable + Scheduled |
| `meliPriceScanDiag` | 79 | [17](#mod-17) | 🟦 Callable |
| `meliReconciliator` | 37 | [9](#mod-9) | 🟦⏰ Callable + Scheduled |
| `meliRefreshTokenScheduled` | 18 | [5](#mod-5) | ⏰ Scheduled |
| `meliRenderZplPreview` | 23 | [6](#mod-6) | 🟦 Callable |
| `meliResyncOrder` | 36 | [8](#mod-8) | 🟦 Callable |
| `meliShipmentPoller` | 35 | [8](#mod-8) | ⏰ Scheduled |
| `meliSyncAdsSpend` | 40 | [10](#mod-10) | 🟦⏰ Callable + Scheduled |
| `meliSyncFullInventory` | 26 | [7](#mod-7) | 🟦 Callable |
| `meliSyncHistorical` | 22 | [6](#mod-6) | 🟦 Callable |
| `meliSyncListings` | 27 | [7](#mod-7) | 🟦 Callable |
| `meliSyncOrders` | 19 | [6](#mod-6) | 🟦🌐 Callable + HTTP |
| `meliSyncOrdersCron` | 30 | [7](#mod-7) | ⏰ Scheduled |
| `meliWebhook` | 31 | [8](#mod-8) | 🌐 HTTP |
| `meliXlsAudit` | 39 | [9](#mod-9) | 🟦 Callable |
| `metaInboxWebhook` | 102 | [22](#mod-22) | 🌐 HTTP |
| `mpAuthUrl` | 49 | [12](#mod-12) | 🟦 Callable |
| `mpCallback` | 50 | [12](#mod-12) | 🌐 HTTP |
| `mpDiag` | 51 | [12](#mod-12) | 🟦 Callable |
| `mpWebhook` | 48 | [12](#mod-12) | 🌐 HTTP |
| `notifyIndexNow` | 85 | [19](#mod-19) | 🟦 Callable |
| `onCartAbandoned` | 66 | [16](#mod-16) | 🔥 Firestore |
| `onOrderCompleted` | 68 | [16](#mod-16) | 🔥 Firestore |
| `onProductWriteIndexNow` | 86 | [19](#mod-19) | 🔥 Firestore |
| `onReferralOrderCompleted` | 70 | [16](#mod-16) | 🔥 Firestore |
| `onSearchEventCreated` | 107 | [23](#mod-23) | 🔥 Firestore |
| `processPayment` | 44 | [12](#mod-12) | 🟦 Callable |
| `processPricingUpload` | 116 | [25](#mod-25) | 🗄️ Storage |
| `processRecoveryQueue` | 67 | [16](#mod-16) | ⏰ Scheduled |
| `processReviewRequests` | 69 | [16](#mod-16) | ⏰ Scheduled |
| `prunePriceHistory` | 29 | [7](#mod-7) | ⏰ Scheduled |
| `queryCohortAnalysis` | 111 | [24](#mod-24) | 🟦 Callable |
| `queryCustomerInsights` | 110 | [24](#mod-24) | 🟦 Callable |
| `queryCustomerMetrics` | 112 | [24](#mod-24) | 🟦 Callable |
| `queryCustomerSegmentation` | 113 | [24](#mod-24) | 🟦 Callable |
| `queryGrowthMetrics` | 115 | [24](#mod-24) | 🟦 Callable |
| `queryMetrics` | 99 | [21](#mod-21) | 🟦 Callable |
| `queryPeriodData` | 114 | [24](#mod-24) | 🟦 Callable |
| `querySearchAnalytics` | 109 | [23](#mod-23) | 🟦 Callable |
| `refundOrder` | 47 | [12](#mod-12) | 🟦 Callable |
| `sapProxy` | 97 | [20](#mod-20) | 🟦🌐 Callable + HTTP |
| `scheduledMeliSkuStats` | 15 | [4](#mod-4) | ⏰ Scheduled |
| `scheduledNightlyInvoicing` | 96 | [20](#mod-20) | ⏰ Scheduled |
| `searchFirestoreSapConfig` | 95 | [20](#mod-20) | 🟦 Callable |
| `sendInboxReply` | 106 | [22](#mod-22) | 🟦 Callable |
| `sitemapXml` | 83 | [19](#mod-19) | 🌐 HTTP |
| `skydropxCreateLabel` | 55 | [13](#mod-13) | 🟦 Callable |
| `skydropxGetRates` | 53 | [13](#mod-13) | 🟦 Callable |
| `skydropxGetTracking` | 56 | [13](#mod-13) | 🟦 Callable |
| `skydropxRawTest` | 54 | [13](#mod-13) | 🟦 Callable |
| `skydropxTestConnection` | 52 | [13](#mod-13) | 🟦 Callable |
| `snapshotProjections` | 8 | [2](#mod-2) | ⏰ Scheduled |
| `syncMeliToInbox` | 42 | [11](#mod-11) | 🟦⏰ Callable + Scheduled |
| `syncPaidMediaSnapshots` | 80 | [18](#mod-18) | ⏰ Scheduled |
| `syncUserClaims` | 57 | [14](#mod-14) | 🟦 Callable |
| `telegramInboxWebhook` | 103 | [22](#mod-22) | 🌐 HTTP |
| `testAnalyzeMeliInsights` | 5 | [1](#mod-1) | 🟦 Callable |
| `testMeliApi` | 24 | [7](#mod-7) | 🟦🌐 Callable + HTTP |
| `testMeliBilling` | 91 | [20](#mod-20) | 🟦 Callable |
| `testSapConnection` | 94 | [20](#mod-20) | 🟦 Callable |
| `testSwSapienConnection` | 92 | [20](#mod-20) | 🟦 Callable |
| `testSwSapienStamp` | 93 | [20](#mod-20) | 🟦 Callable |
| `triggerPaidMediaSync` | 81 | [18](#mod-18) | 🟦 Callable |
| `updateCompetitorConfig` | 13 | [3](#mod-3) | 🟦 Callable |
| `validateActivationToken` | 61 | [14](#mod-14) | 🟦 Callable |

[↑ Volver al índice](#indice)

---

<a id="s11"></a>

## 11. Observaciones de la revisión

Al reformatear el documento se detectaron los siguientes puntos del original. **El contenido no se alteró**, salvo lo indicado en la columna "Tratamiento".

| # | Observación | Tratamiento en esta versión |
| :-: | :--- | :--- |
| 1 | El título y el texto hablaban de **108** funciones, pero el catálogo enumera **117** (numeración 1–117) | Se usa el conteo real (117). Conviene confirmar contra `index.ts` |
| 2 | El módulo 21 citaba `bq-analytics.ts, inbox.ts`, pero sus 3 funciones son de BigQuery; `inbox.ts` corresponde al módulo 22 | Se dejó solo `bq-analytics.ts` |
| 3 | `cfdi-pipeline-test.ts` (módulo 20) no aparece en el árbol de `functions/src/` de la sección 1 | Se conserva en el módulo 20; validar si el archivo existe |
| 4 | Los requisitos indican Node.js `20.x` o `22.x`, mientras que el backend declara Node.js **22** | Se conservan ambos textos |
| 5 | Se menciona tanto "SAP ERP" como "SAP Business One" | Se respetó cada mención original |
| 6 | Varias funciones se describen como "Callable / Scheduled" o "Callable / HTTPS" sin precisar frecuencia | Se marcan como híbridas y sin frecuencia especificada |

---

## Conclusiones y validación para el área de Sistemas

Este documento conforma la memoria técnica completa de la solución desarrollada para **Importadora Euro / TiendaPraxis**. Cada componente fue diseñado para operar con alta disponibilidad, resiliencia ante fallos externos y total desacoplamiento, de modo que Sistemas y Soporte tengan soberanía y control sobre la infraestructura.

| Validación | Nombre | Firma | Fecha |
| :--- | :--- | :--- | :--- |
| Sistemas | | | |
| Infraestructura | | | |
| Operaciones | | | |
| Dirección General | | | |
