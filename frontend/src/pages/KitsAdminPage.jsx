/**
 * Archivo: frontend/src/pages/KitsAdminPage.jsx
 * Qué es: Pantalla de entrega de kits
 * Para qué sirve: Búsqueda rápida el día del evento para registrar una sola vez la entrega del kit y dorsal (funciona en consulta sin red).
 */

import { useCallback, useEffect, useState } from 'react';
import { PackageCheck, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getKV } from '../lib/offlineDb';
import { InscriptionBadge, PaymentBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';

export default function KitsAdminPage() {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const canDeliver = ['admin', 'kits'].includes(user.rol);

  const load = useCallback(async () => {
    setError('');
    if (!isOnline) {
      const snap = (await getKV('authorized_snapshot')) || [];
      const q = query.trim().toLowerCase();
      setRows(
        q
          ? snap.filter(
              (r) =>
                r.folio?.toLowerCase().includes(q) ||
                r.nombre?.toLowerCase().includes(q) ||
                r.codigo_dorsal?.toLowerCase().includes(q)
            )
          : snap
      );
      return;
    }
    try {
      const qs = query ? `?q=${encodeURIComponent(query)}` : '';
      const data = await apiRequest(`/inscripciones${qs}`, { auth: true });
      setRows(data);
    } catch (err) {
      setError(err.message);
    }
  }, [isOnline, query]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDeliver(row) {
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/entregas', {
        method: 'POST',
        auth: true,
        body: { id_inscripcion: row.id_inscripcion, kit_entregado: true, dorsal_entregado: true },
      });
      setFeedback(`Entrega registrada para ${res.folio} (Dorsal ${res.codigo_dorsal}).`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Control de Entrega de Kits y Dorsales</h2>
      <p style={{ color: 'var(--muted)' }}>
        Busca por folio, nombre o dorsal. El sistema bloquea entregas duplicadas y exige dorsal asignado.
      </p>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', maxWidth: 480 }}>
        <input
          aria-label="Buscar participante"
          placeholder="Buscar por folio, nombre o dorsal (ej. B-024)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ flex: 1, padding: '0.55rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: 8 }}
        />
        <button type="button" className="btn btn-dark" onClick={load}>
          <Search size={15} /> Buscar
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Folio</th>
              <th>Dorsal</th>
              <th>Participante</th>
              <th>Categoría</th>
              <th>Inscripción</th>
              <th>Pago</th>
              <th>Entrega</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const elegible = r.estado_inscripcion === 'dorsal_asignado' && !r.kit_entregado;
              return (
                <tr key={r.id_inscripcion}>
                  <td><strong>{r.folio}</strong></td>
                  <td><strong style={{ color: 'var(--red)' }}>{r.codigo_dorsal || 'Sin asignar'}</strong></td>
                  <td>{r.nombre}</td>
                  <td>{r.categoria}</td>
                  <td><InscriptionBadge state={r.estado_inscripcion} /></td>
                  <td><PaymentBadge state={r.estado_pago} /></td>
                  <td>
                    {r.kit_entregado ? (
                      <span className="badge badge-success">
                        Entregado {r.fecha_entrega ? `(${String(r.fecha_entrega).slice(0, 16)})` : ''}
                      </span>
                    ) : canDeliver ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={!isOnline || !elegible}
                        onClick={() => handleDeliver(r)}
                        title={!isOnline ? 'Requiere conexión al servidor' : !elegible ? 'Requiere dorsal asignado' : ''}
                      >
                        <PackageCheck size={14} /> Registrar entrega
                      </button>
                    ) : (
                      <span className="badge badge-neutral">Pendiente</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
