require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const saleRoutes = require('./routes/saleRoutes');
const userRoutes = require('./routes/userRoutes');
const quoteRoutes = require('./routes/quoteRoutes');
const testRoutes = require('./routes/testRoutes');
const { errorHandler } = require('./middleware/errorMiddleware');

validateEnv();

const app = express();
const PORT = process.env.PORT || 5000;

const corsOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (corsOrigins.length === 0) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

function mountCoreRoutes(prefix) {
  const p = prefix === '' ? '' : prefix.replace(/\/$/, '');
  const base = p === '' ? '' : p;

  app.use(`${base}/auth`, authRoutes);
  app.use(`${base}/products`, productRoutes);
  app.use(`${base}/sales`, saleRoutes);
  app.use(`${base}/users`, userRoutes);
  app.use(`${base}/quotes`, quoteRoutes);
  app.use(`${base}/test`, testRoutes);

  /** Fallback singular: el front reintenta /user/me */
  app.use(`${base}/user`, userRoutes);
}

mountCoreRoutes('/api');

if (String(process.env.MOUNT_ROUTES_WITHOUT_API_PREFIX).toLowerCase() === 'true') {
  mountCoreRoutes('');
}

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Ruta no encontrada.' });
});

app.use(errorHandler);

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en el puerto ${PORT}`);
      console.log(
        `Rutas API bajo /api/...${String(process.env.MOUNT_ROUTES_WITHOUT_API_PREFIX).toLowerCase() === 'true' ? ' y también sin prefijo /api (proxy strip)' : ''}`
      );
    });
  })
  .catch((err) => {
    console.error('No se pudo iniciar el servidor:', err.message);
    process.exit(1);
  });
