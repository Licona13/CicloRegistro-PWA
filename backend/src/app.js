/**
 * Archivo: backend/src/app.js
 * Qué es: Servidor principal
 * Para qué sirve: Configura el servidor web, conecta todas las rutas de la aplicación y maneja los errores cuando algo falla.
 */

const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const { AppError } = require('./utils/normalize');

const publicRoutes = require('./routes/publicRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const operacionRoutes = require('./routes/operacionRoutes');
const reporteSyncRoutes = require('./routes/reporteSyncRoutes');

const app = express();

app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'cicloregistro-backend', timestamp: new Date().toISOString() });
});

app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', reporteSyncRoutes);
app.use('/api', adminRoutes);
app.use('/api', operacionRoutes);

app.use((req, res) => {
  res.status(404).json({ code: 'ROUTE_NOT_FOUND', message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

// Manejador global de errores
app.use((err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Error de restricción UNIQUE en MySQL (p. ej. respaldo ante colisión de dorsal o correo duplicado)
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      code: 'DUPLICATE_DB_CONSTRAINT',
      message: 'Registro duplicado bloqueado por restricción de integridad en base de datos.',
    });
  }

  console.error('[API ERROR]', err);
  return res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'Error interno en el servidor.',
  });
});

module.exports = app;
