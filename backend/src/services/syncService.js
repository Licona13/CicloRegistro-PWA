/**
 * Archivo: backend/src/services/syncService.js
 * Qué es: Lógica de sincronización sin internet
 * Para qué sirve: Prepara una copia ligera de datos para consultar sin internet (sin teléfonos ni datos privados) y sube las inscripciones pendientes cuando vuelve la señal.
 */

const { pool } = require('../config/db');
const { crearInscripcion, getPublicConvocatoria } = require('./inscripcionService');

/**
 * Devuelve un snapshot autorizado y sanitizado para consulta offline en IndexedDB (RF-21 / RNF-05).
 * Nunca expone teléfono, correo, fecha de nacimiento ni contacto de emergencia.
 */
async function getOfflineSnapshot(idEvento = 1, user) {
  const convocatoria = await getPublicConvocatoria(idEvento);
  const [lista] = await pool.query(
    `SELECT i.id_inscripcion, i.folio, p.nombre, p.modalidad,
            c.id_categoria, c.nombre AS categoria,
            COALESCE(eq.nombre, 'Independiente') AS equipo,
            i.estado AS estado_inscripcion,
            COALESCE((SELECT pg.estado FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1), 'pendiente') AS estado_pago,
            d.codigo_dorsal,
            IF(ent.id_entrega IS NULL, 0, 1) AS kit_entregado
     FROM inscripciones i
     INNER JOIN participantes p ON p.id_participante = i.id_participante
     INNER JOIN categorias c ON c.id_categoria = i.id_categoria
     LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
     LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
     LEFT JOIN entregas ent ON ent.id_inscripcion = i.id_inscripcion
     WHERE i.id_evento = ?
     ORDER BY i.id_inscripcion DESC`,
    [idEvento]
  );

  return {
    sincronizado_en: new Date().toISOString(),
    sincronizado_por: user ? { nombre: user.nombre, rol: user.rol } : null,
    convocatoria,
    participantes_autorizados: lista.map((r) => ({
      ...r,
      kit_entregado: Boolean(r.kit_entregado),
    })),
  };
}

/**
 * Procesa la cola de solicitudes capturadas offline al recuperar conexión (RF-22 / CP-14).
 * Cada operación se revalida en servidor de forma independiente; los conflictos se reportan sin confirmar.
 */
async function procesarColaOffline(operaciones = [], context = {}) {
  const resultados = [];

  for (const op of operaciones) {
    const idLocal = op.id_local || op.id || null;
    try {
      if (op.tipo === 'nueva_inscripcion') {
        const res = await crearInscripcion(
          { ...op.payload, origen_registro: 'offline_sync' },
          context
        );
        resultados.push({
          id_local: idLocal,
          tipo: op.tipo,
          status: 'synced',
          folio: res.folio,
          estado: res.estado,
          mensaje: res.mensaje,
        });
      } else {
        resultados.push({
          id_local: idLocal,
          tipo: op.tipo,
          status: 'conflict',
          code: 'OPERATION_NOT_ALLOWED_OFFLINE',
          mensaje: 'Las operaciones críticas (dorsales, pagos, cupos) requieren ejecución en línea directa.',
        });
      }
    } catch (err) {
      resultados.push({
        id_local: idLocal,
        tipo: op.tipo,
        status: 'conflict',
        code: err.code || 'SYNC_CONFLICT',
        mensaje: err.message || 'Conflicto al revalidar en servidor.',
      });
    }
  }

  return {
    procesadas: resultados.length,
    sincronizadas: resultados.filter((r) => r.status === 'synced').length,
    conflictos: resultados.filter((r) => r.status === 'conflict').length,
    resultados,
  };
}

module.exports = {
  getOfflineSnapshot,
  procesarColaOffline,
};
