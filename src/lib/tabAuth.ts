export interface TabAuthSession {
  role: 'admin' | 'customer';
  email: string;
  name?: string;
  tabId: string;
  startedAt: number;
}

const TAB_AUTH_KEY = 'sapphire_tab_auth';

/**
 * Stores authentication ownership strictly inside `window.sessionStorage`,
 * binding login state to the active browser tab so closing the tab or opening
 * a separate tab closes/isolates the Admin or Customer portal session automatically.
 */
export function markTabSession(role: 'admin' | 'customer', email: string, name?: string): void {
  if (typeof window === 'undefined') return;
  const payload: TabAuthSession = {
    role,
    email,
    name,
    tabId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    startedAt: Date.now(),
  };
  try {
    window.sessionStorage.setItem(TAB_AUTH_KEY, JSON.stringify(payload));
    window.localStorage.removeItem('adminUser');
  } catch {
    // ignore storage errors
  }
}

export function getTabSession(): TabAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TAB_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TabAuthSession;
    if (!parsed || !parsed.role || !parsed.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearTabSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TAB_AUTH_KEY);
    window.localStorage.removeItem('adminUser');
  } catch {
    // ignore
  }
}
