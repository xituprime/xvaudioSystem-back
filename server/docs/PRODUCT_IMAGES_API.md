# Productos e imágenes – Contrato API (XV Audio)

## Campos en base de datos y respuestas

- **`images`**: `string[]` – URLs en Cloudinary (canónico).
- **`imageUrl`**: `string` – Primera imagen (`images[0]`); se mantiene sincronizada en el servidor para compatibilidad.

**GET** lista y detalle devuelven siempre `images` (array) e `imageUrl` (primera URL).

---

## POST `/api/products` (admin, multipart)

- **Headers:** `Authorization: Bearer <token>`. No fijar manualmente `Content-Type` (el boundary lo pone el navegador).
- **Campos de texto:** `name`, `description`, `category`, `publicPrice`, `purchasePrice`, `stock`, `brand`.
- **Archivos:**
  - **`images`**: uno o varios archivos con el **mismo nombre de campo** `images` (FormData.append('images', file) por cada uno).
  - **Compatibilidad:** si no envías `images`, puedes enviar **`image`** o **`file`** con **una** foto (primera/única).

**Orden de subida:** si hay archivos en `images`, se suben **todos en orden** y sus URLs forman `images[]`. Si no hay ninguno en `images`, se usa `image` o `file` (una sola).

**Límites:** hasta **20** archivos en `images`; **5 MB** por archivo; tipos **JPEG, PNG, WebP** (MIME `image/jpeg`, `image/png`, `image/webp`).

---

## PUT `/api/products/:id` (admin, multipart)

- **`existingImages`** (opcional): **string JSON** con un **array de strings** (URLs completas de fotos que el usuario **quiere conservar**, en ese orden).
  - Solo se conservan URLs que **ya pertenecían** al producto (no se pueden “inyectar” URLs ajenas).
  - Cualquier URL que tenía el producto y **no** está en el array **se elimina** del producto en BD.
  - **`existingImages` no enviado** (campo ausente en el form): se **mantienen** todas las imágenes actuales y solo se **añaden** al final las nuevas subidas en este request.
  - **`existingImages` enviado como `"[]"`**: se borran todas las anteriores; el producto queda solo con las URLs de archivos **nuevos** subidos en este request (si no subes archivos, queda `images: []`).
- **Archivos nuevos:** campo **`images`** (uno o varios), igual que en POST; opcionalmente **`image`** / **`file`** si no usas `images`.

**Orden final:** primero las URLs conservadas (orden del array `existingImages`), después las nuevas subidas en este request.

---

## Multer – nombres de campo

| Campo    | Uso |
|----------|-----|
| `images` | Múltiples archivos (hasta 20) |
| `image`  | Una sola imagen (compat) |
| `file`   | Una sola imagen (compat) |

Si envías `images` y también `image`/`file`, **solo se procesan los de `images`** (no se duplica la primera con `image`/`file`).

---

## Checklist

- [x] POST acepta múltiples `images`.
- [x] POST funciona solo con `image` o `file` (una foto).
- [x] PUT acepta `existingImages` (JSON string, array de URLs a mantener).
- [x] PUT acepta nuevos archivos en `images` y los concatena: conservadas + nuevas.
- [x] Las URLs no listadas en `existingImages` se quitan del producto en BD (cuando `existingImages` se envía).
- [x] GET devuelve `images[]` e `imageUrl` (primera).

**Cloudinary:** no se borran automáticamente los recursos antiguos en la nube al quitar una URL del producto; solo se actualiza MongoDB.
