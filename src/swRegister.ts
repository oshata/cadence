import { useEffect, useState } from 'react';

let swReadyFlag = false;
const listeners = new Set<(ready: boolean) => void>();

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
        swReadyFlag = true;
        for (const fn of listeners) fn(true);
      })
      .catch(() => {
        // Silently ignore registration errors on unsupported origins
      });
  });
}

export function useOfflineStatus() {
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [swReady, setSwReady] = useState<boolean>(swReadyFlag);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onReady = (val: boolean) => setSwReady(val);
    listeners.add(onReady);

    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistration('./sw.js').then((reg) => {
        if (reg) {
          swReadyFlag = true;
          setSwReady(true);
        }
      });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      listeners.delete(onReady);
    };
  }, []);

  return { online, swReady };
}
