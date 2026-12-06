/**
 * Archivo: backend/src/config/env.js
 * Qué es: Configuración del entorno
 * Para qué sirve: Lee las configuraciones guardadas en el archivo .env (puerto, datos de MySQL y claves secretas).
 */

require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 3001),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'cicloregistro_pwa',
  },
  jwtSecret: process.env.JWT_SECRET || 'cicloregistro-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
