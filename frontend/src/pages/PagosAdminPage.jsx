/**
 * Archivo: frontend/src/pages/PagosAdminPage.jsx
 * Qué es: Pantalla de pagos
 * Para qué sirve: Permite al encargado de pagos anotar la referencia y marcar si el pago ya fue validado o sigue pendiente.
 */

import { useCallback, useEffect, useState } from 'react';
import { DollarSign } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { InscriptionBadge, PaymentBadge } from '../components/StatusBadge';
import { useNetwork } from '../context/NetworkContext';

export default function PagosAdminPage() {
  const { isOnline } = useNetwork();
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ importe: '100', metodo: 'transferencia', referencia: '', estado: 'validado', observaciones: '' });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    if (!isOnline) return;
    try {
      const data = await apiRequest('/inscripciones', { auth: true });
      setRows(data);
    } catch (err) {
      setError(err.message);
    }
  }, [isOnline]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/pagos', {
        method: 'POST',
        auth: true,
        body: { id_inscripcion: selected.id_inscripcion, ...form, importe: Number(form.importe) },
      });
      setFeedback(`Pago registrado para ${res.folio}. Estado de pago: ${res.estado_pago} | Inscripción: ${res.estado_inscripcion}.`);
      setSelected(null);
      setForm({ importe: '100', metodo: 'transferencia', referencia: '', estado: 'validado', observaciones: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Control Manual de Pagos (Sin Pasarela Bancaria)</h2>
      <p style={{ color: 'var(--muted)' }}>
        Registra referencia, monto y estado de pago. Al validar un pago, la inscripción avanza según cupo disponible.
      </p>

      {error && <div className="alert alert-danger">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Folio</th>
              <th>Participante</th>
              <th>Categoría</th>
              <th>Inscripción</th>
              <th>Estado de pago</th>
              <th>Referencia</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id_inscripcion}>
                <td><strong>{r.folio}</strong></td>
                <td>{r.nombre}</td>
                <td>{r.categoria}</td>
                <td><InscriptionBadge state={r.estado_inscripcion} /></td>
                <td><PaymentBadge state={r.estado_pago} /></td>
                <td>{r.referencia_pago || '—'}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={!isOnline || ['cancelada', 'rechazada'].includes(r.estado_inscripcion)}
                    onClick={() => {
                      setSelected(r);
                      setForm({ importe: '100', metodo: 'transferencia', referencia: r.referencia_pago || '', estado: 'validado', observaciones: '' });
                    }}
                  >
                    <DollarSign size={14} /> Registrar / Validar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Registrar Pago · {selected.folio}</h3>
            <p style={{ color: 'var(--muted)', marginTop: 0 }}>Participante: <strong>{selected.nombre}</strong></p>

            <form onSubmit={handleSubmit} className="grid" style={{ gap: '0.85rem' }}>
              <div className="grid grid-2">
                <div className="field">
                  <label htmlFor="pg-imp">Importe (MXN)</label>
                  <input id="pg-imp" type="number" step="0.01" required value={form.importe} onChange={(e) => setForm((p) => ({ ...p, importe: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="pg-met">Método</label>
                  <select id="pg-met" value={form.metodo} onChange={(e) => setForm((p) => ({ ...p, metodo: e.target.value }))}>
                    <option value="transferencia">Transferencia</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="deposito">Depósito</option>
                    <option value="cortesia">Cortesía</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-2">
                <div className="field">
                  <label htmlFor="pg-ref">Referencia / Folio bancario *</label>
                  <input id="pg-ref" required value={form.referencia} onChange={(e) => setForm((p) => ({ ...p, referencia: e.target.value }))} />
                </div>
                <div className="field">
                  <label htmlFor="pg-est">Estado del pago</label>
                  <select id="pg-est" value={form.estado} onChange={(e) => setForm((p) => ({ ...p, estado: e.target.value }))}>
                    <option value="validado">Validado</option>
                    <option value="pendiente">Pendiente</option>
                    <option value="observado">Observado</option>
                    <option value="rechazado">Rechazado</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="pg-obs">Observaciones</label>
                <input id="pg-obs" value={form.observaciones} onChange={(e) => setForm((p) => ({ ...p, observaciones: e.target.value }))} />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setSelected(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Guardar pago</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
