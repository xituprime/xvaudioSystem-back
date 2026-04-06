# API de Ventas (Sales) – Guía para el frontend

## Requisitos

- **Usuario logueado con rol `admin`.**  
  Las rutas de ventas están protegidas: si no envías token o el usuario no es admin, recibirás **401** o **403**.

- **Header en todas las peticiones:**
  ```http
  Authorization: Bearer <token>
  Content-Type: application/json
  ```

---

## Crear una venta

**POST** `http://localhost:5000/api/sales`

### Body (JSON)

```json
{
  "products": [
    { "productId": "673a1b2c4d5e6f7890abcdef", "quantity": 2 },
    { "productId": "673a1b2c4d5e6f7890abc123", "quantity": 1 }
  ]
}
```

- **`products`**: array con al menos un elemento.
- **`productId`**: ID del producto en MongoDB (string, 24 caracteres hex). Es el `_id` que devuelve `GET /api/products` o `GET /api/products/:id`.
- **`quantity`**: número entero ≥ 1.

### Ejemplo con fetch (React)

```javascript
const token = localStorage.getItem('token'); // o donde guardes el token

const response = await fetch('http://localhost:5000/api/sales', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  },
  body: JSON.stringify({
    products: [
      { productId: '673a1b2c4d5e6f7890abcdef', quantity: 2 },
      { productId: '673a1b2c4d5e6f7890abc123', quantity: 1 },
    ],
  }),
});

const data = await response.json();
if (data.success) {
  console.log('Venta creada:', data.data);
  console.log('Recibo PDF:', data.data.receiptUrl);
} else {
  console.error(data.message);
}
```

### Respuesta éxito (201)

```json
{
  "success": true,
  "message": "Venta registrada correctamente.",
  "data": {
    "_id": "...",
    "products": [
      {
        "productId": "...",
        "name": "Bocina X",
        "quantity": 2,
        "publicPrice": 150,
        "purchasePrice": 80,
        "subtotal": 300,
        "profit": 140
      }
    ],
    "totalAmount": 300,
    "totalProfit": 140,
    "receiptNumber": "REC-000001",
    "receiptUrl": "https://res.cloudinary.com/.../recibo_...",
    "createdBy": { "_id": "...", "name": "Admin", "email": "admin@..." },
    "createdAt": "2026-03-10T..."
  }
}
```

### Errores frecuentes

| Código | Mensaje | Causa |
|--------|---------|--------|
| 401 | No autorizado. Token no proporcionado. | No enviaste el header `Authorization: Bearer <token>`. |
| 401 | Token expirado / no válido | Token inválido o expirado. Volver a hacer login. |
| 403 | Acceso denegado. Se requiere rol de administrador. | El usuario logueado no es `admin`. |
| 400 | Debe incluir al menos un producto con productId y quantity. | Body sin `products` o array vacío. |
| 400 | Uno o más productos no existen. | Algún `productId` no existe en la base de datos. |
| 400 | La cantidad debe ser al menos 1 para "Nombre". | Alguna `quantity` es 0 o no es número. |
| 400 | Stock insuficiente para "Nombre". Disponible: X. | No hay stock suficiente para esa cantidad. |
| 500 | Error al generar el recibo... | Fallo en Cloudinary al subir el PDF (revisar .env). |

---

## Ver ventas – Reportes (solo admin)

Todas son **GET** y requieren el mismo header: `Authorization: Bearer <token>`.

### Rutas exactas (base: `http://localhost:5000` o tu API)

| Qué quieres ver | Ruta completa | Query params |
|-----------------|---------------|---------------|
| Ventas del día | `GET /api/sales/reports/day` | — |
| Ventas por rango de fechas | `GET /api/sales/reports/range` | `?from=2026-03-01&to=2026-03-10` |
| Total ganancias (todas las ventas) | `GET /api/sales/reports/profits` | — |
| Historial de ventas (paginado) | `GET /api/sales/reports/history` | `?page=1&limit=20` |

### URLs completas de ejemplo

- Ventas del día: `http://localhost:5000/api/sales/reports/day`
- Por rango: `http://localhost:5000/api/sales/reports/range?from=2026-03-01&to=2026-03-10`
- Ganancias totales: `http://localhost:5000/api/sales/reports/profits`
- Historial: `http://localhost:5000/api/sales/reports/history?page=1&limit=20`

### Respuesta de cada una

**GET /api/sales/reports/day**
```json
{
  "success": true,
  "count": 5,
  "summary": { "totalAmount": 1500, "totalProfit": 400 },
  "data": [ { "_id", "products", "totalAmount", "totalProfit", "receiptNumber", "receiptUrl", "createdBy", "createdAt" }, ... ]
}
```

**GET /api/sales/reports/range?from=2026-03-01&to=2026-03-10**
```json
{
  "success": true,
  "count": 12,
  "summary": { "totalAmount": 3200, "totalProfit": 900 },
  "data": [ ... ]
}
```

**GET /api/sales/reports/profits**
```json
{
  "success": true,
  "data": {
    "totalAmount": 15000,
    "totalProfit": 4500
  }
}
```

**GET /api/sales/reports/history?page=1&limit=20**
```json
{
  "success": true,
  "count": 20,
  "total": 45,
  "page": 1,
  "totalPages": 3,
  "data": [ ... ]
}
```

### Ejemplo en el frontend (fetch)

```javascript
const token = localStorage.getItem('token');

// Ventas del día
const resDay = await fetch('http://localhost:5000/api/sales/reports/day', {
  headers: { 'Authorization': `Bearer ${token}` },
});
const dataDay = await resDay.json();
// dataDay.data = array de ventas del día
// dataDay.summary = { totalAmount, totalProfit }

// Historial (paginado)
const resHistory = await fetch('http://localhost:5000/api/sales/reports/history?page=1&limit=10', {
  headers: { 'Authorization': `Bearer ${token}` },
});
const dataHistory = await resHistory.json();
// dataHistory.data = array de ventas
// dataHistory.totalPages, dataHistory.total
```

Si no envías el token o el usuario no es admin, recibirás **401** o **403** y `data` no vendrá. Revisa en el front que la URL sea exactamente `/api/sales/reports/...` (no `/api/reports/...`).

---

## Checklist en el frontend

1. Obtener el token del usuario logueado (admin).
2. Enviar **siempre** `Authorization: Bearer <token>` en las peticiones a `/api/sales`.
3. Enviar el body como JSON: `{ "products": [ { "productId": "<_id del producto>", "quantity": N } ] }`.
4. Usar los `_id` que devuelve la API de productos (no inventar IDs).
5. Comprobar que el usuario sea admin antes de mostrar la pantalla de ventas.
6. Leer `response.json()` y comprobar `success`; si es `false`, mostrar `message` al usuario.
