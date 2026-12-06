/**
 * Archivo: frontend/src/lib/formatters.js
 * Qué es: Textos y formatos visuales
 * Para qué sirve: Traduce códigos internos a textos claros (estados de inscripción, pagos y roles) y da formato a edades y dinero.
 */

export const INSCRIPTION_STATE_META = {
  borrador: { label: 'Borrador', tone: 'neutral' },
  solicitud_recibida: { label: 'Solicitud recibida', tone: 'info' },
  en_revision: { label: 'En revisión', tone: 'warn' },
  pendiente_de_pago: { label: 'Pendiente de pago', tone: 'warn' },
  pago_validado: { label: 'Pago validado', tone: 'info' },
  confirmada: { label: 'Confirmada (sin dorsal)', tone: 'info' },
  dorsal_asignado: { label: 'Dorsal asignado', tone: 'success' },
  kit_entregado: { label: 'Kit/dorsal entregado', tone: 'success' },
  cancelada: { label: 'Cancelada', tone: 'danger' },
  rechazada: { label: 'Rechazada', tone: 'danger' },
};

export const PAYMENT_STATE_META = {
  pendiente: { label: 'Pago pendiente', tone: 'warn' },
  validado: { label: 'Pago validado', tone: 'success' },
  observado: { label: 'Pago observado', tone: 'warn' },
  rechazado: { label: 'Pago rechazado', tone: 'danger' },
};

export const ROLE_LABELS = {
  admin: 'Administrador principal',
  operador: 'Operador de inscripciones',
  pagos: 'Responsable de pagos',
  kits: 'Responsable de entrega de kits',
  comite: 'Comité organizador',
};

export function calculateAgeFrontend(birthDateStr, refDateStr) {
  if (!birthDateStr || !refDateStr) return null;
  const [by, bm, bd] = String(birthDateStr).slice(0, 10).split('-').map(Number);
  const [ry, rm, rd] = String(refDateStr).slice(0, 10).split('-').map(Number);
  if (!by || !bm || !bd || !ry || !rm || !rd) return null;
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age;
}

export function formatMoney(val) {
  return `$${Number(val || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;
}
