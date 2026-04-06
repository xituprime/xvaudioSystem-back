# Auditoría API — compatibilidad con el front React (Vite)

## URL base y prefijo `/api`

- **Convención por defecto:** todas las rutas REST viven bajo **`/api/...`** (por ejemplo `http://127.0.0.1:5000/api/auth/login`).
- **Proxy Vite típico:** `VITE_API_URL=/api` → el front llama a `http://localhost:3000/api/...` y el proxy reenvía a `http://127.0.0.1:5000/api/...`.
- **Proxy que quita `/api`:** si el front usa `VITE_PROXY_STRIP_API=true`, el backend debe exponer las mismas rutas **sin** el prefijo. Activa en `.env` del servidor:

  `MOUNT_ROUTES_WITHOUT_API_PREFIX=true`

  Entonces también existen `http://127.0.0.1:5000/auth/login`, `/users/me`, `/quotes`, etc.

- **Variables útiles:** `FRONTEND_URL` (orígenes CORS, separados por coma), `REPORT_TIMEZONE` (día de reportes, por defecto `America/Guatemala`), `VERIFY_LINK_BASE` + `AUTH_VERIFY_PATH` (enlace en el correo de verificación).

**Rutas canónicas del perfil y cotizaciones (sin cambiar el front):**

- Perfil: **`/api/users/me`** (también **`/api/user/me`** por alias).
- Cotizaciones: **`/api/quotes`** (`/mine`, `/:id`, etc.).
- Respaldo adicional del perfil: **`/api/auth/me`** (mismos GET/PATCH que `/users/me`).

No hace falta `VITE_API_USER_ME` ni `VITE_API_QUOTES_BASE` salvo que quieras rutas personalizadas.

---

## Tabla: requisito vs implementación

| Área | Ruta / comportamiento | Estado |
|------|------------------------|--------|
| Auth | `POST /api/auth/register` body `{ email, password, name }` | OK |
| Auth | `POST /api/auth/login` body `{ email, password }` | OK |
| Auth | Correo no verificado → 403 con mensaje claro | OK (si SMTP configurado y usuario con `emailVerified: false`) |
| Auth | `POST /api/auth/verify-email` `{ token }` | OK |
| Auth | `GET /api/auth/verify-email?token=` | OK |
| Auth | `POST /api/auth/resend-verification` `{ email }` + rate limit | OK |
| Auth | Respuesta con `token`, `accessToken`, `user` (`id`, `email`, `name`, `role`) | OK |
| Perfil | `GET/PATCH /api/users/me` | OK |
| Perfil | `PATCH /api/users/me/password` `{ currentPassword, newPassword }` | OK |
| Perfil | Alias `GET/PATCH /api/user/me`, `/api/auth/me` | OK |
| Cotizaciones | `POST /api/quotes` (cliente), items + mensaje | OK |
| Cotizaciones | `GET /api/quotes/mine` | OK |
| Cotizaciones | `GET /api/quotes` admin + `?status=` | OK |
| Cotizaciones | `GET /api/quotes/:id` dueño o admin | OK |
| Cotizaciones | `PATCH /api/quotes/:id` admin | OK |
| Cotizaciones | `POST .../accept` / `reject` desde `offered` | OK |
| Ventas | `POST /api/sales` con `items` o `products`, aliases de id/cantidad | OK |
| Ventas | Nombre comprador: `customerName`, `buyerName`, `clientName`, `nombreCliente` | OK |
| Ventas | `quoteId` / `quote_id` opcional | OK |
| Reportes | `GET /api/sales/reports/day` con claves compatibles (`totalSales`, `ventasHoy`, `gananciaDia`, etc.) | OK |
| Reportes | `GET /api/sales/reports/profits` con alias numéricos | OK |
| CORS | Orígenes desde `FRONTEND_URL` + localhost | OK |

---

## Ejemplos de JSON (formas reales devueltas por el API)

### `POST /api/auth/login`

```json
{
  "success": true,
  "message": "Login exitoso.",
  "user": {
    "id": "674a1b2c3d4e5f6789012345",
    "email": "cliente@example.com",
    "name": "María",
    "role": "client",
    "emailVerified": true
  },
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### `GET /api/users/me`

```json
{
  "success": true,
  "data": {
    "id": "674a1b2c3d4e5f6789012345",
    "_id": "674a1b2c3d4e5f6789012345",
    "email": "cliente@example.com",
    "name": "María",
    "role": "client",
    "phone": "5555-0000",
    "telefono": "5555-0000",
    "address": "Ciudad",
    "direccion": "Ciudad",
    "emailVerified": true,
    "email_verified": true,
    "createdAt": "2025-01-15T10:00:00.000Z"
  }
}
```

### `POST /api/quotes`

```json
{
  "success": true,
  "message": "Cotización creada.",
  "data": {
    "id": "674a1b2c3d4e5f6789012999",
    "_id": "674a1b2c3d4e5f6789012999",
    "userId": "674a1b2c3d4e5f6789012345",
    "items": [
      {
        "productId": "674a1b2c3d4e5f6789012001",
        "quantity": 2,
        "name": "Estéreo X",
        "publicPrice": 1500,
        "purchasePrice": 900,
        "subtotal": 3000
      }
    ],
    "quoteItems": [],
    "message": "Necesito instalación",
    "client_message": "Necesito instalación",
    "status": "pending",
    "adminNotes": "",
    "admin_notes": "",
    "offerMessage": "",
    "offer_message": "",
    "totalAmount": 3000,
    "totalEstimatedProfit": 1200,
    "createdAt": "2025-01-20T12:00:00.000Z",
    "updatedAt": "2025-01-20T12:00:00.000Z",
    "user": {
      "id": "674a1b2c3d4e5f6789012345",
      "name": "María",
      "email": "cliente@example.com",
      "phone": "5555-0000"
    }
  }
}
```

### `GET /api/quotes/mine`

```json
{
  "success": true,
  "data": [
    {
      "id": "674a1b2c3d4e5f6789012999",
      "userId": "674a1b2c3d4e5f6789012345",
      "items": [],
      "message": "",
      "status": "pending",
      "totalAmount": 0,
      "createdAt": "2025-01-20T12:00:00.000Z",
      "updatedAt": "2025-01-20T12:00:00.000Z"
    }
  ]
}
```

### `GET /api/quotes` (admin)

```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": "674a1b2c3d4e5f6789012999",
      "userId": "674a1b2c3d4e5f6789012345",
      "user": {
        "id": "674a1b2c3d4e5f6789012345",
        "name": "María",
        "email": "cliente@example.com",
        "phone": ""
      },
      "items": [],
      "status": "pending",
      "totalAmount": 0,
      "createdAt": "2025-01-20T12:00:00.000Z",
      "updatedAt": "2025-01-20T12:00:00.000Z"
    }
  ]
}
```

### `PATCH /api/quotes/:id` (admin)

```json
{
  "success": true,
  "message": "Cotización actualizada.",
  "data": {
    "id": "674a1b2c3d4e5f6789012999",
    "status": "offered",
    "offerMessage": "Le ofrecemos el kit a Q 2,800",
    "adminNotes": "Llamar mañana"
  }
}
```

### `POST /api/sales`

```json
{
  "success": true,
  "message": "Venta registrada correctamente.",
  "data": {
    "products": [],
    "totalAmount": 3000,
    "totalProfit": 1200,
    "receiptNumber": "REC-000042",
    "receiptUrl": "https://res.cloudinary.com/.../recibo_REC-000042_....pdf",
    "customerName": "Juan Pérez",
    "quoteId": null,
    "createdBy": {
      "_id": "...",
      "name": "Admin",
      "email": "admin@example.com"
    },
    "createdAt": "2025-01-21T15:30:00.000Z"
  }
}
```

### `GET /api/sales/reports/day`

```json
{
  "success": true,
  "count": 3,
  "summary": {
    "totalAmount": 4500,
    "totalProfit": 900,
    "totalSales": 4500,
    "sales": 3,
    "total": 4500,
    "totalVentas": 4500,
    "ventasHoy": 3,
    "ganancia": 900,
    "gananciaDia": 900,
    "totalProfit": 900,
    "gananciaTotal": 900
  },
  "data": [],
  "report": {},
  "dia": {},
  "ventas": { "count": 3, "total": 4500, "profit": 900 },
  "hoy": {},
  "meta": { "timezone": "America/Guatemala", "dayLabel": "2025-01-21" }
}
```

*(Los objetos `report`, `dia` y `hoy` repiten el mismo contenido que `summary` en la respuesta real.)*

### `GET /api/sales/reports/profits`

```json
{
  "success": true,
  "data": {
    "totalAmount": 125000,
    "totalProfit": 28000,
    "totalSales": 125000,
    "ganancia": 28000,
    "gananciaTotal": 28000,
    "gananciaDia": 28000,
    "totalProfit": 28000
  },
  "summary": {},
  "report": {}
}
```

---

## Cambios en código y datos

- **Modelo `User`:** `phone`, `address`, `emailVerified` (omitido o distinto de `false` = válido para login en usuarios antiguos).
- **Modelo `Sale`:** `customerName`, `quoteId` opcional.
- **Nuevos:** `Quote`, `VerificationToken`, rutas y controladores de usuarios y cotizaciones.
- **SMTP opcional:** si existen `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, el registro pone `emailVerified: false` y envía enlace; si no hay SMTP, los nuevos usuarios quedan verificados automáticamente.
- **Migración:** no obligatoria; Mongo acepta campos nuevos al guardar. Usuarios existentes sin `emailVerified` siguen pudiendo iniciar sesión.

---

## Si el front usa rutas no estándar

| Variable Vite | Valor ejemplo | Cuándo |
|---------------|---------------|--------|
| `VITE_API_USER_ME` | `/users/me` o `/auth/me` | Solo si no quieres la canónica `/users/me` bajo la misma base que `VITE_API_URL`. |
| `VITE_API_QUOTES_BASE` | `/cotizaciones` | Solo si montas otro prefijo en el backend (no es el caso por defecto). |

Con este servidor y `VITE_API_URL=/api`, **no es necesario** definir esas variables.
