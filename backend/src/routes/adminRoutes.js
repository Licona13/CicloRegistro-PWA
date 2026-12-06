/**
 * Archivo: backend/src/routes/adminRoutes.js
 * Qué es: Rutas del administrador
 * Para qué sirve: Rutas que solo usa el administrador para configurar el evento, categorías, edades, rangos de números y cuentas de usuario.
 */

const express = require('express');
const { pool, withTransaction } = require('../config/db');
const { authenticateJWT, requireRoles } = require('../middleware/auth');
const { hashPassword } = require('../utils/password');
const { logAudit } = require('../utils/audit');
const { AppError, normalizeSpaces } = require('../utils/normalize');
const {
  guardarConfiguracionDorsal,
  liberarDorsalRetenido,
  consultarDisponibilidadDorsales,
} = require('../services/dorsalService');

const router = express.Router();
router.use(authenticateJWT);

// Consultar parámetros del evento
router.get('/evento/:id', requireRoles(['admin', 'operador', 'comite']), async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM eventos WHERE id_evento = ? LIMIT 1', [req.params.id]);
    if (!rows.length) throw new AppError(404, 'NOT_FOUND', 'Evento no encontrado.');
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// Actualizar políticas y parámetros del evento sin tocar código (solo admin)
router.put('/evento/:id', requireRoles(['admin']), async (req, res, next) => {
  try {
    const idEvento = Number(req.params.id);
    const result = await withTransaction(async (conn) => {
      const [prev] = await conn.query('SELECT * FROM eventos WHERE id_evento = ? FOR UPDATE', [idEvento]);
      if (!prev.length) throw new AppError(404, 'NOT_FOUND', 'Evento no encontrado.');
      const actual = prev[0];

      const {
        nombre = actual.nombre,
        fecha = actual.fecha,
        distancia_km = actual.distancia_km,
        sede = actual.sede,
        hora_entrega_kits = actual.hora_entrega_kits,
        hora_salida = actual.hora_salida,
        cuota = actual.cuota,
        bolsa_premios = actual.bolsa_premios,
        beneficios = actual.beneficios,
        fecha_referencia_edad = actual.fecha_referencia_edad,
        politica_duplicados = actual.politica_duplicados,
        politica_cupo_agotado = actual.politica_cupo_agotado,
        admite_menores = actual.admite_menores,
        requiere_correo_obligatorio = actual.requiere_correo_obligatorio,
        requiere_pago_dorsal = actual.requiere_pago_dorsal,
        reutilizar_dorsal_cancelado = actual.reutilizar_dorsal_cancelado,
        aviso_version_actual = actual.aviso_version_actual,
        aviso_privacidad_texto = actual.aviso_privacidad_texto,
        estado = actual.estado,
      } = req.body || {};

      await conn.query(
        `UPDATE eventos SET
          nombre = ?, fecha = ?, distancia_km = ?, sede = ?, hora_entrega_kits = ?, hora_salida = ?,
          cuota = ?, bolsa_premios = ?, beneficios = ?, fecha_referencia_edad = ?,
          politica_duplicados = ?, politica_cupo_agotado = ?, admite_menores = ?,
          requiere_correo_obligatorio = ?, requiere_pago_dorsal = ?, reutilizar_dorsal_cancelado = ?,
          aviso_version_actual = ?, aviso_privacidad_texto = ?, estado = ?
         WHERE id_evento = ?`,
        [
          normalizeSpaces(nombre), fecha, Number(distancia_km), normalizeSpaces(sede),
          hora_entrega_kits, hora_salida, Number(cuota), Number(bolsa_premios), beneficios,
          fecha_referencia_edad, politica_duplicados, politica_cupo_agotado,
          admite_menores ? 1 : 0, requiere_correo_obligatorio ? 1 : 0,
          requiere_pago_dorsal ? 1 : 0, reutilizar_dorsal_cancelado ? 1 : 0,
          aviso_version_actual, aviso_privacidad_texto, estado, idEvento,
        ]
      );

      // Mantener reglas sincronizadas si cambia la fecha de referencia global
      if (fecha_referencia_edad !== actual.fecha_referencia_edad && req.body.propagar_fecha_reglas) {
        await conn.query(
          `UPDATE reglas_categoria r
           INNER JOIN categorias c ON c.id_categoria = r.id_categoria
           SET r.fecha_referencia = ?
           WHERE c.id_evento = ? AND r.activa = 1`,
          [fecha_referencia_edad, idEvento]
        );
      }

      const [updated] = await conn.query('SELECT * FROM eventos WHERE id_evento = ?', [idEvento]);
      await logAudit(conn, {
        idUsuario: req.user.id_usuario,
        entidad: 'eventos',
        idRegistro: idEvento,
        accion: 'ACTUALIZAR_PARAMETROS_EVENTO',
        valoresAntes: actual,
        valoresDespues: updated[0],
      });
      return updated[0];
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Listar categorías con reglas y ocupación
router.get('/categorias', requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const idEvento = Number(req.query.id_evento || 1);
    const [rows] = await pool.query(
      `SELECT c.*, r.id_regla, r.fecha_referencia, r.edad_min, r.edad_max, r.condiciones, r.version_regla,
              (SELECT COUNT(*) FROM inscripciones i
               WHERE i.id_categoria = c.id_categoria AND i.estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')) AS cupo_ocupado
       FROM categorias c
       LEFT JOIN reglas_categoria r ON r.id_categoria = c.id_categoria AND r.activa = 1
       WHERE c.id_evento = ?
       ORDER BY c.id_categoria ASC`,
      [idEvento]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// RF-07 / RF-08: Crear categoría con su regla de edad (solo admin)
router.post('/categorias', requireRoles(['admin']), async (req, res, next) => {
  try {
    const {
      id_evento = 1,
      nombre,
      modalidad,
      cupo_maximo,
      premios_referencia = '',
      estado = 'activa',
      edad_min = 18,
      edad_max = 99,
      fecha_referencia = null,
      condiciones = '',
    } = req.body || {};

    if (!normalizeSpaces(nombre) || !['Varonil', 'Femenil'].includes(modalidad) || Number(cupo_maximo) < 1) {
      throw new AppError(400, 'INVALID_CATEGORY_DATA', 'Nombre, modalidad y cupo máximo (> 0) son obligatorios.');
    }
    if (Number(edad_min) > Number(edad_max)) {
      throw new AppError(400, 'INVALID_AGE_RULE', 'La edad mínima no puede ser mayor que la edad máxima.');
    }

    const created = await withTransaction(async (conn) => {
      const [evRows] = await conn.query('SELECT fecha_referencia_edad FROM eventos WHERE id_evento = ?', [id_evento]);
      if (!evRows.length) throw new AppError(404, 'EVENT_NOT_FOUND', 'Evento no encontrado.');
      const refDate = fecha_referencia || evRows[0].fecha_referencia_edad;

      const [catRes] = await conn.query(
        `INSERT INTO categorias (id_evento, nombre, modalidad, cupo_maximo, premios_referencia, estado)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id_evento, normalizeSpaces(nombre), modalidad, Number(cupo_maximo), premios_referencia, estado]
      );
      const idCategoria = catRes.insertId;

      await conn.query(
        `INSERT INTO reglas_categoria (id_categoria, fecha_referencia, edad_min, edad_max, condiciones, version_regla, activa)
         VALUES (?, ?, ?, ?, ?, 1, 1)`,
        [idCategoria, refDate, Number(edad_min), Number(edad_max), condiciones]
      );

      await logAudit(conn, {
        idUsuario: req.user.id_usuario,
        entidad: 'categorias',
        idRegistro: idCategoria,
        accion: 'CREAR_CATEGORIA',
        valoresDespues: { nombre, modalidad, cupo_maximo, edad_min, edad_max, refDate },
      });

      return { id_categoria: idCategoria, nombre, modalidad, cupo_maximo, edad_min, edad_max };
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Actualizar categoría, cupo y nueva versión de regla (solo admin)
router.put('/categorias/:id', requireRoles(['admin']), async (req, res, next) => {
  try {
    const idCategoria = Number(req.params.id);
    const updated = await withTransaction(async (conn) => {
      const [prevRows] = await conn.query(
        `SELECT c.*, r.edad_min, r.edad_max, r.fecha_referencia, r.condiciones, r.version_regla
         FROM categorias c
         LEFT JOIN reglas_categoria r ON r.id_categoria = c.id_categoria AND r.activa = 1
         WHERE c.id_categoria = ? FOR UPDATE`,
        [idCategoria]
      );
      if (!prevRows.length) throw new AppError(404, 'NOT_FOUND', 'Categoría no encontrada.');
      const prev = prevRows[0];

      const {
        nombre = prev.nombre,
        modalidad = prev.modalidad,
        cupo_maximo = prev.cupo_maximo,
        premios_referencia = prev.premios_referencia,
        estado = prev.estado,
        edad_min = prev.edad_min ?? 18,
        edad_max = prev.edad_max ?? 99,
        fecha_referencia = prev.fecha_referencia,
        condiciones = prev.condiciones || '',
      } = req.body || {};

      if (Number(edad_min) > Number(edad_max)) {
        throw new AppError(400, 'INVALID_AGE_RULE', 'Edad mínima no puede ser mayor que edad máxima.');
      }

      await conn.query(
        `UPDATE categorias SET nombre = ?, modalidad = ?, cupo_maximo = ?, premios_referencia = ?, estado = ?
         WHERE id_categoria = ?`,
        [normalizeSpaces(nombre), modalidad, Number(cupo_maximo), premios_referencia, estado, idCategoria]
      );

      await conn.query('UPDATE reglas_categoria SET activa = 0 WHERE id_categoria = ?', [idCategoria]);
      const nextVersion = Number(prev.version_regla || 0) + 1;
      await conn.query(
        `INSERT INTO reglas_categoria (id_categoria, fecha_referencia, edad_min, edad_max, condiciones, version_regla, activa)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [idCategoria, fecha_referencia, Number(edad_min), Number(edad_max), condiciones, nextVersion]
      );

      await logAudit(conn, {
        idUsuario: req.user.id_usuario,
        entidad: 'categorias',
        idRegistro: idCategoria,
        accion: 'ACTUALIZAR_CATEGORIA_Y_REGLA',
        valoresAntes: prev,
        valoresDespues: { nombre, modalidad, cupo_maximo, estado, edad_min, edad_max, fecha_referencia, version_regla: nextVersion },
      });

      return { id_categoria: idCategoria, nombre, modalidad, cupo_maximo, estado, edad_min, edad_max, version_regla: nextVersion };
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// RF-09: Configuración de rangos de dorsales (lectura compartida, escritura solo admin)
router.get('/dorsales/config', requireRoles(['admin', 'operador', 'kits', 'comite']), async (req, res, next) => {
  try {
    const data = await consultarDisponibilidadDorsales(Number(req.query.id_evento || 1));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.post('/dorsales/config', requireRoles(['admin']), async (req, res, next) => {
  try {
    const data = await guardarConfiguracionDorsal(req.body, req.user);
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

router.put('/dorsales/config/:id', requireRoles(['admin']), async (req, res, next) => {
  try {
    const data = await guardarConfiguracionDorsal({ ...req.body, id_config: Number(req.params.id) }, req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.post('/dorsales/:id/liberar', requireRoles(['admin']), async (req, res, next) => {
  try {
    const data = await liberarDorsalRetenido(Number(req.params.id), req.body?.motivo, req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// RF-20: Gestión de usuarios administrativos (solo admin)
router.get('/usuarios', requireRoles(['admin']), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_usuario, nombre, correo, rol, estado, creado_en FROM usuarios ORDER BY id_usuario ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/usuarios', requireRoles(['admin']), async (req, res, next) => {
  try {
    const { nombre, correo, password, rol, estado = 'activo' } = req.body || {};
    if (!normalizeSpaces(nombre) || !correo || !password || !['admin', 'operador', 'pagos', 'kits', 'comite'].includes(rol)) {
      throw new AppError(400, 'INVALID_USER_DATA', 'Nombre, correo, contraseña y rol válido son obligatorios.');
    }
    const hash = hashPassword(password);
    const [ins] = await pool.query(
      'INSERT INTO usuarios (nombre, correo, hash_contrasena, rol, estado) VALUES (?, ?, ?, ?, ?)',
      [normalizeSpaces(nombre), String(correo).trim().toLowerCase(), hash, rol, estado]
    );
    await logAudit(pool, {
      idUsuario: req.user.id_usuario,
      entidad: 'usuarios',
      idRegistro: ins.insertId,
      accion: 'CREAR_USUARIO',
      valoresDespues: { nombre, correo, rol, estado },
    });
    res.status(201).json({ id_usuario: ins.insertId, nombre, correo, rol, estado });
  } catch (err) {
    next(err);
  }
});

router.patch('/usuarios/:id', requireRoles(['admin']), async (req, res, next) => {
  try {
    const idUsuario = Number(req.params.id);
    const { rol, estado, password } = req.body || {};
    const [prevRows] = await pool.query('SELECT id_usuario, nombre, correo, rol, estado FROM usuarios WHERE id_usuario = ?', [idUsuario]);
    if (!prevRows.length) throw new AppError(404, 'NOT_FOUND', 'Usuario no encontrado.');
    const prev = prevRows[0];

    const nuevoRol = rol || prev.rol;
    const nuevoEstado = estado || prev.estado;
    if (idUsuario === req.user.id_usuario && nuevoEstado === 'inactivo') {
      throw new AppError(400, 'CANNOT_DEACTIVATE_SELF', 'No puedes desactivar tu propia cuenta mientras tienes la sesión activa.');
    }
    if (password) {
      await pool.query(
        'UPDATE usuarios SET rol = ?, estado = ?, hash_contrasena = ? WHERE id_usuario = ?',
        [nuevoRol, nuevoEstado, hashPassword(password), idUsuario]
      );
    } else {
      await pool.query('UPDATE usuarios SET rol = ?, estado = ? WHERE id_usuario = ?', [nuevoRol, nuevoEstado, idUsuario]);
    }
    await logAudit(pool, {
      idUsuario: req.user.id_usuario,
      entidad: 'usuarios',
      idRegistro: idUsuario,
      accion: 'ACTUALIZAR_USUARIO',
      valoresAntes: prev,
      valoresDespues: { rol: nuevoRol, estado: nuevoEstado, password_cambiada: Boolean(password) },
    });
    res.json({ id_usuario: idUsuario, rol: nuevoRol, estado: nuevoEstado });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
