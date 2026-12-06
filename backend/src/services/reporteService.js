/**
 * Archivo: backend/src/services/reporteService.js
 * Qué es: Lógica de reportes y descargas
 * Para qué sirve: Prepara los números resumen del panel y genera las tablas y archivos descargables en PDF, Excel (XLSX) y CSV.
 */

const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { pool } = require('../config/db');
const { AppError } = require('../utils/normalize');
const { consultarDisponibilidadDorsales } = require('./dorsalService');

/**
 * Indicadores KPI para el panel administrativo (Sección 19 / RF-17).
 */
async function getDashboardStats(idEvento = 1) {
  const [[resumen]] = await pool.query(
    `SELECT
       COUNT(*) AS total_solicitudes,
       SUM(estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')) AS inscripciones_confirmadas,
       SUM(estado IN ('solicitud_recibida', 'en_revision', 'pendiente_de_pago')) AS pendientes_revision,
       SUM(estado = 'kit_entregado') AS kits_entregados,
       SUM(estado = 'dorsal_asignado') AS kits_pendientes_entrega,
       SUM(posible_duplicado = 1 AND estado NOT IN ('cancelada', 'rechazada')) AS posibles_duplicados
     FROM inscripciones
     WHERE id_evento = ?`,
    [idEvento]
  );

  const [[pagosRes]] = await pool.query(
    `SELECT
       SUM(pg.estado = 'validado') AS pagos_validados,
       SUM(pg.estado IN ('pendiente', 'observado')) AS pagos_pendientes,
       COALESCE(SUM(CASE WHEN pg.estado = 'validado' THEN pg.importe ELSE 0 END), 0) AS monto_validado
     FROM pagos pg
     INNER JOIN inscripciones i ON i.id_inscripcion = pg.id_inscripcion
     WHERE i.id_evento = ?`,
    [idEvento]
  );

  const [porCategoria] = await pool.query(
    `SELECT c.id_categoria, c.nombre, c.modalidad, c.cupo_maximo,
            SUM(CASE WHEN i.estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado') THEN 1 ELSE 0 END) AS cupo_ocupado,
            COUNT(i.id_inscripcion) AS total_solicitudes
     FROM categorias c
     LEFT JOIN inscripciones i ON i.id_categoria = c.id_categoria AND i.estado NOT IN ('cancelada', 'rechazada')
     WHERE c.id_evento = ?
     GROUP BY c.id_categoria
     ORDER BY c.id_categoria ASC`,
    [idEvento]
  );

  const [porEquipo] = await pool.query(
    `SELECT COALESCE(eq.nombre, 'Independiente') AS equipo, COUNT(*) AS participantes
     FROM inscripciones i
     INNER JOIN participantes p ON p.id_participante = i.id_participante
     LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
     WHERE i.id_evento = ? AND i.estado NOT IN ('cancelada', 'rechazada')
     GROUP BY equipo
     ORDER BY participantes DESC`,
    [idEvento]
  );

  const dorsalesPorRango = await consultarDisponibilidadDorsales(idEvento);

  return {
    resumen: {
      total_solicitudes: Number(resumen.total_solicitudes || 0),
      inscripciones_confirmadas: Number(resumen.inscripciones_confirmadas || 0),
      pendientes_revision: Number(resumen.pendientes_revision || 0),
      kits_entregados: Number(resumen.kits_entregados || 0),
      kits_pendientes_entrega: Number(resumen.kits_pendientes_entrega || 0),
      posibles_duplicados: Number(resumen.posibles_duplicados || 0),
      pagos_validados: Number(pagosRes.pagos_validados || 0),
      pagos_pendientes: Number(pagosRes.pagos_pendientes || 0),
      monto_validado: Number(pagosRes.monto_validado || 0),
    },
    por_categoria: porCategoria.map((c) => ({
      ...c,
      cupo_ocupado: Number(c.cupo_ocupado || 0),
      cupo_disponible: Math.max(0, Number(c.cupo_maximo) - Number(c.cupo_ocupado || 0)),
    })),
    por_equipo: porEquipo,
    dorsales_por_rango: dorsalesPorRango,
  };
}

/**
 * Obtiene filas de un reporte aplicando control de permisos por rol y filtros (RF-16 / RF-18 / RN-15 / CP-16).
 */
async function getReporteData(tipo, filters = {}, user) {
  const idEvento = Number(filters.id_evento || 1);
  const rolePermissions = {
    lista_general: ['admin', 'operador', 'comite'],
    entrega_kits: ['admin', 'kits', 'operador', 'comite'],
    participantes_categoria: ['admin', 'operador', 'comite'],
    pagos: ['admin', 'pagos', 'comite'],
    disponibilidad_dorsales: ['admin', 'operador', 'kits', 'comite'],
    equipos: ['admin', 'operador', 'comite'],
    bitacora: ['admin', 'comite'],
  };

  if (!rolePermissions[tipo]) {
    throw new AppError(400, 'UNKNOWN_REPORT', 'Tipo de reporte no reconocido.');
  }
  if (!rolePermissions[tipo].includes(user.rol)) {
    throw new AppError(403, 'FORBIDDEN', `Tu rol (${user.rol}) no tiene permiso para el reporte "${tipo}".`);
  }

  const hideContact = !['admin', 'operador'].includes(user.rol);
  const generadoEn = new Date().toISOString();
  let title = '';
  let columns = [];
  let rows = [];

  if (tipo === 'lista_general' || tipo === 'participantes_categoria') {
    title = tipo === 'lista_general' ? 'Lista General de Participantes' : 'Participantes por Categoría';
    const where = ['i.id_evento = ?'];
    const params = [idEvento];
    if (filters.estado) { where.push('i.estado = ?'); params.push(filters.estado); }
    if (filters.id_categoria) { where.push('i.id_categoria = ?'); params.push(Number(filters.id_categoria)); }
    if (filters.modalidad) { where.push('c.modalidad = ?'); params.push(filters.modalidad); }
    if (filters.equipo) { where.push('eq.nombre LIKE ?'); params.push(`%${filters.equipo}%`); }

    const [data] = await pool.query(
      `SELECT i.folio, p.nombre, p.modalidad, c.nombre AS categoria,
              COALESCE(eq.nombre, 'Independiente') AS equipo,
              COALESCE(d.codigo_dorsal, 'Sin asignar') AS dorsal,
              i.estado AS estado_inscripcion,
              COALESCE((SELECT pg.estado FROM pagos pg WHERE pg.id_inscripcion = i.id_inscripcion ORDER BY pg.id_pago DESC LIMIT 1), 'pendiente') AS estado_pago,
              ${hideContact ? "'***' AS telefono, '***' AS correo" : 'p.telefono, COALESCE(p.correo, "") AS correo'}
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
       LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
       WHERE ${where.join(' AND ')}
       ORDER BY c.id_categoria ASC, i.id_inscripcion ASC`,
      params
    );
    columns = ['folio', 'nombre', 'modalidad', 'categoria', 'equipo', 'dorsal', 'estado_inscripcion', 'estado_pago', 'telefono', 'correo'];
    rows = data;
  } else if (tipo === 'entrega_kits') {
    title = 'Lista de Entrega de Kits y Dorsales';
    const where = ['i.id_evento = ?', "i.estado IN ('dorsal_asignado', 'kit_entregado')"];
    const params = [idEvento];
    if (filters.id_categoria) { where.push('i.id_categoria = ?'); params.push(Number(filters.id_categoria)); }
    if (filters.entregado === 'si') { where.push('ent.id_entrega IS NOT NULL'); }
    if (filters.entregado === 'no') { where.push('ent.id_entrega IS NULL'); }

    const [data] = await pool.query(
      `SELECT i.folio, d.codigo_dorsal AS dorsal, p.nombre, c.nombre AS categoria,
              IF(ent.id_entrega IS NULL, 'Pendiente', 'Entregado') AS estado_entrega,
              COALESCE(ent.fecha, '') AS fecha_entrega,
              COALESCE(u.nombre, '') AS responsable_entrega
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       LEFT JOIN dorsales d ON d.id_inscripcion = i.id_inscripcion AND d.estado = 'asignado'
       LEFT JOIN entregas ent ON ent.id_inscripcion = i.id_inscripcion
       LEFT JOIN usuarios u ON u.id_usuario = ent.id_usuario
       WHERE ${where.join(' AND ')}
       ORDER BY d.codigo_dorsal ASC`,
      params
    );
    columns = ['folio', 'dorsal', 'nombre', 'categoria', 'estado_entrega', 'fecha_entrega', 'responsable_entrega'];
    rows = data;
  } else if (tipo === 'pagos') {
    title = 'Resumen de Pagos Manuales';
    const where = ['i.id_evento = ?'];
    const params = [idEvento];
    if (filters.estado) { where.push('pg.estado = ?'); params.push(filters.estado); }
    if (filters.referencia) { where.push('pg.referencia LIKE ?'); params.push(`%${filters.referencia}%`); }

    const [data] = await pool.query(
      `SELECT pg.id_pago, i.folio, p.nombre, c.nombre AS categoria, pg.importe, pg.metodo,
              pg.referencia, pg.estado AS estado_pago, COALESCE(u.nombre, 'Pendiente') AS validado_por, pg.fecha
       FROM pagos pg
       INNER JOIN inscripciones i ON i.id_inscripcion = pg.id_inscripcion
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       INNER JOIN categorias c ON c.id_categoria = i.id_categoria
       LEFT JOIN usuarios u ON u.id_usuario = pg.validado_por
       WHERE ${where.join(' AND ')}
       ORDER BY pg.fecha DESC`,
      params
    );
    columns = ['id_pago', 'folio', 'nombre', 'categoria', 'importe', 'metodo', 'referencia', 'estado_pago', 'validado_por', 'fecha'];
    rows = data;
  } else if (tipo === 'disponibilidad_dorsales') {
    title = 'Disponibilidad de Dorsales por Rango';
    const data = await consultarDisponibilidadDorsales(idEvento);
    columns = ['categoria_nombre', 'modalidad', 'prefijo', 'numero_inicial', 'numero_final', 'total_rango', 'asignados', 'retenidos', 'disponibles', 'estado'];
    rows = data;
  } else if (tipo === 'equipos') {
    title = 'Resumen de Equipos y Clubes';
    const [data] = await pool.query(
      `SELECT COALESCE(eq.nombre, 'Independiente') AS equipo,
              COUNT(*) AS total_participantes,
              SUM(i.estado IN ('confirmada', 'dorsal_asignado', 'kit_entregado')) AS confirmados
       FROM inscripciones i
       INNER JOIN participantes p ON p.id_participante = i.id_participante
       LEFT JOIN equipos eq ON eq.id_equipo = p.id_equipo
       WHERE i.id_evento = ? AND i.estado NOT IN ('cancelada', 'rechazada')
       GROUP BY equipo
       ORDER BY total_participantes DESC`,
      [idEvento]
    );
    columns = ['equipo', 'total_participantes', 'confirmados'];
    rows = data;
  } else if (tipo === 'bitacora') {
    title = 'Bitácora Administrativa de Auditoría';
    const where = ['1=1'];
    const params = [];
    if (filters.accion) { where.push('h.accion = ?'); params.push(filters.accion); }
    if (filters.entidad) { where.push('h.entidad = ?'); params.push(filters.entidad); }

    const [data] = await pool.query(
      `SELECT h.id_historial, h.fecha, COALESCE(u.nombre, h.actor_tipo) AS actor,
              h.entidad, h.id_registro, h.accion,
              COALESCE(h.valores_antes, '') AS valores_antes,
              COALESCE(h.valores_despues, '') AS valores_despues
       FROM historial h
       LEFT JOIN usuarios u ON u.id_usuario = h.id_usuario
       WHERE ${where.join(' AND ')}
       ORDER BY h.id_historial DESC
       LIMIT 500`,
      params
    );
    columns = ['id_historial', 'fecha', 'actor', 'entidad', 'id_registro', 'accion', 'valores_antes', 'valores_despues'];
    rows = data;
  }

  return {
    tipo,
    title,
    generado_en: generadoEn,
    generado_por: user.nombre,
    filtros_aplicados: filters,
    total_registros: rows.length,
    columns,
    rows,
  };
}

/**
 * Exporta un reporte a XLSX, CSV o PDF incluyendo fecha de generación y filtros (RN-15).
 */
async function exportReporteBuffer(tipo, formato, filters, user) {
  const report = await getReporteData(tipo, filters, user);
  const fmt = String(formato || 'xlsx').toLowerCase();
  const filtrosTexto = JSON.stringify(report.filtros_aplicados || {});

  if (fmt === 'csv') {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const meta = [
      `"${report.title} - CICLOREGISTRO PWA"`,
      `"Generado: ${report.generado_en} | Por: ${report.generado_por} | Filtros: ${filtrosTexto}"`,
      '',
    ];
    const header = report.columns.map(escapeCsv).join(',');
    const lines = report.rows.map((r) => report.columns.map((c) => escapeCsv(r[c])).join(','));
    const csv = '\uFEFF' + [...meta, header, ...lines].join('\r\n');
    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `${tipo}.csv`,
      buffer: Buffer.from(csv, 'utf8'),
    };
  }

  if (fmt === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(report.title.slice(0, 31));
    ws.addRow([`${report.title} — 2.º Reto Bike Izúcar 2026`]);
    ws.addRow([`Generado: ${report.generado_en}`, `Usuario: ${report.generado_por}`, `Filtros: ${filtrosTexto}`]);
    ws.addRow([]);
    const headerRow = ws.addRow(report.columns);
    headerRow.font = { bold: true };
    for (const row of report.rows) {
      ws.addRow(report.columns.map((c) => row[c] ?? ''));
    }
    ws.columns.forEach((col) => {
      col.width = 20;
    });
    const buffer = await wb.xlsx.writeBuffer();
    return {
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${tipo}.xlsx`,
      buffer: Buffer.from(buffer),
    };
  }

  if (fmt === 'pdf') {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 36, size: 'LETTER', layout: 'landscape' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => {
        resolve({
          contentType: 'application/pdf',
          filename: `${tipo}.pdf`,
          buffer: Buffer.concat(chunks),
        });
      });
      doc.on('error', reject);

      doc.fontSize(15).text(`CICLOREGISTRO PWA — ${report.title}`, { bold: true });
      doc.fontSize(9).fillColor('#444444').text(
        `Evento: 2.º Reto Bike Izúcar 2026 | Generado: ${report.generado_en} | Usuario: ${report.generado_por}`
      );
      doc.text(`Filtros aplicados: ${filtrosTexto} | Total registros: ${report.total_registros}`);
      doc.moveDown(0.8);
      doc.fillColor('#000000').fontSize(8);

      const cols = report.columns.slice(0, 8);
      const colWidth = Math.floor((doc.page.width - 72) / cols.length);
      let y = doc.y;

      doc.font('Helvetica-Bold');
      cols.forEach((c, idx) => {
        doc.text(String(c).toUpperCase(), 36 + idx * colWidth, y, { width: colWidth - 4, ellipsis: true });
      });
      y += 14;
      doc.moveTo(36, y).lineTo(doc.page.width - 36, y).stroke();
      y += 4;
      doc.font('Helvetica');

      for (const r of report.rows) {
        if (y > doc.page.height - 50) {
          doc.addPage();
          y = 36;
        }
        cols.forEach((c, idx) => {
          doc.text(String(r[c] ?? ''), 36 + idx * colWidth, y, { width: colWidth - 4, height: 12, ellipsis: true });
        });
        y += 15;
      }

      doc.end();
    });
  }

  throw new AppError(400, 'UNSUPPORTED_FORMAT', 'Formato soportado: xlsx, csv o pdf.');
}

module.exports = {
  getDashboardStats,
  getReporteData,
  exportReporteBuffer,
};
