/**
 * Archivo: backend/src/routes/authRoutes.js
 * Qué es: Rutas de inicio de sesión
 * Para qué sirve: Rutas para iniciar sesión con correo y contraseña y consultar los datos del usuario conectado.
 */

const express = require('express');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { pool } = require('../config/db');
const { verifyPassword } = require('../utils/password');
const { authenticateJWT } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');
const { AppError } = require('../utils/normalize');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { correo, password } = req.body || {};
    const emailClean = String(correo || '').trim().toLowerCase();
    if (!emailClean || !password) {
      throw new AppError(400, 'MISSING_CREDENTIALS', 'Ingresa correo y contraseña.');
    }

    const [rows] = await pool.query(
      'SELECT * FROM usuarios WHERE correo = ? LIMIT 1',
      [emailClean]
    );
    if (!rows.length || rows[0].estado !== 'activo' || !verifyPassword(password, rows[0].hash_contrasena)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Credenciales inválidas o usuario inactivo.');
    }

    const user = rows[0];
    const token = jwt.sign(
      { id_usuario: user.id_usuario, rol: user.rol, nombre: user.nombre },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    await logAudit(pool, {
      idUsuario: user.id_usuario,
      actorTipo: 'usuario',
      entidad: 'usuarios',
      idRegistro: user.id_usuario,
      accion: 'INICIO_SESION',
      valoresDespues: { correo: user.correo, rol: user.rol },
    });

    res.json({
      token,
      user: {
        id_usuario: user.id_usuario,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticateJWT, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
