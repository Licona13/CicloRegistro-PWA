/**
 * Archivo: backend/src/utils/normalize.js
 * Qué es: Herramientas de texto, edad y errores
 * Para qué sirve: Funciones de ayuda para limpiar nombres y teléfonos, calcular la edad exacta, dar formato al dorsal (ej. B-024) y crear mensajes de error claros.
 */

/**
 * Conserva acentos y limpia espacios múltiples para almacenamiento legible.
 */
function normalizeSpaces(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Normaliza texto para comparación de duplicados y clubes (sin acentos, minúsculas).
 */
function normalizeForMatch(value) {
  return normalizeSpaces(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Extrae únicamente dígitos de un teléfono.
 */
function cleanPhone(value) {
  return String(value || '').replace(/\D/g, '');
}

/**
 * Calcula la edad cumplida en años a la fecha de referencia configurada (RN-03).
 * @param {string} birthDateStr YYYY-MM-DD
 * @param {string} refDateStr YYYY-MM-DD
 */
function calculateAge(birthDateStr, refDateStr) {
  const [by, bm, bd] = String(birthDateStr).slice(0, 10).split('-').map(Number);
  const [ry, rm, rd] = String(refDateStr).slice(0, 10).split('-').map(Number);
  if (!by || !bm || !bd || !ry || !rm || !rd) return null;
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) {
    age -= 1;
  }
  return age;
}

/**
 * Formatea un código de dorsal, p. ej. prefijo="B", numero=24, digitos=3 -> "B-024".
 */
function formatBib(prefix, number, digits = 3) {
  const cleanPrefix = String(prefix || '').trim().toUpperCase();
  const padded = String(number).padStart(Number(digits) || 3, '0');
  return `${cleanPrefix}-${padded}`;
}

/**
 * Crea un error HTTP controlado para ser manejado por el middleware de Express.
 */
class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

module.exports = {
  normalizeSpaces,
  normalizeForMatch,
  cleanPhone,
  calculateAge,
  formatBib,
  AppError,
};
