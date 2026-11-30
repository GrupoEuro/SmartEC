# Euro-Ecommerce Production — v1.0.0
### Plataforma Integral de Comercio Electrónico y Administración Omnicanal (Importadora Euro / TiendaPraxis)

| Campo | Detalle |
| :--- | :--- |
| **Sistema** | **Euro-Ecommerce Production** |
| **Versión** | **v1.0.0 — Release de Producción** |
| **Arquitectura** | Monorepo Angular 17 + Firebase Cloud Functions (Node.js 22) + Cloud Firestore + BigQuery |
| **Módulos** | `storefront` (Tienda B2C/B2B) · `internal-app` (ERP Operativo y Command Center) · `core` · `ui-kit` · `functions` |

---

## Descripción General del Código Fuente

Este repositorio concentra la totalidad del código fuente de producción de **Euro-Ecommerce (v1.0.0)** para **Importadora Euro**:

1. **Storefront Público (`projects/storefront`)**
   - Catálogo B2C y Portal Mayorista B2B con buscador inteligente por medida de llanta y aplicación.
   - Carrito de compras persistente, recuperación de carritos abandonados y checkout integrado con Mercado Pago, ligas de cobro y transferencias.
   - Portal de autofacturación SAT CFDI 4.0, seguimiento de pedidos en tiempo real, garantías y devoluciones (RMA).
   - Optimización SEO técnica avanzada (SSR/hidratación, sitemaps dinámicos, Google Shopping Feed, IndexNow y atribución de tráfico).

2. **Sistema Interno de Operaciones y Command Center (`projects/internal-app`)**
   - **Operaciones y Fulfillment:** Cola unificada de órdenes (Web, Mercado Libre Classic, Mercado Libre Full, Amazon, Venta Asistida/Mostrador), asignación de almacén, control de SLA, precarga automática y visor de guías PDF/ZPL2 en caché de Storage, y despacho multicarrier vía SkyDropX.
   - **Catálogo, Precios y Abastecimiento:** Gestión maestra de productos, kits/bundles, mapeo multicanal de SKUs (Mercado Libre / Amazon / SAP), simulador de costos y precios (OmniEuro), órdenes de compra y recepción de mercancía.
   - **Atención al Cliente y CRM 360:** Bandeja omnicanal unificada (preguntas y mensajería post-venta de Mercado Libre, WhatsApp, Meta, correo), panel Customer 360, venta asistida (*On Behalf*), gestión de distribuidores B2B y módulo de devoluciones/garantías (RMA).
   - **Command Center y Analítica Financiera:** Estado de resultados en tiempo real, conciliación de ingresos y costos logísticos (COGS / CFF), pronóstico de demanda y tableros ejecutivos respaldados en BigQuery.

3. **Librerías Compartidas (`projects/core` y `projects/ui-kit`)**
   - Modelos de dominio tipados, guardias de seguridad por rol (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `OPERATIONS`, `STAFF`, `MARKETING`, `CUSTOMER`), servicios transversales y sistema de componentes visuales.

4. **Backend Serverless (`functions/src/`)**
   - 20 módulos especializados de Cloud Functions para recepción de webhooks en tiempo real (`orders_v2`, `shipments`, `messages`, `questions`, `mpWebhook`), precarga y respaldo de guías de envío en Firebase Storage, timbrado y cancelación CFDI 4.0 (SW Sapien / Facturapi), sincronización con SAP ERP, cotización y generación de guías SkyDropX, notificaciones transaccionales y sincronización analítica con BigQuery.

---

## Comandos de Compilación y Despliegue

```bash
# Instalación de dependencias
npm install
cd functions && npm install && cd ..

# Compilación de producción completa (Storefront + Internal App + Cloud Functions)
npm run build:all
```
