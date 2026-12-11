import { MASTER_PASSWORD } from './constants';
import { ipc } from './ipc';

export const DELETE_ORDER_PASSWORD_KEY = 'delete_order_password';

/**
 * Resolves the effective delete/master order password, falling back to
 * MASTER_PASSWORD ('zblack') when no custom password has been configured.
 */
export function resolveDeleteOrderPassword(storedValue?: string | null): string {
  const trimmed = typeof storedValue === 'string' ? storedValue.trim() : '';
  return trimmed.length > 0 ? trimmed : MASTER_PASSWORD;
}

export function getCachedDeleteOrderPassword(): string {
  try {
    return resolveDeleteOrderPassword(localStorage.getItem(DELETE_ORDER_PASSWORD_KEY));
  } catch {
    return MASTER_PASSWORD;
  }
}

export function cacheDeleteOrderPassword(password: string): void {
  try {
    const resolved = resolveDeleteOrderPassword(password);
    if (resolved === MASTER_PASSWORD && (!password || !password.trim())) {
      localStorage.removeItem(DELETE_ORDER_PASSWORD_KEY);
    } else {
      localStorage.setItem(DELETE_ORDER_PASSWORD_KEY, resolved);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Fetches the active delete/master order password from SQLite settings (authoritative)
 * and syncs localStorage cache. Falls back to cached/default password if unavailable.
 */
export async function fetchDeleteOrderPassword(): Promise<string> {
  try {
    if (window.electronAPI?.settings?.get) {
      const val = await ipc<string | null>(
        window.electronAPI.settings.get(DELETE_ORDER_PASSWORD_KEY)
      );
      const trimmed = typeof val === 'string' ? val.trim() : '';
      if (trimmed.length > 0) {
        cacheDeleteOrderPassword(trimmed);
        return trimmed;
      }
      try {
        localStorage.removeItem(DELETE_ORDER_PASSWORD_KEY);
      } catch {
        // ignore
      }
      return MASTER_PASSWORD;
    }
  } catch {
    // fall back to local cache / default
  }
  return getCachedDeleteOrderPassword();
}
