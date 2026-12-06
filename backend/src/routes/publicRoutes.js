/**
 * Archivo: backend/src/routes/publicRoutes.js
 * Qué es: Rutas públicas
 * Para qué sirve: Rutas abiertas para cualquier ciclista: ver la convocatoria, inscribirse, consultar su folio, ver su comprobante y su imagen promocional.
 */

const express = require('express');
const { getPublicConvocatoria, crearInscripcion, consultarPorFolio } = require('../services/inscripcionService');
const { emitirComprobante } = require('../services/pagoEntregaService');
const { AppError } = require('../utils/normalize');

const router = express.Router();

// RF-01: Consultar convocatoria pública
router.get('/convocatoria', async (req, res, next) => {
  try {
    const idEvento = Number(req.query.id_evento || 1);
    const data = await getPublicConvocatoria(idEvento);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// RF-02..RF-06: Registrar solicitud de inscripción
router.post('/inscripciones', async (req, res, next) => {
  try {
    const result = await crearInscripcion(req.body, { actorTipo: 'publico' });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// RF-15: Consulta segura mediante folio + fecha de nacimiento
router.post('/consulta', async (req, res, next) => {
  try {
    const { folio, fecha_nacimiento } = req.body || {};
    const data = await consultarPorFolio(folio, fecha_nacimiento);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// RF-14: Emitir comprobante digital verificando folio + fecha de nacimiento
router.post('/comprobante', async (req, res, next) => {
  try {
    const { folio, fecha_nacimiento } = req.body || {};
    await consultarPorFolio(folio, fecha_nacimiento);
    const comp = await emitirComprobante(folio);
    res.json(comp);
  } catch (err) {
    next(err);
  }
});

// RF-23 / CP-17: Verificar elegibilidad de imagen promocional definitiva
router.post('/promocional', async (req, res, next) => {
  try {
    const { folio, fecha_nacimiento } = req.body || {};
    const data = await consultarPorFolio(folio, fecha_nacimiento);
    if (!data.promocional_habilitada) {
      throw new AppError(
        409,
        'PROMO_NOT_READY',
        'La imagen promocional definitiva solo puede generarse cuando la inscripción está confirmada y tiene dorsal asignado.'
      );
    }
    res.json({
      habilitada: true,
      folio: data.folio,
      participante: data.participante,
      categoria: data.categoria,
      modalidad: data.modalidad,
      codigo_dorsal: data.codigo_dorsal,
      evento: data.evento,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
