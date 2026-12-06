/**
 * Archivo: frontend/src/components/Navbar.jsx
 * Qué es: Barra de menú superior
 * Para qué sirve: Muestra el menú principal, la barra que avisa si hay internet o no y los botones para sincronizar o instalar la app.
 */

import { Link, NavLink } from 'react-router-dom';
import { Bike, Download, LogOut, RefreshCw, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';
import { ROLE_LABELS } from '../lib/formatters';

export default function Navbar() {
  const { user, logout } = useAuth();
  const {
    isOnline,
    pendingCount,
    lastSync,
    syncing,
    syncAll,
    canInstall,
    triggerInstall,
  } = useNetwork();

  return (
    <header className="no-print">
      <nav className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand">
            <Bike size={24} color="#D4AF37" />
            <span>
              CICLO<span className="brand-accent">REGISTRO</span> PWA
            </span>
          </Link>

          <div className="nav-links">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Convocatoria
            </NavLink>
            <NavLink to="/inscripcion" className={({ isActive }) => `nav-link cta ${isActive ? 'active' : ''}`}>
              Inscribirme
            </NavLink>
            <NavLink to="/consulta" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Mi Folio
            </NavLink>

            {user ? (
              <>
                <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <ShieldCheck size={15} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Panel ({user.rol})
                </NavLink>
                <button type="button" className="btn btn-sm btn-outline" onClick={logout} title="Cerrar sesión">
                  <LogOut size={14} /> Salir
                </button>
              </>
            ) : (
              <NavLink to="/admin/login" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Comité / Staff
              </NavLink>
            )}

            {canInstall && (
              <button type="button" className="btn btn-sm btn-gold" onClick={triggerInstall}>
                <Download size={14} /> Instalar App
              </button>
            )}
          </div>
        </div>
      </nav>

      <div className={`net-bar ${isOnline ? '' : 'offline'}`}>
        <div className="net-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isOnline ? <Wifi size={15} color="#4ade80" /> : <WifiOff size={15} color="#fbbf24" />}
            <strong>{isOnline ? 'En línea (servidor conectado)' : 'Sin conexión (modo PWA offline controlado)'}</strong>
            {user && (
              <span style={{ opacity: 0.85 }}>
                · Sesión: {user.nombre} ({ROLE_LABELS[user.rol] || user.rol})
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {lastSync && (
              <span>Última sincronización: {new Date(lastSync).toLocaleTimeString('es-MX')}</span>
            )}
            {pendingCount > 0 && (
              <span className="badge badge-warn">{pendingCount} pendiente(s) en cola</span>
            )}
            {isOnline && (pendingCount > 0 || user) && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={syncing}
                onClick={syncAll}
                style={{ padding: '0.2rem 0.55rem', fontSize: '0.76rem' }}
              >
                <RefreshCw size={12} /> {syncing ? 'Sincronizando...' : 'Sincronizar'}
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
