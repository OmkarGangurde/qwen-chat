import { Conversation, Settings } from '@/types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from './constants';

const DB_NAME = 'QwenChatStudioDB';
const DB_VERSION = 2;
const STORES = {
  CONVERSATIONS: 'conversations',
  SETTINGS: 'settings',
};

// Initialize or open IndexedDB
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORES.CONVERSATIONS)) {
        db.createObjectStore(STORES.CONVERSATIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getUserKey(base: string, userId?: string): string {
  if (!userId || userId === 'default' || userId === 'usr_local_omkar') {
    return base;
  }
  return `${base}_${userId}`;
}

// Database helper operations with Multi-User isolation support
export const db = {
  async getAllConversations(userId: string = 'default'): Promise<Conversation[]> {
    const storageKey = getUserKey(STORAGE_KEYS.CONVERSATIONS, userId);
    try {
      const idb = await openDB();
      return new Promise((resolve) => {
        const tx = idb.transaction(STORES.CONVERSATIONS, 'readonly');
        const store = tx.objectStore(STORES.CONVERSATIONS);
        const req = store.get(storageKey);
        req.onsuccess = () => {
          if (req.result && Array.isArray(req.result.data)) {
            const list = req.result.data as Conversation[];
            list.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
            resolve(list);
          } else {
            // Fallback: check legacy flat store or localStorage
            const fallback = getFromLocalStorage(storageKey, []);
            resolve(fallback);
          }
        };
        req.onerror = () => resolve(getFromLocalStorage(storageKey, []));
      });
    } catch {
      return getFromLocalStorage(storageKey, []);
    }
  },

  async saveAllConversations(convs: Conversation[], userId: string = 'default'): Promise<void> {
    if (typeof window === 'undefined') return;
    const storageKey = getUserKey(STORAGE_KEYS.CONVERSATIONS, userId);
    try {
      localStorage.setItem(storageKey, JSON.stringify(convs));
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      const store = tx.objectStore(STORES.CONVERSATIONS);
      store.put({ id: storageKey, data: convs });
    } catch (e) {
      console.warn('Failed to sync user conversations to IndexedDB:', e);
    }
  },

  async deleteConversation(id: string, userId: string = 'default'): Promise<void> {
    const list = await this.getAllConversations(userId);
    const updated = list.filter((c) => c.id !== id);
    await this.saveAllConversations(updated, userId);
  },

  async clearAllConversations(userId: string = 'default'): Promise<void> {
    if (typeof window === 'undefined') return;
    const storageKey = getUserKey(STORAGE_KEYS.CONVERSATIONS, userId);
    const activeKey = getUserKey(STORAGE_KEYS.ACTIVE_ID, userId);
    try {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(activeKey);
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      tx.objectStore(STORES.CONVERSATIONS).delete(storageKey);
    } catch {}
  },

  async getSettings(userId: string = 'default'): Promise<Settings> {
    const storageKey = getUserKey(STORAGE_KEYS.SETTINGS, userId);
    try {
      const idb = await openDB();
      return new Promise((resolve) => {
        const tx = idb.transaction(STORES.SETTINGS, 'readonly');
        const store = tx.objectStore(STORES.SETTINGS);
        const req = store.get(storageKey);
        req.onsuccess = () => {
          if (req.result && req.result.data) {
            resolve({ ...DEFAULT_SETTINGS, ...req.result.data });
          } else {
            resolve(getFromLocalStorage(storageKey, DEFAULT_SETTINGS));
          }
        };
        req.onerror = () => resolve(getFromLocalStorage(storageKey, DEFAULT_SETTINGS));
      });
    } catch {
      return getFromLocalStorage(storageKey, DEFAULT_SETTINGS);
    }
  },

  async saveSettings(settings: Settings, userId: string = 'default'): Promise<void> {
    if (typeof window === 'undefined') return;
    const storageKey = getUserKey(STORAGE_KEYS.SETTINGS, userId);
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings));
      const idb = await openDB();
      const tx = idb.transaction(STORES.SETTINGS, 'readwrite');
      tx.objectStore(STORES.SETTINGS).put({ id: storageKey, data: settings });
    } catch {}
  },
};

// Fallback helpers
function getFromLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
