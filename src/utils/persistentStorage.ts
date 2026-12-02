import { RecoveryState } from '../types/recovery';

const DB_NAME = 'somoud_recovery_db';
const DB_VERSION = 1;
const STORE_NAME = 'recovery_store';
const STATE_KEY = 'safaa_recovery_v1';

export function hasMeaningfulRecoveryData(state: Partial<RecoveryState> | null | undefined): boolean {
  if (!state || typeof state !== 'object') return false;
  if (state.onboarding?.completed) return true;
  if (Array.isArray(state.journal) && state.journal.length > 0) return true;
  if (state.checkIns && typeof state.checkIns === 'object' && Object.keys(state.checkIns).length > 0) {
    return true;
  }
  if (typeof state.bestStreakSeconds === 'number' && state.bestStreakSeconds > 0) return true;
  if (Array.isArray(state.previousStreaksDays) && state.previousStreaksDays.length > 0) {
    return true;
  }
  if (Array.isArray(state.appliedSolutionDates) && state.appliedSolutionDates.length > 0) {
    return true;
  }
  if (Array.isArray(state.completedSafeguards) && state.completedSafeguards.length > 0) {
    return true;
  }
  if (state.selectedWeakness) return true;
  if (state.pinCode) return true;
  return false;
}

function openRecoveryDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readRecoveryStateFromIDB(): Promise<Partial<RecoveryState> | null> {
  const db = await openRecoveryDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);

      req.onsuccess = () => {
        const value = req.result;
        resolve(value && typeof value === 'object' ? (value as Partial<RecoveryState>) : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function writeRecoveryStateToIDB(state: RecoveryState): Promise<void> {
  const db = await openRecoveryDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(state, STATE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearRecoveryStateFromIDB(): Promise<void> {
  const db = await openRecoveryDB();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(STATE_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const alreadyPersisted = await navigator.storage.persisted?.();
    if (alreadyPersisted) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
