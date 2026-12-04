import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StateSnapshot, SyncEventLog } from '../../shared/types.js';
import { createDefaultSnapshot } from '../../shared/defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'statesync.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS workspaces (
    workspace_id TEXT PRIMARY KEY,
    snapshot_json TEXT NOT NULL,
    server_seq INTEGER NOT NULL,
    lamport_clock INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sync_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id TEXT NOT NULL,
    server_seq INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    device_name TEXT NOT NULL,
    event_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sync_events_ws ON sync_events(workspace_id, id DESC);
`);

export function getOrCreateWorkspace(workspaceId: string): StateSnapshot {
  const row = db
    .prepare('SELECT snapshot_json FROM workspaces WHERE workspace_id = ?')
    .get(workspaceId) as { snapshot_json: string } | undefined;

  if (row) {
    return JSON.parse(row.snapshot_json) as StateSnapshot;
  }

  const initial = createDefaultSnapshot(workspaceId);
  const now = Date.now();
  db.prepare(
    'INSERT INTO workspaces (workspace_id, snapshot_json, server_seq, lamport_clock, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).run(workspaceId, JSON.stringify(initial), initial.serverSeq, initial.lamportClock, now);

  appendSyncEvent(workspaceId, initial.serverSeq, 'seed', 'Studio Origin', 'join', 'Initialized default dashboard workspace');
  return initial;
}

export function saveWorkspaceSnapshot(snapshot: StateSnapshot): void {
  const now = Date.now();
  db.prepare(
    `INSERT INTO workspaces (workspace_id, snapshot_json, server_seq, lamport_clock, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(workspace_id) DO UPDATE SET
       snapshot_json = excluded.snapshot_json,
       server_seq = excluded.server_seq,
       lamport_clock = excluded.lamport_clock,
       updated_at = excluded.updated_at`
  ).run(snapshot.workspaceId, JSON.stringify(snapshot), snapshot.serverSeq, snapshot.lamportClock, now);
}

export function appendSyncEvent(
  workspaceId: string,
  serverSeq: number,
  deviceId: string,
  deviceName: string,
  eventType: SyncEventLog['eventType'],
  summary: string
): SyncEventLog {
  const createdAt = Date.now();
  const info = db
    .prepare(
      'INSERT INTO sync_events (workspace_id, server_seq, device_id, device_name, event_type, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(workspaceId, serverSeq, deviceId, deviceName, eventType, summary, createdAt);

  return {
    id: Number(info.lastInsertRowid),
    workspaceId,
    serverSeq,
    deviceId,
    deviceName,
    eventType,
    summary,
    createdAt,
  };
}

export function getRecentEvents(workspaceId: string, limit = 30): SyncEventLog[] {
  const rows = db
    .prepare(
      'SELECT id, workspace_id, server_seq, device_id, device_name, event_type, summary, created_at FROM sync_events WHERE workspace_id = ? ORDER BY id DESC LIMIT ?'
    )
    .all(workspaceId, limit) as Array<{
    id: number;
    workspace_id: string;
    server_seq: number;
    device_id: string;
    device_name: string;
    event_type: SyncEventLog['eventType'];
    summary: string;
    created_at: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    workspaceId: r.workspace_id,
    serverSeq: r.server_seq,
    deviceId: r.device_id,
    deviceName: r.device_name,
    eventType: r.event_type,
    summary: r.summary,
    createdAt: r.created_at,
  }));
}
