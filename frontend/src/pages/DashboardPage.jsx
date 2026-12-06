/**
 * Archivo: frontend/src/pages/DashboardPage.jsx
 * Qué es: Pantalla de resumen e indicadores
 * Para qué sirve: Muestra los contadores principales de inscritos, pagos, cupos por categoría, dorsales disponibles y kits entregados.
 */

import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { getKV } from '../lib/offlineDb';
import { formatMoney } from '../lib/formatters';
import { useNetwork } from '../context/NetworkContext';

export default function DashboardPage() {
  const { isOnline } = useNetwork();
  const [stats, setStats] = useState(null);
  const [offlineRows, setOfflineRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOnline) {
      apiRequest('/dashboard', { auth: true })
        .then((res) => {
          setStats(res);
          setOfflineRows(null);
        })
        .catch((err) => setError(err.message));
    } else {
      getKV('authorized_snapshot').then((rows) => {
        setOfflineRows(rows || []);
      });
    }
  }, [isOnline]);

  if (error) return <div className="alert alert-danger">{error}</div>;

  if (!isOnline && offlineRows) {
    return (
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Resumen Offline Sincronizado</h2>
        <p style={{ color: 'var(--muted)' }}>
          Mostrando {offlineRows.length} registros autorizados en caché local (sin datos personales sensibles).
        </p>
        <div className="grid grid-3">
          <div className="kpi-card">
            <div className="kpi-value">{offlineRows.length}</div>
            <div className="kpi-label">Registros en IndexedDB</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value">{offlineRows.filter((r) => r.codigo_dorsal).length}</div>
            <div className="kpi-label">Con dorsal asignado</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-value">{offlineRows.filter((r) => r.kit_entregado).length}</div>
            <div className="kpi-label">Kits entregados</div>
          </div>
        </div>
      </div>
    );
  }

  if (!stats) return <div className="card">Cargando indicadores...</div>;

  const { resumen, por_categoria, por_equipo, dorsales_por_rango } = stats;

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      <div className="grid grid-4">
        <div className="kpi-card">
          <div className="kpi-value">{resumen.total_solicitudes}</div>
          <div className="kpi-label">Solicitudes recibidas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.inscripciones_confirmadas}</div>
          <div className="kpi-label">Inscripciones confirmadas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.pendientes_revision}</div>
          <div className="kpi-label">Pendientes de revisión/pago</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value" style={{ color: resumen.posibles_duplicados > 0 ? 'var(--warn)' : 'var(--dark)' }}>
            {resumen.posibles_duplicados}
          </div>
          <div className="kpi-label">Posibles duplicados</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.pagos_validados}</div>
          <div className="kpi-label">Pagos validados ({formatMoney(resumen.monto_validado)})</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.pagos_pendientes}</div>
          <div className="kpi-label">Pagos pendientes</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.kits_entregados}</div>
          <div className="kpi-label">Kits entregados</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-value">{resumen.kits_pendientes_entrega}</div>
          <div className="kpi-label">Kits pendientes de entrega</div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Cupo ocupado y disponible por categoría</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Ocupado</th>
                  <th>Cupo máx.</th>
                  <th>Disponible</th>
                </tr>
              </thead>
              <tbody>
                {por_categoria.map((c) => (
                  <tr key={c.id_categoria}>
                    <td>{c.nombre}</td>
                    <td><strong>{c.cupo_ocupado}</strong></td>
                    <td>{c.cupo_maximo}</td>
                    <td>
                      <span className={`badge ${c.cupo_disponible === 0 ? 'badge-danger' : 'badge-success'}`}>
                        {c.cupo_disponible}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Dorsales asignados y disponibles por rango</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Rango</th>
                  <th>Asignados</th>
                  <th>Retenidos</th>
                  <th>Libres</th>
                </tr>
              </thead>
              <tbody>
                {dorsales_por_rango.map((d) => (
                  <tr key={d.id_config}>
                    <td>{d.categoria_nombre}</td>
                    <td><code>{d.prefijo}-{d.numero_inicial}..{d.numero_final}</code></td>
                    <td>{d.asignados}</td>
                    <td>{d.retenidos}</td>
                    <td><strong>{d.disponibles}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Participantes por Club / Equipo</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Club / Equipo</th>
                <th>Participantes activos</th>
              </tr>
            </thead>
            <tbody>
              {por_equipo.map((e) => (
                <tr key={e.equipo}>
                  <td><strong>{e.equipo}</strong></td>
                  <td>{e.participantes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
