# Prompt para el frontend – XV Audio (Inventario y POS)

Usa este documento como especificación para construir el frontend que se conecte a este backend. El backend ya está implementado y corriendo; el frontend debe consumir su API y respetar roles y permisos.

---

## 1. Qué es el sistema

- **Sistema de inventario y punto de venta (POS)** para una tienda de accesorios de carro.
- Productos: Bocinas, Alarmas, Estéreos, Cámaras de reversa, Otros.
- **Dos roles:** `admin` y `client`.
- **Admin:** gestiona productos, crea ventas, ve precios de compra y ganancias, reportes.
- **Cliente:** solo puede registrarse, iniciar sesión y ver el catálogo de productos (sin ver precio de compra ni reportes).

---

## 2. Conexión con el backend

- **Base URL de la API:** `http://localhost:5000/api` (o la que uses en desarrollo; en producción la variable de entorno correspondiente).
- **Formato:** JSON en request/response, salvo subida de imágenes (ver más abajo).
- **Autenticación:** JWT en header:
  ```http
  Authorization: Bearer <token>
  ```
- Tras **login** o **registro**, el backend devuelve `token` y datos del usuario. Guarda el token (ej. `localStorage` o cookie) y envíalo en todas las peticiones que requieran estar logueado.

---

## 3. Respuestas del backend

Todas las respuestas siguen este formato:

- **Éxito:** `{ success: true, message?: string, data?: any, token?: string, count?: number, ... }`
- **Error:** `{ success: false, message: string, error?: string }`
- Códigos HTTP: 200, 201 (éxito), 400 (validación), 401 (no autorizado), 403 (sin permiso), 404 (no encontrado), 500 (error servidor).

El frontend debe leer siempre `success` y `message` y mostrar mensajes al usuario según corresponda.

---

## 4. Autenticación

### 4.1 Registro  
`POST /api/auth/register`

**Body (JSON):**
```json
{
  "name": "string",
  "email": "string",
  "password": "string",
  "role": "client" | "admin"  // opcional; por defecto "client"
}
```

**Respuesta (201):** `{ success: true, data: { _id, name, email, role, createdAt }, token }`

### 4.2 Login  
`POST /api/auth/login`

**Body (JSON):**
```json
{
  "email": "string",
  "password": "string"
}
```

**Respuesta (200):** `{ success: true, data: { _id, name, email, role, createdAt }, token }`

- Guardar `token` y usuario (ej. en estado global o contexto).
- Si el backend devuelve 401 (token expirado o inválido), redirigir a login y borrar token.

---

## 5. Productos

Base: `/api/products`

- **Listar productos:** `GET /api/products`  
  - Puede llamarse sin token (público) o con token.  
  - Si el usuario es **client** (o no hay usuario), la respuesta **no** incluye el campo `purchasePrice`.  
  - Respuesta: `{ success: true, count, data: Product[] }`

- **Ver un producto:** `GET /api/products/:id`  
  - Misma regla: cliente no ve `purchasePrice`.

- **Crear producto (solo admin):** `POST /api/products`  
  - **Recomendado:** `multipart/form-data` sin fijar `Content-Type` manualmente. Campos: `name`, `description`, `category`, `publicPrice`, `purchasePrice`, `stock`, `brand`. Archivos: varios en el campo **`images`** (mismo nombre repetido), o una sola en **`image`** o **`file`**. El backend guarda **`images: string[]`** (URLs Cloudinary). Ver `server/docs/PRODUCT_IMAGES_API.md`.  
  - JSON (sin archivos): `{ name, description?, category, publicPrice, purchasePrice, stock, brand?, images?: string[] }`.

- **Editar producto (solo admin):** `PUT /api/products/:id`  
  - Multipart: mismos campos; **`existingImages`**: string JSON con array de URLs a **conservar** (orden final = conservadas + nuevas subidas). Si **no** envías `existingImages`, se mantienen las fotos actuales y se **añaden** las nuevas. Archivos nuevos en **`images`** (o `image` / `file`). Detalle en `server/docs/PRODUCT_IMAGES_API.md`.

- **Eliminar producto (solo admin):** `DELETE /api/products/:id`

**Modelo Product (lo que puede devolver el backend):**
- `_id`, `name`, `description`, `category`, `publicPrice`, `purchasePrice` (solo si es admin), `stock`, `brand`, **`images`** (array de URLs), `imageUrl` (primera URL, compat), `createdAt`
- `category`: uno de: "Bocinas", "Alarmas", "Estéreos", "Cámaras de reversa", "Otros"

---

## 6. Ventas (POS) – Solo admin

Base: `/api/sales`. **Todas** estas rutas requieren token y rol admin.

### 6.1 Crear venta  
`POST /api/sales`

**Body (JSON):**
```json
{
  "products": [
    { "productId": "id_mongo_del_producto", "quantity": 2 },
    { "productId": "otro_id", "quantity": 1 }
  ]
}
```

- El backend valida stock, descuenta inventario, calcula totales y ganancia, genera el PDF del recibo y lo sube a Cloudinary.
- Respuesta (201): `{ success: true, data: Sale }`  
  - La venta incluye `receiptNumber`, `receiptUrl` (enlace al PDF), `totalAmount`, `totalProfit`, `products` (con nombre, cantidad, precios, subtotal, ganancia), `createdBy`, `createdAt`.

En el frontend:
- Pantalla POS: selector de productos y cantidades (usar productos con stock > 0).
- Al confirmar venta, enviar este body y mostrar éxito; opcionalmente mostrar/enlazar `receiptUrl` para descargar o abrir el recibo.

### 6.2 Reportes (solo admin)

- **Ventas del día:** `GET /api/sales/reports/day`  
  Respuesta: `{ success: true, count, summary: { totalAmount, totalProfit }, data: Sale[] }`

- **Ventas por rango de fechas:** `GET /api/sales/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD`  
  Misma estructura; `from` y `to` en formato fecha.

- **Total ganancias:** `GET /api/sales/reports/profits`  
  Respuesta: `{ success: true, data: { totalAmount, totalProfit } }`

- **Historial de ventas (paginado):** `GET /api/sales/reports/history?page=1&limit=20`  
  Respuesta: `{ success: true, count, total, page, totalPages, data: Sale[] }`

El frontend debe tener vistas de reportes solo accesibles para admin: resumen del día, selector de rango, total de ganancias e historial con paginación.

---

## 7. Comportamiento según rol

- **Cliente (`role: "client"`):**
  - Puede: registro, login, ver listado y detalle de productos.
  - No debe ver: precio de compra (`purchasePrice`), pantallas de ventas, reportes, ganancias, ni opciones de crear/editar/eliminar productos.

- **Admin (`role: "admin"`):**
  - Todo lo anterior más: crear/editar/eliminar productos (con opción de subir imagen), crear ventas (POS), ver todos los reportes y ganancias, y ver `purchasePrice` en productos.

El frontend debe:
- Ocultar o no renderizar rutas/vistas de admin cuando el usuario sea client.
- Proteger rutas (ej. redirigir a login si no hay token; redirigir a “home” o 403 si es client intentando acceder a /sales o /reports).

---

## 8. Resumen de lo que debe hacer el frontend

1. **Auth:** pantallas de registro y login; guardar token y usuario; enviar `Authorization: Bearer <token>` en peticiones que lo requieran; logout (borrar token y estado de usuario).
2. **Productos (catálogo):** listado y detalle; si el usuario es admin, mostrar también precio de compra y acciones de editar/eliminar/crear.
3. **Productos (admin):** formularios crear/editar con campos del modelo y subida de imagen (multipart o URL); no usar base64 para imágenes.
4. **POS (admin):** pantalla para armar una venta (productos + cantidades), enviar `POST /api/sales` y mostrar resultado y opcionalmente enlace al recibo (`receiptUrl`).
5. **Reportes (admin):** ventas del día, por rango, total de ganancias, historial paginado; usar los endpoints indicados.
6. **Manejo de errores:** leer `success` y `message` de cada respuesta y mostrar mensajes claros al usuario; manejar 401 (cerrar sesión o redirigir a login).
7. **Roles:** ocultar o bloquear acceso a funcionalidad admin para usuarios con rol `client`.

---

## 9. Stack sugerido (opcional)

- React (o Next.js si se prefiere).
- Estado: Context API o Redux/Zustand para usuario y token.
- Peticiones: `fetch` o axios; base URL configurable por variable de entorno.
- Rutas protegidas según auth y rol.
- Formularios: controlados; para multipart (imagen de producto) usar `FormData` y no enviar `Content-Type` manual (el navegador lo pone con el boundary).

Con esto, el frontend debe poder integrarse con el backend existente y comportarse según roles y permisos definidos aquí.
