/**
 * Archivo: frontend/src/components/StatusBadge.jsx
 * Qué es: Etiquetas de estado
 * Para qué sirve: Muestra etiquetas de colores para distinguir cómo va la inscripción y si el pago ya fue validado o sigue pendiente.
 */

import { INSCRIPTION_STATE_META, PAYMENT_STATE_META } from '../lib/formatters';

export function InscriptionBadge({ state }) {
  const meta = INSCRIPTION_STATE_META[state] || { label: state || 'Desconocido', tone: 'neutral' };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

export function PaymentBadge({ state }) {
  const meta = PAYMENT_STATE_META[state] || { label: state || 'Pendiente', tone: 'warn' };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}
