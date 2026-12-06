/**
 * Archivo: backend/src/utils/password.js
 * Qué es: Protección de contraseñas
 * Para qué sirve: Encripta las contraseñas para no guardarlas en texto normal y comprueba si la contraseña ingresada al entrar es correcta.
 */

const crypto = require('crypto');

/**
 * Genera hash seguro scrypt con salt aleatorio de 16 bytes.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

/**
 * Verifica contraseña contra hash scrypt usando comparación en tiempo constante.
 */
function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

module.exports = { hashPassword, verifyPassword };
