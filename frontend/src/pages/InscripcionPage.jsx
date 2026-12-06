/**
 * Archivo: frontend/src/pages/InscripcionPage.jsx
 * Qué es: Pantalla de inscripción
 * Para qué sirve: Formulario donde el ciclista escribe sus datos; si no hay internet, los guarda en el dispositivo hasta que regrese la señal.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, WifiOff } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { enqueuePendingOperation, getKV, saveKV } from '../lib/offlineDb';
import { calculateAgeFrontend } from '../lib/formatters';
import { useNetwork } from '../context/NetworkContext';

const INITIAL_FORM = {
  nombre: '',
  fecha_nacimiento: '',
  modalidad: 'Varonil',
  telefono: '',
  correo: '',
  club: '',
  id_categoria: '',
  contacto_emergencia_nombre: '',
  contacto_emergencia_tel: '',
  tutor_nombre: '',
  acepta_aviso: false,
};

export default function InscripcionPage() {
  const { isOnline, refreshLocalMeta } = useNetwork();
  const [convocatoria, setConvocatoria] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    apiRequest('/public/convocatoria')
      .then((res) => {
        setConvocatoria(res);
        saveKV('convocatoria_cache', res);
      })
      .catch(async () => {
        const cached = await getKV('convocatoria_cache');
        if (cached) setConvocatoria(cached);
      });
  }, []);

  const categoriasFiltradas = useMemo(() => {
    if (!convocatoria?.categorias) return [];
    return convocatoria.categorias.filter((c) => c.modalidad === form.modalidad);
  }, [convocatoria, form.modalidad]);

  const refDate = convocatoria?.evento?.fecha_referencia_edad || '2026-11-29';
  const edadCalculada = calculateAgeFrontend(form.fecha_nacimiento, refDate);
  const selectedCategory = categoriasFiltradas.find((c) => String(c.id_categoria) === String(form.id_categoria));
  const esMenor = edadCalculada !== null && edadCalculada < 18;

  function updateField(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'modalidad') {
        next.id_categoria = '';
      }
      return next;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!form.acepta_aviso) {
      setError('Debes aceptar el aviso de privacidad antes de enviar la solicitud.');
      return;
    }

    const payload = {
      ...form,
      id_evento: convocatoria?.evento?.id_evento || 1,
      id_categoria: Number(form.id_categoria),
    };

    if (!isOnline) {
      const queued = await enqueuePendingOperation('nueva_inscripcion', payload);
      await refreshLocalMeta();
      setResult({
        offline: true,
        id_local: queued.id_local,
        mensaje:
          'Sin conexión a internet: tu solicitud se guardó localmente en cola como PENDIENTE DE SINCRONIZACIÓN. No está confirmada hasta que vuelva la red y el servidor la valide.',
      });
      setForm(INITIAL_FORM);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/public/inscripciones', {
        method: 'POST',
        body: payload,
      });
      setResult({ offline: false, ...res });
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Formulario de Inscripción</h1>
          {convocatoria?.evento && (
            <span className="badge badge-info">{convocatoria.evento.nombre}</span>
          )}
        </div>
        <p style={{ color: 'var(--muted)', marginTop: '0.35rem' }}>
          Completa los datos requeridos. La edad se calcula automáticamente respecto a la fecha de referencia ({refDate}).
        </p>

        {!isOnline && (
          <div className="alert alert-warn">
            <WifiOff size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            <strong>Estás sin conexión:</strong> Puedes capturar la solicitud y quedará en cola local como{' '}
            <em>pendiente</em>; no se confirmará ni asignará dorsal hasta sincronizar con el servidor.
          </div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}

        {result && (
          <div className={`alert ${result.offline || result.posible_duplicado ? 'alert-warn' : 'alert-success'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <CheckCircle2 size={18} />
              <strong>{result.offline ? `Guardado en cola local (${result.id_local})` : `Folio generado: ${result.folio}`}</strong>
            </div>
            <p style={{ margin: '0 0 0.5rem' }}>{result.mensaje}</p>
            {!result.offline && (
              <Link to={`/consulta?folio=${encodeURIComponent(result.folio)}`} className="btn btn-dark btn-sm">
                Ir a consultar mi folio y comprobante
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid" style={{ gap: '1rem', marginTop: '1rem' }}>
          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="ins-nombre">Nombre completo *</label>
              <input
                id="ins-nombre"
                required
                placeholder="Ej. Carlos Mendoza López"
                value={form.nombre}
                onChange={(e) => updateField('nombre', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ins-dob">Fecha de nacimiento *</label>
              <input
                id="ins-dob"
                type="date"
                required
                value={form.fecha_nacimiento}
                onChange={(e) => updateField('fecha_nacimiento', e.target.value)}
              />
              {edadCalculada !== null && (
                <small style={{ color: 'var(--muted)' }}>
                  Edad calculada al {refDate}: <strong>{edadCalculada} años</strong>
                </small>
              )}
            </div>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="ins-mod">Sexo / Modalidad *</label>
              <select
                id="ins-mod"
                value={form.modalidad}
                onChange={(e) => updateField('modalidad', e.target.value)}
              >
                <option value="Varonil">Varonil</option>
                <option value="Femenil">Femenil</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="ins-cat">Categoría solicitada *</label>
              <select
                id="ins-cat"
                required
                value={form.id_categoria}
                onChange={(e) => updateField('id_categoria', e.target.value)}
              >
                <option value="">-- Selecciona una categoría --</option>
                {categoriasFiltradas.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre} ({c.edad_min}-{c.edad_max} años · {c.cupo_disponible} lugares)
                  </option>
                ))}
              </select>
              {selectedCategory && edadCalculada !== null && (edadCalculada < selectedCategory.edad_min || edadCalculada > selectedCategory.edad_max) && (
                <small style={{ color: 'var(--danger)', fontWeight: 600 }}>
                  Advertencia: tu edad ({edadCalculada}) está fuera del rango configurado ({selectedCategory.edad_min}-{selectedCategory.edad_max}).
                </small>
              )}
            </div>
          </div>

          <div className="grid grid-3">
            <div className="field">
              <label htmlFor="ins-tel">Teléfono (10 a 15 dígitos) *</label>
              <input
                id="ins-tel"
                type="tel"
                required
                placeholder="Ej. 2431000001"
                value={form.telefono}
                onChange={(e) => updateField('telefono', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ins-correo">
                Correo electrónico {convocatoria?.evento?.requiere_correo_obligatorio ? '*' : '(opcional)'}
              </label>
              <input
                id="ins-correo"
                type="email"
                required={Boolean(convocatoria?.evento?.requiere_correo_obligatorio)}
                placeholder="ciclista@ejemplo.com"
                value={form.correo}
                onChange={(e) => updateField('correo', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ins-club">Club o equipo (opcional)</label>
              <input
                id="ins-club"
                placeholder="Ej. Bikers Izúcar"
                value={form.club}
                onChange={(e) => updateField('club', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="ins-emerg-nom">Contacto de emergencia (Nombre) *</label>
              <input
                id="ins-emerg-nom"
                required
                placeholder="Nombre de familiar o responsable"
                value={form.contacto_emergencia_nombre}
                onChange={(e) => updateField('contacto_emergencia_nombre', e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="ins-emerg-tel">Teléfono de emergencia *</label>
              <input
                id="ins-emerg-tel"
                type="tel"
                required
                placeholder="10 a 15 dígitos"
                value={form.contacto_emergencia_tel}
                onChange={(e) => updateField('contacto_emergencia_tel', e.target.value)}
              />
            </div>
          </div>

          {esMenor && (
            <div className="alert alert-info">
              {convocatoria?.evento?.admite_menores ? (
                <div className="field">
                  <label htmlFor="ins-tutor">Nombre completo de madre, padre o tutor (obligatorio para menores) *</label>
                  <input
                    id="ins-tutor"
                    required
                    value={form.tutor_nombre}
                    onChange={(e) => updateField('tutor_nombre', e.target.value)}
                  />
                </div>
              ) : (
                <span>
                  La configuración actual del evento no admite menores de 18 años al {refDate}.
                </span>
              )}
            </div>
          )}

          <div style={{ background: '#f8fafc', border: '1px solid var(--border)', borderRadius: 8, padding: '0.85rem' }}>
            <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>
              <strong>Aviso de privacidad ({convocatoria?.evento?.aviso_version_actual || 'v1.0'}):</strong>{' '}
              {convocatoria?.evento?.aviso_privacidad_texto || 'Uso exclusivo para la gestión académica y operativa del evento.'}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.9rem' }}>
              <input
                type="checkbox"
                checked={form.acepta_aviso}
                onChange={(e) => updateField('acepta_aviso', e.target.checked)}
              />
              Acepto el aviso de privacidad y autorizo la verificación de mis datos de inscripción.
            </label>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Validando y enviando...' : 'Enviar solicitud de inscripción'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
