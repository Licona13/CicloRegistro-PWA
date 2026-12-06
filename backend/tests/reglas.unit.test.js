/**
 * Archivo: backend/tests/reglas.unit.test.js
 * Qué es: Pruebas rápidas de reglas
 * Para qué sirve: Pruebas rápidas de funciones pequeñas (limpiar nombres, calcular edades, armar dorsales y verificar contraseñas).
 */

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeSpaces,
  normalizeForMatch,
  cleanPhone,
  calculateAge,
  formatBib,
} = require('../src/utils/normalize');
const { hashPassword, verifyPassword } = require('../src/utils/password');

describe('Pruebas unitarias de utilidades y reglas puras', () => {
  it('Normaliza espacios conservando acentos y normaliza sin acentos para duplicados', () => {
    assert.equal(normalizeSpaces('  Carlos   Mendoza  López '), 'Carlos Mendoza López');
    assert.equal(normalizeForMatch('  Cárlos   Méndoza '), 'carlos mendoza');
  });

  it('Limpia números telefónicos dejando solo dígitos', () => {
    assert.equal(cleanPhone('+52 (243) 100-0001'), '522431000001');
  });

  it('Calcula edad exacta respecto a la fecha de referencia (RN-03)', () => {
    assert.equal(calculateAge('2008-11-29', '2026-11-29'), 18);
    assert.equal(calculateAge('2008-11-30', '2026-11-29'), 17);
    assert.equal(calculateAge('1966-11-29', '2026-11-29'), 60);
  });

  it('Formatea dorsales con prefijo y ceros a la izquierda', () => {
    assert.equal(formatBib('b', 24, 3), 'B-024');
    assert.equal(formatBib('A', 5, 3), 'A-005');
  });

  it('Genera y verifica hashes scrypt correctamente (RNF-04)', () => {
    const hash = hashPassword('Admin2026!');
    assert.ok(hash.startsWith('scrypt:'));
    assert.equal(verifyPassword('Admin2026!', hash), true);
    assert.equal(verifyPassword('Incorrecta', hash), false);
  });
});
