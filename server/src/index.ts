import express from 'express';
import http from 'node:http';
import os from 'node:os';
import cors from 'cors';
import { Server } from 'socket.io';
import type {
  ActivePeer,
  ConflictResolutionPayload,
  StateAckPayload,
  StateConflictPayload,
  StatePushPayload,
  UserRole,
} from '../../shared/types.js';
import { computeUnsavedChangeCount, createDefaultSnapshot } from '../../shared/defaults.js';
import {
  appendSyncEvent,
  getOrCreateWorkspace,
  getRecentEvents,
  saveWorkspaceSnapshot,
} from './db.js';
import { processStatePush } from './syncEngine.js';

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '0.0.0.0';

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : null;

const corsOriginValidator = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  // Allow all origins unless CLIENT_ORIGIN explicitly restricts to specific origin(s)
  if (!origin || !allowedOrigins || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
};

const app = express();
app.use(
  cors({
    origin: corsOriginValidator,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  allowEIO3: true,
});

function getLocalNetworkIps(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

// Track active connected peers per workspace room
const roomPeers = new Map<string, Map<string, ActivePeer & { socketId: string }>>();

function getPeersList(workspaceId: string): ActivePeer[] {
  const map = roomPeers.get(workspaceId);
  if (!map) return [];
  return Array.from(map.values()).map(({ socketId: _s, ...peer }) => peer);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'statesync-server',
    timestamp: Date.now(),
    lanIps: getLocalNetworkIps(),
  });
});

app.get('/api/workspaces/:workspaceId', (req, res) => {
  const workspaceId = req.params.workspaceId || 'studio-alpha';
  const snapshot = getOrCreateWorkspace(workspaceId);
  const events = getRecentEvents(workspaceId);
  const peers = getPeersList(workspaceId);
  res.json({ snapshot, events, peers });
});

app.post('/api/workspaces/:workspaceId/reset', (req, res) => {
  const workspaceId = req.params.workspaceId || 'studio-alpha';
  const fresh = createDefaultSnapshot(workspaceId, 'seed', 'Studio Origin');
  saveWorkspaceSnapshot(fresh);
  const event = appendSyncEvent(
    workspaceId,
    fresh.serverSeq,
    'admin',
    'Admin',
    'checkpoint',
    'Workspace reset to default studio state'
  );
  io.to(`ws:${workspaceId}`).emit('state:remote_update', {
    workspaceId,
    snapshot: fresh,
    event,
  });
  res.json({ ok: true, snapshot: fresh });
});

io.on('connection', (socket) => {
  let currentWorkspaceId: string | null = null;
  let currentDeviceId: string | null = null;

  socket.on(
    'workspace:join',
    (data: { workspaceId: string; deviceId: string; deviceName: string; role?: UserRole }) => {
      const { workspaceId, deviceId, deviceName, role } = data;
      currentWorkspaceId = workspaceId;
      currentDeviceId = deviceId;

      socket.join(`ws:${workspaceId}`);

      if (!roomPeers.has(workspaceId)) {
        roomPeers.set(workspaceId, new Map());
      }
      const peersMap = roomPeers.get(workspaceId)!;
      const now = Date.now();
      peersMap.set(deviceId, {
        socketId: socket.id,
        deviceId,
        deviceName,
        role: role || 'Editor',
        connectedAt: now,
        lastSeenAt: now,
      });

      const snapshot = getOrCreateWorkspace(workspaceId);
      const joinEvent = appendSyncEvent(
        workspaceId,
        snapshot.serverSeq,
        deviceId,
        deviceName,
        'join',
        `${deviceName} joined workspace`
      );
      const events = getRecentEvents(workspaceId);
      const peers = getPeersList(workspaceId);

      socket.emit('workspace:hydrated', {
        workspaceId,
        snapshot,
        events,
        peers,
      });

      socket.to(`ws:${workspaceId}`).emit('presence:update', {
        workspaceId,
        peers,
        event: joinEvent,
      });
    }
  );

  socket.on('state:push', (payload: StatePushPayload) => {
    const { workspaceId, deviceId, deviceName, dirtyEntityKeys } = payload;
    const currentServer = getOrCreateWorkspace(workspaceId);

    const result = processStatePush(currentServer, payload);

    if (result.status === 'conflict') {
      const event = appendSyncEvent(
        workspaceId,
        currentServer.serverSeq,
        deviceId,
        deviceName,
        'conflict_detected',
        `Conflict detected on ${result.conflicts.map((c) => c.entityLabel).join(', ')} (${deviceName} vs remote)`
      );

      const conflictPayload: StateConflictPayload = {
        workspaceId,
        serverSeq: currentServer.serverSeq,
        conflicts: result.conflicts,
        localSnapshot: payload.snapshot,
        remoteSnapshot: currentServer,
      };
      socket.emit('state:conflict', conflictPayload);
      io.to(`ws:${workspaceId}`).emit('events:append', { workspaceId, event });
      return;
    }

    saveWorkspaceSnapshot(result.nextSnapshot);

    // Update peer role/lastSeen
    const peersMap = roomPeers.get(workspaceId);
    if (peersMap?.has(deviceId)) {
      const peer = peersMap.get(deviceId)!;
      peer.lastSeenAt = Date.now();
      peer.role = result.nextSnapshot.permissions.role;
    }

    const summary =
      result.mergedNotice ||
      (dirtyEntityKeys.includes('checkpoint')
        ? `${deviceName} saved committed checkpoint`
        : `${deviceName} synced ${dirtyEntityKeys.length || 1} operational change(s)`);

    const event = appendSyncEvent(
      workspaceId,
      result.nextSnapshot.serverSeq,
      deviceId,
      deviceName,
      result.mergedNotice
        ? 'merge'
        : dirtyEntityKeys.includes('checkpoint')
          ? 'checkpoint'
          : 'sync',
      summary
    );

    const ackPayload: StateAckPayload = {
      workspaceId,
      serverSeq: result.nextSnapshot.serverSeq,
      lamportClock: result.nextSnapshot.lamportClock,
      snapshot: result.nextSnapshot,
      mergedNotice: result.mergedNotice,
    };

    socket.emit('state:ack', ackPayload);
    socket.to(`ws:${workspaceId}`).emit('state:remote_update', {
      workspaceId,
      snapshot: result.nextSnapshot,
      event,
      fromDeviceId: deviceId,
      fromDeviceName: deviceName,
    });
  });

  socket.on('state:resolve_conflict', (payload: ConflictResolutionPayload) => {
    const { workspaceId, deviceId, deviceName, resolvedSnapshot, resolutionSummary } = payload;
    const currentServer = getOrCreateWorkspace(workspaceId);

    const nextSeq = currentServer.serverSeq + 1;
    const nextLamport = Math.max(currentServer.lamportClock, resolvedSnapshot.lamportClock) + 1;

    const finalized = structuredClone(resolvedSnapshot);
    finalized.serverSeq = nextSeq;
    finalized.lamportClock = nextLamport;
    finalized.uiPosition.activeModal = null;
    finalized.lastUpdatedBy = {
      deviceId,
      deviceName,
      timestamp: Date.now(),
    };

    for (const id of Object.keys(finalized.widgets)) {
      finalized.widgets[id].lastModifiedSeq = nextSeq;
      finalized.widgets[id].lamport = Math.max(finalized.widgets[id].lamport, nextLamport);
    }
    finalized.workflow.lastModifiedSeq = nextSeq;
    finalized.scratchpad.lastModifiedSeq = nextSeq;
    finalized.dashboardNameSeq = nextSeq;
    finalized.unsavedChangeCount = computeUnsavedChangeCount(finalized);

    saveWorkspaceSnapshot(finalized);

    const event = appendSyncEvent(
      workspaceId,
      nextSeq,
      deviceId,
      deviceName,
      'conflict_resolved',
      `${deviceName} resolved conflict: ${resolutionSummary}`
    );

    const ackPayload: StateAckPayload = {
      workspaceId,
      serverSeq: nextSeq,
      lamportClock: nextLamport,
      snapshot: finalized,
      mergedNotice: `Conflict resolved: ${resolutionSummary}`,
    };

    socket.emit('state:ack', ackPayload);
    socket.to(`ws:${workspaceId}`).emit('state:remote_update', {
      workspaceId,
      snapshot: finalized,
      event,
      fromDeviceId: deviceId,
      fromDeviceName: deviceName,
    });
  });

  socket.on('disconnect', () => {
    if (currentWorkspaceId && currentDeviceId) {
      const peersMap = roomPeers.get(currentWorkspaceId);
      if (peersMap) {
        const existing = peersMap.get(currentDeviceId);
        if (existing && existing.socketId === socket.id) {
          peersMap.delete(currentDeviceId);
          io.to(`ws:${currentWorkspaceId}`).emit('presence:update', {
            workspaceId: currentWorkspaceId,
            peers: getPeersList(currentWorkspaceId),
          });
        }
      }
    }
  });
});

server.listen(PORT, HOST, () => {
  const lanIps = getLocalNetworkIps();
  console.log(`[StateSync Server] Running on http://localhost:${PORT}`);
  if (lanIps.length > 0) {
    console.log(`[StateSync Server] LAN access: ${lanIps.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
  }
});
