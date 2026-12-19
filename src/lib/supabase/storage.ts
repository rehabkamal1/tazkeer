const REMEMBER_PREFERENCE_KEY = 'tazkeer-remember-session';

function canUseStorage(storage: Storage | undefined): storage is Storage {
  if (!storage) return false;
  try {
    const testKey = '__tazkeer_storage_test__';
    storage.setItem(testKey, '1');
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function setRememberSessionPreference(remember: boolean): void {
  if (typeof window === 'undefined' || !canUseStorage(window.localStorage)) {
    return;
  }
  window.localStorage.setItem(REMEMBER_PREFERENCE_KEY, remember ? 'true' : 'false');
}

export function getRememberSessionPreference(): boolean {
  if (typeof window === 'undefined' || !canUseStorage(window.localStorage)) {
    return true;
  }
  const value = window.localStorage.getItem(REMEMBER_PREFERENCE_KEY);
  return value !== 'false';
}

/**
 * Custom Supabase Auth storage adapter that respects the "تذكرني" (Remember session) toggle:
 * - When enabled: stores tokens in localStorage (persists across browser restarts).
 * - When disabled: stores tokens in sessionStorage (cleared when the browser tab/window closes).
 * - Reads check both storages seamlessly so active sessions are always restored properly.
 */
export const authSessionStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null;

    const fromLocal = canUseStorage(window.localStorage)
      ? window.localStorage.getItem(key)
      : null;
    if (fromLocal !== null) return fromLocal;

    const fromSession = canUseStorage(window.sessionStorage)
      ? window.sessionStorage.getItem(key)
      : null;
    return fromSession;
  },

  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return;
    const remember = getRememberSessionPreference();

    if (remember && canUseStorage(window.localStorage)) {
      window.localStorage.setItem(key, value);
      if (canUseStorage(window.sessionStorage)) {
        window.sessionStorage.removeItem(key);
      }
      return;
    }

    if (canUseStorage(window.sessionStorage)) {
      window.sessionStorage.setItem(key, value);
      if (canUseStorage(window.localStorage)) {
        window.localStorage.removeItem(key);
      }
    }
  },

  removeItem(key: string): void {
    if (typeof window === 'undefined') return;
    if (canUseStorage(window.localStorage)) {
      window.localStorage.removeItem(key);
    }
    if (canUseStorage(window.sessionStorage)) {
      window.sessionStorage.removeItem(key);
    }
  },
};
