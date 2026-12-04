import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { StateSnapshot } from '../../../shared/types';

export interface LocalSnapshotRecord {
  storageKey: string; // `${workspaceId}::${deviceId}`
  workspaceId: string;
  deviceId: string;
  deviceName: string;
  snapshot: StateSnapshot;
  baseServerSeq: number;
  dirtyEntityKeys: string[];
  crashPendingRestore: boolean;
  lastSavedAt: number;
}

export interface QueuedMutationRecord {
  id?: number;
  storageKey: string; // `${workspaceId}::${deviceId}`
  workspaceId: string;
  dirtyEntityKeys: string[];
  snapshot: StateSnapshot;
  summary: string;
  createdAt: number;
}

interface StateSyncDB extends DBSchema {
  snapshots: {
    key: string;
    value: LocalSnapshotRecord;
  };
  mutationQueue: {
    key: number;
    value: QueuedMutationRecord;
    indexes: { 'by-storage-key': string };
  };
}

let dbPromise: Promise<IDBPDatabase<StateSyncDB>> | null = null;

export function makeStorageKey(workspaceId: string, deviceId: string): string {
  return `${workspaceId}::${deviceId}`;
}

function getDb() {
  if (typeof window === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<StateSyncDB>('statesync-studio-db-v2', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'storageKey' });
        }
        if (!db.objectStoreNames.contains('mutationQueue')) {
          const store = db.createObjectStore('mutationQueue', {
            keyPath: 'id',
            autoIncrement: true,
          });
          store.createIndex('by-storage-key', 'storageKey');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveLocalSnapshot(record: LocalSnapshotRecord): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.put('snapshots', record);
}

export async function getLocalSnapshot(
  workspaceId: string,
  deviceId: string
): Promise<LocalSnapshotRecord | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  return db.get('snapshots', makeStorageKey(workspaceId, deviceId));
}

export async function markCrashPending(
  workspaceId: string,
  deviceId: string,
  crashPendingRestore: boolean
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const key = makeStorageKey(workspaceId, deviceId);
  const existing = await db.get('snapshots', key);
  if (existing) {
    existing.crashPendingRestore = crashPendingRestore;
    existing.lastSavedAt = Date.now();
    await db.put('snapshots', existing);
  }
}

export async function enqueueMutation(
  workspaceId: string,
  deviceId: string,
  dirtyEntityKeys: string[],
  snapshot: StateSnapshot,
  summary: string
): Promise<QueuedMutationRecord[]> {
  const db = await getDb();
  if (!db) return [];
  const storageKey = makeStorageKey(workspaceId, deviceId);
  await db.add('mutationQueue', {
    storageKey,
    workspaceId,
    dirtyEntityKeys,
    snapshot: structuredClone(snapshot),
    summary,
    createdAt: Date.now(),
  });
  return getQueuedMutations(workspaceId, deviceId);
}

export async function getQueuedMutations(
  workspaceId: string,
  deviceId: string
): Promise<QueuedMutationRecord[]> {
  const db = await getDb();
  if (!db) return [];
  return db.getAllFromIndex('mutationQueue', 'by-storage-key', makeStorageKey(workspaceId, deviceId));
}

export async function clearMutationQueue(workspaceId: string, deviceId: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const storageKey = makeStorageKey(workspaceId, deviceId);
  const tx = db.transaction('mutationQueue', 'readwrite');
  const index = tx.store.index('by-storage-key');
  let cursor = await index.openCursor(storageKey);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function clearAllWorkspaceData(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.clear('snapshots');
  await db.clear('mutationQueue');
}
