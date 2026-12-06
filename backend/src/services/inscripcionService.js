/**
 * Archivo: backend/src/services/inscripcionService.js
 * Qué es: Lógica de inscripciones
 * Para qué sirve: Reglas para inscribir ciclistas: revisa campos obligatorios, calcula la edad, detecta posibles repetidos, cuida el cupo y permite cambiar de categoría.
 */

const crypto = require('crypto');
const { pool, withTransaction } = require('../config/db');
const {
  normalizeSpaces,
  normalizeForMatch,
  cleanPhone,
  calculateAge,
  AppError,
} = require('../utils/normalize');
const { logAudit } = require('../utils/audit');

const QUOTA_STATES = ['confirmada', 'dorsal_asignado', 'kit_entregado'];

/**
 * Obtiene la convocatoria pública del evento activo, categorías, reglas y cupos.
 */
async function getPublicConvocatoria(idEvento = 1) {
  const [eventos] = await pool.query(
    `SELECT id_evento, nombre, fecha, distancia_km, sede, hora_entrega_kits, hora_salida,
            cuota, bolsa_premios, beneficios, fecha_referencia_edad, politica_duplicados,
            politica_cupo_agotado, admite_menores, requiere_correo_obligatorio,
            requiere_pago_dorsal, aviso_version_actual, aviso_privacidad_texto, estado
     FROM eventos WHERE id_evento = ? LIMIT 1`,
    [idEvento]
  );
  if (!eventos.length) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Evento no encontrado.');
  }
  const evento = eventos[0];

  const [categorias] = await pool.query(
    `SELECT c.id_categoria, c.nombre, c.modalidad, c.cupo_maximo, c.premios_referencia, c.estado,
            r.id_regla, r.fecha_referencia, r.edad_min, r.edad_max, r.condiciones, r.version_regla,
            cfg.prefijo AS dorsal_prefijo, cfg.numero_inicial AS dorsal_inicio, cfg.numero_final AS dorsal_fin,
            (SELECT COUNT(*) FROM inscripciones i
             WHERE i.id_categoria = c.id_categoria
               AND i.estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')) AS cupo_ocupado,
            (SELECT COUNT(*) FROM inscripciones i
             WHERE i.id_categoria = c.id_categoria
               AND i.estado NOT IN ('cancelada', 'rechazada')) AS solicitudes_activas
     FROM categorias c
     LEFT JOIN reglas_categoria r ON r.id_categoria = c.id_categoria AND r.activa = 1
     LEFT JOIN configuracion_dorsales cfg ON cfg.id_categoria = c.id_categoria AND cfg.estado = 'activo'
     WHERE c.id_evento = ? AND c.estado = 'activa'
     ORDER BY c.id_categoria ASC`,
    [idEvento]
  );

  return {
    evento,
    categorias: categorias.map((c) => ({
      ...c,
      cupo_disponible: Math.max(0, Number(c.cupo_maximo) - Number(c.cupo_ocupado)),
    })),
    reconocimientos_especiales: [
      'Ciclista más veterano',
      'Ciclista más veterana',
      'Ciclista más joven hombre',
      'Ciclista más joven mujer',
      'Equipo más numeroso',
    ],
  };
}

/**
 * Crea una nueva inscripción validando campos, edad, categoría, duplicidad y cupo.
 */
async function crearInscripcion(payload, context = {}) {
  const {
    id_evento = 1,
    nombre,
    fecha_nacimiento,
    modalidad,
    telefono,
    correo = '',
    club = '',
    id_categoria,
    contacto_emergencia_nombre,
    contacto_emergencia_tel,
    tutor_nombre = '',
    acepta_aviso,
    origen_registro = 'web',
    excepcion_duplicado_autorizada = false,
  } = payload || {};

  const nombreClean = normalizeSpaces(nombre);
  const nombreNorm = normalizeForMatch(nombre);
  const telClean = cleanPhone(telefono);
  const emergNombreClean = normalizeSpaces(contacto_emergencia_nombre);
  const emergTelClean = cleanPhone(contacto_emergencia_tel);
  const correoClean = String(correo || '').trim().toLowerCase();
  const clubClean = normalizeSpaces(club);

  if (!nombreClean || !fecha_nacimiento || !modalidad || !telClean || !id_categoria || !emergNombreClean || !emergTelClean) {
    throw new AppError(400, 'MISSING_REQUIRED_FIELDS', 'Faltan campos obligatorios en la solicitud.');
  }
  if (!['Varonil', 'Femenil'].includes(modalidad)) {
    throw new AppError(400, 'INVALID_MODALITY', 'La modalidad debe ser Varonil o Femenil.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha_nacimiento))) {
    throw new AppError(400, 'INVALID_DATE', 'La fecha de nacimiento debe tener formato YYYY-MM-DD.');
  }
  if (telClean.length < 10 || telClean.length > 15 || emergTelClean.length < 10 || emergTelClean.length > 15) {
    throw new AppError(400, 'INVALID_PHONE', 'Los teléfonos deben contener entre 10 y 15 dígitos.');
  }
  if (correoClean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoClean)) {
    throw new AppError(400, 'INVALID_EMAIL', 'El correo electrónico no tiene un formato válido.');
  }
  if (!acepta_aviso) {
    throw new AppError(400, 'PRIVACY_NOTICE_REQUIRED', 'Debes aceptar el aviso de privacidad para continuar.');
  }

  return withTransaction(async (conn) => {
    const [eventos] = await conn.query(
      'SELECT * FROM eventos WHERE id_evento = ? LIMIT 1',
      [id_evento]
    );
    if (!eventos.length || eventos[0].estado !== 'activo') {
      throw new AppError(400, 'EVENT_CLOSED', 'El evento no está abierto a inscripciones.');
    }
    const evento = eventos[0];

    if (evento.requiere_correo_obligatorio && !correoClean) {
      throw new AppError(400, 'EMAIL_REQUIRED', 'El correo electrónico es obligatorio para este evento.');
    }

    // Bloquear categoría para lectura consistente de cupo y reglas
    const [cats] = await conn.query(
      'SELECT * FROM categorias WHERE id_categoria = ? AND id_evento = ? FOR UPDATE',
      [id_categoria, id_evento]
    );
    if (!cats.length || cats[0].estado !== 'activa') {
      throw new AppError(400, 'INVALID_CATEGORY', 'La categoría seleccionada no existe o no está activa.');
    }
    const categoria = cats[0];

    if (categoria.modalidad !== modalidad) {
      throw new AppError(
        400,
        'MODALITY_MISMATCH',
        `La modalidad ${modalidad} no corresponde a la categoría ${categoria.nombre} (${categoria.modalidad}).`
      );
    }

    const [reglas] = await conn.query(
      'SELECT * FROM reglas_categoria WHERE id_categoria = ? AND activa = 1 ORDER BY version_regla DESC LIMIT 1',
      [id_categoria]
    );
    const refDate = reglas[0]?.fecha_referencia || evento.fecha_referencia_edad;
    const edad = calculateAge(fecha_nacimiento, refDate);
    if (edad === null || edad < 0 || edad > 110) {
      throw new AppError(400, 'INVALID_BIRTHDATE', 'Fecha de nacimiento inválida.');
    }

    if (!evento.admite_menores && edad < 18) {
      throw new AppError(
        400,
        'MINORS_NOT_ALLOWED',
        `Edad calculada: ${edad} años (al ${refDate}). La convocatoria actual no admite menores de edad.`
      );
    }
    if (evento.admite_menores && edad < 18 && !normalizeSpaces(tutor_nombre)) {
      throw new AppError(
        400,
        'TUTOR_REQUIRED',
        'Para participantes menores de edad se requiere nombre completo de madre, padre o tutor.'
      );
    }

    if (reglas.length) {
      const regla = reglas[0];
      if (edad < regla.edad_min || edad > regla.edad_max) {
        throw new AppError(
          400,
          'CATEGORY_INCOMPATIBLE',
          `Edad calculada: ${edad} años (referencia ${refDate}). La categoría "${categoria.nombre}" requiere entre ${regla.edad_min} y ${regla.edad_max} años.`
        );
      }
    }

    // Detección de duplicados dentro del evento (RF-04 / RN-01 / CP-03)
    const [dupRows] = await conn.query(
      `SELECT i.id_inscripcion, i.folio, p.nombre, p.telefono, p.correo
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       WHERE i.id_evento = ?
         AND i.estado NOT IN ('cancelada', 'rechazada')
         AND (
           (p.nombre_normalizado = ? AND p.fecha_nacimiento = ?)
           OR (p.telefono = ? AND p.fecha_nacimiento = ?)
           OR (? <> '' AND p.correo = ? AND p.fecha_nacimiento = ?)
         )
       LIMIT 1`,
      [id_evento, nombreNorm, fecha_nacimiento, telClean, fecha_nacimiento, correoClean, correoClean, fecha_nacimiento]
    );

    let posibleDuplicado = 0;
    let estadoInicial = 'solicitud_recibida';
    let motivoEstado = 'Solicitud registrada en línea';
    let duplicadoFolio = null;

    if (dupRows.length) {
      duplicadoFolio = dupRows[0].folio;
      if (evento.politica_duplicados === 'bloquear' && !(excepcion_duplicado_autorizada && context.user?.rol === 'admin')) {
        throw new AppError(
          409,
          'DUPLICATE_REGISTRATION',
          `Posible inscripción duplicada detectada con el folio ${duplicadoFolio}. Contacta al comité para revisión.`
        );
      }
      posibleDuplicado = 1;
      estadoInicial = 'en_revision';
      motivoEstado = `Alerta automática: posible duplicado con folio ${duplicadoFolio}`;
    }

    // Verificar cupo disponible en la categoría (RN-05 / CP-05)
    const [capRows] = await conn.query(
      `SELECT COUNT(*) AS ocupados
       FROM inscripciones
       WHERE id_categoria = ? AND estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')`,
      [id_categoria]
    );
    const ocupados = Number(capRows[0].ocupados);
    let enListaEspera = 0;
    if (ocupados >= Number(categoria.cupo_maximo)) {
      if (evento.politica_cupo_agotado === 'bloquear') {
        throw new AppError(
          409,
          'QUOTA_FULL',
          `El cupo máximo (${categoria.cupo_maximo}) de la categoría "${categoria.nombre}" ha sido alcanzado.`
        );
      }
      enListaEspera = 1;
      estadoInicial = 'en_revision';
      motivoEstado = 'Categoría sin cupo disponible: enviada a lista de espera';
    }

    // Club / equipo
    let idEquipo = null;
    if (clubClean) {
      const clubNorm = normalizeForMatch(clubClean);
      const [eqRows] = await conn.query(
        'SELECT id_equipo FROM equipos WHERE nombre_normalizado = ? LIMIT 1',
        [clubNorm]
      );
      if (eqRows.length) {
        idEquipo = eqRows[0].id_equipo;
      } else {
        const [eqIns] = await conn.query(
          'INSERT INTO equipos (nombre, nombre_normalizado) VALUES (?, ?)',
          [clubClean, clubNorm]
        );
        idEquipo = eqIns.insertId;
      }
    }

    const [partRes] = await conn.query(
      `INSERT INTO participantes (
        id_equipo, nombre, nombre_normalizado, fecha_nacimiento, modalidad,
        telefono, correo, contacto_emergencia_nombre, contacto_emergencia_tel, tutor_nombre
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        idEquipo,
        nombreClean,
        nombreNorm,
        fecha_nacimiento,
        modalidad,
        telClean,
        correoClean || null,
        emergNombreClean,
        emergTelClean,
        normalizeSpaces(tutor_nombre) || null,
      ]
    );
    const idParticipante = partRes.insertId;

    await conn.query(
      `INSERT INTO consentimientos (id_participante, id_evento, aviso_version, aceptado, evidencia)
       VALUES (?, ?, ?, 1, ?)`,
      [idParticipante, id_evento, evento.aviso_version_actual, `Aceptado vía ${origen_registro}`]
    );

    const tempFolio = `TMP-${crypto.randomUUID().slice(0, 12)}`;
    const [inscRes] = await conn.query(
      `INSERT INTO inscripciones (
        id_evento, id_participante, id_categoria, folio, estado,
        posible_duplicado, excepcion_duplicado_autorizada, en_lista_espera,
        motivo_estado, origen_registro
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id_evento,
        idParticipante,
        id_categoria,
        tempFolio,
        estadoInicial,
        posibleDuplicado,
        excepcion_duplicado_autorizada ? 1 : 0,
        enListaEspera,
        motivoEstado,
        origen_registro,
      ]
    );
    const idInscripcion = inscRes.insertId;
    const folio = `RBI26-${String(idInscripcion).padStart(4, '0')}`;
    await conn.query('UPDATE inscripciones SET folio = ? WHERE id_inscripcion = ?', [folio, idInscripcion]);

    await logAudit(conn, {
      idUsuario: context.user?.id_usuario || null,
      actorTipo: context.user ? 'usuario' : (origen_registro === 'offline_sync' ? 'sistema' : 'publico'),
      entidad: 'inscripciones',
      idRegistro: idInscripcion,
      accion: 'CREAR_INSCRIPCION',
      valoresAntes: null,
      valoresDespues: {
        folio,
        id_categoria,
        categoria: categoria.nombre,
        estado: estadoInicial,
        posible_duplicado: Boolean(posibleDuplicado),
        duplicado_de: duplicadoFolio,
      },
    });

    return {
      id_inscripcion: idInscripcion,
      folio,
      estado: estadoInicial,
      posible_duplicado: Boolean(posibleDuplicado),
      duplicado_folio: duplicadoFolio,
      en_lista_espera: Boolean(enListaEspera),
      edad_calculada: edad,
      fecha_referencia: refDate,
      categoria: categoria.nombre,
      modalidad,
      mensaje: posibleDuplicado
        ? `Solicitud registrada con folio ${folio}. Se detectó una posible coincidencia con ${duplicadoFolio} y quedó en revisión.`
        : `Solicitud registrada exitosamente con folio ${folio}.`,
    };
  });
}

/**
 * Consulta segura de inscripción pública por folio + fecha de nacimiento (RF-15).
 */
async function consultarPorFolio(folio, fechaNacimiento) {
  const cleanFolio = String(folio || '').trim().toUpperCase();
  if (!cleanFolio || !fechaNacimiento) {
    throw new AppError(400, 'VERIFICATION_REQUIRED', 'Ingresa folio y fecha de nacimiento para consultar.');
  }

  const [rows] = await pool.query(
    `SELECT i.id_inscripcion, i.folio, i.fecha AS fecha_registro, i.estado AS estado_inscripcion,
            i.posible_duplicado, i.en_lista_espera, i.motivo_estado,
            e.nombre AS evento_nombre, e.fecha AS evento_fecha, e.distancia_km, e.sede,
            e.hora_entrega_kits, e.hora_salida, e.cuota,
            p.nombre AS participante_nombre, p.fecha_nacimiento, p.modalidad,
            eq.nombre AS equipo_nombre,
            c.id_categoria, c.nombre AS categoria_nombre,
            d.codigo_dorsal, d.estado AS dorsal_estado, d.fecha_asignacion,
            (SELECT pg.estado FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS estado_pago,
            (SELECT pg.referencia FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1) AS pago_referencia,
            ent.fecha AS fecha_entrega_kit
     FROM inscripciones i
     INNER JOIN eventos e ON e.id_evento = i.id_evento
     INNER JOIN participantes p ON p.id_participante = i.id_participante
     INNER JOIN categorias c ON c.id_categoria = i.id_categoria
     LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
     LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
     LEFT JOIN entregas ent ON ent.id_inscripcion = i.id_inscripcion
     WHERE i.folio = ?
     LIMIT 1`,
    [cleanFolio]
  );

  if (!rows.length || rows[0].fecha_nacimiento !== String(fechaNacimiento).slice(0, 10)) {
    throw new AppError(404, 'INSCRIPTION_NOT_FOUND', 'No se encontró ninguna inscripción que coincida con el folio y la fecha proporcionados.');
  }

  const row = rows[0];
  const dorsalDefinitivo = Boolean(
    row.codigo_dorsal && ['dorsal_asignado', 'kit_entregado'].includes(row.estado_inscripcion)
  );

  return {
    id_inscripcion: row.id_inscripcion,
    folio: row.folio,
    fecha_registro: row.fecha_registro,
    participante: row.participante_nombre,
    modalidad: row.modalidad,
    equipo: row.equipo_nombre || 'Independiente',
    categoria: row.categoria_nombre,
    estado_inscripcion: row.estado_inscripcion,
    estado_pago: row.estado_pago || 'pendiente',
    pago_referencia: row.pago_referencia || null,
    codigo_dorsal: dorsalDefinitivo ? row.codigo_dorsal : null,
    dorsal_asignado_flag: dorsalDefinitivo,
    kit_entregado: Boolean(row.fecha_entrega_kit),
    fecha_entrega_kit: row.fecha_entrega_kit || null,
    posible_duplicado: Boolean(row.posible_duplicado),
    en_lista_espera: Boolean(row.en_lista_espera),
    motivo_estado: row.motivo_estado,
    promocional_habilitada: dorsalDefinitivo,
    evento: {
      nombre: row.evento_nombre,
      fecha: row.evento_fecha,
      distancia_km: row.distancia_km,
      sede: row.sede,
      hora_entrega_kits: row.hora_entrega_kits,
      hora_salida: row.hora_salida,
      cuota: row.cuota,
    },
  };
}

/**
 * Actualiza estado o categoría de una inscripción aplicando RN-05, RN-10, RN-11 y auditoría.
 */
async function actualizarInscripcion(idInscripcion, cambios, user) {
  const {
    estado,
    id_categoria,
    motivo_estado = '',
    aprobar_excepcion_duplicado = false,
  } = cambios || {};

  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT i.*, p.fecha_nacimiento, p.modalidad, e.fecha_referencia_edad, e.requiere_pago_dorsal
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN eventos e ON e.id_evento = i.id_evento
       WHERE i.id_inscripcion = ?
       FOR UPDATE`,
      [idInscripcion]
    );
    if (!rows.length) {
      throw new AppError(404, 'NOT_FOUND', 'Inscripción no encontrada.');
    }
    const actual = rows[0];
    const antes = {
      estado: actual.estado,
      id_categoria: actual.id_categoria,
      motivo_estado: actual.motivo_estado,
      posible_duplicado: actual.posible_duplicado,
    };

    let nuevoEstado = estado || actual.estado;
    let nuevaCategoria = id_categoria ? Number(id_categoria) : actual.id_categoria;
    let dorsalRevocado = null;

    // Si cambia de categoría (RN-10 / CP-10)
    if (nuevaCategoria !== actual.id_categoria) {
      const [catDestRows] = await conn.query(
        'SELECT * FROM categorias WHERE id_categoria = ? AND id_evento = ? FOR UPDATE',
        [nuevaCategoria, actual.id_evento]
      );
      if (!catDestRows.length || catDestRows[0].estado !== 'activa') {
        throw new AppError(400, 'INVALID_CATEGORY', 'Categoría destino inválida o inactiva.');
      }
      const catDest = catDestRows[0];
      if (catDest.modalidad !== actual.modalidad) {
        throw new AppError(400, 'MODALITY_MISMATCH', 'La categoría destino no coincide con la modalidad del participante.');
      }

      const [reglas] = await conn.query(
        'SELECT * FROM reglas_categoria WHERE id_categoria = ? AND activa = 1 ORDER BY version_regla DESC LIMIT 1',
        [nuevaCategoria]
      );
      if (reglas.length) {
        const refDate = reglas[0].fecha_referencia || actual.fecha_referencia_edad;
        const edad = calculateAge(actual.fecha_nacimiento, refDate);
        if (edad < reglas[0].edad_min || edad > reglas[0].edad_max) {
          throw new AppError(
            400,
            'CATEGORY_INCOMPATIBLE',
            `Edad (${edad} años) fuera del rango de "${catDest.nombre}" (${reglas[0].edad_min}-${reglas[0].edad_max}).`
          );
        }
      }

      const [capRows] = await conn.query(
        `SELECT COUNT(*) AS ocupados FROM inscripciones
         WHERE id_categoria = ? AND estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')`,
        [nuevaCategoria]
      );
      if (Number(capRows[0].ocupados) >= Number(catDest.cupo_maximo)) {
        throw new AppError(409, 'QUOTA_FULL', `La categoría "${catDest.nombre}" alcanzó su cupo máximo.`);
      }

      // Verificar si tenía dorsal asignado incompatible (RN-10)
      const [dorsalRows] = await conn.query(
        'SELECT * FROM dorsales WHERE id_inscripcion = ? FOR UPDATE',
        [idInscripcion]
      );
      if (dorsalRows.length) {
        const dorsalPrev = dorsalRows[0];
        const [cfgDest] = await conn.query(
          `SELECT * FROM configuracion_dorsales
           WHERE id_categoria = ? AND estado = 'activo'
             AND prefijo = ? AND ? BETWEEN numero_inicial AND numero_final
           LIMIT 1`,
          [nuevaCategoria, dorsalPrev.prefijo, dorsalPrev.numero]
        );
        if (!cfgDest.length) {
          // Dorsal anterior no es válido en nueva categoría -> retenerlo y desvincularlo
          await conn.query(
            `UPDATE dorsales SET id_inscripcion = NULL, estado = 'retenido' WHERE id_dorsal = ?`,
            [dorsalPrev.id_dorsal]
          );
          dorsalRevocado = dorsalPrev.codigo_dorsal;
          if (['dorsal_asignado', 'kit_entregado'].includes(nuevoEstado)) {
            nuevoEstado = 'confirmada';
          }
        }
      }
    }

    // Si pasa a un estado que consume cupo desde uno que no consumía (RN-05 / CP-05)
    if (!QUOTA_STATES.includes(actual.estado) && QUOTA_STATES.includes(nuevoEstado)) {
      const [catRows] = await conn.query(
        'SELECT * FROM categorias WHERE id_categoria = ? FOR UPDATE',
        [nuevaCategoria]
      );
      const [capRows] = await conn.query(
        `SELECT COUNT(*) AS ocupados FROM inscripciones
         WHERE id_categoria = ? AND id_inscripcion <> ? AND estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')`,
        [nuevaCategoria, idInscripcion]
      );
      if (Number(capRows[0].ocupados) >= Number(catRows[0].cupo_maximo)) {
        throw new AppError(409, 'QUOTA_FULL', `No se puede confirmar: cupo agotado en "${catRows[0].nombre}".`);
      }

      if (actual.requiere_pago_dorsal) {
        const [pagosVal] = await conn.query(
          `SELECT id_pago FROM pagos WHERE id_inscripcion = ? AND estado = 'validado' LIMIT 1`,
          [idInscripcion]
        );
        if (!pagosVal.length && nuevoEstado === 'confirmada' && user.rol !== 'admin') {
          throw new AppError(400, 'PAYMENT_REQUIRED', 'El evento requiere pago validado antes de confirmar.');
        }
      }
    }

    // Si cancela y tenía dorsal asignado -> retener dorsal por política RN-11
    if (nuevoEstado === 'cancelada') {
      const [dorsalRows] = await conn.query(
        'SELECT * FROM dorsales WHERE id_inscripcion = ? FOR UPDATE',
        [idInscripcion]
      );
      if (dorsalRows.length) {
        await conn.query(
          `UPDATE dorsales SET id_inscripcion = NULL, estado = 'retenido' WHERE id_dorsal = ?`,
          [dorsalRows[0].id_dorsal]
        );
        dorsalRevocado = dorsalRows[0].codigo_dorsal;
      }
    }

    const nuevoDuplicado = aprobar_excepcion_duplicado ? 0 : actual.posible_duplicado;
    const excepcionAuth = aprobar_excepcion_duplicado ? 1 : actual.excepcion_duplicado_autorizada;

    await conn.query(
      `UPDATE inscripciones
       SET estado = ?, id_categoria = ?, motivo_estado = ?,
           posible_duplicado = ?, excepcion_duplicado_autorizada = ?,
           en_lista_espera = IF(? IN ('confirmada', 'dorsal_asignado'), 0, en_lista_espera)
       WHERE id_inscripcion = ?`,
      [
        nuevoEstado,
        nuevaCategoria,
        motivo_estado || actual.motivo_estado,
        nuevoDuplicado,
        excepcionAuth,
        nuevoEstado,
        idInscripcion,
      ]
    );

    const despues = {
      estado: nuevoEstado,
      id_categoria: nuevaCategoria,
      motivo_estado: motivo_estado || actual.motivo_estado,
      dorsal_retenido: dorsalRevocado,
      excepcion_duplicado_autorizada: Boolean(excepcionAuth),
    };

    await logAudit(conn, {
      idUsuario: user.id_usuario,
      actorTipo: 'usuario',
      entidad: 'inscripciones',
      idRegistro: idInscripcion,
      accion: nuevaCategoria !== actual.id_categoria ? 'CAMBIAR_CATEGORIA' : 'ACTUALIZAR_INSCRIPCION',
      valoresAntes: antes,
      valoresDespues: despues,
    });

    return {
      id_inscripcion: idInscripcion,
      ...despues,
    };
  });
}

module.exports = {
  getPublicConvocatoria,
  crearInscripcion,
  consultarPorFolio,
  actualizarInscripcion,
};
