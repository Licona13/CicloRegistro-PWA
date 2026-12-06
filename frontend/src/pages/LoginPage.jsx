/**
 * Archivo: frontend/src/pages/LoginPage.jsx
 * Qué es: Pantalla de inicio de sesión
 * Para qué sirve: Pantalla para que el personal del evento entre con su correo y contraseña (incluye botones de prueba rápida).
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin', correo: 'admin@cicloregistro.local', pass: 'Admin2026!' },
  { label: 'Operador', correo: 'operador@cicloregistro.local', pass: 'Operador2026!' },
  { label: 'Pagos', correo: 'pagos@cicloregistro.local', pass: 'Pagos2026!' },
  { label: 'Kits', correo: 'kits@cicloregistro.local', pass: 'Kits2026!' },
  { label: 'Comité', correo: 'comite@cicloregistro.local', pass: 'Comite2026!' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { syncAll } = useNetwork();
  const navigate = useNavigate();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(correo, password);
      syncAll();
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 460, margin: '1.5rem auto' }}>
      <div className="card" style={{ borderTop: '4px solid var(--red)' }}>
        <h1 style={{ marginTop: 0, fontSize: '1.35rem' }}>
          <Lock size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          Acceso Administrativo y Operativo
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
          Inicia sesión con tu cuenta asignada según el principio de mínimo privilegio.
        </p>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit} className="grid" style={{ gap: '0.85rem' }}>
          <div className="field">
            <label htmlFor="login-email">Correo electrónico</label>
            <input
              id="login-email"
              type="email"
              required
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="login-pass">Contraseña</label>
            <input
              id="login-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Verificando...' : 'Entrar al panel'}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--muted)', marginBottom: '0.5rem' }}>
            Cuentas académicas de prueba (autocompletar):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setCorreo(acc.correo);
                  setPassword(acc.pass);
                }}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
