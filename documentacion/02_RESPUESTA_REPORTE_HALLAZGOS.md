# Respuesta Técnica y Plan de Acción
## Reporte de Hallazgos en el sitio web `www.importadoraeuro.com`

| Dato | Detalle |
| :--- | :--- |
| **Reporte de referencia** | Reporte de Hallazgos UX (documento fechado el 17 de agosto de 2026), incluidas las Partes 3 (Facturación) y 4 (Panel de control) |
| **Recepción formal del reporte** | Lunes 28 de septiembre de 2026, 12:00 h |
| **Fecha de emisión** | 30 de septiembre de 2026 |
| **Proyecto** | Eurollantas / importadora-euro |
| **Preparado por** | Saul Figueroa |
| **Dirigido a** | Grupo Euro |
| **Versión** | 1.7 |

---

## I. Resumen Ejecutivo

El Reporte de Hallazgos se recibió formalmente el lunes 28 de septiembre de 2026 a las 12:00 h. Aunque el documento tiene fecha del 17 de agosto de 2026, la fecha de recepción formal es la referencia para la atención de todos los hallazgos y para las fechas compromiso de este documento.

Este documento responde, punto por punto, al reporte de hallazgos. Para cada punto se indica la causa identificada, la solución que se implementará y, cuando aplica, la parte que corresponde a la operación de la empresa.

En términos generales:
* La mayoría de los hallazgos corresponden a **correcciones al sitio y a la medición de datos** (enlaces, checkout, historial de pedidos, analítica).
* Otros son **mejoras solicitadas para el panel de control**.
* Varios puntos **dependen de acciones y autorizaciones de la empresa** (atención operativa de pedidos y prospectos, entrega de archivos PDF, confirmación de números y credenciales).
* **La facturación electrónica queda formalmente fuera del alcance contratado**, acompañada de una guía exhaustiva (Anexo C) con los requerimientos necesarios para desarrollarla como proyecto independiente si la empresa así lo decide.

### Clasificación Utilizada

| Tipo | Significado |
| :--- | :--- |
| **Corrección** | Ajuste al comportamiento del sistema o código. |
| **Mejora** | Funcionalidad nueva o ajuste solicitado que amplía lo existente. |
| **Acción del cliente** | Depende de la operación de la empresa o de insumos que debe proporcionar. |
| **Fuera de alcance** | No forma parte de lo contratado; se atiende como proyecto independiente. |

### Tabla Resumen de Hallazgos

| Ref. | Hallazgo | Tipo | Acción Principal | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **1.1** | Slider principal sin interacción | Corrección | URL de destino obligatoria en admin y enlace de respaldo al catálogo | Planeado |
| **1.2** | Botones CTA de Praxis inactivos | Corrección | Conectar a WhatsApp oficial y a la sección de tecnología | Planeado |
| **2.1** | Material descargable sin archivo | Corrección y acción del cliente | Enlazar los PDF que entregue la empresa; si no existen, retirar la sección | Planeado |
| **2.2** | Redirecciones externas y enlaces cíclicos | Corrección | Pie de página institucional y compra retenida dentro de la tienda | Planeado |
| **3.1** | Sin seguimiento a distribuidores | Acción del cliente y mejora | Registros guardados correctamente; se añade alerta automática al equipo comercial | Planeado |
| **3.2** | Envío, guías y pedidos vacíos en la cuenta | Corrección y acción del cliente | Vincular pedidos a la cuenta, migrar anteriores, guía de paquetería; la atención física es de la empresa | Planeado |
| **P2.1** | Valor económico ausente en GA4 | Corrección | Enviar el total y los productos reales de la orden | Planeado |
| **P2.2** | Clics de campaña sin conversión | Corrección y análisis | Corrección de salidas del embudo y monitoreo de 30 días post-despliegue | Planeado |
| **P2.3** | Compra rechazada contada como venta | Corrección | Validar estatus de pago en Mercado Pago; ingresos solo con pago aprobado | Planeado |
| **P3** | Facturación automatizada | **Fuera de alcance** | **Esta parte del sistema no está bajo contrato** (Guía de RFP en Anexo C) | Fuera de alcance |
| **4.1** | Alta de productos nueva | Corrección | Interruptor «Publicar inmediatamente en tienda online» por defecto | Planeado |
| **4.2** | Filtro de fechas en Operaciones | Mejora | Selector de rango de fechas personalizado y meses de años anteriores | Planeado |
| **4.3A** | Mensajes respondidos en MELI/redes | Corrección | Sincronizar estado de respuesta y añadir acción «Marcar como atendido» | Planeado |
| **4.3B** | Alertas en panel de control | Mejora | Notificación visual y alerta sonora ante nuevos chats y clientes | Planeado |
| **4.3C** | Asignación de clientes en Inbox | Mejora | Ocultar asignación por configuración, dejando bandeja unificada para ecommerce | Planeado |

---

## II. Respuesta Detallada por Hallazgo

### Parte 1: Experiencia de Usuario y Funcionalidad

#### 1.1 Slider Principal sin Interacción
* **Causa:** En [`HeroComponent`](../projects/storefront/src/app/components/hero/hero.component.ts), cuando un slide de campaña no tiene definida la propiedad `ctaUrl`, el template renderiza la imagen plana sin cursor interactivo ni acción de clic.
* **Solución:**
  1. En el Administrador de Campañas se exigirá obligatoriamente una URL de destino para activar cualquier banner.
  2. Como respaldo en el storefront, cualquier banner activo sin URL definida enlazará por defecto al catálogo general (`/comprar`).
* **Acción de la empresa:** Entregar la lista de URLs de destino deseadas para los banners activos actuales.

#### 1.2 Botones de Llamado a la Acción Inactivos (Praxis)
* **Causa:** En [`praxis.component.html`](../projects/storefront/src/app/pages/praxis/praxis.component.html), los botones *«CONTÁCTANOS»* y *«CONOCE MÁS SOBRE PRAXIS»* fueron maquetados sin directivas `(click)` ni enlaces.
* **Solución:**
  1. Conectar *«CONTÁCTANOS»* a WhatsApp con mensaje prellenado relativo a llantas Praxis.
  2. Conectar *«CONOCE MÁS SOBRE PRAXIS»* mediante scroll suave a la sección técnica `#tech-section`.
* **Acción de la empresa:** Confirmar por escrito el número oficial de WhatsApp para atención (propuesto: `+52 444 194 6502`).

#### 2.1 Material Descargable sin Archivo
* **Causa:** En [`cta.component.ts`](../projects/storefront/src/app/components/cta/cta.component.ts), la función `downloadCatalog()` solo ejecuta `console.log`.
* **Solución:** Enlazar cada botón a su respectivo PDF alojado en el storage del sistema. En caso de que no existan documentos para algún botón, se ocultará dicho elemento para no frustrar la navegación.
* **Acción de la empresa:** Entregar los archivos PDF oficiales de los catálogos y listas de precios, o autorizar por escrito el retiro temporal de la sección.

#### 2.2 Redirecciones Externas Inesperadas y Enlaces Cíclicos
* **Causa:**
  1. El pie de página de la página Praxis utilizaba enlaces estáticos `href="#"` que recargaban la página en el inicio.
  2. Los botones *«COMPRAR»* y *«COMPRAR AHORA»* enviaban al cliente fuera del sitio hacia Mercado Libre.
* **Solución:**
  1. Sustituir el footer estático por el componente unificado institucional [`<app-footer>`](../projects/storefront/src/app/components/footer/footer.component.ts).
  2. Dirigir todos los botones de compra hacia el catálogo in-site filtrado por la marca (`/comprar?brand=Praxis`), procesando la transacción dentro de la tienda en línea.
* **Acción de la empresa:** Autorizar por escrito que las compras de Praxis se procesen en el checkout propio y ya no se deriven a Mercado Libre.

#### 3.1 Atención a Distribuidores
* **Causa:** El formulario [`DistributorFormComponent`](../projects/storefront/src/app/components/distributor-form/distributor-form.component.ts) registró con éxito los prospectos en Firestore; la falta de seguimiento se debió a que el equipo operativo no revisó la base de datos y a que no existía una alerta automática.
* **Solución:** Se creará una Cloud Function disparadora (`onDistributorLeadCreated`) que enviará un aviso inmediato por correo electrónico al equipo comercial y creará una conversación prioritaria en el Inbox del panel interno.
* **Acción de la empresa:** Definir los correos de los destinatarios para las alertas y contactar de inmediato a los prospectos ya registrados.

#### 3.2 Promesa de Envío y Pedidos Vacíos en la Cuenta
* **a) Historial de pedidos vacío:**
  * **Causa:** En [`checkout.component.ts`](../projects/storefront/src/app/pages/checkout/checkout.component.ts), al crear la orden no se asociaba el `uid` del usuario autenticado en la estructura de la orden.
  * **Solución:** Vincular el `uid` de la cuenta activa en toda orden nueva, permitir la búsqueda complementaria por correo verificado y ejecutar una migración de datos para asociar las órdenes previas (incluidas las del 10 y 11 de agosto).
* **b) Envío, guías y contacto:**
  * **Solución técnica:** Al confirmarse el pago se generará y asociará la guía de Skydropx a la orden (sujeto a cuenta activa de paquetería) y se ajustará el texto de entrega según la cotización en tiempo real.
  * **Acción de la empresa:** Preparar y despachar físicamente los pedidos y contactar al cliente. Validar que la promesa comercial de «5 días» sea coherente con los tiempos reales del almacén.

---

### Parte 2: Análisis de Datos

#### P2.1 Valor Económico Ausente en GA4
* **Causa:** En [`checkout.component.ts`](../projects/storefront/src/app/pages/checkout/checkout.component.ts), se llamaba a `clearCart()` antes de redirigir a `/order-confirmation`. Al cargar la página de confirmación, el carrito ya estaba vacío (`$0`).
* **Solución:** Enviar los datos completos de la orden (productos, subtotal, envío, total y moneda) a través del `state` del Router hacia [`order-confirmation.component.ts`](../projects/storefront/src/app/pages/order-confirmation/order-confirmation.component.ts) para disparar el evento `purchase` con el valor real antes de limpiar el carrito.

#### P2.2 Clics de Campaña sin Conversión
* **Diagnóstico:** Los 19,643 clics frente a 18 carritos y 0 ventas reales se debieron a puntos de fuga críticos (botones rotos, redirecciones externas, descargas vacías). Asimismo, existió un desfase metodológico ya que GA4 tuvo una caída de medición entre el 31 de julio y el 11 de agosto.
* **Acción:** Corregir los puntos de fuga del storefront y monitorear las métricas de conversión y comportamiento durante un periodo de observación de 30 días posteriores al despliegue.

#### P2.3 Compra Rechazada Contada como Venta
* **Causa:** El checkout avanzaba a confirmación sin validar si la respuesta de Mercado Pago era aprobada o declinada.
* **Solución:**
  1. Validar estrictamente el estatus del pago: si es rechazado, el usuario permanece en la pantalla de pago con un mensaje claro y sin disparar evento de conversión ni confirmación.
  2. Ajustar Marketing Hub para contabilizar únicamente ingresos de órdenes con estatus de pago aprobado.
  3. Ejecutar script de reclasificación para excluir la compra de prueba rechazada ($569) de las métricas de ingresos.

---

### Parte 3: Facturación Automatizada

> [!IMPORTANT]
> **Definición de Alcance:**  
> **Esta parte del sistema no está bajo contrato.**

Las observaciones correspondientes a facturación quedan registradas como base para formular un proyecto independiente. Dicho proyecto requiere que Grupo Euro proporcione el **RFP técnico y fiscal** (conforme a la guía del **Anexo C**) y acepte los términos y condiciones respectivos, tras lo cual se presentará la propuesta formal con alcance, inversión, cronograma y criterios de aceptación.

---

### Parte 4: Panel de Control

#### 4.1 Alta de Productos
* **Causa:** Por defecto, los productos nuevos se inicializaban en estado borrador y privados.
* **Solución:** Incluir en el formulario del Admin el interruptor *«Publicar inmediatamente en tienda online»* (activado por defecto), de forma que al guardar con datos mínimos válidos (nombre, SKU, precio e imagen), el producto quede publicado y visible sin intermediación.

#### 4.2 Filtro de Fechas en el Hub de Operaciones
* **Causa:** La vista de [`operations-dashboard.component.ts`](../projects/internal-app/src/app/pages/operations/dashboard/operations-dashboard.component.ts) solo permitía seleccionar tres periodos fijos (`MTD`, `PM`, `YTD`).
* **Solución:** Integrar un selector de rango de fechas personalizado (`fechaInicio` y `fechaFin`) y selector de meses históricos, recalculando las métricas reactivamente.

#### 4.3 Atención al Cliente (Inbox)
* **A. Sincronización de respuestas:** Actualizar la Cloud Function de Mercado Libre para que, cuando una pregunta sea respondida en la plataforma de MELI, se marque como resuelta en el Inbox y se retire de la lista de pendientes. Añadir además botón manual *«Marcar como atendido»*.
* **B. Alertas:** Añadir alerta visual e indicador sonoro sutil ante nuevos chats o registro de prospectos (respetando los requerimientos de interacción previa del navegador para reproducción de audio).
* **C. Retiro de asignación de clientes:** Ocultar las pestañas *«Míos»*, *«Sin Asignar»* y *«Todos»* mediante configuración, unificando la bandeja de entrada para todo el equipo de ecommerce sin eliminar el código base.

---

## III. Anexo A: Matriz de Responsabilidades y Fechas Compromiso

| # | Ref. | Hallazgo | Responsable | Acción | Requisito Previo |
| :---: | :---: | :--- | :---: | :--- | :---: |
| 1 | **1.1** | Slider sin interacción | **EMPRESA** | Enviar al proveedor la URL de destino de cada banner activo. | Ninguno |
| 2 | **1.1** | Slider sin interacción | **PROVEEDOR** | URL obligatoria en admin; fallback automático a `/comprar`. | Ninguno |
| 3 | **1.1** | Slider sin interacción | **PROVEEDOR** | Configurar en los banners actuales las URL recibidas. | Paso 1 |
| 4 | **1.2** | Botones CTA Praxis | **EMPRESA** | Confirmar por escrito el número oficial de WhatsApp para atención. | Ninguno |
| 5 | **1.2** | Botones CTA Praxis | **PROVEEDOR** | Conectar *«CONTÁCTANOS»* a WhatsApp y *«CONOCE MÁS»* a tecnología. | Paso 4 |
| 6 | **2.1** | Descargas sin archivo | **EMPRESA** | Entregar PDFs oficiales o autorizar el retiro de la sección. | Ninguno |
| 7 | **2.1** | Descargas sin archivo | **PROVEEDOR** | Enlazar botones a sus PDFs o retirar la sección si se autoriza. | Paso 6 |
| 8 | **2.2** | Redirecciones externas | **EMPRESA** | Autorizar por escrito procesar compras de Praxis en la tienda propia. | Ninguno |
| 9 | **2.2** | Redirecciones externas | **PROVEEDOR** | Corregir enlaces de pie de página institucionales en Praxis. | Ninguno |
| 10 | **2.2** | Redirecciones externas | **PROVEEDOR** | Dirigir compras al catálogo `/comprar?brand=Praxis`. | Paso 8 |
| 11 | **3.1** | Solicitud distribuidores | **EMPRESA** | Contactar a los prospectos ya registrados en el formulario. | Ninguno |
| 12 | **3.1** | Solicitud distribuidores | **EMPRESA** | Enviar correos que recibirán el aviso de cada nuevo distribuidor. | Ninguno |
| 13 | **3.1** | Solicitud distribuidores | **PROVEEDOR** | Activar Cloud Function de alerta por correo y ticket en Inbox. | Paso 12 |
| 14 | **3.2** | Envíos y pedidos | **EMPRESA** | Despachar pedidos pendientes y dar atención al cliente. | Ninguno |
| 15 | **3.2** | Envíos y pedidos | **EMPRESA** | Confirmar cuenta de Skydropx activa y credenciales seguras. | Ninguno |
| 16 | **3.2** | Envíos y pedidos | **EMPRESA** | Confirmar plazo de entrega real que la operación puede cumplir. | Ninguno |
| 17 | **3.2** | Envíos y pedidos | **PROVEEDOR** | Vincular pedidos al `uid` del usuario y migrar órdenes previas. | Ninguno |
| 18 | **3.2** | Envíos y pedidos | **PROVEEDOR** | Generar guía al confirmarse pago y mostrar tiempos reales cotizados. | Pasos 15 y 16 |
| 19 | **P2.1** | Valor ausente en GA4 | **PROVEEDOR** | Enviar total y productos reales de la orden en `trackPurchase`. | Ninguno |
| 20 | **P2.2** | Clics sin ventas | **EMPRESA** | Dar al proveedor acceso de lectura a Google Ads y GA4. | Ninguno |
| 21 | **P2.2** | Clics sin ventas | **PROVEEDOR** | Auditar etiquetado gclid, destinos de anuncios y vinculación GA4. | Paso 20 |
| 22 | **P2.2** | Clics sin ventas | **PROVEEDOR** | Monitorear por 30 días tras publicación y emitir informe de resultados. | Pasos 20 y fixes |
| 23 | **P2.2** | Clics sin ventas | **AMBOS** | Revisar informe y acordar optimizaciones conjuntas de pauta. | Paso 22 |
| 24 | **P2.3** | Compra rechazada | **PROVEEDOR** | Validar estatus en checkout, no contar ingresos y reclasificar $569. | Ninguno |
| 25 | **P3** | Facturación automatizada | **EMPRESA** | Entregar RFP de facturación electrónica conforme a la guía del Anexo C. | Ninguno |
| 26 | **P3** | Facturación automatizada | **EMPRESA** | Aceptar Términos y Condiciones aplicables al proyecto de facturación. | Ninguno |
| 27 | **P3** | Facturación automatizada | **PROVEEDOR** | Entregar propuesta formal (alcance, cronograma, inversión y SLAs). | Pasos 25 y 26 |
| 28 | **4.1** | Alta de productos | **EMPRESA** | Indicar si algún caso requiere validación previa de proveedor. | Ninguno |
| 29 | **4.1** | Alta de productos | **PROVEEDOR** | Switch «Publicar inmediatamente en tienda online» por defecto. | Paso 28 |
| 30 | **4.2** | Fechas en Operaciones | **PROVEEDOR** | Selector de rango de fechas personalizado y meses históricos. | Ninguno |
| 31 | **4.3A** | Mensajes de MELI | **EMPRESA** | Enviar lista completa de canales conectados al Inbox. | Ninguno |
| 32 | **4.3A** | Mensajes de MELI | **PROVEEDOR** | Sincronizar estado respondido y agregar «Marcar como atendido». | Paso 31 |
| 33 | **4.3B** | Alertas en panel | **PROVEEDOR** | Alertas visuales y sonoras ante nuevos mensajes y prospectos. | Ninguno |
| 34 | **4.3C** | Asignación en Inbox | **PROVEEDOR** | Ocultar asignación por feature flag, dejando bandeja unificada. | Ninguno |

---

## IV. Anexo B: Matriz Técnica de Cambios

| Módulo | Archivo o Ubicación | Acción Técnica Concreta |
| :--- | :--- | :--- |
| **Storefront / Checkout** | `projects/storefront/src/app/pages/checkout/checkout.component.ts` | • Validar `result.data.status === 'approved'` antes de continuar.<br>• Detener flujo si es rechazado y mostrar mensaje descriptivo.<br>• No vaciar carrito antes de la navegación.<br>• Guardar `customer.uid: this.authService.currentUser()?.uid`.<br>• Enviar orden completa por `state` del router. |
| **Storefront / Confirmación** | `projects/storefront/src/app/pages/order-confirmation/order-confirmation.component.ts` | • Leer productos y total desde el `state` del router.<br>• Disparar `trackPurchase` a GA4, Google Ads y Meta Pixel con valor real.<br>• Vaciar el carrito **después** de emitir los eventos. |
| **Storefront / Praxis** | `projects/storefront/src/app/pages/praxis/praxis.component.html` | • Conectar botones a WhatsApp oficial y `#tech-section`.<br>• Reemplazar footer estático por `<app-footer>`.<br>• Apuntar botones de compra al catálogo interno `/comprar?brand=Praxis`. |
| **Storefront / Hero** | `projects/storefront/src/app/components/hero/hero.component.ts` | • Configurar fallback automático a `/comprar` cuando un slide activo no tenga `ctaUrl`. |
| **Storefront / Descargas** | `projects/storefront/src/app/components/cta/cta.component.ts` | • Conectar `downloadCatalog()` a los archivos PDF oficiales o remover sección. |
| **Backend / Distribuidores** | `functions/src/notifications.ts` & `functions/src/index.ts` | • Crear Cloud Function disparadora `onDistributorLeadCreated` para alerta por email y ticket en Inbox. |
| **Backend / Pagos** | `functions/src/payments.ts` | • Confirmar consistencia de respuesta de Mercado Pago para webhook y función `processPayment`. |
| **Backend / Envíos** | `projects/storefront/src/app/core/services/shipping.service.ts` | • Generar guía Skydropx al confirmarse pago y usar tarifas reales. |
| **Datos / Migración** | Script administrativo de ejecución única | • Vincular órdenes huérfanas al usuario por correo verificado.<br>• Reclasificar el registro rechazado de $569 en métricas. |
| **Backend / MELI** | `functions/src/meli.ts` | • Sincronizar webhook ante preguntas respondidas fuera del sistema. |
| **Admin / Productos** | `projects/internal-app/src/app/pages/admin/products/product-form/` | • Activar publicación inmediata por defecto (`published`, `public`, `active: true`). |
| **Operaciones / Dashboard** | `projects/internal-app/src/app/pages/operations/dashboard/operations-dashboard.component.ts` | • Implementar selector de fechas libre y meses históricos en métricas. |
| **Customer Care / Inbox** | `projects/internal-app/src/app/pages/customer-care/inbox/inbox.component.ts` | • Ocultar controles de asignación por agente.<br>• Integrar notificación sonora y badge animado. |

---

## V. Anexo C: Guía para Elaborar el RFP de Facturación Electrónica

Este anexo detalla los 17 puntos que Grupo Euro debe definir con sus áreas fiscal, contable y de sistemas en caso de contratar el proyecto independiente de Facturación Automatizada:

1. **C.1 Responsables:** Designación de líderes por área (Fiscal, Finanzas, Sistemas/SAP, Dirección).
2. **C.2 Volumetría:** Estimación de ventas y facturas mensuales por cada canal de comercialización.
3. **C.3 Arquitectura de emisión:** Decisión de timbrado (¿Timbra SAP B1 mediante add-on o timbra el sistema web vía PAC y sincroniza a SAP?).
4. **C.4 Datos del emisor:** RFCs emisores, regímenes fiscales, lugar de expedición, series y folios por canal.
5. **C.5 Reglas fiscales:** Catálogo de formas de pago SAT según la pasarela, reglas para cupones, descuentos, notas de crédito y cancelaciones.
6. **C.6 Factura global:** Definición de periodicidad (diaria/semanal/mensual) para ventas a Público en General con RFC genérico `XAXX010101000`.
7. **C.7 Portal de auto-facturación:** Reglas de validación de RFC/Constancia de Situación Fiscal y plazo límite para solicitar factura tras la compra.
8. **C.8 Catálogo SAT:** Asignación de Claves de Producto/Servicio (e.g. `25172500` para llantas) y unidades de medida (`H87`).
9. **C.9 Almacenes:** Mapeo de inventarios y códigos de almacén en SAP B1 según la sucursal o bodega que surte la orden.
10. **C.10 Canales y proveedores:** Tratamiento fiscal de ventas en Mercado Libre, Amazon, pedidos especiales y dropshipping.
11. **C.11 Conectividad con SAP B1:** Tipo de arquitectura (Service Layer, DI Server, intermediario), credenciales, VPN y ambiente de pruebas.
12. **C.12 PAC y timbrado:** Proveedor Autorizado de Certificación contratado, APIs disponibles y certificados de sello digital (CSD).
13. **C.13 Panel de facturación:** Estados requeridos (Pendiente, Emitida, Con Error, Cancelada), filtros, exportación de reportes y descarga masiva de XML/PDF.
14. **C.14 Seguridad y resguardo:** Permisos por rol para cancelación/refacturación y almacenamiento seguro de XML/PDF conforme al Código Fiscal.
15. **C.15 Criterios de aceptación:** Matriz de pruebas y validación contable previa al paso a producción.
16. **C.16 Casos de prueba mínimos:** Escenarios obligatorios a certificar (órdenes sin factura, cliente con RFC, devoluciones, fallas de conexión).
17. **C.17 Insumos requeridos:** Lista de archivos a entregar (Constancias fiscales, ejemplos de XML/PDF válidos, catálogo de productos en Excel).
