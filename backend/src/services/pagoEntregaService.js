/**
 * Archivo: backend/src/services/pagoEntregaService.js
 * Qué es: Lógica de pagos, entregas y comprobantes
 * Para qué sirve: Reglas para validar pagos hechos por fuera, registrar una sola vez la entrega del kit y generar el comprobante con el estado real.
 */

const { pool, withTransaction } = require('../config/db');
const { AppError } = require('../utils/normalize');
const { logAudit } = require('../utils/audit');

/**
 * Registra o valida manualmente un pago (RF-13 / RN-12 / RN-14).
 */
async function registrarPago(payload, user) {
  const {
    id_inscripcion,
    importe,
    metodo = 'transferencia',
    referencia,
    estado = 'validado',
    observaciones = '',
  } = payload || {};

  if (!id_inscripcion || importe == null || !String(referencia || '').trim()) {
    throw new AppError(400, 'MISSING_PAYMENT_FIELDS', 'Inscripción, importe y referencia son obligatorios.');
  }
  if (!['efectivo', 'transferencia', 'deposito', 'cortesia', 'otro'].includes(metodo)) {
    throw new AppError(400, 'INVALID_PAYMENT_METHOD', 'Método de pago inválido.');
  }
  if (!['pendiente', 'validado', 'observado', 'rechazado'].includes(estado)) {
    throw new AppError(400, 'INVALID_PAYMENT_STATE', 'Estado de pago inválido.');
  }

  return withTransaction(async (conn) => {
    const [inscRows] = await conn.query(
      `SELECT i.*, c.cupo_maximo, c.nombre AS categoria_nombre
       FROM inscripciones i
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       WHERE i.id_inscripcion = ?
       FOR UPDATE`,
      [id_inscripcion]
    );
    if (!inscRows.length) {
      throw new AppError(404, 'INSCRIPTION_NOT_FOUND', 'Inscripción no encontrada.');
    }
    const insc = inscRows[0];
    if (['cancelada', 'rechazada'].includes(insc.estado)) {
      throw new AppError(400, 'INELIGIBLE_STATE', `No se puede registrar pago sobre una inscripción ${insc.estado}.`);
    }

    const [prevPagos] = await conn.query(
      `SELECT * FROM pagos WHERE id_inscripcion = ? ORDER BY id_pago DESC LIMIT 1 FOR UPDATE`,
      [id_inscripcion]
    );
    if (prevPagos.length && prevPagos[0].estado === 'validado' && estado !== 'validado' && user.rol !== 'admin') {
      throw new AppError(403, 'PAYMENT_LOCKED', 'Un pago validado solo puede ser revertido o corregido por el Administrador principal.');
    }

    const [insPago] = await conn.query(
      `INSERT INTO pagos (id_inscripcion, importe, metodo, referencia, estado, validado_por, observaciones)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id_inscripcion,
        Number(importe),
        metodo,
        String(referencia).trim(),
        estado,
        estado === 'validado' ? user.id_usuario : null,
        String(observaciones || '').trim() || null,
      ]
    );

    let nuevoEstadoInsc = insc.estado;
    if (estado === 'validado') {
      // Si aún no está confirmada ni con dorsal, avanzar a confirmada verificando cupo
      if (['solicitud_recibida', 'en_revision', 'pendiente_de_pago', 'pago_validado'].includes(insc.estado)) {
        await conn.query('SELECT id_categoria FROM categorias WHERE id_categoria = ? FOR UPDATE', [insc.id_categoria]);
        const [capRows] = await conn.query(
          `SELECT COUNT(*) AS ocupados FROM inscripciones
           WHERE id_categoria = ? AND id_inscripcion <> ? AND estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')`,
          [insc.id_categoria, id_inscripcion]
        );
        if (Number(capRows[0].ocupados) < Number(insc.cupo_maximo)) {
          nuevoEstadoInsc = 'confirmada';
        } else {
          nuevoEstadoInsc = 'pago_validado';
        }
        await conn.query(
          `UPDATE inscripciones SET estado = ?, motivo_estado = ? WHERE id_inscripcion = ?`,
          [nuevoEstadoInsc, `Pago ${referencia} validado por ${user.nombre}`, id_inscripcion]
        );
      }
    } else if (estado === 'pendiente' && ['solicitud_recibida', 'en_revision'].includes(insc.estado)) {
      nuevoEstadoInsc = 'pendiente_de_pago';
      await conn.query(
        `UPDATE inscripciones SET estado = 'pendiente_de_pago', motivo_estado = 'En espera de validación de pago' WHERE id_inscripcion = ?`,
        [id_inscripcion]
      );
    }

    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'pagos',
      idRegistro: insPago.insertId,
      accion: 'REGISTRAR_PAGO',
      valoresAntes: prevPagos[0] || null,
      valoresDespues: {
        id_inscripcion,
        folio: insc.folio,
        importe: Number(importe),
        metodo,
        referencia: String(referencia).trim(),
        estado_pago: estado,
        estado_inscripcion: nuevoEstadoInsc,
      },
    });

    return {
      id_pago: insPago.insertId,
      id_inscripcion,
      folio: insc.folio,
      estado_pago: estado,
      estado_inscripcion: nuevoEstadoInsc,
    };
  });
}

/**
 * Registra la entrega única de kit y dorsal (RF-19 / RN-13 / CP-12).
 */
async function registrarEntrega(payload, user) {
  const {
    id_inscripcion,
    kit_entregado = true,
    dorsal_entregado = true,
    observaciones = '',
  } = payload || {};

  if (!id_inscripcion) {
    throw new AppError(400, 'MISSING_INSCRIPTION', 'Debes indicar la inscripción a entregar.');
  }

  return withTransaction(async (conn) => {
    const [inscRows] = await conn.query(
      `SELECT i.*, e.requiere_pago_dorsal, d.codigo_dorsal
       FROM inscripciones i
       INNER JOIN eventos e ON e.id_evento = i.id_evento
       LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
       WHERE i.id_inscripcion = ?
       FOR UPDATE`,
      [id_inscripcion]
    );
    if (!inscRows.length) {
      throw new AppError(404, 'INSCRIPTION_NOT_FOUND', 'Inscripción no encontrada.');
    }
    const insc = inscRows[0];

    if (!['dorsal_asignado', 'kit_entregado'].includes(insc.estado) || !insc.codigo_dorsal) {
      throw new AppError(
        400,
        'NOT_ELIGIBLE_FOR_DELIVERY',
        'El participante aún no tiene un dorsal definitivo asignado y no es elegible para entrega.'
      );
    }

    if (insc.requiere_pago_dorsal) {
      const [paid] = await conn.query(
        `SELECT id_pago FROM pagos WHERE id_inscripcion = ? AND estado = 'validado' LIMIT 1`,
        [id_inscripcion]
      );
      if (!paid.length) {
        throw new AppError(400, 'PAYMENT_REQUIRED', 'El participante no cuenta con pago validado.');
      }
    }

    const [existingDelivery] = await conn.query(
      'SELECT * FROM entregas WHERE id_inscripcion = ? FOR UPDATE',
      [id_inscripcion]
    );
    if (existingDelivery.length) {
      throw new AppError(
        409,
        'ALREADY_DELIVERED',
        `La entrega del folio ${insc.folio} ya fue registrada el ${existingDelivery[0].fecha}. Se requiere corrección autorizada por Administrador.`
      );
    }

    const [insEnt] = await conn.query(
      `INSERT INTO entregas (id_inscripcion, kit_entregado, dorsal_entregado, id_usuario, observaciones)
       VALUES (?, ?, ?, ?, ?)`,
      [id_inscripcion, kit_entregado ? 1 : 0, dorsal_entregado ? 1 : 0, user.id_usuario, String(observaciones || '').trim() || null]
    );

    await conn.query(
      `UPDATE inscripciones SET estado = 'kit_entregado', motivo_estado = ? WHERE id_inscripcion = ?`,
      [`Kit y dorsal ${insc.codigo_dorsal} entregados`, id_inscripcion]
    );

    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'entregas',
      idRegistro: insEnt.insertId,
      accion: 'REGISTRAR_ENTREGA',
      valoresAntes: { estado_inscripcion: insc.estado },
      valoresDespues: {
        id_inscripcion,
        folio: insc.folio,
        codigo_dorsal: insc.codigo_dorsal,
        kit_entregado: Boolean(kit_entregado),
        dorsal_entregado: Boolean(dorsal_entregado),
      },
    });

    return {
      id_entrega: insEnt.insertId,
      id_inscripcion,
      folio: insc.folio,
      codigo_dorsal: insc.codigo_dorsal,
      estado_inscripcion: 'kit_entregado',
    };
  });
}

/**
 * Corrección excepcional de entrega autorizada únicamente para rol admin (CP-12).
 */
async function corregirEntregaAdmin(idInscripcion, payload, user) {
  const { kit_entregado, dorsal_entregado, observaciones = '', motivo } = payload || {};
  if (!String(motivo || '').trim()) {
    throw new AppError(400, 'REASON_REQUIRED', 'Debes especificar el motivo de la corrección de entrega.');
  }

  return withTransaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM entregas WHERE id_inscripcion = ? FOR UPDATE', [idInscripcion]);
    if (!rows.length) {
      throw new AppError(404, 'DELIVERY_NOT_FOUND', 'No existe entrega previa para corregir.');
    }
    const antes = rows[0];
    await conn.query(
      `UPDATE entregas SET kit_entregado = ?, dorsal_entregado = ?, observaciones = ?, fecha = NOW(), id_usuario = ?
       WHERE id_entrega = ?`,
      [
        kit_entregado ? 1 : 0,
        dorsal_entregado ? 1 : 0,
        `${observaciones} [Corrección: ${motivo}]`.trim(),
        user.id_usuario,
        antes.id_entrega,
      ]
    );

    await logAudit(conn, {
      idUsuario: user.id_usuario,
      entidad: 'entregas',
      idRegistro: antes.id_entrega,
      accion: 'CORREGIR_ENTREGA',
      valoresAntes: antes,
      valoresDespues: { kit_entregado, dorsal_entregado, motivo },
    });

    return { id_entrega: antes.id_entrega, corregido: true };
  });
}

/**
 * Genera y versiona un comprobante digital con distinción clara de estados (RF-14 / RN-12 / CP-11).
 */
async function emitirComprobante(folio) {
  const cleanFolio = String(folio || '').trim().toUpperCase();
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT i.id_inscripcion, i.folio, i.estado AS estado_inscripcion, i.fecha AS fecha_registro,
              e.nombre AS evento_nombre, e.fecha AS evento_fecha, e.distancia_km, e.sede,
              e.hora_entrega_kits, e.hora_salida, e.cuota,
              p.nombre AS participante, p.modalidad,
              eq.nombre AS equipo,
              c.nombre AS categoria,
              d.codigo_dorsal,
              (SELECT pg.estado FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS estado_pago,
              (SELECT pg.referencia FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS referencia_pago
       FROM inscripciones i
       INNER JOIN eventos e ON e.id_evento = i.id_evento
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
       LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
       WHERE i.folio = ?
       LIMIT 1`,
      [cleanFolio]
    );
    if (!rows.length) {
      throw new AppError(404, 'INSCRIPTION_NOT_FOUND', 'Folio no encontrado.');
    }
    const r = rows[0];
    const estadoPago = r.estado_pago || 'pendiente';
    const dorsalDef = ['dorsal_asignado', 'kit_entregado'].includes(r.estado_inscripcion) ? r.codigo_dorsal : null;

    const [verRows] = await conn.query(
      'SELECT COALESCE(MAX(version), 0) AS max_ver FROM comprobantes WHERE id_inscripcion = ?',
      [r.id_inscripcion]
    );
    const version = Number(verRows[0].max_ver) + 1;
    const folioComp = `COMP-${r.folio}-V${version}`;

    await conn.query(
      `INSERT INTO comprobantes (
        id_inscripcion, folio_comprobante, estado_inscripcion_snapshot,
        estado_pago_snapshot, codigo_dorsal_snapshot, version
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [r.id_inscripcion, folioComp, r.estado_inscripcion, estadoPago, dorsalDef, version]
    );

    return {
      folio_comprobante: folioComp,
      version,
      fecha_generacion: new Date().toISOString(),
      folio: r.folio,
      participante: r.participante,
      modalidad: r.modalidad,
      equipo: r.equipo || 'Independiente',
      categoria: r.categoria,
      estado_inscripcion: r.estado_inscripcion,
      estado_pago: estadoPago,
      referencia_pago: r.referencia_pago || null,
      codigo_dorsal: dorsalDef || 'Pendiente de asignación',
      dorsal_asignado_flag: Boolean(dorsalDef),
      evento: {
        nombre: r.evento_nombre,
        fecha: r.evento_fecha,
        distancia_km: r.distancia_km,
        sede: r.sede,
        hora_entrega_kits: r.hora_entrega_kits,
        hora_salida: r.hora_salida,
        cuota: r.cuota,
      },
      nota_legal:
        'Este comprobante acredita únicamente el estado registrado en CICLOREGISTRO PWA al momento de su emisión. No sustituye la validación de identidad, pago definitivo ni los requisitos oficiales del comité organizador.',
    };
  });
}

module.exports = {
  registrarPago,
  registrarEntrega,
  corregirEntregaAdmin,
  emitirComprobante,
};
