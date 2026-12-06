/**
 * Archivo: frontend/src/context/NetworkContext.jsx
 * Qué es: Detector de internet y sincronización
 * Para qué sirve: Vigila si hay internet o no, avisa cuántas inscripciones esperan subirse, las envía al volver la señal y activa el botón para instalar la app.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken } from '../lib/api';
import {
  getKV,
  getPendingOperations,
  removePendingOperation,
  saveKV,
} from '../lib/offlineDb';

const NetworkContext = createContext(null);

export function NetworkProvider({ children }) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSync, setLastSync] = useState(null);
  const [syncMessage, setSyncMessage] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  const refreshLocalMeta = useCallback(async () => {
    const pending = await getPendingOperations();
    setPendingCount(pending.length);
    const snapMeta = await getKV('sync_meta');
    if (snapMeta?.sincronizado_en) {
      setLastSync(snapMeta.sincronizado_en);
    }
  }, []);

  const syncAll = useCallback(async () => {
    if (!navigator.onLine || syncing) return null;
    setSyncing(true);
    try {
      const pending = await getPendingOperations();
      let queueResult = null;
      if (pending.length > 0) {
        const endpoint = getToken() ? '/sync/cola' : '/sync/cola-publica';
        queueResult = await apiRequest(endpoint, {
          method: 'POST',
          auth: Boolean(getToken()),
          body: { operaciones: pending },
        });
        for (const r of queueResult.resultados || []) {
          if (r.status === 'synced' && r.id_local) {
            await removePendingOperation(r.id_local);
          }
        }
        setSyncMessage({
          type: queueResult.conflictos > 0 ? 'warn' : 'success',
          text: `Sincronización completada: ${queueResult.sincronizadas} aplicadas, ${queueResult.conflictos} con conflicto.`,
          resultados: queueResult.resultados,
        });
      }

      if (getToken()) {
        const snapshot = await apiRequest('/sync/snapshot', { auth: true });
        await saveKV('authorized_snapshot', snapshot.participantes_autorizados || []);
        await saveKV('convocatoria_cache', snapshot.convocatoria);
        await saveKV('sync_meta', {
          sincronizado_en: snapshot.sincronizado_en,
          sincronizado_por: snapshot.sincronizado_por,
        });
        setLastSync(snapshot.sincronizado_en);
      }
      await refreshLocalMeta();
      return queueResult;
    } catch (err) {
      setSyncMessage({ type: 'danger', text: `Error al sincronizar: ${err.message}` });
      return null;
    } finally {
      setSyncing(false);
    }
  }, [syncing, refreshLocalMeta]);

  useEffect(() => {
    refreshLocalMeta();

    const onOnline = () => {
      setIsOnline(true);
      syncAll();
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, [refreshLocalMeta, syncAll]);

  async function triggerInstall() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return (
    <NetworkContext.Provider
      value={{
        isOnline,
        pendingCount,
        lastSync,
        syncMessage,
        setSyncMessage,
        syncing,
        syncAll,
        refreshLocalMeta,
        canInstall: Boolean(installPrompt),
        triggerInstall,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork() {
  return useContext(NetworkContext);
}
