/**
 * Archivo: frontend/src/pages/ConsultaPage.jsx
 * Qué es: Pantalla de consulta de folio
 * Para qué sirve: Permite al ciclista buscar su registro con folio y fecha de nacimiento para ver su estado, comprobante e imagen promocional.
 */

import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { InscriptionBadge, PaymentBadge } from '../components/StatusBadge';
import ComprobanteModal from '../components/ComprobanteModal';
import PromoCardGenerator from '../components/PromoCardGenerator';

export default function ConsultaPage() {
  const [searchParams] = useSearchParams();
  const [folio, setFolio] = useState(searchParams.get('folio') || '');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [registro, setRegistro] = useState(null);
  const [comprobante, setComprobante] = useState(null);

  async function handleLookup(e) {
    e.preventDefault();
    setError('');
    setRegistro(null);
    setLoading(true);
    try {
      const data = await apiRequest('/public/consulta', {
        method: 'POST',
        body: { folio, fecha_nacimiento: fechaNacimiento },
      });
      setRegistro(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenComprobante() {
    setError('');
    try {
      const comp = await apiRequest('/public/comprobante', {
        method: 'POST',
        body: { folio: registro.folio, fecha_nacimiento: fechaNacimiento },
      });
      setComprobante(comp);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: '1.45rem' }}>Consulta de Folio, Comprobante y Dorsal</h1>
        <p style={{ color: 'var(--muted)' }}>
          Por privacidad, ingresa tu <strong>folio de inscripción</strong> junto con tu{' '}
          <strong>fecha de nacimiento</strong> para verificar tu estado.
        </p>

        <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>
            <strong>Ejemplo de demostración:</strong> Folio <code>RBI26-0001</code> · Fecha <code>1994-05-14</code> (Carlos Mendoza · B-024)
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setFolio('RBI26-0001');
              setFechaNacimiento('1994-05-14');
            }}
          >
            Cargar ejemplo
          </button>
        </div>

        <form onSubmit={handleLookup} className="grid grid-3" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="con-folio">Folio</label>
            <input
              id="con-folio"
              required
              placeholder="Ej. RBI26-0001"
              value={folio}
              onChange={(e) => setFolio(e.target.value.toUpperCase())}
            />
          </div>

          <div className="field">
            <label htmlFor="con-dob">Fecha de nacimiento</label>
            <input
              id="con-dob"
              type="date"
              required
              value={fechaNacimiento}
              onChange={(e) => setFechaNacimiento(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={16} /> {loading ? 'Buscando...' : 'Consultar'}
          </button>
        </form>

        {error && <div className="alert alert-danger" style={{ marginTop: '1rem' }}>{error}</div>}
      </div>

      {registro && (
        <>
          <div className="card" style={{ marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Folio {registro.folio}</div>
                <h2 style={{ margin: '0.1rem 0' }}>{registro.participante}</h2>
                <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
                  {registro.categoria} ({registro.modalidad}) · Equipo: {registro.equipo}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Dorsal asignado</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 900, color: registro.codigo_dorsal ? 'var(--red)' : 'var(--muted)' }}>
                  {registro.codigo_dorsal || 'Pendiente'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', margin: '1rem 0' }}>
              <div>
                <small style={{ display: 'block', color: 'var(--muted)' }}>Estado de inscripción</small>
                <InscriptionBadge state={registro.estado_inscripcion} />
              </div>
              <div>
                <small style={{ display: 'block', color: 'var(--muted)' }}>Estado de pago</small>
                <PaymentBadge state={registro.estado_pago} />
              </div>
              {registro.kit_entregado && (
                <div>
                  <small style={{ display: 'block', color: 'var(--muted)' }}>Entrega</small>
                  <span className="badge badge-success">Kit entregado</span>
                </div>
              )}
            </div>

            {registro.motivo_estado && (
              <p style={{ fontSize: '0.86rem', color: 'var(--muted)', marginBottom: '1rem' }}>
                Nota operativa: {registro.motivo_estado}
              </p>
            )}

            <button type="button" className="btn btn-dark" onClick={handleOpenComprobante}>
              <FileText size={16} /> Ver / Imprimir Comprobante Digital
            </button>
          </div>

          <PromoCardGenerator inscripcion={registro} />
        </>
      )}

      <ComprobanteModal comprobante={comprobante} onClose={() => setComprobante(null)} />
    </div>
  );
}
