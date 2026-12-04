'use client';

import { io, type Socket } from 'socket.io-client';
import type {
  ActivePeer,
  ConflictResolutionPayload,
  StateAckPayload,
  StateConflictPayload,
  StatePushPayload,
  StateSnapshot,
  SyncEventLog,
} from '../../../shared/types';
import {
  clearAllWorkspaceData,
  clearMutationQueue,
  enqueueMutation,
  getLocalSnapshot,
  getQueuedMutations,
  makeStorageKey,
  markCrashPending,
  saveLocalSnapshot,
} from './idbStore';
import { flushSnapshotNow, restoreDomFocusAndScroll } from './stateCapture';
import { useStudioStore } from '../store/useStudioStore';

export function getServerUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_SERVER_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalOrLan =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host);
    if (isLocalOrLan) {
      return `${window.location.protocol}//${host}:4000`;
    }
  }
  return 'http://localhost:4000';
}

let socket: Socket | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let lastObservedTick = 0;
let suppressNextCapture = false;

export function resolveSessionIdentity(): {
  workspaceId: string;
  deviceId: string;
  deviceName: string;
} {
  if (typeof window === 'undefined') {
    return { workspaceId: 'studio-alpha', deviceId: 'ssr', deviceName: 'Laptop A' };
  }

  const params = new URLSearchParams(window.location.search);
  const workspaceId = params.get('ws') || 'studio-alpha';

  const paramDeviceId = params.get('device');
  const paramDeviceName = params.get('deviceName');

  if (paramDeviceId) {
    sessionStorage.setItem('statesync_device_id', paramDeviceId);
    if (!paramDeviceName) {
      sessionStorage.setItem('statesync_device_name', paramDeviceId.replace(/[-_]+/g, ' '));
    }
  }
  if (paramDeviceName) {
    sessionStorage.setItem('statesync_device_name', paramDeviceName);
  }

  let deviceId = sessionStorage.getItem('statesync_device_id');
  let deviceName = sessionStorage.getItem('statesync_device_name');

  if (!deviceId || !deviceName) {
    let laptopAlive = false;
    try {
      const raw = localStorage.getItem('statesync_laptop_a_alive');
      if (raw) {
        const parsed = JSON.parse(raw) as { deviceId: string; ts: number };
        if (Date.now() - parsed.ts < 15000) {
          laptopAlive = true;
        }
      }
    } catch {
      // Ignore malformed localStorage entry
    }

    if (!deviceId) {
      deviceId = laptopAlive
        ? `tablet-b-${Math.random().toString(36).slice(2, 6)}`
        : `laptop-a-${Math.random().toString(36).slice(2, 6)}`;
      sessionStorage.setItem('statesync_device_id', deviceId);
    }

    if (!deviceName) {
      deviceName = laptopAlive ? 'Tablet B' : 'Laptop A';
      sessionStorage.setItem('statesync_device_name', deviceName);
    }
  }

  return { workspaceId, deviceId, deviceName };
}

async function flushQueuedAndPush(): Promise<void> {
  const store = useStudioStore.getState();
  const { snapshot, deviceId, deviceName, baseServerSeq, pendingDirtyKeys, isOnline, simulatedOffline } =
    store;

  if (!isOnline || simulatedOffline || !socket?.connected) {
    return;
  }

  const queued = await getQueuedMutations(snapshot.workspaceId, deviceId);
  const combinedDirty = new Set<string>(pendingDirtyKeys);
  for (const item of queued) {
    for (const k of item.dirtyEntityKeys) {
      combinedDirty.add(k);
    }
  }

  if (combinedDirty.size === 0 && queued.length === 0) {
    store.setSyncStatus('synced');
    return;
  }

  store.setSyncStatus('syncing');

  const payload: StatePushPayload = {
    workspaceId: snapshot.workspaceId,
    deviceId,
    deviceName,
    baseServerSeq,
    snapshot,
    dirtyEntityKeys: Array.from(combinedDirty),
  };

  socket.emit('state:push', payload);
}

export function emitConflictResolution(
  resolvedSnapshot: StateSnapshot,
  resolutionSummary: string
): void {
  const store = useStudioStore.getState();
  const { deviceId, deviceName } = store;

  suppressNextCapture = true;
  store.hydrateSnapshot(resolvedSnapshot, resolvedSnapshot.serverSeq, []);
  store.clearConflictData();

  if (socket?.connected && !store.simulatedOffline && store.isOnline) {
    store.setSyncStatus('syncing');
    const payload: ConflictResolutionPayload = {
      workspaceId: resolvedSnapshot.workspaceId,
      deviceId,
      deviceName,
      resolvedSnapshot,
      resolutionSummary,
    };
    socket.emit('state:resolve_conflict', payload);
  }
}

export async function triggerSimulatedCrash(): Promise<void> {
  const store = useStudioStore.getState();
  await flushSnapshotNow(true);
  await markCrashPending(store.snapshot.workspaceId, store.deviceId, true);
  window.location.reload();
}

export async function resetDemoWorkspace(): Promise<void> {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  suppressNextCapture = true;
  const store = useStudioStore.getState();
  const workspaceId = store.snapshot.workspaceId;

  await clearAllWorkspaceData();
  try {
    await fetch(`${getServerUrl()}/api/workspaces/${encodeURIComponent(workspaceId)}/reset`, {
      method: 'POST',
    });
  } catch {
    // Still reload cleanly even if server is unreachable
  }
  window.location.reload();
}

export function spawnTabletBSession(originOverride?: string): string {
  const { snapshot } = useStudioStore.getState();
  const url = new URL(originOverride || window.location.href);
  url.pathname = '/';
  url.search = '';
  url.searchParams.set('ws', snapshot.workspaceId);
  url.searchParams.set('device', 'Tablet-B');
  return url.toString();
}

export async function initStateSyncEngine(): Promise<() => void> {
  const { workspaceId, deviceId, deviceName } = resolveSessionIdentity();
  const store = useStudioStore.getState();
  store.setIdentity(workspaceId, deviceId, deviceName);
  store.setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // 1. Check IndexedDB for crash/reload recovery first (zero-latency local restore)
  const localRecord = await getLocalSnapshot(workspaceId, deviceId);
  const queued = await getQueuedMutations(workspaceId, deviceId);
  store.setQueueInfo(queued.length, queued);

  let recoveredLocally = false;
  if (localRecord) {
    suppressNextCapture = true;
    store.hydrateSnapshot(
      localRecord.snapshot,
      localRecord.baseServerSeq,
      localRecord.dirtyEntityKeys
    );
    recoveredLocally = true;

    if (
      localRecord.crashPendingRestore ||
      localRecord.snapshot.unsavedChangeCount > 0 ||
      queued.length > 0 ||
      localRecord.snapshot.workflow.active
    ) {
      store.showRestorationBanner({
        visible: true,
        reason: localRecord.crashPendingRestore ? 'crash' : 'reload',
        sourceDeviceName: localRecord.snapshot.lastUpdatedBy.deviceName || deviceName,
        dashboardName: localRecord.snapshot.dashboardName,
        workflowStep: localRecord.snapshot.workflow.step,
        unsavedCount: localRecord.snapshot.unsavedChangeCount,
      });
    }

    if (localRecord.crashPendingRestore) {
      await markCrashPending(workspaceId, deviceId, false);
    }
    restoreDomFocusAndScroll(localRecord.snapshot);
  }

  // 2. Connect Socket.io
  socket = io(getServerUrl(), {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
  });

  socket.on('connect', () => {
    const cur = useStudioStore.getState();
    if (!cur.simulatedOffline && cur.isOnline) {
      socket?.emit('workspace:join', {
        workspaceId,
        deviceId,
        deviceName,
        role: cur.snapshot.permissions.role,
      });
    }
  });

  socket.on(
    'workspace:hydrated',
    async (data: {
      workspaceId: string;
      snapshot: StateSnapshot;
      events: SyncEventLog[];
      peers: ActivePeer[];
    }) => {
      const cur = useStudioStore.getState();
      cur.setEvents(data.events);
      cur.setPeers(data.peers);

      if (cur.simulatedOffline || !cur.isOnline) {
        cur.setSyncStatus('offline');
        return;
      }

      const localQueue = await getQueuedMutations(workspaceId, deviceId);
      const hasLocalPending = cur.pendingDirtyKeys.length > 0 || localQueue.length > 0;

      if (hasLocalPending) {
        // Push local crash/offline changes against our saved baseServerSeq to detect any conflicts
        await flushQueuedAndPush();
      } else {
        suppressNextCapture = true;
        cur.hydrateSnapshot(data.snapshot, data.snapshot.serverSeq, []);
        cur.setSyncStatus('synced');
        await saveLocalSnapshot({
          storageKey: makeStorageKey(workspaceId, deviceId),
          workspaceId,
          deviceId,
          deviceName,
          snapshot: data.snapshot,
          baseServerSeq: data.snapshot.serverSeq,
          dirtyEntityKeys: [],
          crashPendingRestore: false,
          lastSavedAt: Date.now(),
        });

        // Show cross-device recovery banner if another real device edited or workspace has active state
        const fromOtherDevice =
          data.snapshot.lastUpdatedBy.deviceId !== deviceId &&
          data.snapshot.lastUpdatedBy.deviceId !== 'seed';
        if (
          !recoveredLocally &&
          (fromOtherDevice || data.snapshot.unsavedChangeCount > 0 || data.snapshot.workflow.active)
        ) {
          cur.showRestorationBanner({
            visible: true,
            reason: 'handoff',
            sourceDeviceName: data.snapshot.lastUpdatedBy.deviceName || 'Device A',
            dashboardName: data.snapshot.dashboardName,
            workflowStep: data.snapshot.workflow.step,
            unsavedCount: data.snapshot.unsavedChangeCount,
          });
        }
        restoreDomFocusAndScroll(data.snapshot);
      }
    }
  );

  socket.on('state:ack', async (ack: StateAckPayload) => {
    const cur = useStudioStore.getState();
    suppressNextCapture = true;
    cur.markAcked(ack.snapshot, ack.serverSeq);
    await clearMutationQueue(workspaceId, deviceId);
    cur.setQueueInfo(0, []);
    await saveLocalSnapshot({
      storageKey: makeStorageKey(workspaceId, deviceId),
      workspaceId,
      deviceId,
      deviceName,
      snapshot: ack.snapshot,
      baseServerSeq: ack.serverSeq,
      dirtyEntityKeys: [],
      crashPendingRestore: false,
      lastSavedAt: Date.now(),
    });
    if (ack.mergedNotice) {
      cur.setToast(ack.mergedNotice);
      setTimeout(() => useStudioStore.getState().setToast(null), 4000);
    }
  });

  socket.on(
    'state:remote_update',
    async (data: {
      workspaceId: string;
      snapshot: StateSnapshot;
      event?: SyncEventLog;
      fromDeviceId?: string;
      fromDeviceName?: string;
    }) => {
      const cur = useStudioStore.getState();
      if (data.event) cur.appendEvent(data.event);
      if (cur.simulatedOffline || !cur.isOnline) {
        // Ignore live broadcasts while simulated offline so conflicts can occur naturally
        return;
      }
      if (cur.conflicts.length > 0) return;
      if (data.fromDeviceId === deviceId) return;

      suppressNextCapture = true;
      cur.applyRemoteSnapshot(data.snapshot);
      await saveLocalSnapshot({
        storageKey: makeStorageKey(workspaceId, deviceId),
        workspaceId,
        deviceId,
        deviceName,
        snapshot: data.snapshot,
        baseServerSeq: data.snapshot.serverSeq,
        dirtyEntityKeys: [],
        crashPendingRestore: false,
        lastSavedAt: Date.now(),
      });
    }
  );

  socket.on('state:conflict', (payload: StateConflictPayload) => {
    const cur = useStudioStore.getState();
    if (!cur.restorationBanner?.visible) {
      cur.showRestorationBanner({
        visible: true,
        reason: 'handoff',
        sourceDeviceName: payload.remoteSnapshot.lastUpdatedBy.deviceName || deviceName,
        dashboardName: payload.localSnapshot.dashboardName,
        workflowStep: payload.localSnapshot.workflow.step,
        unsavedCount: payload.localSnapshot.unsavedChangeCount,
      });
    }
    cur.setConflictData(payload.conflicts, payload.localSnapshot, payload.remoteSnapshot);
  });

  socket.on(
    'presence:update',
    (data: { workspaceId: string; peers: ActivePeer[]; event?: SyncEventLog }) => {
      const cur = useStudioStore.getState();
      cur.setPeers(data.peers);
      if (data.event) cur.appendEvent(data.event);
    }
  );

  socket.on('events:append', (data: { workspaceId: string; event: SyncEventLog }) => {
    useStudioStore.getState().appendEvent(data.event);
  });

  socket.on('disconnect', () => {
    const cur = useStudioStore.getState();
    if (!cur.isOnline || cur.simulatedOffline) {
      cur.setSyncStatus('offline');
    }
  });

  // 3. Subscribe to Zustand mutations: 300ms debounced local IDB capture + sync/queue
  const unsubscribeStore = useStudioStore.subscribe((state, prevState) => {
    // Handle manual simulatedOffline transitions
    if (state.simulatedOffline !== prevState.simulatedOffline) {
      if (state.simulatedOffline) {
        socket?.disconnect();
        state.setSyncStatus('offline');
      } else if (state.isOnline) {
        state.setSyncStatus('syncing');
        socket?.connect();
      }
    }

    if (state.mutationTick === lastObservedTick) return;
    lastObservedTick = state.mutationTick;

    if (suppressNextCapture) {
      suppressNextCapture = false;
      return;
    }

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      const cur = useStudioStore.getState();
      await saveLocalSnapshot({
        storageKey: makeStorageKey(cur.snapshot.workspaceId, cur.deviceId),
        workspaceId: cur.snapshot.workspaceId,
        deviceId: cur.deviceId,
        deviceName: cur.deviceName,
        snapshot: structuredClone(cur.snapshot),
        baseServerSeq: cur.baseServerSeq,
        dirtyEntityKeys: [...cur.pendingDirtyKeys],
        crashPendingRestore: false,
        lastSavedAt: Date.now(),
      });

      const offlineNow = !cur.isOnline || cur.simulatedOffline || !socket?.connected;
      if (offlineNow) {
        cur.setSyncStatus('offline');
        if (cur.pendingDirtyKeys.length > 0) {
          const updatedQueue = await enqueueMutation(
            cur.snapshot.workspaceId,
            cur.deviceId,
            [...cur.pendingDirtyKeys],
            cur.snapshot,
            `Offline edit (${cur.pendingDirtyKeys.join(', ')})`
          );
          cur.setQueueInfo(updatedQueue.length, updatedQueue);
        }
      } else if (cur.conflicts.length === 0) {
        await flushQueuedAndPush();
      }
    }, 300);
  });

  // 4. Browser Online/Offline & BeforeUnload listeners
  const handleOnline = () => {
    const cur = useStudioStore.getState();
    cur.setOnline(true);
    if (!cur.simulatedOffline) {
      cur.setSyncStatus('syncing');
      if (!socket?.connected) {
        socket?.connect();
      } else {
        void flushQueuedAndPush();
      }
    }
  };

  const handleOffline = () => {
    const cur = useStudioStore.getState();
    cur.setOnline(false);
    cur.setSyncStatus('offline');
  };

  const handleBeforeUnload = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    void flushSnapshotNow(false);
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('beforeunload', handleBeforeUnload);
  window.addEventListener('pagehide', handleBeforeUnload);

  // Keep Laptop A presence heartbeat in localStorage so parallel tabs auto-identify as Tablet B
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  if (deviceName === 'Laptop A') {
    const writeHeartbeat = () => {
      try {
        localStorage.setItem(
          'statesync_laptop_a_alive',
          JSON.stringify({ deviceId, ts: Date.now() })
        );
      } catch {
        // Ignore storage quota errors
      }
    };
    writeHeartbeat();
    heartbeatTimer = setInterval(writeHeartbeat, 4000);
  }

  return () => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    if (debounceTimer) clearTimeout(debounceTimer);
    unsubscribeStore();
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('beforeunload', handleBeforeUnload);
    window.removeEventListener('pagehide', handleBeforeUnload);
    socket?.disconnect();
    socket = null;
  };
}
