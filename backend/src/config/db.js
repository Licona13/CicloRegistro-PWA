/**
 * Archivo: backend/src/config/db.js
 * Qué es: Conexión a MySQL
 * Para qué sirve: Abre la conexión con la base de datos y permite guardar cambios en grupo para que nada quede a medias si ocurre un error.
 */

const mysql = require('mysql2/promise');
const env = require('./env');

/**
 * Pool de conexiones InnoDB para consultas y transacciones ACID.
 */
const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  dateStrings: true,
  charset: 'utf8mb4',
});

/**
 * Ejecuta una función dentro de una transacción SQL atómica.
 * Si ocurre cualquier error, hace ROLLBACK automáticamente.
 * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<any>} fn
 */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch (_) {
      // Ignorar error secundario en rollback
    }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, withTransaction };
