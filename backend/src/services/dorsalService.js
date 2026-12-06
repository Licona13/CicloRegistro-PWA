/**
 * Archivo: backend/src/services/dorsalService.js
 * Qué es: Lógica de dorsales
 * Para qué sirve: Reglas para guardar rangos de números sin que se empalmen y asignar el siguiente dorsal libre sin repetirlo aunque dos personas lo pidan al mismo tiempo.
 */

const { pool, withTransaction } = require('../config/db');
const { formatBib, AppError } = require('../utils/normalize');
const { logAudit } = require('../utils/audit');

/**
 * Configura o actualiza un rango de dorsales validando orden y cero traslapes (RF-09 / CP-06 / CP-07).
 */
async function guardarConfiguracionDorsal(payload, user) {
  const {
    id_config = null,
    id_evento = 1,
    id_categoria,
    prefijo,
    numero_inicial,
    numero_final,
    digitos_relleno = 3,
    estado = 'activo',
  } = payload || {};

  const cleanPrefix = String(prefijo || '').trim().toUpperCase();
  const start = Number(numero_inicial);
  const end = Number(numero_final);

  if (!id_categoria || !cleanPrefix || !Number.isInteger(start) || !Number.isInteger(end)) {
    throw new AppError(400, 'INVALID_BIB_CONFIG', 'Categoría, prefijo, número inicial y final son obligatorios.');
  }
  if (start < 1 || start > end) {
    throw new AppError(400, 'INVALID_RANGE', 'Rango inválido: el número inicial debe ser >= 1 y <= número final.');
  }

  return withTransaction(async (conn) => {
    const [cats] = await conn.query(
      'SELECT id_categoria, nombre FROM categorias WHERE id_categoria = ? AND id_evento = ? FOR UPDATE',
      [id_categoria, id_evento]
    );
    if (!cats.length) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'La categoría especificada no existe en este evento.');
    }

    // Verificar traslape con otros rangos activos del mismo evento y prefijo (CP-07)
    if (estado === 'activo') {
      const [overlaps] = await conn.query(
        `SELECT cfg.*, c.nombre AS categoria_nombre
         FROM configuracion_dorsales cfg
         INNER JOIN categorias c ON c.id_categoria = cfg.id_categoria
         WHERE cfg.id_evento = ?
           AND cfg.prefijo = ?
           AND cfg.estado = 'activo'
           AND (? IS NULL OR cfg.id_config <> ?)
           AND (? <= cfg.numero_final AND ? >= cfg.numero_inicial)
         FOR UPDATE`,
        [id_evento, cleanPrefix, id_config, id_config, start, end]
      );
      if (overlaps.length) {
        const conflict = overlaps[0];
        throw new AppError(
          409,
          'OVERLAPPING_BIB_RANGE',
          `Rango conflictivo: ${cleanPrefix}-${start}..${end} se traslapa con "${conflict.categoria_nombre}" (${conflict.prefijo}-${conflict.numero_inicial}..${conflict.numero_final}).`
        );
      }
    }

    if (id_config) {
      const [prevRows] = await conn.query(
        'SELECT * FROM configuracion_dorsales WHERE id_config = ? FOR UPDATE',
        [id_config]
      );
      if (!prevRows.length) {
        throw new AppError(404, 'CONFIG_NOT_FOUND', 'Configuración de dorsal no encontrada.');
      }
      await conn.query(
        `UPDATE configuracion_dorsales
         SET id_categoria = ?, prefijo = ?, numero_inicial = ?, numero_final = ?, digitos_relleno = ?, estado = ?
         WHERE id_config = ?`,
        [id_categoria, cleanPrefix, start, end, Number(digitos_relleno), estado, id_config]
      );
      await logAudit(conn, {
        idUsuario: user.id_usuario,
        entidad: 'configuracion_dorsales',
        idRegistro: id_config,
        accion: 'ACTUALIZAR_RANGO_DORSAL',
        valoresAntes: prevRows[0],
        valoresDespues: { id_categoria, prefijo: cleanPrefix, numero_inicial: start, numero_final: end, estado },
      });
      return { id_config, prefijo: cleanPrefix, numero_inicial: start, numero_final: end, estado };
    }

    const [ins] = await conn.query(
      `INSERT INTO configuracion_dorsales (id_evento, id_categoria, prefijo, numero_inicial, numero_final, digitos_relleno, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id_evento, id_categoria, cleanPrefix, start, end, Number(digitos_relleno), estado]
    );
    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'configuracion_dorsales',
      idRegistro: ins.insertId,
      accion: 'CREAR_RANGO_DORSAL',
      valoresAntes: null,
      valoresDespues: { id_categoria, prefijo: cleanPrefix, numero_inicial: start, numero_final: end, estado },
    });
    return { id_config: ins.insertId, prefijo: cleanPrefix, numero_inicial: start, numero_final: end, estado };
  });
}

/**
 * Motor transaccional atómico de asignación de dorsal (RF-10, RF-11, RN-07..RN-09, CP-08, CP-09).
 */
async function asignarDorsal(idInscripcion, user) {
  return withTransaction(async (conn) => {
    const [inscRows] = await conn.query(
      `SELECT i.*, e.requiere_pago_dorsal, e.reutilizar_dorsal_cancelado, c.cupo_maximo, c.nombre AS categoria_nombre
       FROM inscripciones i
       INNER JOIN eventos e ON e.id_evento = i.id_evento
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       WHERE i.id_inscripcion = ?
       FOR UPDATE`,
      [idInscripcion]
    );
    if (!inscRows.length) {
      throw new AppError(404, 'INSCRIPTION_NOT_FOUND', 'Inscripción no encontrada.');
    }
    const insc = inscRows[0];

    if (['cancelada', 'rechazada'].includes(insc.estado)) {
      throw new AppError(400, 'INELIGIBLE_STATE', `No se puede asignar dorsal a una inscripción ${insc.estado}.`);
    }

    const [existingBib] = await conn.query(
      'SELECT * FROM dorsales WHERE id_inscripcion = ? FOR UPDATE',
      [idInscripcion]
    );
    if (existingBib.length) {
      throw new AppError(409, 'BIB_ALREADY_ASSIGNED', `La inscripción ya tiene asignado el dorsal ${existingBib[0].codigo_dorsal}.`);
    }

    if (insc.requiere_pago_dorsal) {
      const [paid] = await conn.query(
        `SELECT id_pago FROM pagos WHERE id_inscripcion = ? AND estado = 'validado' LIMIT 1`,
        [idInscripcion]
      );
      if (!paid.length) {
        throw new AppError(400, 'PAYMENT_NOT_VALIDATED', 'El evento requiere pago validado antes de asignar dorsal.');
      }
    }

    // Bloquear categoría y verificar cupo (RN-05)
    await conn.query('SELECT id_categoria FROM categorias WHERE id_categoria = ? FOR UPDATE', [insc.id_categoria]);
    if (!['confirmada', 'dorsal_asignado', 'kit_entregado'].includes(insc.estado)) {
      const [capRows] = await conn.query(
        `SELECT COUNT(*) AS ocupados FROM inscripciones
         WHERE id_categoria = ? AND estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')`,
        [insc.id_categoria]
      );
      if (Number(capRows[0].ocupados) >= Number(insc.cupo_maximo)) {
        throw new AppError(409, 'QUOTA_FULL', `Cupo máximo (${insc.cupo_maximo}) agotado en "${insc.categoria_nombre}".`);
      }
    }

    // Bloquear rangos activos de la categoría para serializar solicitudes concurrentes (CP-09)
    const [configs] = await conn.query(
      `SELECT * FROM configuracion_dorsales
       WHERE id_evento = ? AND id_categoria = ? AND estado = 'activo'
       ORDER BY id_config ASC
       FOR UPDATE`,
      [insc.id_evento, insc.id_categoria]
    );
    if (!configs.length) {
      throw new AppError(400, 'NO_ACTIVE_BIB_RANGE', `No hay rango de dorsales activo configurado para "${insc.categoria_nombre}".`);
    }

    // Buscar el siguiente número disponible dentro de los rangos activos
    let chosen = null;
    for (const cfg of configs) {
      const [usedRows] = await conn.query(
        `SELECT id_dorsal, numero, estado FROM dorsales
         WHERE id_evento = ? AND prefijo = ? AND numero BETWEEN ? AND ?
         FOR UPDATE`,
        [insc.id_evento, cfg.prefijo, cfg.numero_inicial, cfg.numero_final]
      );

      const blockedNumbers = new Set();
      const reusableByNum = new Map();
      for (const r of usedRows) {
        if (r.estado === 'liberado' && insc.reutilizar_dorsal_cancelado) {
          reusableByNum.set(Number(r.numero), r.id_dorsal);
        } else {
          // 'asignado', 'retenido', o 'liberado' cuando la política prohíbe reutilizarlo
          blockedNumbers.add(Number(r.numero));
        }
      }

      for (let num = Number(cfg.numero_inicial); num <= Number(cfg.numero_final); num++) {
        if (!blockedNumbers.has(num)) {
          chosen = {
            prefijo: cfg.prefijo,
            numero: num,
            codigo_dorsal: formatBib(cfg.prefijo, num, cfg.digitos_relleno),
            reuseId: reusableByNum.get(num) || null,
          };
          break;
        }
      }
      if (chosen) break;
    }

    if (!chosen) {
      throw new AppError(409, 'BIB_RANGE_EXHAUSTED', `No quedan dorsales disponibles en el rango de "${insc.categoria_nombre}".`);
    }

    let idDorsal;
    if (chosen.reuseId) {
      await conn.query(
        `UPDATE dorsales SET id_inscripcion = ?, estado = 'asignado', fecha_asignacion = NOW() WHERE id_dorsal = ?`,
        [idInscripcion, chosen.reuseId]
      );
      idDorsal = chosen.reuseId;
    } else {
      const [insDorsal] = await conn.query(
        `INSERT INTO dorsales (id_evento, id_inscripcion, prefijo, numero, codigo_dorsal, estado)
         VALUES (?, ?, ?, ?, ?, 'asignado')`,
        [insc.id_evento, idInscripcion, chosen.prefijo, chosen.numero, chosen.codigo_dorsal]
      );
      idDorsal = insDorsal.insertId;
    }

    await conn.query(
      `UPDATE inscripciones SET estado = 'dorsal_asignado', motivo_estado = ? WHERE id_inscripcion = ?`,
      [`Dorsal ${chosen.codigo_dorsal} asignado`, idInscripcion]
    );

    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'dorsales',
      idRegistro: idDorsal,
      accion: 'ASIGNAR_DORSAL',
      valoresAntes: { estado_inscripcion: insc.estado },
      valoresDespues: {
        id_inscripcion: idInscripcion,
        folio: insc.folio,
        codigo_dorsal: chosen.codigo_dorsal,
        estado_inscripcion: 'dorsal_asignado',
      },
    });

    return {
      id_dorsal: idDorsal,
      id_inscripcion: idInscripcion,
      folio: insc.folio,
      codigo_dorsal: chosen.codigo_dorsal,
      estado_inscripcion: 'dorsal_asignado',
    };
  });
}

/**
 * Libera un dorsal retenido únicamente bajo autorización de admin (RN-11).
 */
async function liberarDorsalRetenido(idDorsal, motivo, user) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM dorsales WHERE id_dorsal = ? FOR UPDATE', [idDorsal]);
    if (!rows.length) throw new AppError(404, 'NOT_FOUND', 'Dorsal no encontrado.');
    const dorsal = rows[0];
    if (dorsal.estado !== 'retenido') {
      throw new AppError(400, 'INVALID_BIB_STATE', 'Solo se pueden liberar dorsales en estado retenido.');
    }
    await conn.query(`UPDATE dorsales SET estado = 'liberado' WHERE id_dorsal = ?`, [idDorsal]);
    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'dorsales',
      idRegistro: idDorsal,
      accion: 'LIBERAR_DORSAL_RETENIDO',
      valoresAntes: { estado: dorsal.estado, codigo_dorsal: dorsal.codigo_dorsal },
      valoresDespues: { estado: 'liberado', motivo: motivo || 'Autorizado por administrador' },
    });
    return { id_dorsal: idDorsal, codigo_dorsal: dorsal.codigo_dorsal, estado: 'liberado' };
  });
}

/**
 * Consulta disponibilidad de dorsales por configuración/rango.
 */
async function consultarDisponibilidadDorsales(idEvento = 1) {
  const [configs] = await pool.query(
    `SELECT cfg.*, c.nombre AS categoria_nombre, c.modalidad
     FROM configuracion_dorsales cfg
     INNER JOIN categorias c ON c.id_categoria = cfg.id_categoria
     WHERE cfg.id_evento = ?
     ORDER BY cfg.prefijo ASC, cfg.numero_inicial ASC`,
    [idEvento]
  );

  const [dorsales] = await pool.query(
    `SELECT id_dorsal, id_inscripcion, prefijo, numero, codigo_dorsal, estado
     FROM dorsales WHERE id_evento = ?`,
    [idEvento]
  );

  return configs.map((cfg) => {
    const total = cfg.numero_final - cfg.numero_inicial + 1;
    const enRango = dorsales.filter(
      (d) => d.prefijo === cfg.prefijo && d.numero >= cfg.numero_inicial && d.numero <= cfg.numero_final
    );
    const asignados = enRango.filter((d) => d.estado === 'asignado').length;
    const retenidos = enRango.filter((d) => d.estado === 'retenido').length;
    return {
      ...cfg,
      total_rango: total,
      asignados,
      retenidos,
      disponibles: Math.max(0, total - asignados - retenidos),
    };
  });
}

module.exports = {
  guardarConfiguracionDorsal,
  asignarDorsal,
  liberarDorsalRetenido,
  consultarDisponibilidadDorsales,
};
