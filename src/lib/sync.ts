export type SyncTopic =
  | 'products'
  | 'categories'
  | 'settings'
  | 'storefront'
  | 'orders'
  | 'returns'
  | 'tickets'
  | 'ai'
  | 'auth'
  | 'all';

const CHANNEL_NAME = 'shopassist_store_sync';
const STORAGE_KEY = 'shopassist_sync_event';
const DOM_EVENT = 'shopassist:sync';

/**
 * Broadcasts a data-change signal across both same-tab listeners and other open tabs
 * so Admin mutations reflect immediately on the Storefront and vice-versa.
 */
export function notifyStoreSync(topic: SyncTopic = 'all'): void {
  if (typeof window === 'undefined') return;
  const payload = { topic, ts: Date.now() };

  try {
    window.dispatchEvent(new CustomEvent(DOM_EVENT, { detail: payload }));
  } catch {
    // ignore
  }

  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

/**
 * Subscribes to Admin <-> Storefront data updates (BroadcastChannel, storage, custom event, window focus).
 */
export function subscribeStoreSync(onSync: (topic: SyncTopic) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const onDom = (ev: Event) => {
    const custom = ev as CustomEvent<{ topic?: SyncTopic }>;
    onSync(custom.detail?.topic || 'all');
  };

  const onStorage = (ev: StorageEvent) => {
    if (ev.key !== STORAGE_KEY || !ev.newValue) return;
    try {
      const parsed = JSON.parse(ev.newValue) as { topic?: SyncTopic };
      onSync(parsed.topic || 'all');
    } catch {
      onSync('all');
    }
  };

  const onFocus = () => onSync('all');

  let channel: BroadcastChannel | null = null;
  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (msg) => {
        onSync((msg.data?.topic as SyncTopic) || 'all');
      };
    }
  } catch {
    channel = null;
  }

  window.addEventListener(DOM_EVENT, onDom);
  window.addEventListener('storage', onStorage);
  window.addEventListener('focus', onFocus);

  return () => {
    window.removeEventListener(DOM_EVENT, onDom);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('focus', onFocus);
    channel?.close();
  };
}
