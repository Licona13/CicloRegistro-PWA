/**
 * Archivo: frontend/src/pages/ReportesAdminPage.jsx
 * Qué es: Pantalla de reportes e historial
 * Para qué sirve: Muestra las listas del evento y el historial de cambios, con botones para descargarlos en PDF, Excel o CSV.
 */

import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, downloadReportFile } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const REPORT_TYPES = [
  { id: 'lista_general', label: 'Lista general', roles: ['admin', 'operador', 'comite'] },
  { id: 'entrega_kits', label: 'Lista de entrega de kits', roles: ['admin', 'kits', 'operador', 'comite'] },
  { id: 'participantes_categoria', label: 'Participantes por categoría', roles: ['admin', 'operador', 'comite'] },
  { id: 'pagos', label: 'Resumen de pagos', roles: ['admin', 'pagos', 'comite'] },
  { id: 'disponibilidad_dorsales', label: 'Disponibilidad de dorsales', roles: ['admin', 'operador', 'kits', 'comite'] },
  { id: 'equipos', label: 'Resumen de equipos', roles: ['admin', 'operador', 'comite'] },
  { id: 'bitacora', label: 'Bitácora administrativa', roles: ['admin', 'comite'] },
];

export default function ReportesAdminPage() {
  const { user } = useAuth();
  const allowedReports = REPORT_TYPES.filter((r) => r.roles.includes(user.rol));
  const [tipo, setTipo] = useState(allowedReports[0]?.id || 'lista_general');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await apiRequest(`/reportes/${tipo}`, { auth: true });
      setReport(data);
    } catch (err) {
      setError(err.message);
    }
  }, [tipo]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleExport(fmt) {
    setError('');
    try {
      await downloadReportFile(tipo, fmt);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0 }}>Reportes Operativos, Exportación y Bitácora</h2>
          {report && (
            <small style={{ color: 'var(--muted)' }}>
              Generado el {new Date(report.generado_en).toLocaleString('es-MX')} · Total registros: {report.total_registros}
            </small>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => handleExport('pdf')}>
            <Download size={14} /> PDF
          </button>
          <button type="button" className="btn btn-sm btn-dark" onClick={() => handleExport('xlsx')}>
            <Download size={14} /> XLSX
          </button>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => handleExport('csv')}>
            <Download size={14} /> CSV
          </button>
        </div>
      </div>

      <div style={{ margin: '0.85rem 0', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
        {allowedReports.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`btn btn-sm ${tipo === r.id ? 'btn-dark' : 'btn-outline'}`}
            onClick={() => setTipo(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {report && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {report.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, idx) => (
                <tr key={idx}>
                  {report.columns.map((c) => (
                    <td key={c}>{String(row[c] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
