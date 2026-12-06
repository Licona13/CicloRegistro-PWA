/**
 * Archivo: frontend/src/components/ComprobanteModal.jsx
 * Qué es: Ventana de comprobante
 * Para qué sirve: Muestra el comprobante listo para imprimir o guardar en PDF, separando el estado de inscripción del estado de pago.
 */

import { Printer, X } from 'lucide-react';
import { InscriptionBadge, PaymentBadge } from './StatusBadge';

export default function ComprobanteModal({ comprobante, onClose }) {
  if (!comprobante) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Comprobante de inscripción">
      <div className="modal-box">
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>Comprobante Digital</h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={15} /> Imprimir / Guardar PDF
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              <X size={15} /> Cerrar
            </button>
          </div>
        </div>

        <div style={{ border: '2px solid #111318', borderRadius: 10, padding: '1.25rem' }}>
          <div style={{ borderBottom: '3px solid #c81e1e', paddingBottom: '0.75rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#c81e1e', textTransform: 'uppercase' }}>
                CICLOREGISTRO PWA · Comprobante Oficial de Registro
              </div>
              <h2 style={{ margin: '0.15rem 0', fontSize: '1.25rem' }}>{comprobante.evento?.nombre}</h2>
              <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                {comprobante.evento?.fecha} · {comprobante.evento?.distancia_km} km · {comprobante.evento?.sede}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.75rem', color: '#475569' }}>Folio de inscripción</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#111318' }}>{comprobante.folio}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                {comprobante.folio_comprobante} (v{comprobante.version})
              </div>
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: '0.75rem', marginBottom: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Participante</div>
              <strong>{comprobante.participante}</strong>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Club / Equipo</div>
              <strong>{comprobante.equipo}</strong>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Categoría y modalidad</div>
              <strong>{comprobante.categoria} ({comprobante.modalidad})</strong>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Dorsal asignado</div>
              <strong style={{ fontSize: '1.15rem', color: comprobante.dorsal_asignado_flag ? '#c81e1e' : '#64748b' }}>
                {comprobante.codigo_dorsal}
              </strong>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: 4 }}>Estado de inscripción</div>
              <InscriptionBadge state={comprobante.estado_inscripcion} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: 4 }}>Estado de pago (distinción RN-12)</div>
              <PaymentBadge state={comprobante.estado_pago} />
              {comprobante.referencia_pago && (
                <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: 2 }}>
                  Ref: {comprobante.referencia_pago}
                </div>
              )}
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '0.75rem', fontSize: '0.8rem', color: '#334155' }}>
            <div><strong>Entrega de kits:</strong> {comprobante.evento?.hora_entrega_kits} · <strong>Salida:</strong> {comprobante.evento?.hora_salida}</div>
            <div><strong>Emitido el:</strong> {new Date(comprobante.fecha_generacion).toLocaleString('es-MX')}</div>
            <p style={{ margin: '0.45rem 0 0', fontStyle: 'italic' }}>{comprobante.nota_legal}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
