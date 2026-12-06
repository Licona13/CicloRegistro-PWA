/**
 * Archivo: backend/src/routes/reporteSyncRoutes.js
 * Qué es: Rutas de reportes y modo sin internet
 * Para qué sirve: Rutas para ver estadísticas, descargar reportes en PDF/Excel/CSV, consultar el historial y sincronizar datos guardados sin red.
 */

const express = require('express');
const { pool } = require('../config/db');
const { authenticateJWT, requireRoles } = require('../middleware/auth');
const { getDashboardStats, getReporteData, exportReporteBuffer } = require('../services/reporteService');
const { getOfflineSnapshot, procesarColaOffline } = require('../services/syncService');

const router = express.Router();

// Sincronización de cola offline pública (cuando un participante se registró sin red y reconecta)
router.post('/sync/cola-publica', async (req, res, next) => {
  try {
    const { operaciones = [] } = req.body || {};
    const result = await procesarColaOffline(operaciones, { actorTipo: 'sistema' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Rutas autenticadas de dashboard, reportes, bitácora y sincronización operativa
router.get('/dashboard', authenticateJWT, requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const data = await getDashboardStats(Number(req.query.id_evento || 1));
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/reportes/:tipo', authenticateJWT, requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const data = await getReporteData(req.params.tipo, req.query, req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/reportes/:tipo/export', authenticateJWT, requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const formato = req.query.formato || 'xlsx';
    const file = await exportReporteBuffer(req.params.tipo, formato, req.query, req.user);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.send(file.buffer);
  } catch (err) {
    next(err);
  }
});

router.get('/historial', authenticateJWT, requireRoles(['admin', 'comite']), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT h.id_historial, h.fecha, COALESCE(u.nombre, h.actor_tipo) AS actor,
              h.entidad, h.id_registro, h.accion, h.valores_antes, h.valores_despues
       FROM historial h
       LEFT JOIN usuarios u ON u.id_usuario = h.id_usuario
       ORDER BY h.id_historial DESC
       LIMIT 200`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/sync/snapshot', authenticateJWT, requireRoles(['admin', 'operador', 'pagos', 'kits', 'comite']), async (req, res, next) => {
  try {
    const data = await getOfflineSnapshot(Number(req.query.id_evento || 1), req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.post('/sync/cola', authenticateJWT, requireRoles(['admin', 'operador']), async (req, res, next) => {
  try {
    const { operaciones = [] } = req.body || {};
    const result = await procesarColaOffline(operaciones, { user: req.user, actorTipo: 'usuario' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
