export function isWakeLockSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function'
  );
}

/**
 * Acquires Screen Wake Lock while the Alarm Screen is visible so the phone stays awake.
 * Automatically re-acquires when returning to the tab and releases cleanly on unmount.
 */
export function acquireAlarmWakeLock(): () => void {
  if (!isWakeLockSupported()) {
    return () => {};
  }

  let sentinel: WakeLockSentinel | null = null;
  let disposed = false;

  const requestLock = async () => {
    if (disposed || document.visibilityState !== 'visible') return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // Permission denied, battery saver active, or unsupported context — fail silently
      sentinel = null;
    }
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void requestLock();
    } else if (sentinel && !sentinel.released) {
      void sentinel.release().catch(() => {});
      sentinel = null;
    }
  };

  void requestLock();
  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    if (sentinel && !sentinel.released) {
      void sentinel.release().catch(() => {});
    }
    sentinel = null;
  };
}
