import { Conversation, Settings } from '@/types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from './constants';

const DB_NAME = 'QwenChatStudioDB';
const DB_VERSION = 1;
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

// Database helper operations
export const db = {
  async getAllConversations(): Promise<Conversation[]> {
    try {
      const idb = await openDB();
      return new Promise((resolve) => {
        const tx = idb.transaction(STORES.CONVERSATIONS, 'readonly');
        const store = tx.objectStore(STORES.CONVERSATIONS);
        const req = store.getAll();
        req.onsuccess = () => {
          const list = req.result as Conversation[];
          if (Array.isArray(list) && list.length > 0) {
            // Sort by updatedAt descending
            list.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
            resolve(list);
          } else {
            // Fallback to localStorage
            resolve(getFromLocalStorage(STORAGE_KEYS.CONVERSATIONS, []));
          }
        };
        req.onerror = () => resolve(getFromLocalStorage(STORAGE_KEYS.CONVERSATIONS, []));
      });
    } catch {
      return getFromLocalStorage(STORAGE_KEYS.CONVERSATIONS, []);
    }
  },

  async saveConversation(conv: Conversation): Promise<void> {
    saveToLocalStorageItem(conv);
    try {
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      tx.objectStore(STORES.CONVERSATIONS).put(conv);
    } catch (e) {
      console.warn('IndexedDB write error, saved to localStorage fallback:', e);
    }
  },

  async saveAllConversations(convs: Conversation[]): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(convs));
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      const store = tx.objectStore(STORES.CONVERSATIONS);
      store.clear();
      convs.forEach((c) => store.put(c));
    } catch (e) {
      console.warn('Failed to sync conversations to IndexedDB:', e);
    }
  },

  async deleteConversation(id: string): Promise<void> {
    try {
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      tx.objectStore(STORES.CONVERSATIONS).delete(id);
    } catch {}
  },

  async clearAllConversations(): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_KEYS.CONVERSATIONS);
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_ID);
      const idb = await openDB();
      const tx = idb.transaction(STORES.CONVERSATIONS, 'readwrite');
      tx.objectStore(STORES.CONVERSATIONS).clear();
    } catch {}
  },

  async getSettings(): Promise<Settings> {
    try {
      const idb = await openDB();
      return new Promise((resolve) => {
        const tx = idb.transaction(STORES.SETTINGS, 'readonly');
        const store = tx.objectStore(STORES.SETTINGS);
        const req = store.get('current');
        req.onsuccess = () => {
          if (req.result && req.result.data) {
            resolve({ ...DEFAULT_SETTINGS, ...req.result.data });
          } else {
            resolve(getFromLocalStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
          }
        };
        req.onerror = () => resolve(getFromLocalStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
      });
    } catch {
      return getFromLocalStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    }
  },

  async saveSettings(settings: Settings): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      const idb = await openDB();
      const tx = idb.transaction(STORES.SETTINGS, 'readwrite');
      tx.objectStore(STORES.SETTINGS).put({ id: 'current', data: settings });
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

function saveToLocalStorageItem(conv: Conversation) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    let list: Conversation[] = raw ? JSON.parse(raw) : [];
    const index = list.findIndex((c) => c.id === conv.id);
    if (index >= 0) {
      list[index] = conv;
    } else {
      list.unshift(conv);
    }
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(list));
  } catch {}
}

