import { PersistedWorkspaceV2, StorageSnapshotMeta } from '../types';

const DB_NAME = 'my_os_engine_db';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const KEY_PRIMARY = 'workspace_v2';
const KEY_BACKUP = 'workspace_backup_v2';
const KEY_SNAPSHOTS = 'workspace_snapshots_v2';
const LEGACY_LOCAL_KEY = 'my_os_workspace_v1';
const LOCAL_FALLBACK_KEY = 'my_os_workspace_v2_fallback';
const MAX_SNAPSHOTS = 5;

export interface StoredSnapshot extends StorageSnapshotMeta {
  payload: string;
}

export interface StorageLoadResult {
  data: Partial<PersistedWorkspaceV2> | null;
  engine: 'indexeddb' | 'localstorage' | 'none';
  migratedFromV1: boolean;
  recoveredFromBackup: boolean;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readonly');
    const store = tx.objectStore(STORE_KV);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readwrite');
    const store = tx.objectStore(STORE_KV);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Optional gzip compression for exports / snapshots using native CompressionStream
export async function compressTextIfSupported(input: string): Promise<{ data: string; compressed: boolean }> {
  if (typeof CompressionStream === 'undefined') {
    return { data: input, compressed: false };
  }
  try {
    const blob = new Blob([input]);
    const stream = blob.stream().pipeThrough(new CompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return { data: btoa(binary), compressed: true };
  } catch {
    return { data: input, compressed: false };
  }
}

export async function decompressTextIfNeeded(data: string, compressed: boolean): Promise<string> {
  if (!compressed || typeof DecompressionStream === 'undefined') return data;
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

function safeParse(raw: string | null): Partial<PersistedWorkspaceV2> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Partial<PersistedWorkspaceV2>;
    return null;
  } catch {
    return null;
  }
}

export async function loadWorkspaceFromStorage(): Promise<StorageLoadResult> {
  // 1. Try IndexedDB primary
  try {
    const primaryRaw = await idbGet<string>(KEY_PRIMARY);
    const parsed = safeParse(primaryRaw);
    if (parsed) {
      return {
        data: parsed,
        engine: 'indexeddb',
        migratedFromV1: false,
        recoveredFromBackup: false,
      };
    }

    // 2. Try IndexedDB rolling backup
    const backupRaw = await idbGet<string>(KEY_BACKUP);
    const backupParsed = safeParse(backupRaw);
    if (backupParsed) {
      return {
        data: backupParsed,
        engine: 'indexeddb',
        migratedFromV1: false,
        recoveredFromBackup: true,
      };
    }
  } catch {
    // Fall back to localStorage below
  }

  // 3. Try localStorage v2 fallback
  const fallbackParsed = safeParse(localStorage.getItem(LOCAL_FALLBACK_KEY));
  if (fallbackParsed) {
    return {
      data: fallbackParsed,
      engine: 'localstorage',
      migratedFromV1: false,
      recoveredFromBackup: false,
    };
  }

  // 4. Migrate legacy v1 localStorage schema automatically
  const legacyParsed = safeParse(localStorage.getItem(LEGACY_LOCAL_KEY));
  if (legacyParsed) {
    return {
      data: { ...legacyParsed, schemaVersion: 2 },
      engine: 'localstorage',
      migratedFromV1: true,
      recoveredFromBackup: false,
    };
  }

  return { data: null, engine: 'none', migratedFromV1: false, recoveredFromBackup: false };
}

export async function saveWorkspaceAtomically(
  workspace: PersistedWorkspaceV2,
): Promise<{ engine: 'indexeddb' | 'localstorage'; bytes: number }> {
  const serialized = JSON.stringify(workspace);
  // Validate round-trip before writing
  JSON.parse(serialized);
  const bytes = new TextEncoder().encode(serialized).length;

  try {
    const prev = await idbGet<string>(KEY_PRIMARY);
    await idbSet(KEY_PRIMARY, serialized);
    if (prev) {
      await idbSet(KEY_BACKUP, prev);
    }
    return { engine: 'indexeddb', bytes };
  } catch {
    localStorage.setItem(LOCAL_FALLBACK_KEY, serialized);
    return { engine: 'localstorage', bytes };
  }
}

export async function listSnapshots(): Promise<StoredSnapshot[]> {
  try {
    const list = await idbGet<StoredSnapshot[]>(KEY_SNAPSHOTS);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function createSnapshot(
  workspace: PersistedWorkspaceV2,
  label: string,
): Promise<StoredSnapshot[]> {
  const serialized = JSON.stringify(workspace);
  const sizeBytes = new TextEncoder().encode(serialized).length;
  const snap: StoredSnapshot = {
    id: `snap-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    label,
    sizeBytes,
    payload: serialized,
  };
  try {
    const existing = await listSnapshots();
    const next = [snap, ...existing].slice(0, MAX_SNAPSHOTS);
    await idbSet(KEY_SNAPSHOTS, next);
    return next;
  } catch {
    return [];
  }
}

export async function clearAllStorage(): Promise<void> {
  localStorage.removeItem(LEGACY_LOCAL_KEY);
  localStorage.removeItem(LOCAL_FALLBACK_KEY);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore if unavailable
  }
}

export async function estimateStorageQuota(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
    } catch {
      return null;
    }
  }
  return null;
}
