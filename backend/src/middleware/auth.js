/**
 * Archivo: backend/src/middleware/auth.js
 * Qué es: Control de acceso y permisos
 * Para qué sirve: Revisa que el usuario haya iniciado sesión y comprueba si su rol tiene permiso para entrar a cada acción.
 */

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { pool } = require('../config/db');
const { AppError } = require('../utils/normalize');

/**
 * Verifica el JWT Bearer y carga el usuario activo desde la base de datos.
 */
async function authenticateJWT(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Se requiere iniciar sesión para acceder a este recurso.');
    }
    const token = authHeader.slice(7).trim();
    const payload = jwt.verify(token, env.jwtSecret);
    const [rows] = await pool.query(
      'SELECT id_usuario, nombre, correo, rol, estado FROM usuarios WHERE id_usuario = ? LIMIT 1',
      [payload.id_usuario]
    );
    if (!rows.length || rows[0].estado !== 'activo') {
      throw new AppError(401, 'INVALID_SESSION', 'Usuario inactivo o sesión inválida.');
    }
    req.user = rows[0];
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError(401, 'TOKEN_INVALID', 'Token inválido o expirado.'));
  }
}

/**
 * Exige que el usuario autenticado pertenezca a alguno de los roles permitidos (RN-06).
 * @param {string[]} roles
 */
function requireRoles(roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Sesión no autenticada.'));
    }
    if (!roles.includes(req.user.rol)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Permiso denegado. Tu rol (${req.user.rol}) no tiene acceso a esta operación.`
        )
      );
    }
    return next();
  };
}

module.exports = { authenticateJWT, requireRoles };
