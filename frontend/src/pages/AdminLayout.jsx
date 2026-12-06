/**
 * Archivo: frontend/src/pages/AdminLayout.jsx
 * Qué es: Marco del panel de control
 * Para qué sirve: Muestra solo las pestañas permitidas según el rol de quien inició sesión y avisa cuando se trabaja sin internet.
 */

import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';

export default function AdminLayout() {
  const { user, loading } = useAuth();
  const { isOnline, syncMessage, setSyncMessage } = useNetwork();

  if (loading) return <div className="card">Verificando sesión...</div>;
  if (!user) return <Navigate to="/admin/login" replace />;

  const tabs = [
    { to: '/admin', label: 'Indicadores', end: true, roles: ['admin', 'operador', 'pagos', 'kits', 'comite'] },
    { to: '/admin/inscripciones', label: 'Inscripciones y Dorsales', roles: ['admin', 'operador', 'comite'] },
    { to: '/admin/pagos', label: 'Pagos Manuales', roles: ['admin', 'pagos'] },
    { to: '/admin/kits', label: 'Entrega de Kits', roles: ['admin', 'kits', 'operador'] },
    { to: '/admin/configuracion', label: 'Configuración (Reglas/Rangos)', roles: ['admin'] },
    { to: '/admin/reportes', label: 'Reportes y Bitácora', roles: ['admin', 'operador', 'pagos', 'kits', 'comite'] },
  ].filter((t) => t.roles.includes(user.rol));

  return (
    <div>
      <div className="subnav">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) => `subnav-btn ${isActive ? 'active' : ''}`}
          >
            {t.label}
          </NavLink>
        ))}
      </div>

      {!isOnline && (
        <div className="alert alert-warn">
          <strong>Modo operativo sin conexión:</strong> Solo está habilitada la consulta de datos previamente
          sincronizados. Asignar dorsales, validar pagos y cambiar cupos están bloqueados hasta recuperar conexión.
        </div>
      )}

      {syncMessage && (
        <div className={`alert alert-${syncMessage.type}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{syncMessage.text}</span>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => setSyncMessage(null)}>
            Ocultar
          </button>
        </div>
      )}

      <Outlet />
    </div>
  );
}
