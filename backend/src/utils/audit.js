/**
 * Archivo: backend/src/utils/audit.js
 * Qué es: Historial de cambios
 * Para qué sirve: Guarda en el historial quién hizo cada cambio importante, cuándo lo hizo y qué había antes y después.
 */

/**
 * Registra un evento en la bitácora de auditoría (RF-24 / RN-14).
 * Puede recibir una conexión de transacción o el pool.
 */
async function logAudit(conn, {
  idUsuario = null,
  actorTipo = 'usuario',
  entidad,
  idRegistro,
  accion,
  valoresAntes = null,
  valoresDespues = null,
}) {
  const beforeStr = valoresAntes == null ? null : (typeof valoresAntes === 'string' ? valoresAntes : JSON.stringify(valoresAntes));
  const afterStr = valoresDespues == null ? null : (typeof valoresDespues === 'string' ? valoresDespues : JSON.stringify(valoresDespues));

  await conn.query(
    `INSERT INTO historial (id_usuario, actor_tipo, entidad, id_registro, accion, valores_antes, valores_despues)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [idUsuario, actorTipo, entidad, Number(idRegistro || 0), accion, beforeStr, afterStr]
  );
}

module.exports = { logAudit };
