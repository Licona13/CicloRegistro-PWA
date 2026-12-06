/**
 * Archivo: frontend/src/pages/ConvocatoriaPage.jsx
 * Qué es: Pantalla de convocatoria
 * Para qué sirve: Pantalla inicial pública con la información del evento, premios, categorías y lugares disponibles.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, Clock, DollarSign, MapPin, Route, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getKV, saveKV } from '../lib/offlineDb';
import { formatMoney } from '../lib/formatters';

export default function ConvocatoriaPage() {
  const [data, setData] = useState(null);
  const [fromCache, setFromCache] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/public/convocatoria')
      .then((res) => {
        setData(res);
        setFromCache(false);
        saveKV('convocatoria_cache', res);
      })
      .catch(async (err) => {
        const cached = await getKV('convocatoria_cache');
        if (cached) {
          setData(cached);
          setFromCache(true);
        } else {
          setError(err.message);
        }
      });
  }, []);

  if (error) {
    return <div className="alert alert-danger">No se pudo cargar la convocatoria: {error}</div>;
  }
  if (!data) {
    return <div className="card">Cargando convocatoria oficial...</div>;
  }

  const { evento, categorias, reconocimientos_especiales } = data;

  return (
    <div>
      {fromCache && (
        <div className="alert alert-warn">
          Mostrando convocatoria guardada localmente en el dispositivo (sin conexión al servidor).
        </div>
      )}

      <section className="hero">
        <span className="hero-tag">Convocatoria de referencia</span>
        <h1>{evento.nombre}</h1>
        <p style={{ color: '#cbd5e1', maxWidth: 720, margin: '0 0 1.25rem' }}>
          Plataforma oficial de pre-registro, control de categorías, asignación de dorsales y seguimiento de participantes.
        </p>

        <div className="grid grid-3" style={{ gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <Calendar size={16} color="#D4AF37" /> <strong>Fecha:</strong> {evento.fecha}
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <Route size={16} color="#D4AF37" /> <strong>Distancia:</strong> {evento.distancia_km} km
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <MapPin size={16} color="#D4AF37" /> <strong>Sede:</strong> {evento.sede}
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <Clock size={16} color="#D4AF37" /> <strong>Entrega de kits:</strong> {evento.hora_entrega_kits}
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <Clock size={16} color="#D4AF37" /> <strong>Salida:</strong> {evento.hora_salida}
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', padding: '0.75rem', borderRadius: 8 }}>
            <DollarSign size={16} color="#D4AF37" /> <strong>Cuota:</strong> {formatMoney(evento.cuota)}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <Link to="/inscripcion" className="btn btn-primary">
            Registrar mi inscripción
          </Link>
          <Link to="/consulta" className="btn btn-gold">
            Consultar mi folio y comprobante
          </Link>
        </div>
      </section>

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Bolsa y beneficios anunciados</h2>
          <p style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--red)', margin: '0.25rem 0 0.75rem' }}>
            Bolsa a repartir: {formatMoney(evento.bolsa_premios)}
          </p>
          <p style={{ color: 'var(--muted)', margin: 0 }}>{evento.beneficios}</p>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>
            <Award size={18} style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--red)' }} />
            Reconocimientos especiales
          </h2>
          <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.2rem' }}>
            {reconocimientos_especiales.map((rec) => (
              <li key={rec} style={{ marginBottom: 4 }}>{rec}</li>
            ))}
          </ul>
          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.75rem', marginBottom: 0 }}>
            Los premios y reconocimientos son informativos; los resultados oficiales corresponden al comité.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
            <Users size={18} style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--red)' }} />
            Categorías, rangos configurados y cupos
          </h2>
          <span className="badge badge-neutral">
            Edad calculada al {evento.fecha_referencia_edad}
          </span>
        </div>

        <div className="table-wrap" style={{ marginTop: '0.75rem' }}>
          <table>
            <thead>
              <tr>
                <th>Modalidad</th>
                <th>Categoría</th>
                <th>Edad (regla vigente)</th>
                <th>Premios publicados (1.º a 5.º)</th>
                <th>Dorsales</th>
                <th>Disponibilidad</th>
              </tr>
            </thead>
            <tbody>
              {categorias.map((c) => (
                <tr key={c.id_categoria}>
                  <td><strong>{c.modalidad}</strong></td>
                  <td>{c.nombre}</td>
                  <td>{c.edad_min} a {c.edad_max} años</td>
                  <td>{c.premios_referencia || '—'}</td>
                  <td>
                    {c.dorsal_prefijo ? (
                      <span className="badge badge-info">
                        {c.dorsal_prefijo}-{String(c.dorsal_inicio).padStart(3, '0')} a {c.dorsal_prefijo}-{String(c.dorsal_fin).padStart(3, '0')}
                      </span>
                    ) : 'Por definir'}
                  </td>
                  <td>
                    <strong>{c.cupo_disponible}</strong> / {c.cupo_maximo} lugares
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 0 }}>
          * Los rangos de edad, cupos y prefijos de ejemplo son parametrizables por el Administrador y están sujetos a validación oficial del comité.
        </p>
      </div>
    </div>
  );
}
