import { Capacitor } from '@capacitor/core';

/**
 * Keeps the whole game on the phone, so that it starts without a connection. `onNew` is called when
 * another version has been downloaded, with a function that starts it.
 */
export function keepOffline(onNew: (start: () => void) => void): void {
  // The app has everything with it already, and the development server changes all the time.
  if (Capacitor.isNativePlatform() || !import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }
  const { serviceWorker } = navigator;
  void serviceWorker
    .register('./sw.js')
    .then((registration) => {
      const offer = (worker: ServiceWorker | null): void => {
        // Without a controller this is the first visit, and nothing old is running.
        if (!worker || !serviceWorker.controller) return;
        onNew(() => {
          serviceWorker.addEventListener('controllerchange', () => location.reload(), {
            once: true,
          });
          worker.postMessage('start');
        });
      };
      offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offer(worker);
        });
      });
      // Somebody who comes back to the open game hears of a new version as well.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) registration.update().catch(() => {});
      });
    })
    .catch(() => {
      // The game works without it, only not without a connection.
    });
}
