/**
 * Archivo: frontend/src/lib/api.js
 * Qué es: Comunicación con el servidor
 * Para qué sirve: Se encarga de enviar y recibir información del servidor y de descargar los reportes en PDF, Excel o CSV.
 */

const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('cicloregistro_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('cicloregistro_token', token);
  } else {
    localStorage.removeItem('cicloregistro_token');
  }
}

export async function apiRequest(path, { method = 'GET', body = null, auth = false } = {}) {
  const headers = {};
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const err = new Error(data?.message || `Error HTTP ${response.status}`);
    err.status = response.status;
    err.code = data?.code || 'HTTP_ERROR';
    throw err;
  }

  return data;
}

export async function downloadReportFile(tipo, formato, params = {}) {
  const qs = new URLSearchParams({ ...params, formato }).toString();
  const response = await fetch(`${API_BASE}/reportes/${tipo}/export?${qs}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || 'No se pudo exportar el archivo.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tipo}.${formato}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
