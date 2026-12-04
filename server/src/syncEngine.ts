import type {
  ConflictItem,
  StatePushPayload,
  StateSnapshot,
  WidgetEntity,
} from '../../shared/types.js';
import { computeUnsavedChangeCount } from '../../shared/defaults.js';

function stableWidgetContent(w: WidgetEntity): string {
  return JSON.stringify({
    title: w.title,
    subtitle: w.subtitle,
    x: w.x,
    y: w.y,
    w: w.w,
    h: w.h,
    accentColor: w.accentColor,
    data: w.data,
  });
}

function stableWorkflowContent(s: StateSnapshot['workflow']): string {
  return JSON.stringify({
    active: s.active,
    step: s.step,
    step1Data: s.step1Data,
    step2Chart: s.step2Chart,
    step3Styling: s.step3Styling,
    step4Publish: s.step4Publish,
  });
}

function stableScratchpadContent(s: StateSnapshot['scratchpad']): string {
  return JSON.stringify({
    expression: s.expression,
    variables: s.variables,
  });
}

export interface SyncProcessResult {
  status: 'ok' | 'conflict';
  nextSnapshot: StateSnapshot;
  conflicts: ConflictItem[];
  mergedNotice?: string;
}

export function processStatePush(
  currentServer: StateSnapshot,
  payload: StatePushPayload
): SyncProcessResult {
  const { deviceId, deviceName, baseServerSeq, snapshot: incoming, dirtyEntityKeys } = payload;
  const nextServerSeq = currentServer.serverSeq + 1;
  const nextLamport = Math.max(currentServer.lamportClock, incoming.lamportClock) + 1;

  // Clone server snapshot as merge base
  const merged: StateSnapshot = structuredClone(currentServer);
  merged.serverSeq = nextServerSeq;
  merged.lamportClock = nextLamport;

  const conflicts: ConflictItem[] = [];
  const dirtySet = new Set(dirtyEntityKeys);
  let autoMergedRemoteUpdates = false;

  // Check if server had advances from other devices since baseServerSeq
  if (currentServer.serverSeq > baseServerSeq) {
    autoMergedRemoteUpdates = true;
  }

  // 1. Dashboard Name
  if (dirtySet.has('dashboardName')) {
    const serverEditedAfterBase =
      currentServer.dashboardNameSeq > baseServerSeq &&
      currentServer.dashboardNameEditedByDeviceId !== deviceId &&
      currentServer.dashboardName !== incoming.dashboardName;

    if (serverEditedAfterBase) {
      conflicts.push({
        id: 'conflict:dashboardName',
        entityKey: 'dashboardName',
        entityType: 'dashboardName',
        entityLabel: 'Dashboard Title',
        localValue: incoming.dashboardName,
        remoteValue: currentServer.dashboardName,
        localLamport: incoming.dashboardNameLamport,
        remoteLamport: currentServer.dashboardNameLamport,
        localDeviceName: deviceName,
        remoteDeviceName: currentServer.dashboardNameEditedByDeviceName,
        localUpdatedAt: incoming.lastUpdatedBy.timestamp,
        remoteUpdatedAt: currentServer.lastUpdatedBy.timestamp,
      });
    } else {
      merged.dashboardName = incoming.dashboardName;
      merged.dashboardNameLamport = Math.max(currentServer.dashboardNameLamport, incoming.dashboardNameLamport) + 1;
      merged.dashboardNameSeq = nextServerSeq;
      merged.dashboardNameEditedByDeviceId = deviceId;
      merged.dashboardNameEditedByDeviceName = deviceName;
      merged.dashboardNameDirty = incoming.dashboardNameDirty;
    }
  }

  // 2. Widgets (adds, updates, deletes)
  for (const key of dirtySet) {
    if (!key.startsWith('widget:')) continue;
    const widgetId = key.slice('widget:'.length);
    const localW = incoming.widgets[widgetId];
    const remoteW = currentServer.widgets[widgetId];
    const localDeleted = incoming.deletedWidgetIds[widgetId];

    if (localDeleted && !localW) {
      // Deletion by local client
      if (
        remoteW &&
        remoteW.lastModifiedSeq > baseServerSeq &&
        remoteW.lastEditedByDeviceId !== deviceId
      ) {
        conflicts.push({
          id: `conflict:${key}`,
          entityKey: key,
          entityType: 'widget',
          entityLabel: remoteW.title || widgetId,
          localValue: { deleted: true, title: '(Deleted locally)' },
          remoteValue: remoteW,
          localLamport: localDeleted.lamport,
          remoteLamport: remoteW.lamport,
          localDeviceName: deviceName,
          remoteDeviceName: remoteW.lastEditedByDeviceName,
          localUpdatedAt: incoming.lastUpdatedBy.timestamp,
          remoteUpdatedAt: remoteW.updatedAt,
        });
      } else {
        delete merged.widgets[widgetId];
        merged.widgetOrder = merged.widgetOrder.filter((id) => id !== widgetId);
        merged.deletedWidgetIds[widgetId] = {
          lamport: nextLamport,
          seq: nextServerSeq,
          deviceId,
        };
      }
      continue;
    }

    if (!localW) continue;

    if (
      remoteW &&
      remoteW.lastModifiedSeq > baseServerSeq &&
      remoteW.lastEditedByDeviceId !== deviceId &&
      stableWidgetContent(localW) !== stableWidgetContent(remoteW)
    ) {
      conflicts.push({
        id: `conflict:${key}`,
        entityKey: key,
        entityType: 'widget',
        entityLabel: remoteW.title || localW.title || 'Dashboard Widget',
        localValue: localW,
        remoteValue: remoteW,
        localLamport: localW.lamport,
        remoteLamport: remoteW.lamport,
        localDeviceName: deviceName,
        remoteDeviceName: remoteW.lastEditedByDeviceName,
        localUpdatedAt: localW.updatedAt,
        remoteUpdatedAt: remoteW.updatedAt,
      });
    } else {
      const updatedWidget: WidgetEntity = {
        ...structuredClone(localW),
        lamport: Math.max(remoteW?.lamport ?? 0, localW.lamport) + 1,
        lastModifiedSeq: nextServerSeq,
        lastEditedByDeviceId: deviceId,
        lastEditedByDeviceName: deviceName,
      };
      merged.widgets[widgetId] = updatedWidget;
      if (!merged.widgetOrder.includes(widgetId)) {
        merged.widgetOrder.push(widgetId);
      }
      delete merged.deletedWidgetIds[widgetId];
    }
  }

  // 3. Workflow Wizard
  if (dirtySet.has('workflow')) {
    const serverEditedAfterBase =
      currentServer.workflow.lastModifiedSeq > baseServerSeq &&
      currentServer.workflow.lastEditedByDeviceId !== deviceId &&
      stableWorkflowContent(currentServer.workflow) !== stableWorkflowContent(incoming.workflow);

    if (serverEditedAfterBase) {
      conflicts.push({
        id: 'conflict:workflow',
        entityKey: 'workflow',
        entityType: 'workflow',
        entityLabel: `Workflow Wizard (Step ${incoming.workflow.step} vs Step ${currentServer.workflow.step})`,
        localValue: incoming.workflow,
        remoteValue: currentServer.workflow,
        localLamport: incoming.workflow.lamport,
        remoteLamport: currentServer.workflow.lamport,
        localDeviceName: deviceName,
        remoteDeviceName: currentServer.workflow.lastEditedByDeviceName,
        localUpdatedAt: incoming.workflow.updatedAt,
        remoteUpdatedAt: currentServer.workflow.updatedAt,
      });
    } else {
      merged.workflow = {
        ...structuredClone(incoming.workflow),
        lamport: Math.max(currentServer.workflow.lamport, incoming.workflow.lamport) + 1,
        lastModifiedSeq: nextServerSeq,
        lastEditedByDeviceId: deviceId,
        lastEditedByDeviceName: deviceName,
      };
    }
  }

  // 4. Scratchpad
  if (dirtySet.has('scratchpad')) {
    const serverEditedAfterBase =
      currentServer.scratchpad.lastModifiedSeq > baseServerSeq &&
      currentServer.scratchpad.lastEditedByDeviceId !== deviceId &&
      stableScratchpadContent(currentServer.scratchpad) !== stableScratchpadContent(incoming.scratchpad);

    if (serverEditedAfterBase) {
      conflicts.push({
        id: 'conflict:scratchpad',
        entityKey: 'scratchpad',
        entityType: 'scratchpad',
        entityLabel: 'Live Formula Scratchpad',
        localValue: incoming.scratchpad,
        remoteValue: currentServer.scratchpad,
        localLamport: incoming.scratchpad.lamport,
        remoteLamport: currentServer.scratchpad.lamport,
        localDeviceName: deviceName,
        remoteDeviceName: currentServer.scratchpad.lastEditedByDeviceName,
        localUpdatedAt: incoming.scratchpad.updatedAt,
        remoteUpdatedAt: currentServer.scratchpad.updatedAt,
      });
    } else {
      merged.scratchpad = {
        ...structuredClone(incoming.scratchpad),
        lamport: Math.max(currentServer.scratchpad.lamport, incoming.scratchpad.lamport) + 1,
        lastModifiedSeq: nextServerSeq,
        lastEditedByDeviceId: deviceId,
        lastEditedByDeviceName: deviceName,
      };
    }
  }

  // If conflicts occurred, return both snapshots without committing partial overwrite to server
  if (conflicts.length > 0) {
    return {
      status: 'conflict',
      nextSnapshot: currentServer,
      conflicts,
    };
  }

  // 5. Operational UI, Selection, Filters, Navigation, Permissions, Partial Actions
  // Sync non-conflicting operational context so cross-device handoff restores everything seamlessly
  if (dirtySet.has('uiPosition') || dirtySet.size === 0) {
    merged.uiPosition = {
      ...incoming.uiPosition,
      activeModal: null,
      stateDrawerOpen: currentServer.uiPosition.stateDrawerOpen,
    };
  }
  if (dirtySet.has('selection') || dirtySet.size > 0) {
    merged.selection = structuredClone(incoming.selection);
  }
  if (dirtySet.has('filters') || dirtySet.size > 0) {
    merged.filters = structuredClone(incoming.filters);
  }
  if (dirtySet.has('navigation') || dirtySet.size > 0) {
    merged.navigation = structuredClone(incoming.navigation);
  }
  if (dirtySet.has('permissions')) {
    merged.permissions = {
      ...incoming.permissions,
      lamport: nextLamport,
      lastModifiedSeq: nextServerSeq,
    };
  }
  if (dirtySet.has('partialActions')) {
    merged.partialActions = structuredClone(incoming.partialActions);
  }
  if (dirtySet.has('checkpoint')) {
    merged.lastCommittedAt = incoming.lastCommittedAt ?? Date.now();
    merged.dashboardNameDirty = false;
    merged.workflow.isDirty = false;
    merged.scratchpad.isDirty = false;
    merged.filters.isDirty = false;
    for (const id of Object.keys(merged.widgets)) {
      merged.widgets[id].isDirty = false;
    }
  }

  merged.lastUpdatedBy = {
    deviceId,
    deviceName,
    timestamp: Date.now(),
  };
  merged.unsavedChangeCount = computeUnsavedChangeCount(merged);

  return {
    status: 'ok',
    nextSnapshot: merged,
    conflicts: [],
    mergedNotice:
      autoMergedRemoteUpdates && dirtySet.size > 0
        ? `Auto-merged ${dirtySet.size} offline update(s) with newer remote changes`
        : undefined,
  };
}
