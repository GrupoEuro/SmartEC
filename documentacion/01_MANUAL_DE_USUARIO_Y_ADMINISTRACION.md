# Manual Maestro de Operación y Administración del Sistema
## Plataforma Integral E-commerce, Logística y Omnicanal — Importadora Euro / Grupo Euro
**Versión de Documentación:** 2026.1 — Pre-Liberación Operativa  
**Fecha de Emisión:** Octubre 2026  
**Confidencialidad:** Uso Interno Exclusivo — Grupo Euro / Importadora Euro  

---

## Control de Documento y Distribución

| Versión | Fecha | Autor / Equipo | Descripción del Cambio |
| :--- | :--- | :--- | :--- |
| **v1.0** | 13/10/2026 | Equipo de Desarrollo de Plataforma | Emisión oficial del Manual Maestro de Operación y Administración cubriendo los 20 módulos operativos solicitados por Grupo Euro. |

### Áreas Destinatarias
1. **Dirección General y Gerencia de Operaciones:** Gobierno de la plataforma, aprobaciones y supervisión de KPIs.
2. **E-commerce & Marketing Digital:** Catálogo, promociones, contenidos, banners y analítica de conversión.
3. **Ventas & Atención al Cliente B2C:** Asesoría técnica de medidas, compatibilidad de rines y atención comercial a compradores en línea.
4. **Atención a Clientes:** Gestión del Universal Inbox, WhatsApp Oficial, preguntas de Mercado Libre y seguimiento B2C.
5. **Almacén & Logística:** Cola de pedidos multicanal (Web, Mercado Libre, Amazon), surtido físico en racks, empaque y despacho.
6. **Finanzas & Conciliación:** Conciliación transaccional de pagos (Stripe, Mercado Pago, SPEI, OXXO) y notas de crédito por devoluciones.
7. **Sistemas / Tecnologías de Información (TI):** Altas y bajas de usuarios, credenciales y monitoreo de conectividad.

---

# Índice General

- [BLOQUE I: SEGURIDAD, ACCESOS Y USUARIOS](#bloque-i-seguridad-accesos-y-usuarios)
  - [Módulo 1: Acceso y Usuarios](#módulo-1-acceso-y-usuarios)
- [BLOQUE II: GESTIÓN DE CATÁLOGO, PRODUCTOS, PRECIOS E INVENTARIO](#bloque-ii-gestión-de-catálogo-productos-precios-e-inventario)
  - [Módulo 2: Alta, Baja y Modificación de Productos](#módulo-2-alta-baja-y-modificación-de-productos)
  - [Módulo 3: Inventario y Control de Existencias](#módulo-3-inventario-y-control-de-existencias)
  - [Módulo 4: Precios, Descuentos y Promociones](#módulo-4-precios-descuentos-y-promociones)
- [BLOQUE III: OPERACIONES, PEDIDOS, PAGOS Y LOGÍSTICA](#bloque-iii-operaciones-pedidos-pagos-y-logística)
  - [Módulo 5: Pedidos y Flujo de Ventas](#módulo-5-pedidos-y-flujo-de-ventas)
  - [Módulo 11: Clientes y CRM](#módulo-11-clientes-y-crm)
  - [Módulo 12: Pasarelas de Pago y Transacciones](#módulo-12-pasarelas-de-pago-y-transacciones)
  - [Módulo 13: Envíos, Logística y Generación de Guías](#módulo-13-envíos-logística-y-generación-de-guías)
  - [Módulo 14: Devoluciones, Cambios y Garantías](#módulo-14-devoluciones-cambios-y-garantías)
- [BLOQUE IV: CANALES, MERCADO LIBRE, OMNICANAL E INTEGRACIONES](#bloque-iv-canales-mercado-libre-omnicanal-e-integraciones)
  - [Módulo 6: Mercado Libre](#módulo-6-mercado-libre)
  - [Módulo 7: Atención al Cliente / Universal Inbox](#módulo-7-atención-al-cliente--universal-inbox)
  - [Módulo 8: Sincronización de Canales](#módulo-8-sincronización-de-canales)
  - [Módulo 9: Alertas y Centro de Notificaciones](#módulo-9-alertas-y-centro-de-notificaciones)
  - [Módulo 10: Envíos Multicanal y Logística de Despacho](#módulo-10-envíos-multicanal-y-logística-de-despacho)
  - [Módulo 16: Administración de Contenido Web (CMS Storefront)](#módulo-16-administración-de-contenido-web-cms-storefront)
  - [Módulo 17: Integraciones del Ecosistema](#módulo-17-integraciones-del-ecosistema)
  - [Módulo 21: Marketing Hub y Crecimiento Digital B2C](#módulo-21-marketing-hub-y-crecimiento-digital-b2c)
- [BLOQUE V: GOBERNANZA, REPORTES, SOPORTE Y MEJORA CONTINUA](#bloque-v-gobernanza-reportes-soporte-y-mejora-continua)
  - [Módulo 15: Reportes, Estadísticas y Command Center](#módulo-15-reportes-estadísticas-y-command-center)
  - [Módulo 18: Solución de Incidencias y Soporte Técnico](#módulo-18-solución-de-incidencias-y-soporte-técnico)
  - [Módulo 19: Roles y Responsabilidades Operativas (Matriz RACI)](#módulo-19-roles-y-responsabilidades-operativas-matriz-raci)
  - [Módulo 20: Mantenimiento, Respaldos y Actualizaciones](#módulo-20-mantenimiento-respaldos-y-actualizaciones)

---

# BLOQUE I: SEGURIDAD, ACCESOS Y USUARIOS

## Módulo 1: Acceso y Usuarios

### 1.1 Objetivo del Módulo
Garantizar el control estricto de accesos, resguardar la confidencialidad de la información comercial y asegurar que cada colaborador de Importadora Euro opere con los permisos acordes a sus funciones operativas.

### 1.2 URLs de Acceso al Sistema
- **Portal de Acceso General:** `https://admin.importadoraeuro.com/portal` (o `http://localhost:4200/portal` en entorno local).
- **Inicio de Sesión:** `https://admin.importadoraeuro.com/login`.
- **Activación de Cuenta de Colaborador:** `https://admin.importadoraeuro.com/activate`.

### 1.3 Matriz de Roles y Niveles de Permiso
El sistema opera bajo un esquema de control de acceso basado en roles (RBAC):

| Rol en Plataforma | Código de Rol | Módulos Accesibles | Restricciones Específicas |
| :--- | :--- | :--- | :--- |
| **Super Administrador** | `SUPER_ADMIN` | Acceso irrestricto a todos los módulos: Admin, Operaciones, Command Center, Marketing, Care, Integraciones y Dev Tools. | Exclusivo para Dirección General y Liderazgo de TI. |
| **Administrador** | `ADMIN` | Catálogo, Pedidos, Clientes, Staff, Marketing, Almacenes, Promociones y Configuración básica. | No puede alterar llaves API críticas de integraciones ni bases de datos de producción. |
| **Operaciones / Almacén** | `OPERATIONS` | Cola de Pedidos, Fulfillment (Picking/Packing), Inventario, Kardex, Recepción de Mercancía y Localizador. | Sin acceso a estados financieros consolidados del Command Center ni configuración de usuarios. |
| **Gerente Operativo** | `MANAGER` | Operaciones, Pedidos, Compras, Precios, Aprobaciones operativas y Reportes de canal. | Sin modificación de permisos globales de usuarios ni llaves criptográficas. |
| **Ventas / Comercial** | `SALES` | Catálogo de productos, Clientes, Prospectos Distribuidores y levantamiento de pedidos manuales. | Solo lectura en costos de importación y sin acceso a módulo de configuración de sistemas. |
| **Atención a Clientes** | `CARE` | Universal Inbox (WhatsApp, Mercado Libre, Messenger), Clientes, Registro de incidencias y garantías. | Sin acceso a edición de precios ni emisión de transferencias bancarias. |
| **Marketing Digital** | `MARKETING` | Banners, Blog, Cupones QR, Campañas, Tracking Pixels, SEO y atribución. | Sin acceso a despacho de mercancía ni alteración de stock físico. |

### 1.4 Procedimiento de Alta de Colaboradores (Staff)
1. Inicie sesión con un usuario con rol `SUPER_ADMIN` o `ADMIN`.
2. En el menú lateral de navegación, seleccione **Staff** (`/admin/staff`).
3. Haga clic en el botón superior derecho **+ Nuevo Colaborador**.
4. Complete el formulario con los siguientes campos obligatorios:
   - **Nombre completo** (ej. *Juan Pérez Gómez*).
   - **Correo institucional** (debe ser el correo oficial `@importadoraeuro.com` o el autorizado por la empresa).
   - **Teléfono móvil / WhatsApp** (para doble factor o notificaciones).
   - **Rol asignado** (seleccionar de la lista desplegable según la matriz RBAC).
   - **Almacén predeterminado** (ej. *Matriz San Luis Potosí*).
5. Haga clic en **Guardar y Enviar Invitación**.
6. El sistema generará automáticamente un enlace seguro de activación y lo enviará al correo del colaborador.
7. El colaborador recibirá el mensaje con asunto *«Bienvenido a la Plataforma de Importadora Euro»*, hará clic en la liga hacia `/activate`, definirá su contraseña personal (mínimo 8 caracteres, al menos una mayúscula y un número) y quedará activo.

### 1.5 Procedimiento de Baja o Desactivación Inmediata
1. Ingrese a **Staff** (`/admin/staff`).
2. Localice al colaborador mediante el buscador rápido por nombre o correo.
3. En la columna de acciones del usuario, haga clic en el icono de **Opciones (⋮)** y seleccione **Desactivar Cuenta**.
4. El sistema solicitará confirmación: *«¿Está seguro de revocar inmediatamente el acceso a [Nombre]?»*. Confirme la acción.
5. El sistema revocará las sesiones activas en Firebase Auth y deshabilitará los tokens de acceso en menos de 10 segundos, impidiendo cualquier lectura o modificación adicional.

---

# BLOQUE II: GESTIÓN DE CATÁLOGO, PRODUCTOS, PRECIOS E INVENTARIO

## Módulo 2: Alta, Baja y Modificación de Productos

### 2.1 Navegación en Pantalla
- **Listado Maestro:** Menú Lateral > **Productos** (`/admin/products`).
- **Creación:** Botón **+ Nuevo Producto** (`/admin/products/new`).
- **Edición:** Clic sobre cualquier SKU o botón de lápiz en la tabla (`/admin/products/:id/edit`).

### 2.2 Estructura y Campos Obligatorios de Producto
Para llantas y artículos de Importadora Euro, la ficha técnica debe capturarse con precisión para garantizar la correcta visualización en la tienda y la búsqueda facetada:

| Campo | Obligatorio | Descripción y Ejemplo |
| :--- | :---: | :--- |
| **SKU / Código Interno** | Sí | Identificador alfanumérico único (ej. `PRX-1207017-SPT`). No puede repetirse. |
| **Nombre del Producto** | Sí | Nombre comercial completo (ej. *Llanta Praxis 120/70-17 Sport TT*). |
| **Slug (URL Amigable)** | Sí | Generado automáticamente a partir del nombre (ej. `llanta-praxis-120-70-17-sport-tt`). |
| **Marca** | Sí | Seleccionar de la lista (ej. *Praxis*, *EuroTire*). Administrable en `/admin/brands`. |
| **Categoría Principal** | Sí | Seleccionar según uso: *Todo Terreno, Scooter, Deportivas, Turismo, Carretera*. |
| **Ancho de Llanta** | Sí | Medida milimétrica nominal (ej. `120`). |
| **Perfil / Serie** | Sí | Relación de aspecto porcentual (ej. `70`). |
| **Diámetro de Rin** | Sí | Medida en pulgadas del rin (ej. `17`). |
| **Índice de Carga y Velocidad**| Sí | Código técnico de capacidad (ej. `58W`). |
| **Tipo de Montaje** | Sí | `TL` (Tubeless / Sin cámara) o `TT` (Tube Type / Con cámara). |
| **Posición** | Sí | *Delantera (Front), Trasera (Rear)* o *Ambas*. |
| **Descripción y Beneficios** | Sí | Párrafo descriptivo destacando agarre en mojado, durabilidad y tecnología de compuesto. |
| **Imágenes del Producto** | Sí | Mínimo 1 imagen principal con fondo blanco o transparente neutro (relación 1:1, formato WebP o PNG optimizado, máx. 1200x1200px). |

### 2.3 Subida y Gestión de Fotografías
1. Dentro del formulario del producto, localice el bloque **Galería de Medios**.
2. Arrastre las imágenes directamente al área punteada o haga clic en **Seleccionar desde la Biblioteca**.
3. La primera imagen con el distintivo **Principal** será la portada en la tienda web y en el listado de Mercado Libre.
4. Puede reordenar las imágenes secundarias arrastrándolas lateralmente.

### 2.4 Estados del Producto y Desactivación
- **Activo:** Visible de inmediato para compra en la Tienda Web y disponible para sincronización omnicanal.
- **Borrador (Draft):** Guardado en el panel para revisión interna, no visible para clientes en la tienda.
- **Oculto / Desactivado:** Para productos agotados temporalmente o fuera de temporada. Mantiene el historial de pedidos previos sin mostrarse en el catálogo público.
- *Nota operativa:* No elimine físicamente productos que cuenten con pedidos históricos asociados para preservar la integridad de reportes contables. Utilice siempre el estado **Desactivado**.

---

## Módulo 3: Inventario y Control de Existencias

### 3.1 Consulta de Existencias en Tiempo Real
- Acceda a **Operaciones > Inventario** (`/operations/inventory`).
- El panel muestra el stock consolidado por SKU, segmentado por:
  - **Stock Físico:** Llantas presentes físicamente en racks y bodegas.
  - **Stock Comprometido:** Llantas pertenecientes a pedidos web o Mercado Libre en proceso de preparación.
  - **Stock Disponible para Venta:** `Físico - Comprometido`. Este es el valor que se publica en la tienda web.
  - **En Tránsito:** Mercancía amparada en órdenes de compra a proveedor que aún no arriba a almacén.

### 3.2 Auditoría por Kardex
1. Desde el listado de inventario, haga clic en el botón **Kardex** de cualquier producto (`/operations/inventory/kardex/:productId`).
2. Se desplegará la bitácora cronológica inmutable con cada movimiento:
   - Fecha y hora exacta.
   - Tipo de movimiento: *Entrada por Compra, Salida por Venta Web, Salida por Mercado Libre, Ajuste de Conteo, Devolución*.
   - Folio de pedido o recepción asociado.
   - Cantidad movida y saldo resultante.
   - Usuario responsable del movimiento.

### 3.3 Conteos Cíclicos y Ajustes Manuales
- **Ruta:** `/operations/cycle-counting`.
- Procedimiento para cuadre físico:
  1. Haga clic en **+ Nuevo Conteo Cíclico**.
  2. Seleccione el pasillo o la familia de productos a auditar (ej. *Llantas Scooter Rines 10-12*).
  3. El personal de almacén ingresa el conteo ciego pieza por pieza.
  4. El sistema compara el conteo contra el saldo teórico del sistema y genera el reporte de variaciones.
  5. Una vez validado por el Gerente de Operaciones, se hace clic en **Aprobar y Asentar Ajuste**, actualizando el stock y registrando la diferencia en el Kardex.

---

## Módulo 4: Precios, Descuentos y Promociones

### 4.1 Administración y Constructor de Precios
- **Ruta:** **Operaciones > Pricing > Constructor de Precios** (`/operations/pricing/constructor`) y **Tabla de Precios** (`/operations/pricing/grid`).
- La plataforma maneja una arquitectura de precios multicanal:
  - **Precio de Lista (PVP Web):** Precio para consumidor final en la tienda web con IVA incluido.
  - **Precio Promocional / Oferta Web:** Precio especial directo al consumidor final con indicación visual de ahorro tachado.
  - **Precio Mercado Libre:** Calculado dinámicamente o fijado contemplando la comisión de venta de la plataforma y el costo del envío incluido.

### 4.2 Configuración de Cupones de Descuento
1. Ingrese a **Admin > Cupones** (`/admin/coupons`) o **Marketing > Cupones & QR** (`/marketing/coupons`).
2. Haga clic en **+ Nuevo Cupón**.
3. Configure los parámetros:
   - **Código del cupón:** (ej. `BIENVENIDO10`, `BUENFIN2026`).
   - **Tipo de descuento:** *Porcentaje* (ej. 10%) o *Monto fijo en MXN* (ej. $200 MXN).
   - **Monto mínimo de compra:** (ej. $1,500 MXN).
   - **Límite de usos:** Por usuario único o límite global de redenciones.
   - **Vigencia:** Fecha y hora exacta de inicio y fin.
   - **Generar Código QR:** Al activar esta opción, el sistema genera automáticamente un QR descargable en alta resolución listo para imprimir en flyers promocionales o compartir en redes sociales.
4. Haga clic en **Crear Cupón**.

### 4.3 Promociones Temporales y Banners
- **Ruta:** `/admin/promotions`.
- Permite programar promociones directas sobre categorías completas (ej. *15% de descuento en toda la línea Off-Road Praxis durante el fin de semana*).
- Al concluir la fecha y hora de vigencia programada, el motor de precios restablece de forma automática los precios regulares sin intervención humana.

---

# BLOQUE III: OPERACIONES, PEDIDOS, PAGOS Y LOGÍSTICA

## Módulo 5: Pedidos y Flujo de Ventas

### 5.1 Ciclo de Vida del Pedido
Todo pedido ingresado en la plataforma sigue un flujo controlado y auditable:

```
[Compra en Tienda Web / Mercado Libre / Amazon México]
          │
          ▼
   (PENDING_PAYMENT) ──► Pago declinado o expirado ──► [CANCELLED]
          │
          ▼ (Pago verificado o venta aprobada en marketplace)
   (PAYMENT_APPROVED)
          │
          ▼
   (PROCESSING / EN COLA) ──► Filtro por Canal (Web / MeLi / Amazon)
          │
          ▼
   (PICKING) ──► Recolección física en racks por inspección visual (Sin Escáner)
          │
          ▼
   (PACKED)  ──► Flejado en cruz + Etiqueta térmica (Skydropx / MeLi / Amazon)
          │
          ▼
   (SHIPPED) ──► Entrega a camioneta de colecta con manifiesto firmado
          │
          ▼
   (DELIVERED) ──► Confirmación de entrega al cliente vía webhook
```

### 5.2 Operación de la Cola de Pedidos
- **Ruta:** **Operaciones > Pedidos** (`/operations/orders`).
- La pantalla clasifica los pedidos en pestañas de estado: *Nuevos por Atender, En Preparación, Listos para Envío, En Tránsito y Completados*.
- Al hacer clic en un pedido, se abre la vista de **Fulfillment** (`/operations/orders/:id`), donde se visualizan:
  - Datos del comprador (nombre, teléfono, correo).
  - Dirección de entrega completa con código postal validado.
  - Ítems solicitados con foto, SKU y ubicación en pasillo de almacén.
  - Comprobante y método de pago utilizado.
  - Canal de compra (Tienda Web, Mercado Libre, Amazon México) y etiqueta logística asignada.

### 5.3 Modificación y Cancelación Justificada
- Si un cliente solicita cambio de dirección antes del despacho: se puede editar directamente en la ficha del pedido en el botón **Modificar Dirección**.
- Si un pedido debe cancelarse (por solicitud del comprador o falta de inventario):
  1. Haga clic en **Opciones del Pedido > Cancelar Pedido**.
  2. Seleccione el motivo estandarizado (*Cancelación por cliente, Detección de fraude, Falta de stock*).
  3. Confirme la acción. El sistema reintegrará automáticamente el stock comprometido al inventario disponible y detonará el reembolso si el pago ya había sido procesado.

---

## Módulo 11: Clientes y CRM

### 11.1 Directorio y Expediente del Cliente
- **Ruta:** `/admin/customers` y `/operations/customers`.
- El sistema cuenta con un CRM integrado donde cada cliente tiene un perfil consolidado:
  - Historial completo de compras realizadas y estados.
  - **Métricas Reales de Compra:** Se visualiza el total de compras completadas (`completedOrdersCount`) y el valor acumulado (LTV), excluyendo pedidos cancelados o con pago rechazado para evitar distorsiones en los datos contables.
  - Direcciones frecuentes de envío registradas.
  - Historial de modelos y rodadas adquiridas para recomendaciones futuras.

### 11.2 Registro de Vehículos, Medidas Habituales y Atención B2C
- En el comercio electrónico minorista de llantas, conocer el tipo de vehículo del cliente permite ofrecer recomendaciones hiper-personalizadas:
  - **Registro de Medidas Habituales:** Consulta de combinaciones comunes por cliente particular (ej. 120/70-17 delantera y 160/60-17 trasera).
  - **Recomendación Proactiva de Par:** Si el comprador adquiere solo la llanta delantera, el asesor puede sugerirle en posventa la llanta trasera compatible con compuesto parejo.
  - **Fidelización y Cupones de Recompra:** Creación de cupones exclusivos vinculados a su cuenta para premiar su lealtad tras periodos de rodamiento.

---

## Módulo 12: Pasarelas de Pago y Transacciones

### 12.1 Métodos de Pago Habilitados
La tienda web cuenta con los métodos de pago estándar para el mercado mexicano:
1. **Tarjetas de Crédito y Débito (Stripe & Mercado Pago):** Procesamiento inmediato con protocolo 3D Secure contra fraudes.
2. **Mercado Pago Checkout Pro:** Permite pago con saldo en cuenta de Mercado Pago y meses sin intereses configurables.
3. **Pago en Efectivo / Tiendas de Conveniencia (OXXO):** Generación de código de barras / referencia digital. El pedido permanece en `PENDING_PAYMENT` hasta que la tienda de conveniencia confirma el pago mediante webhook (máximo 48 horas de vigencia).
4. **Transferencia Bancaria SPEI:** Generación de CLABE interbancaria única o instrucciones de depósito bancario directo a cuenta de Importadora Euro.

### 12.2 Validación de Pagos y Monitoreo
- Para pagos con tarjeta y pasarela: la aprobación es 100% automática en tiempo real vía Webhook seguro. El pedido cambia a `PAYMENT_APPROVED` en menos de 3 segundos tras la autorización bancaria.
- Para pagos por transferencia bancaria manual (si aplica):
  1. El cliente envía el comprobante bancario (formato CEP Banxico o PDF de transferencia).
  2. El área de Finanzas valida el ingreso en la banca electrónica corporativa.
  3. Ingrese al pedido en `/operations/orders/:id`, haga clic en **Validar Pago Manual**, capture la clave de rastreo de Banxico y confirme el pedido a estado aprobado.

---

## Módulo 13: Envíos, Logística y Generación de Guías

### 13.1 Promesa de Entrega al Cliente
- **Plazo Estándar de Entrega:** **3 a 5 días hábiles** a nivel nacional a partir de la confirmación del pago.
- Este plazo se encuentra homologado en las políticas de la tienda web, correos de confirmación y en la sección de preguntas frecuentes.

### 13.2 Integración Logística con Skydropx
- La plataforma está conectada con el servicio multicourier de **Skydropx**, el cual cotiza y despacha con las principales paqueterías de México: *Estafeta, Redpack, FedEx, DHL, Paquetexpress*.

### 13.3 Proceso de Picking, Packing y Generación de Guías
1. Desde la vista del pedido en preparación (`/operations/orders/:id`), revise la lista de llantas a recolectar.
2. Haga clic en **Iniciar Surtido (Picking)**.
3. Una vez recolectadas físicamente las llantas, proceda al área de empaque:
   - Las llantas deben flejarse o embalarse conforme a las especificaciones de paquetería para evitar rechazos en ruta.
   - El sistema calcula el peso volumétrico según las dimensiones del SKU (`(Largo x Ancho x Alto) / 5000`).
4. Haga clic en el botón **Generar Guía de Envío**.
5. El sistema se comunica con Skydropx, selecciona la paquetería óptima con cobertura al código postal destino y genera el archivo PDF de la guía.
6. Haga clic en **Imprimir Guía**: imprima en impresora térmica estándar (etiqueta 4x6 pulgadas) y adhiérala firmemente a la banda de rodamiento de la llanta empacada.
7. El sistema registra el número de guía (tracking number), actualiza el estado del pedido a `SHIPPED` y envía automáticamente un correo electrónico y notificación WhatsApp al cliente con el enlace de rastreo en vivo.

---

## Módulo 14: Devoluciones, Cambios y Garantías

### 14.1 Política de Garantía Praxis / Importadora Euro
- Cobertura contra defectos de fabricación en compuestos de hule, desprendimiento de banda de rodamiento o deformaciones de fábrica.
- No cubre daños por pinchaduras de clavos, cortes en banquetas, montaje inadecuado sin equipo profesional o uso de presiones indebidas.

### 14.2 Procedimiento de Atención de Garantías o Devoluciones
1. El cliente reporta la solicitud a través del WhatsApp Oficial (`+52 444 194 6502`) o correo de soporte, adjuntando fotografías claras del número de serie DOT de la llanta, profundidad de piso y el área afectada.
2. El agente de Customer Care registra el ticket en el sistema vinculándolo al pedido original.
3. Si la solicitud es preliminarmente procedente:
   - Se genera una guía de retorno prepagada en Skydropx para que el cliente entregue la llanta en una sucursal de paquetería.
4. Al arribar la llanta al almacén de San Luis Potosí, el personal de recepción ingresa a **Operaciones > Recepción** (`/operations/receiving`).
5. El perito técnico de llantas dictamina el caso:
   - **Garantía Aprobada:** Se emite reposición de llanta nueva o nota de crédito / reembolso al cliente. La llanta dañada se da de baja del inventario bajo concepto *«Garantía - Scrap / Desecho»*.
   - **Garantía Declinada:** Se elabora dictamen técnico documentado y se notifica al cliente explicando la causa física del daño.

---

# BLOQUE IV: CANALES, MERCADO LIBRE, OMNICANAL E INTEGRACIONES

## Módulo 6: Mercado Libre

### 6.1 Arquitectura de la Conexión
La plataforma se comunica de manera bidireccional con la API oficial de Mercado Libre mediante autenticación OAuth 2.0.
- **Ruta de Control:** **Operaciones > Canales > Mercado Libre** (`/operations/channels/mercadolibre`).
- **Mapeo de Publicaciones:** **Operaciones > Mapeo de SKUs por Canal** (`/operations/channel-listings`).

### 6.2 Sincronización de Catálogo y Publicaciones
- Cada publicación en Mercado Libre (Item ID ej. `MLM123456789`) está vinculada al SKU maestro de Importadora Euro.
- Cuando se actualiza el stock disponible en el almacén matriz, el sistema envía una solicitud push a Mercado Libre actualizando las existencias disponibles de forma casi instantánea, evitando ventas sin inventario (overselling).

### 6.3 Atención de Mensajes y Preguntas de Mercado Libre
- Las preguntas previas a la compra y los mensajes de posventa ingresan automáticamente al **Universal Inbox** (`/customer-care/inbox`).
- Los agentes pueden responder directamente desde la plataforma sin necesidad de abrir la aplicación de Mercado Libre.
- **Botón «Marcar como atendido»:** Si una pregunta ya fue respondida externamente o no requiere respuesta comercial adicional, el asesor puede marcarla directamente con este botón para retirarla de la bandeja de pendientes.

---

## Módulo 7: Atención al Cliente / Universal Inbox

### 7.1 Bandeja Centralizada Omnicanal
- **Ruta:** **Atención al Cliente > Inbox** (`/customer-care/inbox`).
- La plataforma unifica los siguientes canales en una sola interfaz fluida:
  - **WhatsApp Oficial de Ventas:** Línea directa `+52 444 194 6502`.
  - **Mercado Libre:** Preguntas de publicaciones y mensajería de compras.
  - **Facebook Messenger e Instagram DM:** Mensajes recibidos en la página oficial.
  - **Telegram Bot:** Soporte corporativo.
  - **Chat Web:** Consultas directas de compradores navegando en la tienda.

### 7.2 Envío de Fichas Técnicas y Respuestas Rápidas
- Los operadores cuentan con una barra de herramientas en la parte inferior del chat para:
  - Adjuntar directamente la **Ficha Técnica en PDF** de cualquier modelo Praxis.
  - Compartir la **Lista de Precios** autorizada o el catálogo digital completo.
  - Enviar enlaces directos de compra en la tienda web con el producto preseleccionado en el carrito.
- **Tipificación:** Cada conversación puede clasificarse como: *Venta Nueva, Duda Técnica, Seguimiento de Envío, Prospecto Distribuidor, Garantía*. Al seleccionar *Prospecto Distribuidor*, el contacto se sincroniza de forma inmediata con el CRM comercial.

---

## Módulo 8: Sincronización de Canales

### 8.1 Frecuencias y Mecanismos de Sincronización
La plataforma utiliza un modelo híbrido para garantizar que los datos estén siempre al día sin sobrecargar los servidores:

| Tipo de Información | Frecuencia | Mecanismo Técnico |
| :--- | :--- | :--- |
| **Nuevos Pedidos Web** | Tiempo Real (< 2 seg) | Firestore Reactive Triggers & Cloud Functions. |
| **Nuevos Pedidos Mercado Libre** | Tiempo Real (< 15 seg) | Webhooks oficiales de Mercado Libre. |
| **Mensajería Omnicanal** | Tiempo Real (< 5 seg) | Webhooks de Meta Cloud API y Mercado Libre. |
| **Actualización de Stock hacia Canales** | Inmediata tras venta | Cloud Function despacha actualización a APIs externas. |
| **Barrido Preventivo de Conciliación** | Cada 15 minutos | Cloud Task periódica que valida discrepancias de inventario. |
| **Precios y Catálogo** | Al guardar cambios | Sincronización manual o por lotes desde el panel. |

### 8.2 Manejo de Errores y Reconexión
- Si la API de Mercado Libre o Skydropx experimenta intermitencias externas, el sistema encola las peticiones pendientes con un algoritmo de reintento exponencial (exponential backoff).
- Cualquier falla que no pueda resolverse tras 5 reintentos genera una alerta roja en el Centro de Notificaciones y registra el código de error exacto en **Admin > Logs** (`/admin/logs`).

---

## Módulo 9: Alertas y Centro de Notificaciones

### 9.1 Centro de Notificaciones en el Hub de Operaciones
- Ubicado en la barra superior de **Operaciones** (`NotificationBellComponent`).
- Cuenta con un contador visual de color ámbar/rojo y sonido discreto de notificación para las siguientes alertas prioritarias:
  1. **Nuevo Pedido Recibido:** Redirecciona directamente a la Cola de Pedidos (`/operations/orders`).
  2. **Mensaje Nuevo en Inbox:** Redirecciona a la conversación activa en Customer Care (`/customer-care/inbox`).
  3. **Nuevo Prospecto de Distribuidor:** Redirecciona a la solicitud en Distribuidores (`/admin/distributors`).
  4. **Stock Crítico / Bajo Mínimo:** Alerta cuando un SKU clave tiene menos de 4 unidades disponibles.
  5. **Falla de Pago o Envío:** Notificación para intervención inmediata del supervisor.

---

## Módulo 10: Envíos Multicanal y Logística de Despacho

### 10.1 Colectas y Formatos de Guías por Canal de Venta
El despacho diario de pedidos desde el almacén central de San Luis Potosí abarca 3 esquemas logísticos diferenciados:
- **Tienda Web Eurollantas:** Guías emitidas a través de la integración con **Skydropx** (`FedEx`, `Estafeta`, `Paquetexpress` o `Redpack`). Se seleccionan automáticamente por cobertura y tiempo de tránsito hacia el código postal del comprador.
- **Mercado Libre:** Etiquetas térmicas oficiales de **Mercado Envíos** (formato 4x6 pulgadas). Se descargan e imprimen directamente desde la orden y se entregan a la unidad de colecta oficial de Mercado Libre.
- **Amazon México:** Etiquetas de envío bajo esquema **Amazon MFN** (cumplimiento directo por el vendedor) gestionadas con transportistas integrados (Amazon Logistics o DHL Express).

### 10.2 Protocolo de Corte Matutino y Entrega con Manifiesto
1. **Corte de Pedidos de Anoche (08:30 hrs):** Consolidación de órdenes acumuladas durante la tarde y noche en los 3 canales para priorizar el surtido según la hora límite de recolección de cada paquetería.
2. **Inspección Física en Racks:** Verificación visual de medidas (ej. 120/70-17), especificación TL/TT y código DOT reciente.
3. **Flejado de Seguridad:** Flejado perimetral en cruz (+) para llantas individuales o 3 vueltas de fleje resistente para juegos delantero/trasero.
4. **Pegado de Etiquetas:** La etiqueta se adhiere exclusivamente en la banda de rodamiento de la llanta protegida con cinta transparente.
5. **Manifiesto Firmado:** Cada transportista debe firmar el manifiesto con fecha, hora, número de bultos y matrícula de la unidad.

---

## Módulo 16: Administración de Contenido Web (CMS Storefront)

### 16.1 Modificación de Banners y Mensajes Destacados
- **Ruta:** **Admin > Temas / Configuración** (`/admin/themes`, `/admin/settings`).
- Desde este panel, el personal autorizado de Sistemas, Mercadotecnia y Comercial puede actualizar:
  - **Banner Principal de Tienda:** Imagen de fondo, títulos promocionales y enlaces de destino.
    - *Especificaciones de Diseño:* Medida recomendada de 1920x600 px (Desktop) y 800x800 px (Mobile), formato WebP o PNG optimizado, peso menor a 350 KB.
  - **Llamados a la Acción (CTAs):** Textos de botones flotantes (ej. *«Comprar Ahora»*, *«Llantas Praxis»*).
  - **Enlaces a Tiendas Oficiales:** Actualización de las URLs hacia Mercado Libre y Amazon.
  - **Teléfono Oficial de WhatsApp:** Configurado en `+52 444 194 6502`, con mensaje predeterminado codificado para facilitar la respuesta inmediata.

### 16.2 Publicación de Artículos de Blog
- **Ruta:** **Admin > Blog** (`/admin/blog`).
- Permite redactar y programar artículos educativos sobre mantenimiento de llantas, seguridad en carretera y novedades de producto, optimizados con etiquetas meta para posicionamiento en motores de búsqueda (SEO).

### 16.3 Gestión de Materiales Descargables
- Los recursos descargables para clientes y distribuidores se encuentran alojados en la plataforma bajo la secuencia oficial:
  1. **Catálogo Oficial Praxis 2026** (`catalogo-praxis-2026.pdf`).
  2. **Fichero de Aplicaciones por Modelo de Moto** (`fichero-aplicaciones-praxis-2026.pdf`).
  3. **Lista de Precios Autorizada** (`lista-precios-praxis-2026.pdf`).
  4. **Material Promocional y Recursos Visuales** (`material-promocional-praxis.zip`).
- Para actualizar cualquiera de estos archivos, el administrador ingresa a **Admin > PDFs** (`/admin/pdfs`), selecciona el documento correspondiente y sube la nueva versión. La liga de descarga pública se actualizará automáticamente sin necesidad de editar código.

---

## Módulo 17: Integraciones del Ecosistema

### 17.1 Mapa de Integraciones Activas
- **Panel de Monitoreo:** **Admin > Integraciones** (`/admin/integrations`).

```
                    ┌────────────────────────────────────────┐
                    │    PLATAFORMA IMPORTADORA EURO         │
                    └──────────────────┬─────────────────────┘
                                       │
        ┌──────────────┬───────────────┼───────────────┬──────────────┐
        │              │               │               │              │
        ▼              ▼               ▼               ▼              ▼
 ┌─────────────┐ ┌───────────┐ ┌───────────────┐ ┌───────────┐ ┌─────────────┐
 │ Pasarelas   │ │ Logística │ │ Marketplaces  │ │ Omnicanal │ │ Facturación │
 │ de Pago     │ │           │ │               │ │           │ │             │
 │ - Stripe    │ │- Skydropx │ │- MercadoLibre │ │- Meta WA  │ │- SW Sapien  │
 │ - Merc.Pago │ │  (FedEx/  │ │  (API OAuth)  │ │- Telegram │ │  (PAC SAT)  │
 │ - SPEI      │ │  Estafeta)│ │- Amazon       │ │- Web Chat │ │- SAP B1 REST│
 └─────────────┘ └───────────┘ └───────────────┘ └───────────┘ └─────────────┘
```

### 17.2 Procedimiento de Renovación de Llaves y Credenciales
- Cada integración cuenta con un módulo de diagnóstico individual en el panel de administración (`skydropx-debug`, `mp-debug`, `sw-debug`, `sap-debug`).
- Si una paquetería o pasarela genera nuevas credenciales de producción:
  1. El personal de TI con rol `SUPER_ADMIN` accede a la vista de configuración correspondiente.
  2. Ingresa las nuevas llaves en los campos encriptados.
  3. Presiona el botón **Probar Conexión (Ping)**.
  4. Si el semáforo responde en color verde con código HTTP 200, se guarda la configuración sin interrumpir el servicio a los clientes.

---

## Módulo 21: Marketing Hub y Crecimiento Digital B2C

### 21.1 Tablero de Rendimiento de Marketing (`/marketing/dashboard`)
El **Marketing Hub** es el centro de comando para la tracción comercial y conversión en línea de Grupo Euro:
- **Métricas de Embudo:** Sesiones de visitantes, productos agregados a la canasta (`cartAdds`), pedidos pagados (`orders`), facturación atribuida e índice de conversión web (`CR%`).
- **Filtros Temporales:** Visualización dinámica de métricas *MTD (Mes en curso)*, *Mes Anterior* y *YTD (Año acumulado)* con variaciones porcentuales (Deltas).
- **Atribución de Canales:** Desglose del volumen monetario generado por cada medio de atracción (búsqueda directa, redes sociales, campañas digitales y WhatsApp).

### 21.2 Inteligencia Artificial y Visibilidad Web (`/marketing/ai-analytics`)
- Monitorea en tiempo real el tráfico y las ventas originadas por recomendaciones de buscadores de IA Generativa: **ChatGPT Search**, **Perplexity AI**, **Google Gemini**, **Microsoft Copilot** y **Claude**.
- Identifica las fichas de producto que los modelos de IA citan con mayor frecuencia ante consultas de compatibilidad técnica de motocicletas.
- Análisis de perfil técnico: desglose por plataforma móvil vs escritorio, navegador y estado geográfico del visitante en la República Mexicana.

### 21.3 Recuperación de Carritos Abandonados (`/marketing/abandoned-carts`)
- **Detección Reactiva:** Identifica carritos inactivos con más de 60 minutos sin interacción.
- **Clasificación por Valor:** Segmenta en carritos de ticket bajo (< $1,500 MXN), medio ($1,500 a $4,000 MXN) y alto (> $4,000 MXN / paquetes y llantas prémium).
- **Trazabilidad (Customer Journey):** Permite al asesor visualizar las llantas exactas que el comprador apartó y el punto en el que detuvo la compra.
- **Protocolo de Recuperación:** Envío de recordatorio personalizado con enlace directo para finalizar la compra en un clic y cupón de incentivo express.

### 21.4 WhatsApp Engagement y Difusiones Meta (`/marketing/whatsapp`)
- Conexión oficial vía Meta Cloud API en el número de ventas de Importadora Euro (`+52 444 194 6502`).
- Métricas de apertura, lectura y clics en enlaces de fichas técnicas de llantas.
- Creación de campañas masivas segmentadas para lanzamientos de modelos, promociones de temporada y descuentos de quincena.

### 21.5 Cupones Dinámicos y Códigos QR Vectoriales (`/marketing/coupons`)
- Generación de cupones de descuento (porcentaje o monto fijo) con control de vigencia y límite de usos.
- **Descarga de QR Vectorial:** Archivos SVG y PNG de alta resolución listos para material publicitario impreso (flyers, carteles de talleres mecánicos y revistas de motociclismo).
- **Trazabilidad de Escaneos (`/marketing/coupons/qr/:id`):** Registro de cada escaneo con fecha, hora, dispositivo móvil y tasa de redención efectiva en compras.

### 21.6 Analítica de Búsquedas y Brechas de Catálogo (`/marketing/busquedas`)
- **Términos Más Frecuentes:** Ranking de medidas y marcas más consultadas por los compradores.
- **Brechas de Catálogo (Búsquedas con Cero Resultados):** Identifica qué medidas o compuestos están buscando activamente los visitantes pero no están disponibles en bodega, orientando las futuras compras a fábrica e importaciones de contenedores.
- **Mapa de Calor:** Días y horarios con mayor actividad de búsqueda en el e-commerce.

### 21.7 Segmentación Inteligente de Clientes (`/marketing/segments`)
- Creación de audiencias dinámicas por perfil: *Uso Urbano / Mensajería (125cc-150cc)*, *Aventura / Doble Propósito*, *Deportivas / Pista* y *Clientes VIP*.
- Permite lanzar promociones y paquetes de llantas dirigidos exclusivamente a la audiencia interesada sin impactar el precio regular del catálogo.

---
# BLOQUE V: GOBERNANZA, REPORTES, SOPORTE Y MEJORA CONTINUA

## Módulo 15: Reportes, Estadísticas y Command Center

### 15.1 Tablero de Control Ejecutivo (Command Center)
- **Ruta:** **Command Center > Dashboard** (`/command-center/dashboard`) y **Mission Control** (`/command-center/mission-control`).
- Provee a Dirección General una visión integral y en tiempo real del desempeño de la empresa:
  - **Ventas Consolidadas:** Ingresos brutos, devoluciones, descuentos otorgados e ingreso neto real.
  - **Margen de Utilidad Bruta:** Calculado a partir del costo de adquisición y el precio de venta efectivo.
  - **Desempeño por Canal:** Comparativa de volumen de facturación Tienda Web vs Mercado Libre.
  - **Ticket Promedio:** Gasto medio por pedido y promedio de unidades de llantas por compra.

### 15.2 Reportes de Inventario y Rotación
- **Ruta:** `/command-center/inventory-analytics` y `/operations/abc-analysis`.
- **Clasificación ABC:** Identifica las llantas tipo «A» (20% de los modelos que representan el 80% de las ventas, como las medidas universales para motos utilitarias de trabajo 125cc-150cc y 250cc), permitiendo priorizar órdenes de compra a fábrica para evitar roturas de stock.
- **Reporte de Lento Movimiento:** Alerta sobre modelos con más de 90 días sin ventas para detonar campañas de descuento o paquetes con el área de Marketing.

### 15.3 Exportación de Datos a Excel / CSV
- En todos los módulos de reportes, pedidos e inventario se encuentra el botón **Exportar Reporte (CSV/Excel)**.
- Al pulsarlo, el sistema genera la hoja de cálculo con todos los filtros aplicados en pantalla, permitiendo cruces analíticos directos por parte del equipo contable.

---

## Módulo 18: Solución de Incidencias y Soporte Técnico

### 18.1 Matriz de Severidad de Incidencias

| Nivel de Severidad | Definición | Ejemplos | Tiempo de Respuesta Objetivo |
| :---: | :--- | :--- | :---: |
| **S1 — Crítica** | Plataforma completamente inaccesible o interrupción total en la recepción de pagos / pedidos. | Tienda web fuera de línea, pasarelas de pago declinan el 100% de transacciones. | Menor a 1 hora |
| **S2 — Operativa** | Una funcionalidad relevante está degradada pero existen mecanismos alternativos para operar. | Falla temporal al generar guías con una paquetería específica, demora en sincronización de mensajes de Mercado Libre. | Menor a 4 horas |
| **S3 — Menor / Cosmética** | Inconveniente visual o de contenido que no impide la venta ni la operación logística. | Error ortográfico en un banner, desalineación visual de un icono en dispositivos móviles específicos. | Menor a 24 horas |

### 18.2 Formato Estándar para Reporte de Incidencias
Para levantar un reporte de soporte con el proveedor tecnológico o equipo interno de TI, el colaborador debe recopilar la siguiente información:
1. **URL exacta** donde ocurrió la incidencia (ej. `https://admin.importadoraeuro.com/operations/orders/ORD-2026-0042`).
2. **Usuario y Rol** que reporta el caso.
3. **Folio afectado:** SKU de producto, número de pedido o ID de cliente.
4. **Captura de pantalla o video corto** donde se observe el mensaje de error arrojado por el sistema.
5. **Pasos para reproducir:** Explicación secuencial de los clics realizados antes del error.

---

## Módulo 19: Roles y Responsabilidades Operativas (Matriz RACI)

La siguiente matriz establece formalmente las responsabilidades operativas entre las distintas áreas de Grupo Euro y el Proveedor Tecnológico:

> **Definiciones:**  
> **R (Responsible):** Quien realiza la actividad.  
> **A (Accountable):** Quien aprueba y rinde cuentas del resultado.  
> **C (Consulted):** Quien provee información o validación técnica.  
> **I (Informed):** Quien es notificado del resultado.

| Actividad / Proceso Operativo | E-commerce / MKT | Comercial / Ventas | Almacén / Logística | Finanzas / Conciliación | TI Interno | Proveedor Tecnológico |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Alta y actualización de productos y fichas técnicas** | **R / A** | C | I | I | I | C |
| **Definición de precios de venta y promociones** | C | **R** | I | **A** | I | I |
| **Gestión de banners, textos y contenidos web** | **R / A** | C | I | I | I | C |
| **Atención de compradores y asesoría técnica B2C** | I | **R / A** | I | C | I | I |
| **Operación del Universal Inbox y WhatsApp** | C | **R** | C | I | I | C |
| **Preparación de pedidos (Picking y Packing)** | I | I | **R / A** | I | I | I |
| **Generación de guías de envío y despacho a paquetería**| I | I | **R / A** | I | I | C |
| **Recepción física y conteos de inventario** | I | I | **R / A** | C | I | I |
| **Conciliación bancaria de pasarelas de pago** | I | I | I | **R / A** | I | C |
| **Despacho multicanal y entrega a colectas (MeLi/Amazon/Web)** | I | I | **R / A** | I | C | C |
| **Gestión de altas y bajas de cuentas de usuario** | I | I | I | I | **R / A** | C |
| **Monitoreo de infraestructura y servidores nube** | I | I | I | I | C | **R / A** |
| **Mantenimiento correctivo y resolución de bugs** | I | I | I | I | C | **R / A** |

---

## Módulo 20: Mantenimiento, Respaldos y Actualizaciones

### 20.1 Política de Respaldos de Información (Backups)
- **Base de Datos Operativa (Cloud Firestore):** Se ejecutan copias de seguridad automáticas diarias administradas por la infraestructura de Google Cloud con recuperación en un punto del tiempo (Point-in-Time Recovery).
- **Archivos y Fotografías (Cloud Storage):** Respaldo multirregional con redundancia geográfica para garantizar que las imágenes de catálogo y documentos fiscales nunca se pierdan ante contingencias de hardware.

### 20.2 Ventanas de Mantenimiento y Despliegues
- Las actualizaciones del sistema y mejoras evolutivas se liberan en horarios de bajo tráfico comercial (típicamente entre las **23:00 hrs y las 04:00 hrs**, hora del centro de México).
- Cualquier intervención que requiera un reinicio breve de servicios será notificada al personal operativo con al menos 24 horas de antelación.

### 20.3 Plan de Continuidad Operativa
En caso de intermitencia general en conexiones de red o proveedores de paquetería:
1. Las órdenes recibidas quedan resguardadas en la base de datos distribuida sin pérdida de información.
2. Los comprobantes de pago de las pasarelas se almacenan en las cuentas madre de Stripe y Mercado Pago.
3. Al restablecerse la conectividad, el motor de conciliación procesa automáticamente la cola de sincronización acumulada, permitiendo al almacén reanudar el empaque y despacho sin duplicidades de pedido.

---

*Fin del Manual Maestro de Operación y Administración.*  
*Grupo Euro / Importadora Euro — Plataforma Digital 2026.*
