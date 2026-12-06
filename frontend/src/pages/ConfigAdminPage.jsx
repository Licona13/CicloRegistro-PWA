/**
 * Archivo: frontend/src/pages/ConfigAdminPage.jsx
 * Qué es: Pantalla de configuración
 * Para qué sirve: Pantalla del administrador para cambiar reglas del evento, crear categorías, ajustar cupos, definir rangos de dorsales y administrar usuarios.
 */

import { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Settings, Shield } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function ConfigAdminPage() {
  const { user: currentUser } = useAuth();
  const [evento, setEvento] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [rangos, setRangos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [newCat, setNewCat] = useState({ nombre: '', modalidad: 'Varonil', cupo_maximo: 50, edad_min: 18, edad_max: 99, premios_referencia: '' });
  const [newRange, setNewRange] = useState({ id_categoria: '', prefijo: '', numero_inicial: 1, numero_final: 50 });
  const [newUser, setNewUser] = useState({ nombre: '', correo: '', password: '', rol: 'operador' });

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [ev, cats, rngs, usrs] = await Promise.all([
        apiRequest('/evento/1', { auth: true }),
        apiRequest('/categorias', { auth: true }),
        apiRequest('/dorsales/config', { auth: true }),
        apiRequest('/usuarios', { auth: true }),
      ]);
      setEvento(ev);
      setCategorias(cats);
      setRangos(rngs);
      setUsuarios(usrs);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveEvento(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/evento/1', {
        method: 'PUT',
        auth: true,
        body: { ...evento, propagar_fecha_reglas: true },
      });
      setFeedback('Parámetros del evento actualizados y auditados en bitácora.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateCat(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/categorias', {
        method: 'POST',
        auth: true,
        body: { ...newCat, cupo_maximo: Number(newCat.cupo_maximo), edad_min: Number(newCat.edad_min), edad_max: Number(newCat.edad_max) },
      });
      setFeedback(`Categoría "${newCat.nombre}" creada correctamente.`);
      setNewCat({ nombre: '', modalidad: 'Varonil', cupo_maximo: 50, edad_min: 18, edad_max: 99, premios_referencia: '' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateCat(cat) {
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/categorias/${cat.id_categoria}`, {
        method: 'PUT',
        auth: true,
        body: {
          cupo_maximo: Number(cat.cupo_maximo),
          edad_min: Number(cat.edad_min),
          edad_max: Number(cat.edad_max),
          estado: cat.estado,
        },
      });
      setFeedback(`Categoría "${cat.nombre}" actualizada (nueva versión de regla registrada).`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateRange(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/dorsales/config', {
        method: 'POST',
        auth: true,
        body: {
          id_categoria: Number(newRange.id_categoria),
          prefijo: newRange.prefijo,
          numero_inicial: Number(newRange.numero_inicial),
          numero_final: Number(newRange.numero_final),
        },
      });
      setFeedback('Rango de dorsales configurado y validado sin traslapes.');
      setNewRange({ id_categoria: '', prefijo: '', numero_inicial: 1, numero_final: 50 });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/usuarios', {
        method: 'POST',
        auth: true,
        body: newUser,
      });
      setFeedback(`Usuario ${newUser.correo} (${newUser.rol}) creado.`);
      setNewUser({ nombre: '', correo: '', password: '', rol: 'operador' });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleUserStatus(u) {
    const nextState = u.estado === 'activo' ? 'inactivo' : 'activo';
    setError('');
    setFeedback('');
    try {
      await apiRequest(`/usuarios/${u.id_usuario}`, {
        method: 'PATCH',
        auth: true,
        body: { estado: nextState },
      });
      setFeedback(`Usuario ${u.correo} marcado como ${nextState} (registrado en bitácora).`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!evento) return <div className="card">Cargando configuración parametrizable...</div>;

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      {error && <div className="alert alert-danger">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>
          <Settings size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          Parámetros y Reglas del Evento (sin modificar código fuente)
        </h2>
        <form onSubmit={saveEvento} className="grid grid-3" style={{ gap: '0.85rem' }}>
          <div className="field">
            <label>Fecha de referencia para edad</label>
            <input type="date" value={String(evento.fecha_referencia_edad).slice(0, 10)} onChange={(e) => setEvento({ ...evento, fecha_referencia_edad: e.target.value })} />
          </div>
          <div className="field">
            <label>Política de duplicados</label>
            <select value={evento.politica_duplicados} onChange={(e) => setEvento({ ...evento, politica_duplicados: e.target.value })}>
              <option value="alertar_y_revisar">Alertar y enviar a revisión</option>
              <option value="bloquear">Bloquear automáticamente</option>
            </select>
          </div>
          <div className="field">
            <label>Política de cupo agotado</label>
            <select value={evento.politica_cupo_agotado} onChange={(e) => setEvento({ ...evento, politica_cupo_agotado: e.target.value })}>
              <option value="bloquear">Bloquear confirmación</option>
              <option value="lista_espera">Permitir lista de espera</option>
            </select>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
            <input type="checkbox" checked={Boolean(evento.admite_menores)} onChange={(e) => setEvento({ ...evento, admite_menores: e.target.checked })} />
            Admitir menores (exige tutor)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
            <input type="checkbox" checked={Boolean(evento.requiere_pago_dorsal)} onChange={(e) => setEvento({ ...evento, requiere_pago_dorsal: e.target.checked })} />
            Exigir pago validado para dorsal
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
            <input type="checkbox" checked={Boolean(evento.reutilizar_dorsal_cancelado)} onChange={(e) => setEvento({ ...evento, reutilizar_dorsal_cancelado: e.target.checked })} />
            Reutilizar dorsales liberados
          </label>
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary">
              <Save size={15} /> Guardar parámetros del evento
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Categorías, Reglas de Edad y Cupos</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Categoría</th>
                <th>Modalidad</th>
                <th>Edad mín.</th>
                <th>Edad máx.</th>
                <th>Cupo máx.</th>
                <th>Ocupado</th>
                <th>Estado</th>
                <th>Guardar</th>
              </tr>
            </thead>
            <tbody>
              {categorias.map((c, idx) => (
                <tr key={c.id_categoria}>
                  <td><strong>{c.nombre}</strong></td>
                  <td>{c.modalidad}</td>
                  <td>
                    <input
                      type="number"
                      style={{ width: 65, padding: '0.25rem' }}
                      value={c.edad_min ?? 18}
                      onChange={(e) => {
                        const copy = [...categorias];
                        copy[idx] = { ...c, edad_min: e.target.value };
                        setCategorias(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      style={{ width: 65, padding: '0.25rem' }}
                      value={c.edad_max ?? 99}
                      onChange={(e) => {
                        const copy = [...categorias];
                        copy[idx] = { ...c, edad_max: e.target.value };
                        setCategorias(copy);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      style={{ width: 75, padding: '0.25rem' }}
                      value={c.cupo_maximo}
                      onChange={(e) => {
                        const copy = [...categorias];
                        copy[idx] = { ...c, cupo_maximo: e.target.value };
                        setCategorias(copy);
                      }}
                    />
                  </td>
                  <td>{c.cupo_ocupado}</td>
                  <td>
                    <select
                      value={c.estado}
                      onChange={(e) => {
                        const copy = [...categorias];
                        copy[idx] = { ...c, estado: e.target.value };
                        setCategorias(copy);
                      }}
                    >
                      <option value="activa">Activa</option>
                      <option value="inactiva">Inactiva</option>
                    </select>
                  </td>
                  <td>
                    <button type="button" className="btn btn-sm btn-dark" onClick={() => handleUpdateCat(c)}>
                      Aplicar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreateCat} className="grid grid-4" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', alignItems: 'end' }}>
          <div className="field">
            <label>Nueva categoría</label>
            <input required placeholder="Ej. Juvenil varonil" value={newCat.nombre} onChange={(e) => setNewCat({ ...newCat, nombre: e.target.value })} />
          </div>
          <div className="field">
            <label>Modalidad</label>
            <select value={newCat.modalidad} onChange={(e) => setNewCat({ ...newCat, modalidad: e.target.value })}>
              <option value="Varonil">Varonil</option>
              <option value="Femenil">Femenil</option>
            </select>
          </div>
          <div className="field">
            <label>Edades (Mín / Máx) y Cupo</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input type="number" value={newCat.edad_min} onChange={(e) => setNewCat({ ...newCat, edad_min: e.target.value })} />
              <input type="number" value={newCat.edad_max} onChange={(e) => setNewCat({ ...newCat, edad_max: e.target.value })} />
              <input type="number" value={newCat.cupo_maximo} onChange={(e) => setNewCat({ ...newCat, cupo_maximo: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Agregar categoría
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Configuración de Prefijos y Rangos de Dorsales</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Categoría</th>
                <th>Prefijo</th>
                <th>Inicio</th>
                <th>Fin</th>
                <th>Asignados</th>
                <th>Disponibles</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rangos.map((r) => (
                <tr key={r.id_config}>
                  <td>{r.categoria_nombre}</td>
                  <td><strong>{r.prefijo}</strong></td>
                  <td>{r.numero_inicial}</td>
                  <td>{r.numero_final}</td>
                  <td>{r.asignados}</td>
                  <td>{r.disponibles}</td>
                  <td><span className="badge badge-success">{r.estado}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreateRange} className="grid grid-4" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', alignItems: 'end' }}>
          <div className="field">
            <label>Categoría</label>
            <select required value={newRange.id_categoria} onChange={(e) => setNewRange({ ...newRange, id_categoria: e.target.value })}>
              <option value="">-- Seleccionar --</option>
              {categorias.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Prefijo (ej. G)</label>
            <input required maxLength={6} value={newRange.prefijo} onChange={(e) => setNewRange({ ...newRange, prefijo: e.target.value.toUpperCase() })} />
          </div>
          <div className="field">
            <label>Número inicial / final</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input type="number" required value={newRange.numero_inicial} onChange={(e) => setNewRange({ ...newRange, numero_inicial: e.target.value })} />
              <input type="number" required value={newRange.numero_final} onChange={(e) => setNewRange({ ...newRange, numero_final: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Registrar rango
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>
          <Shield size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          Cuentas Administrativas y Roles (RBAC)
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => {
                const isSelf = currentUser?.id_usuario === u.id_usuario;
                const isActive = u.estado === 'activo';
                return (
                  <tr key={u.id_usuario}>
                    <td>{u.nombre}</td>
                    <td>{u.correo}</td>
                    <td><span className="badge badge-info">{u.rol}</span></td>
                    <td>
                      <span className={`badge ${isActive ? 'badge-success' : 'badge-danger'}`}>
                        {u.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${isActive ? 'btn-outline' : 'btn-dark'}`}
                        disabled={isSelf}
                        title={isSelf ? 'No puedes desactivar tu propia cuenta activa' : ''}
                        onClick={() => handleToggleUserStatus(u)}
                      >
                        {isActive ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleCreateUser} className="grid grid-4" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', alignItems: 'end' }}>
          <div className="field">
            <label>Nombre</label>
            <input required value={newUser.nombre} onChange={(e) => setNewUser({ ...newUser, nombre: e.target.value })} />
          </div>
          <div className="field">
            <label>Correo</label>
            <input type="email" required value={newUser.correo} onChange={(e) => setNewUser({ ...newUser, correo: e.target.value })} />
          </div>
          <div className="field">
            <label>Contraseña y Rol</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input type="password" required placeholder="Clave" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
              <select value={newUser.rol} onChange={(e) => setNewUser({ ...newUser, rol: e.target.value })}>
                <option value="operador">Operador</option>
                <option value="pagos">Pagos</option>
                <option value="kits">Kits</option>
                <option value="comite">Comité</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn btn-dark">Crear usuario</button>
        </form>
      </div>
    </div>
  );
}
