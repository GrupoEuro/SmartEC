# Matriz Interna de Tareas y Pendientes del Equipo Técnico
## Proyecto: Importadora Euro / Plataforma Digital 2026
**Fecha de Actualización:** 13 de Octubre de 2026  
**Entorno:** Local / Staging (Pre-Despliegue)  
**Estado General:** Compilaciones válidas (Storefront & Admin), sin despliegue a producción todavía.

---

## 1. Tareas Concluidas en Este Ciclo (Listas para Despliegue)

- [x] **Storefront — Navegación y Menú Principal:**
  - Reordenamiento del header: `TIENDA`, `NOSOTROS`, `LLANTAS PRAXIS`, `BLOG`, `CONTACTO`, `¿QUIERES SER DISTRIBUIDOR?`.
  - Renombrado de `CATÁLOGO` a `TIENDA` en textos (i18n es/en) y rutas (`/tienda` mapeado a `CatalogV2Component`).
- [x] **Storefront — Botón Flotante y Compra Directa Web:**
  - Hero card actualizado con botón prioritario `COMPRAR AHORA ->` enlazando a `/tienda`.
  - Tarjeta de compra replicada en la sección `PraxisComponent`.
- [x] **Storefront — WhatsApp Oficial Praxis:**
  - Número configurado: `+52 444 194 6502`.
  - Mensaje predeterminado de cotización integrado en desktop y móvil.
- [x] **Storefront — Materiales Descargables:**
  - Cuadrícula reducida de 5 a 4 tarjetas continuas.
  - Archivos físicos colocados en `/projects/storefront/src/assets/downloads/` (`catalogo-praxis-2026.pdf`, `fichero-aplicaciones-praxis-2026.pdf`, `lista-precios-praxis-2026.pdf`, `material-promocional-praxis.zip`).
- [x] **Storefront — Pie de Página Praxis:**
  - Enlaces corregidos hacia filtros por categoría (`cat_offroad`, `cat_scooter`, `cat_sport`, `cat_touring`, carretera).
  - Enlace de ubicación hacia Google Maps integrado.
- [x] **Storefront — Promesa de Entrega:**
  - Plazo homologado en metadatos SEO, Schema JSON-LD y FAQs a **3 a 5 días hábiles**.
- [x] **Storefront — Contenedor Modal de Video:**
  - Lightbox / modal popup maquetado y listo en `AboutComponent` a la espera de la URL definitiva.
- [x] **Internal App — Centro de Notificaciones en Hub de Operaciones:**
  - Componente `<app-notification-bell>` integrado en `OperationsLayoutComponent`.
- [x] **Internal App — CRM Customer Detail KPI Fix:**
  - Cálculo de pedidos completados corregido a `completedOrdersCount` (excluyendo cancelados/fallidos).
- [x] **Internal App — Formulario de Productos:**
  - Validación forzosa de proveedor externo eliminada.
- [x] **Documentación Centralizada:**
  - Creación de `/documentacion/` con manuales en `.md` y `.docx` (20 módulos cubiertos).

---

## 2. Tareas Activas de Nuestro Lado (Técnicas / Sin Dependencia de Cliente)

- [ ] **1. Control de Versiones (Git):**
  - Realizar commit atómico de todos los cambios de navegación, downloads, CRM y campana de notificaciones:
    `feat(storefront,admin): navigation update, praxis cta, downloads, notification bell, crm kpis`.
- [ ] **2. Prueba de Flujo de Envío Skydropx (Simulación CDMX):**
  - Preparar orden de prueba con SKU real y dirección en CDMX.
  - Ejecutar llamado de cotización y emisión de guía vía API sandbox de Skydropx (`/admin/integrations/skydropx-debug`).
  - Verificar renderizado e impresión de la etiqueta térmica en formato estándar 4x6".
- [ ] **3. Auditoría de Salud del Catálogo:**
  - Ejecutar script `scratch-scan-catalog-health.js` para validar que todas las llantas activas cuenten con fotos WebP, dimensiones de rin y categoría asignada.
- [ ] **4. Verificación de Webhooks de Mensajería (Cloud Functions):**
  - Probar endpoint local/staging de recepción de preguntas y mensajes de Mercado Libre.
  - Verificar funcionamiento del botón «Marcar como atendido».
- [ ] **5. Revisión de Rendimiento (Bundle & Core Web Vitals):**
  - Validar que los PDFs no se carguen en el bundle inicial (solo bajo demanda).
  - Comprobar tiempos de carga (LCP/CLS) en versión móvil de `/tienda`.

---

## 3. Tareas en Espera de Insumos Externos (Bloqueadas por Grupo Euro)

- [x] **1. Video Institucional:**
  - *Insumo integrado:* `VIDEO OFICIAL IMPORTADORA SAGE.mp4` transcodificado a 1080p Web-Optimized (`+faststart`, `31 MB`) en `assets/videos/video-institucional-euro.mp4` y configurado en `AboutComponent` (`about.component.ts`).
- [ ] **2. Política de Acceso a Lista de Precios 2026:**
  - *Definición requerida:* Confirmación de Dirección/Gerencia si la descarga de `lista-precios-praxis-2026.pdf` queda pública o restringida con login de distribuidor B2B.
- [ ] **3. Credenciales de Meta Cloud API (WhatsApp):**
  - *Insumo requerido:* Token permanente y Phone Number ID desde Meta Business Manager para conectar la línea `+52 444 194 6502` al webhook del Universal Inbox.
- [ ] **4. Cuentas de Correo Institucionales:**
  - *Insumos requeridos:*
    - Correo general de contacto para el pie de página (ej. `contacto@importadoraeuro.com`).
    - Correo para recepción de alertas del Hub de Operaciones.

---

## 4. Checklist Previo al Despliegue a Producción (Cuando se Autorice)

- [ ] `npm run build:store` compilado con exit code 0.
- [ ] `npm run build:admin` compilado con exit code 0.
- [ ] Respaldo manual preventivo de la base de datos Firestore de producción (`gcloud firestore export`).
- [ ] Verificación de variables de entorno en Cloud Functions (`firebase functions:config:get`).
- [ ] Notificación al equipo del inicio de ventana de despliegue.
