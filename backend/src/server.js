/**
 * Archivo: backend/src/server.js
 * Qué es: Arranque del servidor
 * Para qué sirve: Arranca el servidor del proyecto, revisa que MySQL esté conectado y lo deja escuchando peticiones.
 */

const env = require('./config/env');
const { pool } = require('./config/db');
const app = require('./app');

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log(`[DB] Conectado a MySQL (${env.db.database}@${env.db.host}:${env.db.port})`);
  } catch (err) {
    console.error('[DB] Error conectando a MySQL:', err.message);
  }

  app.listen(env.port, () => {
    console.log(`[API] CICLOREGISTRO PWA escuchando en http://localhost:${env.port}`);
  });
}

start();
