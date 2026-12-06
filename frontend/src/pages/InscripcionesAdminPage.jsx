/**
 * Archivo: frontend/src/pages/InscripcionesAdminPage.jsx
 * Qué es: Pantalla de revisión y dorsales
 * Para qué sirve: Permite buscar participantes, revisar alertas de repetidos, cambiar categorías, asignar dorsales, abrir comprobantes y crear tarjetas.
 */

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, FileText, Hash, Image as ImageIcon, RefreshCw, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getKV } from '../lib/offlineDb';
import { InscriptionBadge, PaymentBadge } from '../components/StatusBadge';
import ComprobanteModal from '../components/ComprobanteModal';
import PromoCardGenerator from '../components/PromoCardGenerator';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';

export default function InscripcionesAdminPage() {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const [rows, setRows] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [filters, setFilters] = useState({ q: '', estado: '', id_categoria: '', solo_duplicados: false });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [editing, setEditing] = useState(null);
  const [comprobante, setComprobante] = useState(null);
  const [promoTarget, setPromoTarget] = useState(null);

  const canModify = ['admin', 'operador'].includes(user.rol);

  const load = useCallback(async () => {
    setError('');
    if (!isOnline) {
      const snap = (await getKV('authorized_snapshot')) || [];
      setRows(snap);
      return;
    }
    try {
      const params = new URLSearchParams();
      if (filters.q) params.set('q', filters.q);
      if (filters.estado) params.set('estado', filters.estado);
      if (filters.id_categoria) params.set('id_categoria', filters.id_categoria);
      if (filters.solo_duplicados) params.set('solo_duplicados', '1');

      const [list, cats] = await Promise.all([
        apiRequest(`/inscripciones?${params.toString()}`, { auth: true }),
        apiRequest('/categorias', { auth: true }),
      ]);
      setRows(list);
      setCategorias(cats);
    } catch (err) {
      setError(err.message);
    }
  }, [isOnline, filters]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAssignBib(row) {
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/dorsales/asignar', {
        method: 'POST',
        auth: true,
        body: { id_inscripcion: row.id_inscripcion },
      });
      setFeedback(`Dorsal ${res.codigo_dorsal} asignado correctamente al folio ${res.folio}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/inscripciones/${editing.id_inscripcion}`, {
        method: 'PATCH',
        auth: true,
        body: {
          estado: editing.estado_inscripcion,
          id_categoria: Number(editing.id_categoria),
          motivo_estado: editing.motivo_estado,
          aprobar_excepcion_duplicado: editing.aprobar_excepcion_duplicado,
        },
      });
      setFeedback(`Inscripción ${editing.folio} actualizada con registro en bitácora.`);
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleOpenComprobante(folio) {
    try {
      const comp = await apiRequest(`/comprobante/${folio}`, { auth: true });
      setComprobante(comp);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ margin: 0 }}>Gestión de Inscripciones y Asignación de Dorsales</h2>
        <button type="button" className="btn btn-sm btn-outline" onClick={load}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      <div className="grid grid-4" style={{ marginTop: '0.85rem', marginBottom: '1rem', alignItems: 'end' }}>
        <div className="field">
          <label htmlFor="f-q">Buscar (folio, nombre, dorsal, club)</label>
          <input
            id="f-q"
            value={filters.q}
            onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
            placeholder="Ej. RBI26-0001 o Carlos"
          />
        </div>
        <div className="field">
          <label htmlFor="f-estado">Estado</label>
          <select
            id="f-estado"
            value={filters.estado}
            onChange={(e) => setFilters((p) => ({ ...p, estado: e.target.value }))}
          >
            <option value="">Todos</option>
            <option value="solicitud_recibida">Solicitud recibida</option>
            <option value="en_revision">En revisión</option>
            <option value="pendiente_de_pago">Pendiente de pago</option>
            <option value="pago_validado">Pago validado</option>
            <option value="confirmada">Confirmada</option>
            <option value="dorsal_asignado">Dorsal asignado</option>
            <option value="kit_entregado">Kit entregado</option>
            <option value="cancelada">Cancelada</option>
            <option value="rechazada">Rechazada</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-cat">Categoría</label>
          <select
            id="f-cat"
            value={filters.id_categoria}
            onChange={(e) => setFilters((p) => ({ ...p, id_categoria: e.target.value }))}
          >
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
            ))}
          </select>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, fontSize: '0.86rem', paddingBottom: 8 }}>
          <input
            type="checkbox"
            checked={filters.solo_duplicados}
            onChange={(e) => setFilters((p) => ({ ...p, solo_duplicados: e.target.checked }))}
          />
          Solo alertas de duplicidad
        </label>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Folio</th>
              <th>Participante</th>
              <th>Categoría</th>
              <th>Dorsal</th>
              <th>Inscripción</th>
              <th>Pago</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id_inscripcion}>
                <td>
                  <strong>{r.folio}</strong>
                  {r.posible_duplicado && (
                    <div className="badge badge-warn" style={{ marginTop: 4 }}>
                      <AlertTriangle size={12} /> Posible duplicado
                    </div>
                  )}
                </td>
                <td>
                  <div><strong>{r.nombre}</strong></div>
                  <small style={{ color: 'var(--muted)' }}>{r.equipo || 'Independiente'}</small>
                </td>
                <td>{r.categoria}</td>
                <td>
                  {r.codigo_dorsal ? (
                    <strong style={{ color: 'var(--red)', fontSize: '1rem' }}>{r.codigo_dorsal}</strong>
                  ) : (
                    <span style={{ color: 'var(--muted)' }}>Sin asignar</span>
                  )}
                </td>
                <td><InscriptionBadge state={r.estado_inscripcion} /></td>
                <td><PaymentBadge state={r.estado_pago} /></td>
                <td>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {canModify && isOnline && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setEditing({ ...r, aprobar_excepcion_duplicado: false })}
                      >
                        Revisar / Editar
                      </button>
                    )}
                    {canModify && isOnline && !r.codigo_dorsal && !['cancelada', 'rechazada'].includes(r.estado_inscripcion) && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => handleAssignBib(r)}
                      >
                        <Hash size={13} /> Asignar dorsal
                      </button>
                    )}
                    {isOnline && (
                      <button
                        type="button"
                        className="btn btn-sm btn-dark"
                        onClick={() => handleOpenComprobante(r.folio)}
                        title="Comprobante"
                      >
                        <FileText size={13} />
                      </button>
                    )}
                    {r.codigo_dorsal && ['dorsal_asignado', 'kit_entregado'].includes(r.estado_inscripcion) && (
                      <button
                        type="button"
                        className="btn btn-sm btn-gold"
                        onClick={() =>
                          setPromoTarget({
                            folio: r.folio,
                            participante: r.nombre,
                            categoria: r.categoria,
                            modalidad: r.modalidad,
                            codigo_dorsal: r.codigo_dorsal,
                            estado_inscripcion: r.estado_inscripcion,
                            promocional_habilitada: true,
                          })
                        }
                        title="Generar imagen promocional"
                      >
                        <ImageIcon size={13} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h3 style={{ marginTop: 0 }}>Revisar / Modificar Inscripción {editing.folio}</h3>
            <p style={{ color: 'var(--muted)', marginTop: 0 }}>
              Participante: <strong>{editing.nombre}</strong> ({editing.modalidad})
            </p>
            <form onSubmit={handleSaveEdit} className="grid" style={{ gap: '0.85rem' }}>
              <div className="field">
                <label htmlFor="ed-estado">Estado del ciclo</label>
                <select
                  id="ed-estado"
                  value={editing.estado_inscripcion}
                  onChange={(e) => setEditing((p) => ({ ...p, estado_inscripcion: e.target.value }))}
                >
                  <option value="solicitud_recibida">Solicitud recibida</option>
                  <option value="en_revision">En revisión</option>
                  <option value="pendiente_de_pago">Pendiente de pago</option>
                  <option value="pago_validado">Pago validado</option>
                  <option value="confirmada">Confirmada</option>
                  <option value="cancelada">Cancelada (retiene dorsal)</option>
                  <option value="rechazada">Rechazada</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="ed-cat">Categoría (valida edad, cupo y dorsal incompatible)</label>
                <select
                  id="ed-cat"
                  value={editing.id_categoria}
                  onChange={(e) => setEditing((p) => ({ ...p, id_categoria: e.target.value }))}
                >
                  {categorias
                    .filter((c) => c.modalidad === editing.modalidad)
                    .map((c) => (
                      <option key={c.id_categoria} value={c.id_categoria}>
                        {c.nombre} ({c.cupo_ocupado}/{c.cupo_maximo})
                      </option>
                    ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="ed-motivo">Motivo / Observación (se guarda en bitácora)</label>
                <input
                  id="ed-motivo"
                  value={editing.motivo_estado || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, motivo_estado: e.target.value }))}
                />
              </div>

              {editing.posible_duplicado && (
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={editing.aprobar_excepcion_duplicado}
                    onChange={(e) => setEditing((p) => ({ ...p, aprobar_excepcion_duplicado: e.target.checked }))}
                  />
                  Aprobar excepción de duplicidad documentada (limpia alerta)
                </label>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Guardar cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ComprobanteModal comprobante={comprobante} onClose={() => setComprobante(null)} />

      {promoTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Generador promocional">
          <div className="modal-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Imagen Promocional · {promoTarget.folio}</h3>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => setPromoTarget(null)}>
                <X size={15} /> Cerrar
              </button>
            </div>
            <PromoCardGenerator inscripcion={promoTarget} />
          </div>
        </div>
      )}
    </div>
  );
}
