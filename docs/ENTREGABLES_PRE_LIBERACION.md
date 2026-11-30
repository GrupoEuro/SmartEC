# Entregables Pre-Liberación: Respuestas y Matrices Técnicas

## Plataforma E-commerce y Administración Omnicanal
### Importadora Euro / TiendaPraxis

| Dato | Detalle |
| :--- | :--- |
| **Proyecto** | Eurollantas / importadora-euro (`tiendapraxis`) |
| **Fecha de Emisión** | Octubre 2026 |
| **Versión** | 1.0 — Pre-Liberación Producción |
| **Dirigido a** | Dirección General · Sistemas · Operaciones |
| **Preparado por** | Equipo de Ingeniería y Arquitectura de Software |
| **Alcance** | E-commerce, Logística, Pasarelas de Pago, Marketplaces y Omnicanalidad *(Excluye SAP y Facturación CFDI)* |

---

## 1. Inventario Documental de Variables de Entorno y Secretos

> **Carácter:** Documento Estrictamente Confidencial  
> **Custodio Principal:** Administrador de Sistemas y DevOps  
> **Política de Seguridad:** Cero secretos en frontend; ninguna llave privada reside en repositorios públicos ni en el cliente web.

La plataforma opera bajo un esquema de seguridad de dos niveles para el resguardo y consumo de secretos:

1. **Nivel Variables de Entorno / GCP Secret Manager / Cloud Functions:** Credenciales del backend inyectadas en tiempo de ejecución (`process.env.*` o `functions.config()`).
2. **Nivel Firestore Administrado (`config/integrations`):** Credenciales de pasarelas y canales con soporte de caché en memoria de 5 minutos en el backend (`shared.ts`) y gestionables desde el panel administrativo (`/admin/settings/integrations`) bajo control de acceso de rol `SUPER_ADMIN`.

### Catálogo de Secretos y Variables de Entorno

| Variable / Clave | Ubicación en el Sistema | Ámbito | Nivel de Criticidad | Custodio Operativo | Propósito y Descripción |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `MERCADOLIBRE_APP_ID` | `config/integrations` / Env | Backend Cloud Functions | **Crítico** | Sistemas / E-commerce | Identificador único de la aplicación registrada en Mercado Libre Developers. |
| `MERCADOLIBRE_SECRET_KEY` | `config/integrations` / Env | Backend Cloud Functions | **Crítico** | Sistemas / Dirección | Secreto de la aplicación utilizado para el intercambio inicial y renovación del token OAuth 2.0. |
| `MELI_ACCESS_TOKEN` | `config/integrations` | Backend Cloud Functions | **Crítico** | Automatizado (Cron 4h) | Token bearer temporal para ejecutar peticiones hacia la API de Mercado Libre (órdenes, envíos, stock Full). |
| `MELI_REFRESH_TOKEN` | `config/integrations` | Backend Cloud Functions | **Crítico** | Automatizado (Cron 4h) | Token de larga duración para regenerar el `MELI_ACCESS_TOKEN` de forma desatendida. |
| `MP_ACCESS_TOKEN` | `config/integrations` / Env | Backend Cloud Functions | **Crítico** | Finanzas / Sistemas | Token privado de producción de Mercado Pago para procesar cobros directos, links de pago y reembolsos. |
| `MP_PUBLIC_KEY` | `config/integrations` / Frontend | Frontend Web Storefront | Medio | Sistemas | Llave pública utilizada por el SDK en el navegador del cliente para tokenizar tarjetas de forma segura. |
| `STRIPE_SECRET_KEY` *(Opcional)* | `config/integrations` | Backend Cloud Functions | Alto | Sistemas | Llave secreta para pasarela Stripe (arquitectura lista como alternativa o respaldo internacional). |
| `STRIPE_PUBLISHABLE_KEY` | `config/integrations` | Frontend Web Storefront | Bajo | Sistemas | Llave pública de Stripe para renderizar componentes de pago en el navegador. |
| `AMAZON_CLIENT_ID` | `config/integrations` | Backend Cloud Functions | Alto | Sistemas | App Client ID registrado en el portal de desarrolladores de Amazon SP-API. |
| `AMAZON_CLIENT_SECRET` | `config/integrations` | Backend Cloud Functions | **Crítico** | Sistemas | Client Secret para generar access tokens LWA (Login with Amazon). |
| `AMAZON_REFRESH_TOKEN` | `config/integrations` | Backend Cloud Functions | **Crítico** | Sistemas | Token permanente que autoriza la sincronización de pedidos y stock de la cuenta de vendedor Amazon. |
| `SKYDROPX_API_KEY` | `config/integrations` / Env | Backend Cloud Functions | **Crítico** | Almacén / Logística | API Key de Skydropx para consultar tarifas multicarrier en tiempo real. |
| `SKYDROPX_API_SECRET` | `config/integrations` / Env | Backend Cloud Functions | **Crítico** | Almacén / Logística | Token de autenticación para emisión de guías de paquetería y descuento de saldo prepagado. |
| `META_WA_TOKEN` | `config/integrations` / Env | Backend Cloud Functions | Alto | Atención a Clientes | Token de acceso de sistema permanente para Meta Cloud API (WhatsApp Business). |
| `META_PHONE_NUMBER_ID` | `config/integrations` / Env | Backend Cloud Functions | Medio | Atención a Clientes | Identificador del número de teléfono comercial registrado en WhatsApp Cloud API. |
| `META_VERIFY_TOKEN` | Cloud Functions Env | Backend Cloud Functions | Medio | Sistemas | Token estático para validar el handshake inicial de suscripción del webhook con Meta. |
| `TELEGRAM_BOT_TOKEN` | `config/inbox_channels` | Backend Cloud Functions | Medio | Atención a Clientes | Token proporcionado por BotFather para la ingesta y respuesta de chats por Telegram. |
| `GEMINI_API_KEY` | `config/gemini` / Secret | Backend Cloud Functions | Alto | Sistemas / IA | Token de Google AI Studio / Vertex AI para el orquestador conversacional EuroMind AI. |
| `EMAIL_API_KEY` (Resend/Brevo) | `config/integrations` | Backend Cloud Functions | Medio | Marketing / Sistemas | API Key para el envío de correos transaccionales (confirmaciones de compra y carritos). |
| `SCRAPERAPI_KEY` | `functions.config().scraperapi` | Backend Cloud Functions | Medio | Compras / Precios | Llave de proxy rotativo para el escaneo periódico de precios de competidores en línea. |

---

## 2. Matriz de Accesos de Plataformas Conectadas

| Plataforma | Portal / Consola de Gestión | Nivel de Acceso Requerido | Protocolo / Método de Conexión | Propósito Operativo |
| :--- | :--- | :--- | :--- | :--- |
| **Google Cloud Platform & Firebase** | `console.firebase.google.com` | Propietario / Editor | IAM / Service Account | Infraestructura central: Hosting, Cloud Functions, Firestore, BigQuery y Cloud Storage. |
| **Mercado Libre Developers** | `developers.mercadolibre.com.mx` | Aplicación Registrada | OAuth 2.0 + Webhooks HTTP | Descarga de pedidos, control de inventario en bodegas Full, impresión de etiquetas y mensajería. |
| **Mercado Pago Developers** | `www.mercadopago.com.mx/developers` | Administrador / Desarrollador | Access Token + Webhook IPN | Pasarela principal en Storefront, venta asistida (links de cobro), cobro con MSI, OXXO y SPEI. |
| **Stripe** *(Respaldo)* | `dashboard.stripe.com` | Administrador | Secret Key + Webhook Signing | Pasarela secundaria configurada en el sistema como opción de respaldo. |
| **Amazon México (Seller Central)** | `sellercentral.amazon.com.mx` | Desarrollador SP-API | LWA OAuth + IAM Role | Consulta desatendida de órdenes pendientes (`Unshipped`) y sincronización de existencias. |
| **Skydropx** | `app.skydropx.com` | Administrador | REST API Key / Secret | Cotización de fletes multicarrier (FedEx, Estafeta, Redpack, DHL) y generación de guías con tracking. |
| **Meta for Developers** | `developers.facebook.com` | Administrador Comercial | Graph API / Webhooks | Bandeja omnicanal: WhatsApp Business Cloud API, Instagram Direct y Facebook Messenger. |
| **Telegram** | BotFather (@BotFather) | Administrador del Bot | Bot API Token | Canal alternativo de mensajería entrante y soporte integrado a la bandeja omnicanal. |
| **Google Ads & Meta Ads** | Consolas de Publicidad | Administrador de Anuncios | OAuth / Access Token | Extracción diaria de inversión publicitaria y cálculo de CPA/ROAS en el Command Center. |
| **Resend / Brevo** | `resend.com` / `brevo.com` | Cuenta Corporativa | REST API Key | Motor de entrega de correos de confirmación de pedido, avisos de envío y recuperación comercial. |

---

## 3. Matriz de Costos, Cuotas y Vencimientos

| Servicio / Proveedor | Esquema de Cobro | Tarifa / Cuota Estimada | Frecuencia / Vencimiento | Modalidad de Pago |
| :--- | :--- | :--- | :--- | :--- |
| **Firebase / GCP** (`tiendapraxis`) | Pago por consumo (Plan Blaze) | Variable según tráfico y cómputo (~$300 a $1,200 MXN/mes promedio) | Mensual (corte a fin de mes) | Tarjeta de crédito corporativa en Google Cloud Billing |
| **Mercado Pago** | Comisión por transacción | • Tarjetas: 3.49% + $4.00 MXN + IVA<br>• Meses sin intereses (MSI): Comisión base + sobretasa bancaria<br>• SPEI / OXXO Pay: ~3.1% + IVA | Por transacción liquidada | Descuento automático directo sobre las ventas procesadas |
| **Mercado Libre** | Comisión por venta + Flete | • Comisión categoría Llantas: ~15% a 17.5% por venta<br>• Costo de flete Mercado Envíos / Colecta según peso volumétrico | Por transacción liquidada | Descuento automático de saldo en cuenta Mercado Libre |
| **Amazon México** | Suscripción Pro + Comisión | • Cuota mensual vendedor Pro: $600.00 MXN + IVA<br>• Comisión por venta Llantas/Rines: ~10% a 15% | Mensual recurrente + comisión por venta | Tarjeta registrada en Seller Central / Descuento de ventas |
| **Skydropx** | Prepago por volumen de guías | Costo por guía según destino y peso ($120 a $280 MXN promedio por llanta/paquete) | Sin fecha de vencimiento; recarga al llegar al saldo mínimo | Recarga con tarjeta / transferencia bancaria |
| **Meta Cloud API** (WhatsApp) | Tarifa por conversación iniciada | • Primeras 1,000 conversaciones de servicio al mes: **Gratis**<br>• Conversaciones comerciales/marketing: ~$0.60 a $1.20 MXN por chat | Mensual con límite de crédito | Tarjeta de crédito corporativa en Meta Business Manager |
| **Google Gemini API** (EuroMind) | Consumo por millón de tokens | Nivel gratuito inicial; excedente ~$0.075 a $0.30 USD por 1M tokens | Mensual (consolidado en factura GCP) | Google Cloud Billing |
| **Dominio Web y SSL** | Anualidad de dominio | Dominio `.com` / `.com.mx`: ~$400 a $900 MXN/año.<br>Certificado SSL: **Gratuito y permanente** vía Firebase Hosting | Anual (fecha según registrador) | Tarjeta de crédito corporativa en registrador de dominio |

---

## 4. Procedimiento de Aprovisionamiento desde Cero de la Base de Datos

Este procedimiento permite crear un entorno completamente nuevo (para staging, replicación o contingencia) de forma repetible y controlada.

### Paso 1: Configuración del Proyecto en Google Cloud / Firebase
1. Crear el proyecto en la consola de Firebase (`https://console.firebase.google.com`).
2. Vincular cuenta de facturación en Google Cloud Console para habilitar el Plan Blaze.
3. Habilitar **Cloud Firestore** seleccionando **Modo Nativo** y la región `us-central1`.
4. Habilitar **Firebase Storage** (bucket estándar en `us-central1`).
5. Habilitar **Firebase Authentication** activando los proveedores *Email/Contraseña* y *Google*.

### Paso 2: Despliegue de Reglas de Seguridad e Índices
Desde la raíz del repositorio local:
```bash
# 1. Iniciar sesión y fijar proyecto activo
firebase login
firebase use <ID_DEL_PROYECTO>

# 2. Desplegar reglas de seguridad e índices compuestos
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only storage
```

### Paso 3: Aprovisionamiento de BigQuery (`euro_analytics`)
1. Abrir la consola de BigQuery en el proyecto seleccionado.
2. Crear el dataset analítico:
   * **Dataset ID:** `euro_analytics`
   * **Data location:** `us-central1`
3. Las tablas `orders` y `search_events` son creadas o particionadas automáticamente por los módulos de backend de analítica.

### Paso 4: Inicialización de Documentos de Configuración en Firestore
Crear manualmente o mediante script los documentos base indispensables en la colección `config`:
* **`config/settings`**: Configuración general del negocio (razón social comercial, horarios de atención, dirección física de origen para recolección de paqueterías, almacén por defecto).
* **`config/integrations`**: Credenciales de pasarelas, Mercado Libre, Amazon y Skydropx (según la Sección 1).
* **`config/inbox_channels`**: Canales de mensajería activos (`whatsapp`, `instagram`, `facebook`, `telegram`, `email`).
* **`config/gemini`**: Llave de API para el asistente conversacional EuroMind.

### Paso 5: Carga del Catálogo Maestro y Existencias de Almacén
* **Opción A (Producción):** Carga masiva mediante el motor ETL subiendo el archivo Excel maestro de costos y medidas a Cloud Storage en la ruta `etl-pricing-imports/`. La función de servidor `processPricingUpload` procesará el archivo y creará el catálogo con sus márgenes calculados.
* **Opción B (Staging / Pruebas):** Ejecutar el script de seeding `scripts/populate-mock-data.js` para crear productos base, inventarios por almacén y pedidos de muestra.

### Paso 6: Creación del Primer Usuario Administrador
1. Registrar al usuario en Firebase Authentication con su correo institucional.
2. Asignar el rol `SUPER_ADMIN` ejecutando la función `syncUserClaims` o mediante el Admin SDK:
```javascript
await admin.auth().setCustomUserClaims(uid, { role: 'SUPER_ADMIN' });
await admin.firestore().collection('users').doc(uid).set({
  email: 'admin@importadoraeuro.com',
  role: 'SUPER_ADMIN',
  status: 'active',
  createdAt: admin.firestore.FieldValue.serverTimestamp()
});
```

---

## 5. Procedimiento de Backup & Restore

### A. Point-in-Time Recovery (PITR - Recuperación Continua)
Firestore incluye recuperación continua que permite restaurar datos a cualquier segundo específico de los últimos 7 días.
* **Comando para habilitar PITR:**
  ```bash
  gcloud firestore databases update --database="(default)" --point-in-time-recovery=ENABLE
  ```
* **Utilidad:** Si ocurre una alteración accidental de datos o un error humano a las 15:30 h, es posible restaurar el estado exacto de la base de datos a las 15:25 h.

### B. Respaldos Automáticos Programados (Diarios)
Se utiliza Cloud Scheduler y el CLI de Google Cloud para exportar copias de seguridad de la base de datos hacia un bucket de almacenamiento seguro con retención de 30 días:
```bash
# 1. Creación del bucket de respaldos
gsutil mb -p tiendapraxis -c NEARLINE -l us-central1 gs://tiendapraxis-firestore-backups/

# 2. Programación de respaldo automático diario a las 02:00 AM CST
gcloud firestore backups schedules create \
    --database="(default)" \
    --recurrence=daily \
    --retention=30d
```

### C. Respaldo Manual Bajo Demanda (Previo a Despliegues Críticos)
Antes de liberar actualizaciones de backend o realizar modificaciones masivas en el catálogo:
```bash
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
gcloud firestore export gs://tiendapraxis-firestore-backups/manual_${TIMESTAMP} \
    --project=tiendapraxis
```

### D. Procedimiento de Restauración (Restore ante Desastres)
Para restaurar una colección o la base de datos completa desde un snapshot:
```bash
# 1. Restauración completa de la base de datos
gcloud firestore import gs://tiendapraxis-firestore-backups/manual_20261009_120000/ \
    --project=tiendapraxis

# 2. Restauración selectiva de colecciones transaccionales clave
gcloud firestore import gs://tiendapraxis-firestore-backups/manual_20261009_120000/ \
    --collection-ids='orders','products','inventory_balances' \
    --project=tiendapraxis
```

### E. Respaldo Histórico en BigQuery
Las ventas e interacciones analíticas se replican en BigQuery (`euro_analytics`). BigQuery provee una ventana de **Time Travel nativo de 7 días**, lo que permite consultar el estado histórico de una tabla con precisión:
```sql
SELECT * FROM `tiendapraxis.euro_analytics.orders`
FOR SYSTEM_TIME AS OF TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 1 DAY);
```

---

## 6. Inventario Completo de Jobs Programados (Crons / Scheduled Functions)

Inventario exhaustivo de las **18 funciones programadas** del sistema:

| # | Función | Frecuencia / Cron | Archivo Fuente | Módulo de Negocio | Propósito Operativo | Impacto si se Detiene |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **`meliRefreshTokenScheduled`** | `every 4 hours` | `meli-auth.ts` | Mercado Libre Auth | Renueva el token de acceso OAuth 2.0 antes de su caducidad (vigencia 6 horas). | **Crítico:** Si se interrumpe, en 6 horas fallan todas las sincronizaciones de MeLi. |
| 2 | **`meliSyncOrdersCron`** | `every 30 minutes` | `meli-inventory.ts` | Mercado Libre Órdenes | Polling de respaldo para asegurar que ninguna orden de MeLi se omita ante desconexiones de red. | **Bajo:** El webhook en tiempo real sigue recibiendo ventas; este job opera como red de seguridad. |
| 3 | **`amazonSyncCron`** | `*/30 * * * *` (cada 30 min) | `amazon.ts` | Amazon México | Consulta pedidos `Unshipped` en Seller Central e iguala existencias de inventario. | **Alto:** Los pedidos de Amazon no se importarían de forma desatendida. |
| 4 | **`meliShipmentPoller`** | `every 15 minutes` | `meli-webhook.ts` | Mercado Envíos | Consulta el estatus de entrega de pedidos en ruta con paqueterías de Mercado Envíos. | **Medio:** Las órdenes tardan más tiempo en actualizarse a estatus *Entregado*. |
| 5 | **`detectAbandonedCarts`** | `every 30 minutes` | `analytics-cron.ts` | Tienda Web | Analiza carritos web sin interacción por más de 60 minutos y los clasifica como abandonados. | **Medio:** No se generan registros para campañas de recuperación de ventas. |
| 6 | **`processRecoveryQueue`** | `every 30 minutes` | `cart-hooks.ts` | Marketing Omnicanal | Envía mensajes de WhatsApp o correo electrónico para incentivar el cierre de carritos abandonados. | **Bajo:** Se retrasa el contacto automático de venta asistida. |
| 7 | **`aggregateDailyStats`** | `5,35 * * * *` / 00:05 | `analytics-cron.ts` | Cierre Contable | Consolida ventas, ingresos, piezas y ticket promedio por cada canal de venta en `analytics_daily`. | **Alto:** Los tableros del Command Center no mostrarán métricas consolidadas del día. |
| 8 | **`snapshotProjections`** | `55 23 * * *` (23:55 diario) | `analytics.ts` | Proyecciones | Congela el corte diario de ventas para calcular la proyección de ingresos del mes en curso. | **Medio:** Se pierde la fotografía estadística diaria en las gráficas directivas. |
| 9 | **`syncPaidMediaSnapshots`** | `0 12 * * *` (06:00 MX) | `paid-media.ts` | Pauta Publicitaria | Descarga costos por adquisición (CPA) y gasto publicitario de Meta Ads y Google Ads. | **Bajo:** Se puede disparar manualmente desde el panel de Paid Media. |
| 10 | **`scheduledMeliSkuStats`** | `0 10 * * *` (04:00 MX) | `meli-orders-sync.ts` | Mercado Envíos Full | Actualiza masivamente las sugerencias de reposición de inventario hacia bodegas Full. | **Medio:** Las alertas de reabastecimiento en bodegas remotas no se refrescan diariamente. |
| 11 | **`cleanupAbandonedCheckouts`** | `55 23 * * *` (23:55 diario) | `analytics-cron.ts` | Almacén y Stock | Libera existencias reservadas por órdenes web o ventas asistidas que nunca concluyeron el pago. | **Alto:** Si se detiene, queda inventario apartado artificialmente no disponible para venta. |
| 12 | **`processReviewRequests`** | `0 10 * * *` (04:00 MX) | `cart-hooks.ts` | Fidelización Web | Envía solicitudes de opinión y reseña a clientes cuyas llantas fueron entregadas con éxito. | **Bajo:** Retraso en la captación de testimonios y valoraciones de compradores. |
| 13 | **`meliCompetitorScanCron`** | `0 2 * * *` (02:00 MX) | `competitor-intelligence.ts` | Monitoreo Precios | Rastrea precios de competidores directos en Mercado Libre para medidas de alta rotación. | **Bajo:** No se actualiza la comparativa competitiva nocturna. |
| 14 | **`analyzeMeliInsights`** | `0 2 * * *` (02:00 MX) | `ai-agents.ts` | EuroMind AI | Evalúa con IA las métricas de publicaciones para alertar sobre caídas anormales de conversión. | **Bajo:** No se generan diagnósticos automáticos en el módulo de IA. |
| 15 | **`prunePriceHistory`** | `0 4 * * *` (04:00 UTC) | `meli-inventory.ts` | Mantenimiento BD | Purga registros antiguos de variaciones de precio en Firestore para optimizar el almacenamiento. | **Bajo:** Incremento marginal en el volumen de documentos históricos almacenados. |
| 16 | **`meliEnrichInventoryVelocity`** | `0 6 * * 1` (Lunes 06:00 MX) | `analytics-cron.ts` | Clasificación ABC | Clasifica productos en alta (A), media (B) y baja (C) rotación según velocidad de venta de 30 días. | **Medio:** Las etiquetas de rotación en almacén tardan en actualizarse. |
| 17 | **`euromindWeeklyReport`** | `0 8 * * 0` (Dom 08:00 MX) | `ai-agents.ts` | Resumen Directivo | Consolida los resultados semanales de todos los canales y genera un informe ejecutivo con IA. | **Bajo:** No se publica el resumen dominical en el módulo de reportes. |
| 18 | **`syncMeliToInbox`** | Programada / Invocable | `meli-inbox-sync.ts` | Atención a Clientes | Descarga preguntas y mensajes postventa de Mercado Libre hacia la bandeja unificada. | **Bajo:** Cuenta con ejecución a demanda desde la interfaz del panel. |

---
