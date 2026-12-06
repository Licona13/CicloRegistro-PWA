/**
 * Archivo: frontend/src/lib/offlineDb.js
 * Qué es: Memoria local sin internet
 * Para qué sirve: Guarda información dentro del navegador para poder consultar datos y capturar inscripciones aunque no haya conexión.
 */

const DB_NAME = 'cicloregistro_offline_db';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('cola_pendientes')) {
        db.createObjectStore('cola_pendientes', { keyPath: 'id_local' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveKV(key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put({ key, value, updatedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getKV(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readonly');
    const req = tx.objectStore('kv').get(key);
    req.onsuccess = () => resolve(req.result?.value || null);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueuePendingOperation(tipo, payload) {
  const db = await openDb();
  const item = {
    id_local: `OFF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tipo,
    payload,
    creado_en: new Date().toISOString(),
    estado_local: 'pendiente_sincronizar',
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cola_pendientes', 'readwrite');
    tx.objectStore('cola_pendientes').put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingOperations() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cola_pendientes', 'readonly');
    const req = tx.objectStore('cola_pendientes').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removePendingOperation(idLocal) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cola_pendientes', 'readwrite');
    tx.objectStore('cola_pendientes').delete(idLocal);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
