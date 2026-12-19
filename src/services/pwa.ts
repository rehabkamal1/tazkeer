import { registerSW } from 'virtual:pwa-register';

export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  registerSW({
    immediate: true,
    onRegisteredSW() {
      // Service worker registered cleanly for offline shell and installability.
    },
    onRegisterError(error: unknown) {
      if (import.meta.env.DEV) {
        console.warn('[Tazkeer PWA] Service worker registration skipped/failed:', error);
      }
    },
  });
}
