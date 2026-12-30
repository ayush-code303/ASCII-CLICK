import type { CaptureItem } from '@/types';

const DB_NAME = 'ascii-click-gallery-db';
const STORE_NAME = 'captures';
const DB_VERSION = 1;
const MAX_PERSISTED = 16;

interface StoredCapture {
  id: string;
  kind: CaptureItem['kind'];
  createdAt: number;
  engine: CaptureItem['engine'];
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  blob: Blob;
  rawBlob?: Blob;
  asciiText?: string;
  durationSec?: number;
  filename: string;
  settingsSnapshot: CaptureItem['settingsSnapshot'];
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadPersistedGallery(): Promise<CaptureItem[]> {
  const db = await openDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as StoredCapture[] | undefined) ?? [];
        rows.sort((a, b) => b.createdAt - a.createdAt);
        const items: CaptureItem[] = rows.slice(0, MAX_PERSISTED).map((row) => ({
          id: row.id,
          kind: row.kind,
          createdAt: row.createdAt,
          engine: row.engine,
          mimeType: row.mimeType,
          width: row.width,
          height: row.height,
          sizeBytes: row.sizeBytes,
          dataUrl: URL.createObjectURL(row.blob),
          rawDataUrl: row.rawBlob ? URL.createObjectURL(row.rawBlob) : undefined,
          asciiText: row.asciiText,
          blob: row.blob,
          durationSec: row.durationSec,
          filename: row.filename,
          settingsSnapshot: row.settingsSnapshot,
        }));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function persistCapture(item: CaptureItem): Promise<void> {
  const db = await openDb();
  if (!db) return;

  try {
    const blob = item.blob ?? (await (await fetch(item.dataUrl)).blob());
    // Skip persisting very large video clips (>12 MB) to stay friendly to mobile storage
    if (blob.size > 12 * 1024 * 1024) return;

    let rawBlob: Blob | undefined;
    if (item.rawDataUrl) {
      rawBlob = await (await fetch(item.rawDataUrl)).blob().catch(() => undefined);
    }

    const record: StoredCapture = {
      id: item.id,
      kind: item.kind,
      createdAt: item.createdAt,
      engine: item.engine,
      mimeType: item.mimeType,
      width: item.width,
      height: item.height,
      sizeBytes: item.sizeBytes,
      blob,
      rawBlob,
      asciiText: item.asciiText,
      durationSec: item.durationSec,
      filename: item.filename,
      settingsSnapshot: item.settingsSnapshot,
    };

    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });

    // Trim oldest entries beyond MAX_PERSISTED
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = ((req.result as StoredCapture[] | undefined) ?? []).sort(
          (a, b) => b.createdAt - a.createdAt,
        );
        for (const extra of rows.slice(MAX_PERSISTED)) {
          store.delete(extra.id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Graceful no-op when storage quota is exceeded or blocked
  }
}

export async function deletePersistedCapture(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPersistedGallery(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
