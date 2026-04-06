# Auditoría del backend – XV Audio

## 1. Dotenv

- **server.js:** `require('dotenv').config()` está en la primera línea (antes de cualquier uso de `process.env`).
- **Variables usadas correctamente:**
  - `process.env.MONGO_URI` → config/db.js, validación en config/env.js
  - `process.env.JWT_SECRET` → authController, authMiddleware, validación en config/env.js
  - `process.env.CLOUDINARY_CLOUD_NAME`, `API_KEY`, `API_SECRET` → config/cloudinary.js (o `CLOUDINARY_URL`)
  - `process.env.PORT`, `process.env.JWT_EXPIRES_IN`, `process.env.BUSINESS_NAME` donde aplica

## 2. Conexión MongoDB

- **config/db.js:** Usa `mongoose.connect(process.env.MONGO_URI)` (uri validada antes).
- **Manejo de error:** Si falta `MONGO_URI` o falla la conexión, se lanza error y el proceso termina.
- **server.js:** El servidor HTTP solo se inicia después de que `connectDB()` se resuelve correctamente (`connectDB().then(() => app.listen(...))`). Si Mongo falla, no se inicia el servidor.

## 3. Configuración Cloudinary

- **config/cloudinary.js:** Usa `cloudinary.config({ cloud_name, api_key, api_secret })` con variables de entorno.
- Soporta también `CLOUDINARY_URL` (el SDK la lee del entorno si no se pasan las tres variables).
- Exporta `cloudinary` correctamente.
- No hay credenciales hardcodeadas.

## 4. Multer

- **middleware/uploadMiddleware.js:** `storage: multer.memoryStorage()`.
- **Límite:** `limits: { fileSize: 5 * 1024 * 1024 }` (5MB).
- **Tipo de archivo:** `fileFilter` acepta solo imágenes (JPEG, PNG, GIF, WebP).

## 5. Subida a Cloudinary

- Se usa `cloudinary.uploader.upload_stream()` en uploadMiddleware y en generateReceipt.
- Se usa **streamifier** para convertir buffer a stream y hacer `.pipe(stream)`.
- En Mongo se guarda **solo** `result.secure_url` (producto: array `images` y `imageUrl` espejo de la primera; venta: campo `receiptUrl`).
- No se guarda base64 en la base de datos.

## 6. Recibos PDF

- **utils/generateReceipt.js:** El PDF se genera en memoria con PDFKit (buffer).
- Se sube a Cloudinary con `resource_type: 'raw'`.
- En el modelo Sale se guarda solo el campo **receiptUrl** (string con la URL). No se guarda el PDF en base64.

## 7. Endpoints de prueba

- **GET /api/test/env**  
  Devuelve un objeto con booleanos indicando si están definidas:  
  `MONGO_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_URL`.  
  No muestra valores, solo true/false.

- **GET /api/test/cloudinary**  
  Sube un archivo de prueba (texto generado en memoria) a Cloudinary y devuelve `success: true` y la URL si la subida funciona; en caso de error, responde con 500 y mensaje controlado.

## 8. Validación y errores

- **config/env.js:** Al iniciar se validan variables requeridas (MONGO_URI, JWT_SECRET, Cloudinary). Si falta alguna, se muestra error claro y `process.exit(1)`.
- **config/db.js:** Si falla la conexión a Mongo, se lanza error y el servidor no llega a hacer `listen`.
- **Subida Cloudinary (productos/recibos):** Los controladores y middleware devuelven respuestas 500 con mensaje controlado; no se exponen detalles internos en producción.

---

**Dependencia añadida:** `streamifier` (para pipe de buffers a upload_stream de Cloudinary).

**Para probar:**  
1. `GET http://localhost:5000/api/test/env` → revisar que los booleanos sean true.  
2. `GET http://localhost:5000/api/test/cloudinary` → revisar que la subida a Cloudinary funcione.
