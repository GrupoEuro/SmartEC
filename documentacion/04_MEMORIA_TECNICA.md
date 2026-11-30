# MEMORIA TÉCNICA Y MANUAL DE OPERACIÓN DEL SISTEMA
## Plataforma Integral de Comercio Electrónico y Administración Omnicanal
### **Importadora Euro / TiendaPraxis**
**Versión:** 1.0.0 — Producción  
**Fecha:** Septiembre 2026  
**Destinatario:** Área de Sistemas, Infraestructura, Operaciones y Dirección General  

---

## ÍNDICE GENERAL

1. **Punto 1: Código Fuente, Estructura del Monorepo y Dependencias**
2. **Punto 2: Accesos Administrativos y Matriz de Roles para Sistemas**
3. **Punto 3: Links, URLs de Acceso a Ambientes y Herramientas**
4. **Punto 4: Especificaciones Técnicas, Arquitectura y Tecnologías**
5. **Punto 5: Documentación de Base de Datos (Cloud Firestore & BigQuery)**
6. **Punto 6: Manual Técnico y de Administración del Sistema (Detallado)**
   - 6.1 Configuración Inicial y Parámetros de Entorno
   - 6.2 Flujos Operativos del Sistema
     - 6.2.1 Ciclo de Vida y Gestión de Pedidos Unificados
     - 6.2.2 Despacho Logístico Multicarrier y Fulfillment
     - 6.2.3 Facturación Electrónica SAT CFDI 4.0 y Sincronización SAP ERP
     - 6.2.4 Operación de Atención al Cliente Omnicanal (Unified Inbox & CRM)
     - 6.2.5 Venta Asistida / Pedidos "On Behalf" y Mostrador
     - 6.2.6 Cancelaciones, Devoluciones y Reembolsos
     - 6.2.7 Gestión de Catálogo Maestro, Almacenes e Inventarios
     - 6.2.8 Motor de Costos, Simulación de Precios y ETL Masivo
   - 6.3 Mantenimiento Preventivo y Tareas Periódicas
   - 6.4 Monitoreo de Salud, Diagnóstico y Manejo de Incidentes
7. **Punto 7: Guía de Instalación, Configuración y Despliegue Multi-Ambiente**
8. **Punto 8: Protocolo de Credenciales y Seguridad de Accesos**
9. **Punto 9: Documentación de Integraciones Externas, APIs y Webhooks**
10. **ANEXO ESPECIAL: Matriz de Omnicanalidad y Catálogo Exhaustivo de Funciones de Servidor (108 Funciones)**
    - 10.1 Matriz de Arquitectura Omnicanal
    - 10.2 Catálogo Enumerado de Todas y Cada una de las 108 Funciones de Servidor

---

## 1. CÓDIGO FUENTE, ESTRUCTURA DEL MONOREPO Y DEPENDENCIAS

El proyecto está construido bajo una arquitectura de **Monorepo Angular 17 + Firebase Functions** estructurado en proyectos y librerías desacopladas.

### 1.1 Estructura del Repositorio
```text
importadora-euro/
├── .firebaserc                     # Configuración de proyectos y targets de Firebase
├── firebase.json                   # Hosting rewrites, headers, CSP, funciones y reglas
├── firestore.rules                 # Reglas de seguridad declarativas de Firestore
├── firestore.indexes.json          # Índices compuestos de base de datos
├── storage.rules                   # Reglas de control de acceso a Cloud Storage
├── angular.json                    # Workspace monorepo Angular CLI
├── package.json                    # Dependencias globales del monorepo
├── functions/                      # Backend Serverless (Firebase Cloud Functions)
│   ├── package.json                # Dependencias específicas de Node.js en backend
│   ├── tsconfig.json               # Configuración de compilador TypeScript backend
│   └── src/                        # Código fuente modular en TypeScript
│       ├── index.ts                # Entrypoint y re-exportación de funciones
│       ├── shared.ts               # Instancias Singleton (Firestore Admin, BigQuery)
│       ├── ai-agents.ts            # Agentes de IA EuroMind
│       ├── analytics.ts            # Proyecciones y modelos analíticos
│       ├── analytics-cron.ts       # Tareas programadas de agregación diaria/mensual
│       ├── competitor-intelligence.ts # Scraping y análisis de precios de competidores
│       ├── meli-auth.ts            # OAuth2 y refresco de tokens Mercado Libre
│       ├── meli-orders.ts          # Sincronización y auditoría de órdenes MeLi
│       ├── meli-orders-sync.ts     # Cálculo de KPIs de SKU y reposición
│       ├── meli-inventory.ts       # Sincronización de catálogo y MeLi Full
│       ├── meli-webhook.ts         # Recepción de webhooks en tiempo real MeLi
│       ├── meli-reconciliator.ts   # Conciliación financiera y liquidaciones MeLi
│       ├── meli-ads.ts             # Seguimiento de inversión publicitaria Mercado Ads
│       ├── meli-inbox-sync.ts      # Mensajería y postventa de Mercado Libre
│       ├── payments.ts             # Mercado Pago (Checkout transparente, links, webhooks)
│       ├── skydropx.ts             # Cotización multicarrier, guías y rastreo Skydropx
│       ├── user-claims.ts          # Gestión de Custom Claims y tokens de activación
│       ├── amazon.ts               # Integración con Amazon Selling Partner API (SP-API)
│       ├── cart-hooks.ts           # Carritos abandonados y solicitudes de reseñas
│       ├── paid-media.ts           # Métricas agregadas de pauta (Meta Ads / Google Ads)
│       ├── seo.ts                  # Sitemap XML dinámico, Google Shopping Feed, IndexNow
│       ├── invoice.ts              # Facturación electrónica CFDI 4.0 con SW Sapien PAC
│       ├── invoice-cron.ts         # Timbrado automático nocturno de factura global
│       ├── sap.ts                  # Proxy y conexión con SAP ERP Service Layer
│       ├── bq-analytics.ts         # Exportación y consultas a Google BigQuery
│       ├── inbox.ts                # Webhooks omnicanal (WhatsApp, Telegram, Email)
│       ├── search-analytics.ts     # Analítica de búsquedas y términos sin resultados
│       ├── customer-analytics.ts   # Segmentación RFM y cohortes de clientes
│       ├── pricing.ts              # ETL de simulación y actualización de precios masivos
│       └── sw-sapien-client.ts     # Cliente HTTP del PAC SW Sapien
└── projects/
    ├── storefront/                 # Aplicación pública de venta (E-Commerce)
    ├── internal-app/               # Aplicación interna (Admin, Operaciones, Command Center)
    ├── core/                       # Librería Angular compartida (Modelos, Servicios Base)
    └── ui-kit/                     # Sistema de diseño, componentes UI y directivas
```

### 1.2 Dependencias Principales y Versiones
- **Frontend / Monorepo:**
  - Angular: `17.3.0` (Core, Common, Router, Forms, CDK, Material)
  - Firebase Web SDK: `10.14.1` / AngularFire: `17.1.0`
  - Visualización y Tablas: `ag-grid-angular: ^31.3.4`, `chart.js: ^4.5.1`, `ng2-charts: ^8.0.0`
  - Generación de Documentos y PDF: `jspdf: ^3.0.4`, `jspdf-autotable: ^5.0.2`, `ngx-extended-pdf-viewer: ^25.6.4`
  - Internacionalización: `@ngx-translate/core: ^15.0.0`
  - Estilos y Utilidades: `tailwindcss: ^3.4.10`, `crypto-js: ^4.2.0`, `dompurify: ^3.3.1`
- **Backend / Cloud Functions:**
  - Entorno de ejecución: **Node.js 22**
  - Firebase Admin SDK: `11.8.0` / Firebase Functions: `4.9.0`
  - Google Cloud BigQuery: `@google-cloud/bigquery: ^8.1.1`
  - Inteligencia Artificial: `@google/generative-ai: ^0.24.1`, `@google-cloud/vertexai: ^1.12.0`
  - Pasarelas y SDKs: `mercadopago: ^2.0.1`, `node-fetch: ^2.7.0`, `adm-zip: ^0.6.0`

---

## 2. ACCESOS ADMINISTRATIVOS Y MATRIZ DE ROLES (SISTEMAS)

La plataforma utiliza un modelo de seguridad por capas basado en **Firebase Authentication**, **Custom Claims** criptográficos en el JWT y reglas de validación en tiempo de ejecución en **Firestore Security Rules**.

### 2.1 Jerarquía de Roles
| Rol | Ámbito | Capacidades Principales |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Sistemas / Dirección | Acceso irrestricto, configuración de integraciones, borrado de registros, cambio de roles, simulación de costos y acceso a BigQuery. |
| `ADMIN` | Gerencia General | Gestión de catálogo de productos, promociones, reglas de precios, gestión de personal, aprobación de descuentos especiales. |
| `MANAGER` | Jefes de Operaciones | Aprobación de solicitudes de compra, gestión de almacenes, auditoría de devoluciones y reportes de SLA. |
| `STAFF` / `OPERATIONS` | Operadores / Empaque | Gestión del tablero de órdenes, preparación de envíos, impresión de etiquetas térmicas ZPL/PDF, escaneo de inventario. |
| `MARKETING` | Crecimiento / Pauta | Banners, campañas, posts de blog, análisis de carritos abandonados, cupones de descuento y pauta publicitaria. |
| `CUSTOMER` | Clientes Tienda | Acceso a cuenta propia, historial de pedidos, generación de facturas de compras propias, seguimiento de envíos. |

---

## 3. LINKS, URLS Y AMBIENTES OPERATIVOS

| Componente | Ambiente | URL de Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| **Storefront (Tienda Pública)** | Producción | `https://tiendapraxis.web.app` | Catálogo de llantas, carrito, checkout transparente y portal de clientes. |
| **Internal App (Admin Portal)** | Producción | `https://app-importadora-euro.web.app` | Command Center, inventarios, facturación, atención al cliente omnicanal y configuración. |
| **Backend API (Functions)** | Producción | `https://us-central1-tiendapraxis.cloudfunctions.net` | Host de endpoints HTTP, webhooks y callables. |
| **Consola Firebase** | Infraestructura | `https://console.firebase.google.com/project/tiendapraxis` | Monitoreo de BD, funciones, storage y reglas de seguridad. |
| **Google Cloud Console** | Infraestructura | `https://console.cloud.google.com/home/dashboard?project=tiendapraxis` | BigQuery, Vertex AI, APIs y gestión de IAM. |
| **Feed Google Shopping** | Feed Automatizado | `https://tiendapraxis.web.app/google-shopping-feed.xml` | Integración XML para Merchant Center. |
| **Sitemap Dinámico** | Indexación SEO | `https://tiendapraxis.web.app/sitemap.xml` | Mapeo dinámico de productos para motores de búsqueda. |

---

## 4. ESPECIFICACIONES TÉCNICAS Y ARQUITECTURA

- **Arquitectura:** Serverless Event-Driven (orientada a eventos).
- **Frontend:** Single Page Application (SPA) con Angular 17 standalone components y Angular Signals.
- **Backend:** Microservicios Serverless en Firebase Cloud Functions sobre Google Cloud Run / Cloud Functions v1/v2 en Node.js 22.
- **Base de Datos Operativa:** Cloud Firestore (NoSQL transaccional de baja latencia con sincronización en tiempo real vía WebSockets).
- **Data Warehouse:** Google BigQuery para almacenamiento histórico y analítica de alto volumen.
- **Almacenamiento de Archivos:** Google Cloud Storage con CDN global para fotografías, PDFs, facturas XML y respaldos.

---

## 5. DOCUMENTACIÓN DE BASE DE DATOS (FIRESTORE & BIGQUERY)

### 5.1 Colecciones Principales en Firestore
1. `products`: Catálogo maestro de llantas, rines y paquetes (medidas, carga, velocidad, costo base, márgenes y fotos).
2. `orders`: Registro maestro unificado de pedidos provenientes de Storefront, Mercado Libre, Amazon y ventas asistidas ("on behalf").
3. `inventory_balances` / `inventory_ledger`: Kardex de inventario por almacén físico, bodega central y bodegas remotas Full.
4. `meli_listings` / `meli_fbm_inventory`: Mapeo directo de IDs de publicación en Mercado Libre y stock en bodegas Full.
5. `customer_conversations` & subcolección `messages`: Bandeja de entrada omnicanal unificada (WhatsApp, Telegram, Correo, Mercado Libre, Web).
6. `config/integrations`: Parámetros públicos de conexión (IDs de clientes, llaves públicas de tracking y pasarelas).
7. `invoices`: Registro de timbrados fiscales CFDI 4.0 (UUID fiscal, URLs de XML y PDF timbrado, RFC receptor).
8. `analytics_daily` & `analytics_monthly`: Documentos preagregados para reportería instantánea sin barridos masivos de BD.

### 5.2 Estructura en Google BigQuery
- **Dataset:** `euro_analytics` (Ubicación: `us-central1`)
- **Tablas:**
  - `orders`: Exportación particionada por fecha de venta para análisis de GMV, utilidad bruta, costos de flete y comisiones de marketplace.
  - `search_events`: Registro de telemetría de búsquedas para detección de demanda insatisfecha.

---

## 6. MANUAL TÉCNICO Y DE ADMINISTRACIÓN DEL SISTEMA (AMPLIADO)

Este apartado detalla los procedimientos técnicos, operacionales y de soporte necesarios para el correcto mantenimiento, actualización y resolución de incidencias en la plataforma.

### 6.1 Configuración Inicial y Parámetros de Entorno

1. **Variables de Entorno en Cloud Functions:**  
   Las credenciales de servicios externos no se versionan en el repositorio. Deben configurarse en Firebase Secrets o en `functions.config()`:
   - `MERCADOLIBRE_APP_ID`, `MERCADOLIBRE_SECRET_KEY`: Credenciales de la app en Mercado Libre Developers.
   - `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_PUBLIC_KEY`: Credenciales de pasarela para pagos web y links de cobro.
   - `SW_SAPIEN_USER`, `SW_SAPIEN_PASSWORD`: Credenciales para el PAC de timbrado CFDI 4.0.
   - `SAP_SERVICE_LAYER_URL`, `SAP_COMPANY_DB`, `SAP_USERNAME`, `SAP_PASSWORD`: Parámetros de conexión al ERP.
   - `SKYDROPX_API_KEY`: Llave de integración para cotización y generación de guías.
   - `META_WA_TOKEN`, `META_PHONE_NUMBER_ID`, `META_VERIFY_TOKEN`: Parámetros de WhatsApp Cloud API.
   - `GEMINI_API_KEY`: Llave de acceso a Google Generative AI / Vertex AI para EuroMind.

2. **Parámetros Públicos en Firestore (`config/integrations`):**  
   Documento de lectura pública que contiene únicamente IDs y llaves públicas necesarias para el navegador:
   - `mercadopagoPublicKey`: Llave pública utilizada por MercadoPago.js para tokenizar tarjetas.
   - `googleAnalyticsId`: ID de medición de Google Analytics 4.
   - `metaPixelId`: Identificador del píxel de Meta para eventos de conversión.

---

### 6.2 Flujos Operativos del Sistema

#### 6.2.1 Ciclo de Vida y Gestión de Pedidos Unificados
Cada orden entra al sistema en la colección central `orders`, sin importar el canal de venta:
1. **Origen Storefront Web:**  
   - El cliente añade llantas al carrito y avanza al checkout.
   - La orden se crea con estado `pending_payment`.
   - Se ejecuta `processPayment` en el backend; al ser aprobado, el webhook `mpWebhook` actualiza la orden a `paid`, aparta inventario y detona `onOrderCompleted`.
2. **Origen Mercado Libre:**  
   - La compra en Mercado Libre dispara una llamada HTTP al endpoint `meliWebhook`.
   - El webhook invoca `parseAndSaveMeliOrder`, registrando la orden con su `sourceChannel: 'mercadolibre'`, detalles de entrega y costos de comisión.
3. **Origen Amazon:**  
   - El cron `amazonSyncCron` consulta pedidos `Unshipped` cada 15 min y crea la orden en Firestore con `sourceChannel: 'amazon'`.
4. **Origen Venta Asistida / "On Behalf":**  
   - Registrada manualmente por personal comercial desde `/admin/orders/create` (véase 6.2.5).

#### 6.2.2 Despacho Logístico Multicarrier y Fulfillment
1. **Órdenes de Almacén Local (Web / On Behalf):**  
   - El personal de almacén visualiza la orden en `/operations/orders`.
   - Presiona **"Generar Guía"**: el backend ejecuta `skydropxCreateLabel`, emite la guía (Estafeta, Redpack, FedEx, DHL), descuenta saldo de la cuenta Skydropx y adjunta el PDF de la guía y el tracking a la orden.
   - El operador imprime la etiqueta y escanea el código de barras al empacar.
2. **Órdenes de Mercado Libre Colecta:**  
   - El personal entra a la orden y presiona **"Imprimir Etiqueta MeLi"**.
   - El backend llama a `meliGetShippingLabel` o `meliRenderZplPreview`, descargando el rótulo térmico oficial de Mercado Envíos.
3. **Órdenes de Mercado Libre Full:**  
   - Se surten automáticamente desde el centro de distribución de Mercado Libre. El cron `meliSyncFullInventory` actualiza las existencias disponibles.

#### 6.2.3 Facturación Electrónica SAT CFDI 4.0 y Sincronización SAP ERP
1. **Factura Individual Nominativa (A petición del cliente):**  
   - El cliente ingresa sus datos fiscales (RFC, Razón Social, CP, Régimen Fiscal, Uso de CFDI) en el portal de clientes o el operador lo hace desde el admin.
   - Se presiona **"Timbrar Factura"**, lo que invoca la función `generateInvoice`.
   - El sistema construye el XML bajo el estándar Anexo 20 CFDI 4.0 con `buildCfdi40Xml`, lo envía a timbrar con SW Sapien PAC mediante `stampCfdiXml`, guarda el XML y PDF en Cloud Storage y actualiza la orden con el UUID fiscal.
   - Si SAP ERP está configurado, `syncInvoiceToSap` empuja la póliza de venta y el folio fiscal hacia SAP Service Layer.
2. **Facturación por Lotes:**  
   - El departamento de contabilidad selecciona múltiples órdenes con RFC y ejecuta `generateBatchInvoices`.
3. **Factura Global Diaria ("Público en General"):**  
   - Cada noche a las 23:30 horas, la función programada `scheduledNightlyInvoicing` se ejecuta de manera desatendida.
   - Identifica todas las ventas pagadas del día que no solicitaron factura individual.
   - Genera un único CFDI 4.0 global con RFC genérico nacional `XAXX010101000`, timbra con el PAC y archiva el comprobante.
4. **Cancelación de Facturas ante el SAT:**  
   - Para cancelar un CFDI timbrado, se ejecuta `cancelInvoice` seleccionando el motivo oficial del SAT (ej. `02: Comprobante emitido con errores sin relación`).

#### 6.2.4 Operación de Atención al Cliente Omnicanal (Unified Inbox & CRM)
1. **Recepción Centralizada:**  
   - Los mensajes de WhatsApp (`metaInboxWebhook`), Telegram (`telegramInboxWebhook`), Email (`emailInboxWebhook`) y Mercado Libre (`syncMeliToInbox`) llegan a la colección `customer_conversations`.
2. **Ruteo y Asistente IA EuroMind:**  
   - El trigger `inboxMessageRouter` analiza el mensaje. Si está fuera de horario de oficina o coincide con dudas frecuentes sobre llantas, invoca a `agentOrchestrator` (Gemini Pro), quien responde citando datos de catálogo en tiempo real.
3. **Atención Humana y Despacho:**  
   - Si el cliente solicita hablar con una persona, se activa `agentHandoff`.
   - El operador abre la conversación en `/admin/inbox`, redacta su respuesta y presiona Enviar.
   - La función `sendInboxReply` detecta el canal de origen y envía la respuesta por la API nativa de WhatsApp, Telegram, correo o Mercado Libre.

#### 6.2.5 Venta Asistida / Pedidos "On Behalf" y Mostrador
Cuando un cliente llama por teléfono, escribe por WhatsApp o visita el mostrador:
1. El asesor entra a `/operations/orders` y utiliza el formulario de creación rápida de pedidos asistidos.
2. El sistema guarda la orden con metadatos especiales (`onBehalfMetadata`):
   - Nombre del vendedor que atendió (`enteredByName`).
   - Canal de origen (WhatsApp, Teléfono, Mostrador).
   - Notas de acuerdo de entrega (`sourceNote`).
3. El vendedor presiona **"Generar Liga de Pago"**, detonando `createPaymentLink`.
4. El sistema devuelve un enlace corto de Mercado Pago o un código QR en pantalla.
5. El cliente paga en su propio teléfono; tan pronto se aprueba la transacción, `mpWebhook` actualiza la orden y el almacén procede a empacar.

#### 6.2.6 Cancelaciones, Devoluciones y Reembolsos
1. **Cancelación por falta de pago:** Si una cotización asistida o apartado web no se liquida en 24 horas, `cleanupAbandonedCheckouts` o el operador vía `cancelOrder` anula el pedido y libera el inventario.
2. **Reembolso:** Para órdenes pagadas donde el cliente canceló, se ejecuta `refundOrder`. Esta función contacta la API de Mercado Pago, regresa el dinero a la tarjeta del comprador y marca la orden como `refunded`.

#### 6.2.7 Gestión de Catálogo Maestro, Almacenes e Inventarios
1. **Alta y Edición de Productos:** Se realiza en `/admin/products`. Cada producto define medida (ej. `205/55R16`), marca, índice de carga/velocidad, costo base, precio sugerido y compatibilidades.
2. **Almacenes Físicos:** Administrados en `/admin/warehouses`. Permite zonificar racks, pasillos y estantes.
3. **Kardex:** Cada entrada o salida de llantas genera un asiento en `inventory_ledger` y actualiza el saldo consolidado en `inventory_balances`.

#### 6.2.8 Motor de Costos, Simulación de Precios y ETL Masivo (OmniEuro)
1. El analista comercial sube la lista de precios de proveedores en Excel a `/admin/pricing`.
2. El archivo se deposita en Cloud Storage (`etl-pricing-imports/`), disparando `processPricingUpload`.
3. El sistema procesa los renglones, calcula el margen mínimo permitido considerando comisiones de Mercado Libre y fletes.
4. El director revisa la simulación en pantalla y presiona **"Aplicar Precios"**, detonando `commitPricingSimulation`.
5. La función actualiza Firestore y empuja los nuevos precios a las publicaciones de Mercado Libre y Amazon de manera simultánea.

---

### 6.3 Mantenimiento Preventivo y Tareas Periódicas

| Frecuencia | Tarea de Mantenimiento | Función / Procedimiento |
| :--- | :--- | :--- |
| **Cada 4 horas** | Renovación de Token Mercado Libre | `meliRefreshTokenScheduled` (Automático). En caso de fallo, reautorizar en `/admin/settings/integrations`. |
| **Cada 10 minutos** | Polling de respaldo de órdenes MeLi | `meliSyncOrdersCron` (Evita pérdida de pedidos si un webhook se retrasó). |
| **Cada 15 minutos** | Polling de órdenes Amazon SP-API | `amazonSyncCron` (Descarga pedidos confirmados de Amazon). |
| **Cada hora** | Detección de carritos abandonados | `detectAbandonedCarts` (Etiqueta carritos sin actividad). |
| **Diario (00:05)** | Cierre contable y analítico diario | `aggregateDailyStats` (Genera foto en `analytics_daily`). |
| **Diario (23:30)** | Timbrado de Factura Global Diaria | `scheduledNightlyInvoicing` (Timbra ventas a público general con SW Sapien). |
| **Semanal** | Depuración de historial de precios | `prunePriceHistory` (Elimina logs viejos para ahorrar almacenamiento). |
| **Semanal** | Reporte Ejecutivo Inteligente | `euromindWeeklyReport` (Genera balance semanal con IA en `euromind_reports`). |
| **Mensual** | Auditoría contable contra Excel MeLi | Ejecutar `meliXlsAudit` en el panel de conciliación contable. |

---

### 6.4 Monitoreo de Salud, Diagnóstico y Manejo de Incidentes

1. **Monitoreo en Vivo de Logs:**
   - Consola GCP: `https://console.cloud.google.com/logs/query?project=tiendapraxis`
   - Vía terminal: `firebase functions:log`
2. **Incidencia: Una orden de Mercado Libre no aparece en el sistema:**
   - Ir al buscador de soporte en el admin e ingresar el número de orden de Mercado Libre.
   - Ejecutar la función de re-sincronización forzada: `meliResyncOrder({ orderId: '...' })`.
3. **Incidencia: Falla en timbrado de factura:**
   - Ejecutar `testSwSapienConnection` desde el módulo de soporte para validar que el PAC no tenga degradación de servicio y que haya saldo de timbres.
   - Revisar que el RFC receptor cuente con Razón Social exacta según su Constancia de Situación Fiscal (CSF) y que el Código Postal fiscal coincida.
4. **Incidencia: Falla de conexión con SAP Business One:**
   - Ejecutar `testSapConnection` para verificar que el Service Layer esté activo y que el certificado SSL de la IP del servidor SAP no haya vencido.

---

## 7. INSTALACIÓN Y DESPLIEGUE MULTI-AMBIENTE

### Requisitos Previos
- Node.js versión `20.x` o `22.x`
- Angular CLI versión `17.3.17`
- Firebase Tools versión `13.x` o superior (`npm i -g firebase-tools`)

### Pasos de Despliegue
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

---

## 8. PROTOCOLO DE CREDENCIALES Y ACCESOS ADMINISTRATIVOS

1. **Regla de Cero Secretos en Cliente:** Ninguna llave secreta (Secret Key, Client Secret, Passwords de API) reside en el bundle web ni en documentos Firestore de lectura pública.
2. **Firebase Functions Config / Secret Manager:** Todas las credenciales se inyectan como variables de entorno seguras de Cloud Functions (`process.env.*` / `functions.config()`).
3. **Entrega a Sistemas:** Las llaves maestras de cuentas raíz (Firebase Console, Mercado Pago, Mercado Libre Dev Portal, Skydropx, SW Sapien PAC y SAP ERP) deben ser transferidas al buzón del Administrador de Sistemas en bóveda cifrada (KeePass o 1Password).

---

## 9. DOCUMENTACIÓN DE INTEGRACIONES EXTERNAS

1. **Mercado Libre API:** OAuth 2.0 con endpoints REST para órdenes, envíos, inventario Full y Webhooks HTTP en tiempo real con firma de validación.
2. **Amazon SP-API:** Selling Partner API para descarga de órdenes y sincronización de inventario.
3. **Mercado Pago:** SDK Checkout Pro y API de pagos transparentes para cobro seguro con tarjeta, OXXO y transferencias SPEI.
4. **SW Sapien PAC:** Web Services REST para timbrado de facturas CFDI 4.0, validación de certificados de sello digital (CSD) y cancelación oficial ante el SAT.
5. **SAP Business One / ERP:** Comunicación mediante Service Layer REST para alta de facturas, clientes y lotes de producto.
6. **Skydropx API:** Integración de cotización logística y emisión de guías de paqueterías (Estafeta, FedEx, Redpack, DHL).
7. **Meta Cloud API (WhatsApp Business, Messenger, Instagram):** Recepción de mensajes entrantes y envío de respuestas vía Webhooks verificados.
8. **Telegram Bot API:** Bot interactivo para atención al cliente y pedidos.
9. **SendGrid / Mailgun (Inbound Email Parsing):** Webhooks de ingesta de correos electrónicos de clientes hacia el buzón omnicanal.
10. **Google Cloud Vertex AI / Gemini:** Modelo fundacional para el asistente EuroMind y análisis de insights operativos.

---

## 10. ANEXO ESPECIAL: MATRIZ DE OMNICANALIDAD Y CATÁLOGO EXHAUSTIVO DE FUNCIONES DE SERVIDOR (108 FUNCIONES)

### 10.1 MATRIZ DE ARQUITECTURA OMNICANAL

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                             ECOSISTEMA OMNICANAL UNIFICADO                                  │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  CANALES DE VENTA / COMERCIO                                                                │
│  ├─ Mercado Libre (Full & Colecta) ──► meliSyncOrders, meliWebhook, meliSyncFullInventory   │
│  ├─ Amazon México (SP-API) ──────────► amazonManualSync, amazonSyncCron                     │
│  ├─ Tienda Propia (Storefront Web) ──► processPayment, mpWebhook, onCartAbandoned           │
│  └─ Ventas Asistidas / "On Behalf" ──► createPaymentLink, cancelOrder, refundOrder          │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  ATENCIÓN Y COMUNICACIÓN OMNICANAL (UNIFIED INBOX & CRM)                                    │
│  ├─ Recepción WhatsApp / IG / FB ────► metaInboxWebhook                                     │
│  ├─ Recepción Telegram ──────────────► telegramInboxWebhook                                 │
│  ├─ Recepción Correos Electrónicos ──► emailInboxWebhook                                    │
│  ├─ Recepción Mensajería MeLi ───────► syncMeliToInbox, backfillMeliToInbox                 │
│  ├─ Ruteo Inteligente & Asistente IA ─► inboxMessageRouter, agentOrchestrator, agentHandoff │
│  └─ Envío de Respuestas Unificadas ──► sendInboxReply                                       │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  DESPACHO, FACTURACIÓN Y ERP TRANSVERSAL A TODOS LOS CANALES                                │
│  ├─ Logística Multicarrier ──────────► skydropxGetRates, skydropxCreateLabel                │
│  ├─ Facturación Fiscal CFDI 4.0 ─────► generateInvoice, generateGlobalInvoice, cancelInvoice│
│  ├─ Conectividad ERP SAP ────────────► sapProxy, testSapConnection                          │
│  └─ Matriz de Precios Centralizada ──► processPricingUpload, commitPricingSimulation        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### 10.2 CATÁLOGO ENUMERADO DE TODAS Y CADA UNA DE LAS 108 FUNCIONES DE SERVIDOR

A continuación se enlistan de forma exhaustiva, una por una, las **108 funciones** exportadas en el backend serverless (`functions/src/index.ts`), organizadas por módulo funcional y detallando su trigger, ámbito omnicanal y objetivo operacional.

---

#### MÓDULO 1: Agentes de Inteligencia Artificial (EuroMind AI) — `ai-agents.ts`

1. **`inboxMessageRouter`**  
   - **Trigger:** *Firestore Trigger* (`customer_conversations/{convId}/messages/{msgId}`)  
   - **Ámbito Omnicanal:** `[Atención Omnicanal — Ruteo Inteligente]`  
   - **Descripción:** Intercepta en milisegundos todo mensaje entrante de clientes (WhatsApp, Telegram, correo o Mercado Libre), analiza el horario comercial y enruta la conversación hacia el bot de IA o hacia la cola de asesores humanos.
2. **`agentOrchestrator`**  
   - **Trigger:** *Callable Function* (HTTPS OnCall)  
   - **Ámbito Omnicanal:** `[Atención Omnicanal — Asistente EuroMind]`  
   - **Descripción:** Cerebro conversacional de EuroMind con Gemini Pro. Recupera el contexto del cliente y la base de conocimiento (`ai_knowledge`) para generar respuestas certeras sobre medidas y existencias de llantas.
3. **`agentHandoff`**  
   - **Trigger:** *Callable Function* (HTTPS OnCall)  
   - **Ámbito Omnicanal:** `[Atención Omnicanal — Derivación a Humanos]`  
   - **Descripción:** Permite transferir la conversación de la IA a un agente humano en el portal de atención, pausando la respuesta automatizada y notificando al personal.
4. **`analyzeMeliInsights`**  
   - **Trigger:** *Scheduled Function* (PubSub Cron)  
   - **Ámbito Omnicanal:** `[Canal Mercado Libre — Analítica IA]`  
   - **Descripción:** Evalúa periódicamente con IA las métricas de Mercado Libre para detectar anomalías en cancelaciones, quejas o caídas de conversión en publicaciones específicas.
5. **`testAnalyzeMeliInsights`**  
   - **Trigger:** *Callable Function* (HTTPS OnCall / Pruebas)  
   - **Ámbito Omnicanal:** `[Canal Mercado Libre — Diagnóstico]`  
   - **Descripción:** Endpoint de prueba para que Sistemas valide los prompts de IA y la extracción de datos de Mercado Libre bajo demanda.
6. **`euromindWeeklyReport`**  
   - **Trigger:** *Scheduled Function* (PubSub Cron dominical)  
   - **Ámbito Omnicanal:** `[Gestión Ejecutiva Omnicanal]`  
   - **Descripción:** Compila los resultados semanales de todos los canales (Web, MeLi, Amazon, Mostrador) y redacta automáticamente un informe ejecutivo integral.
7. **`askEuroMind`**  
   - **Trigger:** *Callable Function* (HTTPS OnCall)  
   - **Ámbito Omnicanal:** `[Gestión Ejecutiva Omnicanal]`  
   - **Descripción:** Chatbot ejecutivo interno que responde en lenguaje natural a directivos sobre ventas, utilidad, mejores marcas y existencias consolidadas.

---

#### MÓDULO 2: Analítica y Proyecciones Predictivas — `analytics.ts`

8. **`snapshotProjections`**  
   - **Trigger:** *Scheduled Function* (PubSub Cron diario)  
   - **Ámbito Omnicanal:** `[Control Central Omnicanal]`  
   - **Descripción:** Toma una fotografía diaria de la tasa de ventas (run-rate) y calcula la proyección de ingresos del mes combinando todos los canales.
9. **`backfillDailyForecasts`**  
   - **Trigger:** *Callable Function* (HTTPS OnCall)  
   - **Ámbito Omnicanal:** `[Control Central Omnicanal]`  
   - **Descripción:** Recalcula de manera retroactiva los pronósticos de ventas y líneas base cuando se corrigen datos históricos.

---

#### MÓDULO 3: Inteligencia Competitiva de Mercado — `competitor-intelligence.ts`

10. **`meliCompetitorScanCron`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Monitoreo de Precios]`  
    - **Descripción:** Rastrea automáticamente precios de publicaciones de competidores directos en Mercado Libre para medidas de alta rotación.
11. **`meliCompetitorScanManual`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Monitoreo de Precios]`  
    - **Descripción:** Permite forzar un escaneo inmediato de precios de competidores para un SKU o medida de llanta específica.
12. **`getCompetitorIntelligence`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Monitoreo de Precios]`  
    - **Descripción:** Retorna la información analítica de precios de la competencia para visualizar comparativas en el portal de administración.
13. **`updateCompetitorConfig`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Configuración]`  
    - **Descripción:** Configura los vendedores competidores que deben ser monitoreados y los límites porcentuales de alerta.

---

#### MÓDULO 4: Estadísticas de SKU y Reposición MeLi Full — `meli-orders-sync.ts`

14. **`computeMeliSkuStats`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Inventario Full]`  
    - **Descripción:** Calcula en tiempo real la velocidad de venta a 7, 30 y 90 días y días de cobertura para evitar quiebres de stock en bodegas Full.
15. **`scheduledMeliSkuStats`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron nocturno)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Inventario Full]`  
    - **Descripción:** Proceso nocturno que actualiza masivamente las recomendaciones de reabastecimiento hacia bodegas de Mercado Envíos Full.

---

#### MÓDULO 5: Autenticación y Tokens de Mercado Libre — `meli-auth.ts`

16. **`meliAuthUrl`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — OAuth]`  
    - **Descripción:** Genera la URL con parámetros OAuth2 para conectar o reconectar la cuenta comercial de Mercado Libre.
17. **`meliCallback`**  
    - **Trigger:** *HTTPS Endpoint* (Request/Response)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — OAuth]`  
    - **Descripción:** Endpoint receptor de redirección OAuth de Mercado Libre; recibe el código de autorización y guarda de forma segura los tokens en Firestore.
18. **`meliRefreshTokenScheduled`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron cada 4 horas)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — OAuth]`  
    - **Descripción:** Renueva de manera desatendida el token de acceso de Mercado Libre antes de su vencimiento para mantener la integración 100% activa.

---

#### MÓDULO 6: Gestión y Sincronización de Órdenes MeLi — `meli-orders.ts`

19. **`meliSyncOrders`**  
    - **Trigger:** *Callable / HTTPS Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Órdenes]`  
    - **Descripción:** Descarga pedidos recientes de Mercado Libre y los guarda unificados en la colección `orders` de Firestore.
20. **`meliBackfillShippingCosts`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Costos de Envío]`  
    - **Descripción:** Rellena los costos y descuentos reales de envío cobrados por Mercado Envíos para el cálculo preciso del margen neto.
21. **`meliAnalyzeHistoricalSync`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Auditoría]`  
    - **Descripción:** Compara pedidos registrados contra la API de Mercado Libre en periodos anteriores para detectar órdenes faltantes.
22. **`meliSyncHistorical`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Órdenes]`  
    - **Descripción:** Descarga masiva por lotes de pedidos de meses pasados para poblar la base histórica.
23. **`meliRenderZplPreview`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Empaque y Despacho]`  
    - **Descripción:** Convierte el código ZPL de etiquetas térmicas de Mercado Libre a imágenes y vistas previas en pantalla para el personal de almacén.

---

#### MÓDULO 7: Inventarios, Publicaciones y Precios MeLi — `meli-inventory.ts`

24. **`testMeliApi`**  
    - **Trigger:** *Callable / HTTPS Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Salud de Conexión]`  
    - **Descripción:** Valida la conectividad con Mercado Libre y comprueba la validez del token y los permisos activos.
25. **`meliGetShippingLabel`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Etiquetas de Envío]`  
    - **Descripción:** Descarga la guía oficial de envío en formato PDF o ZPL para su impresión física en almacén.
26. **`meliSyncFullInventory`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Stock Full FBM]`  
    - **Descripción:** Sincroniza el inventario físico en las bodegas de Mercado Libre Full para reflejar las piezas disponibles en tiempo real.
27. **`meliSyncListings`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Catálogo]`  
    - **Descripción:** Sincroniza publicaciones activas, títulos, fotos y precios desde Mercado Libre hacia Firestore.
28. **`meliPriceScan`**  
    - **Trigger:** *Callable / Scheduled Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Precios]`  
    - **Descripción:** Escanea los precios publicados y los contrasta contra las reglas de margen para alertar desvíos.
29. **`prunePriceHistory`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron semanal)  
    - **Ámbito Omnicanal:** `[Mantenimiento de BD]`  
    - **Descripción:** Depura historiales viejos de precios para optimizar el almacenamiento en Firestore.
30. **`meliSyncOrdersCron`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron cada 10 min)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Resiliencia]`  
    - **Descripción:** Respaldo periódico que busca órdenes recientes por si algún webhook sufrió desconexión temporal.

---

#### MÓDULO 8: Webhooks y Eventos en Tiempo Real MeLi — `meli-webhook.ts`

31. **`meliWebhook`**  
    - **Trigger:** *HTTPS Endpoint* (Webhook público)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Ingesta en Tiempo Real]`  
    - **Descripción:** Endpoint público que recibe notificaciones de compras, cancelaciones, cambios de envío y reclamos de Mercado Libre.
32. **`getMeliRawOrderDebug`**  
    - **Trigger:** *HTTPS Endpoint* (Diagnóstico)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Depuración]`  
    - **Descripción:** Vuelca la respuesta cruda en JSON de una orden de Mercado Libre para inspección técnica.
33. **`meliCheckOrders`**  
    - **Trigger:** *HTTPS Endpoint* (Verificación)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Verificación]`  
    - **Descripción:** Chequeo del estado de procesamiento de órdenes encoladas.
34. **`meliBackfillReadyToShip`**  
    - **Trigger:** *Callable / HTTPS Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Alistamiento]`  
    - **Descripción:** Actualiza órdenes pendientes de surtido al estado `ready_to_ship` cuando la guía ya fue emitida.
35. **`meliShipmentPoller`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Rastreo]`  
    - **Descripción:** Consulta el estatus de entrega de pedidos en ruta con paqueterías de Mercado Envíos.
36. **`meliResyncOrder`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Re-sincronización]`  
    - **Descripción:** Permite a un operador forzar la re-sincronización manual de un pedido individual desde el panel de control.

---

#### MÓDULO 9: Conciliación Financiera y Liquidaciones MeLi — `meli-reconciliator.ts`

37. **`meliReconciliator`**  
    - **Trigger:** *Callable / Scheduled Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Conciliación Bancaria]`  
    - **Descripción:** Cruza comisiones, retenciones y fletes cobrados por Mercado Libre contra el total de cada orden.
38. **`meliForceResync`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Conciliación Bancaria]`  
    - **Descripción:** Re-ejecuta la conciliación contable profunda para un periodo específico de facturación.
39. **`meliXlsAudit`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Conciliación Bancaria]`  
    - **Descripción:** Audita el archivo Excel de liquidaciones bancarias de Mercado Libre contra las órdenes de Firestore para identificar descuadres de centavos.

---

#### MÓDULO 10: Inversión Publicitaria Mercado Ads — `meli-ads.ts`

40. **`meliSyncAdsSpend`**  
    - **Trigger:** *Callable / Scheduled Function*  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Publicidad y Pauta]`  
    - **Descripción:** Descarga diariamente la inversión en Product Ads de Mercado Libre.
41. **`meliGetAdsSummary`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Publicidad y Pauta]`  
    - **Descripción:** Entrega métricas de ROAS y ACOS para los tableros de rendimiento comercial.

---

#### MÓDULO 11: Mensajería y Postventa MeLi — `meli-inbox-sync.ts`

42. **`syncMeliToInbox`**  
    - **Trigger:** *Callable / Scheduled Function*  
    - **Ámbito Omnicanal:** `[Atención Omnicanal — Ingesta Mensajería MeLi]`  
    - **Descripción:** Descarga preguntas de compradores y mensajes postventa de Mercado Libre hacia la bandeja unificada.
43. **`backfillMeliToInbox`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Atención Omnicanal — Ingesta Mensajería MeLi]`  
    - **Descripción:** Migra el histórico de mensajes de clientes de Mercado Libre al CRM unificado.

---

#### MÓDULO 12: Pasarela de Pagos (Mercado Pago) — `payments.ts`

44. **`processPayment`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web — Checkout Transparente]`  
    - **Descripción:** Procesa pagos con tarjeta en el checkout web utilizando tokens seguros de MercadoPago.js.
45. **`createPaymentLink`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Venta Asistida "On Behalf" / Mostrador]`  
    - **Descripción:** Genera enlaces de cobro y códigos QR para pedidos creados *on behalf* vía WhatsApp o mostrador.
46. **`cancelOrder`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Venta Asistida "On Behalf" & Web — Liberación de Stock]`  
    - **Descripción:** Cancela una orden pendiente y libera el inventario retenido.
47. **`refundOrder`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Atención Omnicanal — Reembolsos]`  
    - **Descripción:** Ejecuta reembolsos parciales o totales ante la API de Mercado Pago y actualiza la orden.
48. **`mpWebhook`**  
    - **Trigger:** *HTTPS Endpoint* (Webhook público)  
    - **Ámbito Omnicanal:** `[Canal Web & Venta Asistida — Confirmación de Pagos]`  
    - **Descripción:** Recibe notificaciones IPN de Mercado Pago sobre pagos aprobados o rechazados.
49. **`mpAuthUrl`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Pasarela de Pago — Configuración]`  
    - **Descripción:** Genera URL OAuth para conectar cuentas comerciales de Mercado Pago.
50. **`mpCallback`**  
    - **Trigger:** *HTTPS Endpoint*  
    - **Ámbito Omnicanal:** `[Pasarela de Pago — Configuración]`  
    - **Descripción:** Captura las credenciales autorizadas de Mercado Pago.
51. **`mpDiag`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Pasarela de Pago — Diagnóstico]`  
    - **Descripción:** Comprueba el estado de la conexión y llaves con Mercado Pago.

---

#### MÓDULO 13: Logística Multicarrier (Skydropx) — `skydropx.ts`

52. **`skydropxTestConnection`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Logística Transversal]`  
    - **Descripción:** Valida la conectividad y saldo con la API de Skydropx.
53. **`skydropxGetRates`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web & Venta Asistida — Cotizador de Envíos]`  
    - **Descripción:** Cotiza tarifas en tiempo real entre Estafeta, FedEx, Redpack y DHL para llantas según C.P. de origen y destino.
54. **`skydropxRawTest`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall / Debug)  
    - **Ámbito Omnicanal:** `[Logística Transversal — Depuración]`  
    - **Descripción:** Prueba cruda de peticiones para depuración logística.
55. **`skydropxCreateLabel`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web & Venta Asistida — Emisión de Guías]`  
    - **Descripción:** Emite la guía de paquetería oficial, genera el número de rastreo y guarda el PDF para su impresión.
56. **`skydropxGetTracking`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web & Venta Asistida — Rastreo]`  
    - **Descripción:** Consulta en tiempo real las etapas de entrega del paquete en camino con la paquetería.

---

#### MÓDULO 14: Gestión de Usuarios, Roles e Invitaciones — `user-claims.ts`

57. **`syncUserClaims`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Seguridad y Roles]`  
    - **Descripción:** Sincroniza roles de usuario en el JWT de Firebase Auth (`customClaims`) para validación inmediata de permisos.
58. **`backfillUserClaims`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Seguridad y Roles]`  
    - **Descripción:** Asignación masiva de Custom Claims para todos los empleados.
59. **`claimUserInvitation`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Onboarding de Personal]`  
    - **Descripción:** Valida el token de invitación para el registro de nuevos operadores.
60. **`createWhatsAppInviteToken`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal WhatsApp — Activación de Clientes y Staff]`  
    - **Descripción:** Crea tokens seguros de un solo uso para invitar colaboradores o clientes B2B por WhatsApp.
61. **`validateActivationToken`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Activación de Cuentas]`  
    - **Descripción:** Verifica la validez y expiración de un token de activación.
62. **`activateUserWithToken`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Activación de Cuentas]`  
    - **Descripción:** Concluye el alta del usuario tras verificar su token.

---

#### MÓDULO 15: Conectividad con Amazon México (SP-API) — `amazon.ts`

63. **`amazonManualSync`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Amazon México — Sincronización Inmediata]`  
    - **Descripción:** Sincroniza bajo demanda las ventas y pedidos de Amazon México.
64. **`amazonSyncCron`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron cada 15 min)  
    - **Ámbito Omnicanal:** `[Canal Amazon México — Sincronización Automática]`  
    - **Descripción:** Tarea automática que consulta la Selling Partner API de Amazon para importar pedidos e igualar stock.
65. **`amazonOAuthCallback`**  
    - **Trigger:** *HTTPS Endpoint*  
    - **Ámbito Omnicanal:** `[Canal Amazon México — OAuth]`  
    - **Descripción:** Callback de redirección para la autorización de Amazon Developer Central.

---

#### MÓDULO 16: Automatizaciones de Carrito, Pedidos y Reseñas — `cart-hooks.ts`

66. **`onCartAbandoned`**  
    - **Trigger:** *Firestore Trigger* (`carts/{cartId}` / `guestCarts/{sessionId}`)  
    - **Ámbito Omnicanal:** `[Canal Web — Recuperación de Venta]`  
    - **Descripción:** Detecta carritos inactivos en la web por más de 60 minutos y los encola para recuperación.
67. **`processRecoveryQueue`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron cada 30 min)  
    - **Ámbito Omnicanal:** `[Atención Omnicanal — Envío de Recuperación]`  
    - **Descripción:** Envía mensajes de WhatsApp o correos automáticos con incentivos para cerrar carritos web abandonados.
68. **`onOrderCompleted`**  
    - **Trigger:** *Firestore Trigger* (`orders/{orderId}`)  
    - **Ámbito Omnicanal:** `[Núcleo Transaccional Omnicanal]`  
    - **Descripción:** Se detona al pagarse una orden de cualquier canal; descuenta existencias definitivas y programa solicitudes de reseña.
69. **`processReviewRequests`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron diario)  
    - **Ámbito Omnicanal:** `[Fidelización Omnicanal]`  
    - **Descripción:** Solicita reseñas a los clientes días después de que sus llantas fueron entregadas.
70. **`onReferralOrderCompleted`**  
    - **Trigger:** *Firestore Trigger* (`orders/{orderId}`)  
    - **Ámbito Omnicanal:** `[Canal Web & Embajadores]`  
    - **Descripción:** Acredita puntos y comisiones cuando se concreta una venta mediante código de embajador.

---

#### MÓDULO 17: Tareas Programadas y Agregación Analítica — `analytics-cron.ts`

71. **`detectAbandonedCarts`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron cada hora)  
    - **Ámbito Omnicanal:** `[Canal Web — Carritos]`  
    - **Descripción:** Revisa periódicamente carritos y marca el estado de abandono.
72. **`detectAbandonedCartsHttp`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web — Carritos]`  
    - **Descripción:** Ejecuta la detección de carritos abandonados bajo demanda.
73. **`backfillMonthlyStats`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Reportería Omnicanal]`  
    - **Descripción:** Agrega ventas mensuales pasadas en la colección `monthly_stats`.
74. **`aggregateDailyStats`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron a las 00:05 horas)  
    - **Ámbito Omnicanal:** `[Cierre Contable Omnicanal]`  
    - **Descripción:** Cierre diario que consolida ventas en dinero, piezas y ticket promedio por cada canal de venta.
75. **`cleanupAbandonedCheckouts`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron nocturno)  
    - **Ámbito Omnicanal:** `[Mantenimiento de BD]`  
    - **Descripción:** Libera reservas de inventario de carritos web o ventas asistidas vencidas.
76. **`meliEnrichInventoryVelocity`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron semanal)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Rotación]`  
    - **Descripción:** Clasifica productos en alta, media y baja rotación según velocidad de venta.
77. **`meliEnrichInventoryVelocityCallable`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Rotación]`  
    - **Descripción:** Disparo manual para calcular velocidad de inventario.
78. **`backfillAnalytics`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Reportería Omnicanal]`  
    - **Descripción:** Reconstruye datos agregados para reportes históricos.
79. **`meliPriceScanDiag`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Diagnóstico]`  
    - **Descripción:** Diagnóstico del monitor de precios y catálogo.

---

#### MÓDULO 18: Pauta Publicitaria y Métricas de Rendimiento — `paid-media.ts`

80. **`syncPaidMediaSnapshots`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron diario)  
    - **Ámbito Omnicanal:** `[Atracción y Pauta — Meta Ads / Google Ads]`  
    - **Descripción:** Descarga costos por adquisición (CPA) y gasto publicitario de Meta Ads y Google Ads.
81. **`triggerPaidMediaSync`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Atracción y Pauta — Meta Ads / Google Ads]`  
    - **Descripción:** Sincronización manual de datos de pauta digital.
82. **`getPaidMediaInsights`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Atracción y Pauta — Rentabilidad]`  
    - **Descripción:** Calcula el MER global (Marketing Efficiency Ratio) y rentabilidad combinada.

---

#### MÓDULO 19: SEO, Buscadores y Google Shopping — `seo.ts`

83. **`sitemapXml`**  
    - **Trigger:** *HTTPS Endpoint* (`/sitemap.xml`)  
    - **Ámbito Omnicanal:** `[Canal Web — Posicionamiento Orgánico]`  
    - **Descripción:** Genera en tiempo real el sitemap XML dinámico para indexación en Google.
84. **`googleShoppingFeed`**  
    - **Trigger:** *HTTPS Endpoint* (`/google-shopping-feed.xml`)  
    - **Ámbito Omnicanal:** `[Canal Web — Google Merchant Center]`  
    - **Descripción:** Genera el feed de productos XML/RSS requerido por Google Merchant Center.
85. **`notifyIndexNow`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Web — Indexación Instantánea]`  
    - **Descripción:** Avisa a Bing/IndexNow de cambios inmediatos en precios y productos.
86. **`onProductWriteIndexNow`**  
    - **Trigger:** *Firestore Trigger* (`products/{productId}`)  
    - **Ámbito Omnicanal:** `[Canal Web — Indexación Instantánea]`  
    - **Descripción:** Notifica a motores de búsqueda al modificarse cualquier producto del catálogo web.

---

#### MÓDULO 20: Facturación Electrónica SAT CFDI 4.0 y SAP ERP — `invoice.ts`, `invoice-cron.ts`, `sap.ts`, `cfdi-pipeline-test.ts`

87. **`generateInvoice`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Facturación Transversal — Venta Individual]`  
    - **Descripción:** Timbra con SW Sapien el CFDI 4.0 individual para cualquier orden (Web, MeLi, Amazon, Asistida) y genera su XML y PDF oficial.
88. **`generateBatchInvoices`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Facturación Transversal — Lotes]`  
    - **Descripción:** Timbra por lotes múltiples facturas de clientes con RFC nominativo seleccionadas por contabilidad.
89. **`generateGlobalInvoice`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Facturación Transversal — Factura Global Diaria]`  
    - **Descripción:** Emite la Factura Global Diaria a "Público en General" consolidando ventas no facturadas de todos los canales.
90. **`cancelInvoice`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Facturación Transversal — Cancelación SAT]`  
    - **Descripción:** Tramita la cancelación fiscal oficial de un CFDI ante el SAT especificando el motivo reglamentario.
91. **`testMeliBilling`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Canal Mercado Libre — Validación Fiscal]`  
    - **Descripción:** Valida la estructura y régimen fiscal de los datos provistos por compradores en Mercado Libre.
92. **`testSwSapienConnection`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[PAC SW Sapien — Conexión]`  
    - **Descripción:** Comprueba el estado de servicio y saldo de timbres con el PAC SW Sapien.
93. **`testSwSapienStamp`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall / Pruebas)  
    - **Ámbito Omnicanal:** `[PAC SW Sapien — Pruebas]`  
    - **Descripción:** Prueba de timbrado en ambiente de pruebas (sandbox) para verificar la validez de los certificados CSD.
94. **`testSapConnection`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[ERP SAP Business One — Conectividad]`  
    - **Descripción:** Valida la conexión y token JWT con el Service Layer de SAP Business One.
95. **`searchFirestoreSapConfig`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[ERP SAP Business One — Configuración]`  
    - **Descripción:** Consulta la configuración activa de conexión con el ERP SAP.
96. **`scheduledNightlyInvoicing`**  
    - **Trigger:** *Scheduled Function* (PubSub Cron a las 23:30 horas)  
    - **Ámbito Omnicanal:** `[Cierre Fiscal Omnicanal]`  
    - **Descripción:** Cierre fiscal nocturno desatendido que ensambla y timbra la factura global diaria de todas las ventas del día.
97. **`sapProxy`**  
    - **Trigger:** *Callable / HTTPS Function*  
    - **Ámbito Omnicanal:** `[ERP SAP Business One — Proxy de Datos]`  
    - **Descripción:** Enrutador seguro que comunica al portal web con la red interna de SAP sin exponer credenciales.
98. **`cfdiPipelineTest`**  
    - **Trigger:** *Callable / HTTPS Function*  
    - **Ámbito Omnicanal:** `[Facturación Transversal — Pipeline Test]`  
    - **Descripción:** Suite de prueba que valida la generación de XML, firmado CSD, timbrado y renderizado de PDF en staging.

---

#### MÓDULO 21: Data Lake y Analítica en BigQuery — `bq-analytics.ts`, `inbox.ts`

99. **`queryMetrics`**  
    - **Trigger:** *Callable Function* (HTTPS OnCall)  
    - **Ámbito Omnicanal:** `[Data Warehouse Omnicanal]`  
    - **Descripción:** Ejecuta consultas SQL de alto rendimiento en BigQuery para desglosar ventas y márgenes históricos por canal.
100. **`backfillOrdersToBigQuery`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[Data Warehouse Omnicanal]`  
     - **Descripción:** Vuelca el catálogo histórico de órdenes de Firestore hacia las tablas analíticas de BigQuery.
101. **`appendOrdersToBQForDate`**  
     - **Trigger:** *Internal Function / Export*  
     - **Ámbito Omnicanal:** `[Data Warehouse Omnicanal]`  
     - **Descripción:** Inserta las órdenes cerradas del día directamente en las particiones de fecha de BigQuery.

---

#### MÓDULO 22: Bandeja Omnicanal y Mensajería Universal — `inbox.ts`

102. **`metaInboxWebhook`**  
     - **Trigger:** *HTTPS Endpoint* (Webhook público)  
     - **Ámbito Omnicanal:** `[Atención Omnicanal — Ingesta WhatsApp / IG / FB]`  
     - **Descripción:** Receptor de mensajes de clientes provenientes de **WhatsApp Cloud API**, **Instagram Direct** y **Facebook Messenger**.
103. **`telegramInboxWebhook`**  
     - **Trigger:** *HTTPS Endpoint* (Webhook público)  
     - **Ámbito Omnicanal:** `[Atención Omnicanal — Ingesta Telegram]`  
     - **Descripción:** Receptor de mensajes entrantes del Bot oficial de soporte y ventas en **Telegram**.
104. **`emailInboxWebhook`**  
     - **Trigger:** *HTTPS Endpoint* (Webhook SendGrid / Mailgun)  
     - **Ámbito Omnicanal:** `[Atención Omnicanal — Ingesta Correo Electrónico]`  
     - **Descripción:** Procesa correos electrónicos entrantes enviados a los buzones de soporte y ventas, abriendo un ticket interactivo en el CRM.
105. **`applyInboxChannelConfig`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[Atención Omnicanal — Configuración de Canales]`  
     - **Descripción:** Modifica llaves de API, saludos y configuraciones de enrutamiento por canal.
106. **`sendInboxReply`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[Atención Omnicanal — Despacho de Respuestas Unificado]`  
     - **Descripción:** **Despachador unificado**. El operador escribe una sola respuesta en el panel y la función la despacha a través de la API del canal nativo donde escribió el cliente (WhatsApp, Telegram, Mercado Libre o correo).

---

#### MÓDULO 23: Telemetría de Búsquedas Web — `search-analytics.ts`

107. **`onSearchEventCreated`**  
     - **Trigger:** *Firestore Trigger* (`search_events/{eventId}`)  
     - **Ámbito Omnicanal:** `[Canal Web — Intención de Compra]`  
     - **Descripción:** Registra medidas de llantas y términos buscados en la tienda web para detectar intención de compra.
108. **`backfillSearchEventsToBigQuery`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[Canal Web — Intención de Compra]`  
     - **Descripción:** Exporta eventos de búsqueda a BigQuery para minería de datos.
109. **`querySearchAnalytics`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[Canal Web — Demanda Insatisfecha]`  
     - **Descripción:** Retorna la lista de términos más buscados y medidas solicitadas que tuvieron cero resultados de inventario.

---

#### MÓDULO 24: Segmentación de Clientes y Cohortes — `customer-analytics.ts`

110. **`queryCustomerInsights`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — Modelo RFM]`  
     - **Descripción:** Calcula Recencia, Frecuencia y Valor Monetario (RFM) consolidando compras de Web, MeLi, Amazon y Mostrador.
111. **`queryCohortAnalysis`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — Retención]`  
     - **Descripción:** Genera matrices de retención mes a mes para medir la lealtad y ciclo de recompra de clientes.
112. **`queryCustomerMetrics`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — KPIs]`  
     - **Descripción:** Provee indicadores globales de recompra, clientes nuevos vs recurrentes y LTV.
113. **`queryCustomerSegmentation`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — Segmentación]`  
     - **Descripción:** Segmenta la cartera en clientes VIP, Recurrentes, En Riesgo y Perdidos.
114. **`queryPeriodData`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — Comparativa]`  
     - **Descripción:** Compara el comportamiento de la clientela entre dos ventanas temporales.
115. **`queryGrowthMetrics`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall)  
     - **Ámbito Omnicanal:** `[CRM Omnicanal — Crecimiento]`  
     - **Descripción:** Mide la tasa de adquisición de compradores y expansión de la base de clientes.

---

#### MÓDULO 25: Motor de Precios y ETL Masivo — `pricing.ts`

116. **`processPricingUpload`**  
     - **Trigger:** *Cloud Storage Trigger* (Escucha en `etl-pricing-imports/`)  
     - **Ámbito Omnicanal:** `[Precios Omnicanal — ETL Masivo]`  
     - **Descripción:** Se detona al subir una lista de costos de proveedores en Excel a Cloud Storage; calcula el suelo de margen mínimo por canal considerando comisiones de MeLi y fletes.
117. **`commitPricingSimulation`**  
     - **Trigger:** *Callable Function* (HTTPS OnCall — Requiere SUPER_ADMIN)  
     - **Ámbito Omnicanal:** `[Precios Omnicanal — Publicación Masiva]`  
     - **Descripción:** Aplica masivamente una simulación de precios aprobada, actualizando Firestore y empujando los nuevos precios a las APIs de Mercado Libre, Amazon y la tienda web simultáneamente.

---

## CONCLUSIONES Y VALIDACIÓN PARA EL ÁREA DE SISTEMAS

Este documento técnico conforma la memoria completa, transparente y estructurada de la solución tecnológica desarrollada para **Importadora Euro / TiendaPraxis**. Cada uno de los componentes ha sido diseñado para operar con alta disponibilidad, resiliencia ante fallos externos y total desacoplamiento, asegurando que el equipo de Sistemas y Soporte cuente con total soberanía y control sobre la infraestructura del sistema.
