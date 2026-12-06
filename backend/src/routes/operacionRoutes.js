/**
 * Archivo: backend/src/routes/operacionRoutes.js
 * Qué es: Rutas de operación diaria
 * Para qué sirve: Rutas del trabajo diario: ver inscripciones, asignar dorsales, registrar pagos, entregar kits y generar comprobantes.
 */

const express = require('express');
const { pool } = require('../config/db');
const { authenticateJWT, requireRoles } = require('../middleware/auth');
const { crearInscripcion, actualizarInscripcion } = require('../services/inscripcionService');
const { asignarDorsal } = require('../services/dorsalService');
const { registrarPago, registrarEntrega, corregirEntregaAdmin, emitirComprobante } = require('../services/pagoEntregaService');

const router = express.Router();
router.use(authenticateJWT);

// Listar inscripciones con filtros y enmascaramiento de privacidad según rol (RNF-05)
router.get('/inscripciones', requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const idEvento = Number(req.query.id_evento || 1);
    const { estado, id_categoria, q, solo_duplicados } = req.query;
    const where = ['i.id_evento = ?'];
    const params = [idEvento];

    if (estado) { where.push('i.estado = ?'); params.push(estado); }
    if (id_categoria) { where.push('i.id_categoria = ?'); params.push(Number(id_categoria)); }
    if (solo_duplicados === 'true' || solo_duplicados === '1') { where.push('i.posible_duplicado = 1'); }
    if (q) {
      where.push('(i.folio LIKE ? OR p.nombre LIKE ? OR d.codigo_dorsal LIKE ? OR eq.nombre LIKE ?)');
      const like = `%${String(q).trim()}%`;
      params.push(like, like, like, like);
    }

    const canSeeContact = ['admin', 'operador'].includes(req.user.rol);
    const canSeeEmergency = ['admin', 'operador', 'kits'].includes(req.user.rol);

    const [rows] = await pool.query(
      `SELECT i.id_inscripcion, i.folio, i.fecha AS fecha_registro, i.estado AS estado_inscripcion,
              i.posible_duplicado, i.en_lista_espera, i.motivo_estado, i.origen_registro,
              p.id_participante, p.nombre, p.fecha_nacimiento, p.modalidad,
              ${canSeeContact ? 'p.telefono, p.correo,' : "'***' AS telefono, '***' AS correo,"}
              ${canSeeEmergency ? 'p.contacto_emergencia_nombre, p.contacto_emergencia_tel,' : "'Restringido' AS contacto_emergencia_nombre, '***' AS contacto_emergencia_tel,"}
              eq.nombre AS equipo,
              c.id_categoria, c.nombre AS categoria,
              d.id_dorsal, d.codigo_dorsal,
              (SELECT pg.estado FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS estado_pago,
              (SELECT pg.referencia FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS referencia_pago,
              ent.id_entrega, ent.fecha AS fecha_entrega
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
       LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
       LEFT JOIN entregas ent ON ent.id_inscripcion = i.id_inscripcion
       WHERE ${where.join(' AND ')}
       ORDER BY i.id_inscripcion DESC`,
      params
    );

    res.json(rows.map((r) => ({
      ...r,
      estado_pago: r.estado_pago || 'pendiente',
      kit_entregado: Boolean(r.id_entrega),
      posible_duplicado: Boolean(r.posible_duplicado),
      en_lista_espera: Boolean(r.en_lista_espera),
    })));
  } catch (err) {
    next(err);
  }
});

// Alta administrativa directa (por operador o admin)
router.post('/inscripciones', requireRoles(['admin', 'operador']), async (req, res, next) => {
  try {
    const result = await crearInscripcion(
      { ...req.body, origen_registro: 'admin' },
      { user: req.user, actorTipo: 'usuario' }
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// RF-12 / RN-10: Actualizar estado o cambiar categoría con trazabilidad
router.patch('/inscripciones/:id', requireRoles(['admin', 'operador']), async (req, res, next) => {
  try {
    const result = await actualizarInscripcion(Number(req.params.id), req.body, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// RF-10 / RF-11: Asignación transaccional de dorsal único
router.post('/dorsales/asignar', requireRoles(['admin', 'operador']), async (req, res, next) => {
  try {
    const result = await asignarDorsal(Number(req.body?.id_inscripcion), req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// RF-13: Registro manual de pago
router.post('/pagos', requireRoles(['admin', 'pagos']), async (req, res, next) => {
  try {
    const result = await registrarPago(req.body, req.user);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// RF-19 / CP-12: Registro único de entrega de kit y dorsal
router.post('/entregas', requireRoles(['admin', 'kits']), async (req, res, next) => {
  try {
    const result = await registrarEntrega(req.body, req.user);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/entregas/:idInscripcion/corregir', requireRoles(['admin']), async (req, res, next) => {
  try {
    const result = await corregirEntregaAdmin(Number(req.params.idInscripcion), req.body, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Comprobante desde panel administrativo
router.get('/comprobante/:folio', requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const comp = await emitirComprobante(req.params.folio);
    res.json(comp);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
