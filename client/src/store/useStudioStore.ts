'use client';

import { create } from 'zustand';
import type {
  ActivePeer,
  ActiveTab,
  ConflictItem,
  FilterState,
  StateSnapshot,
  SyncEventLog,
  UserRole,
  WidgetEntity,
  WidgetType,
  WorkflowWizardState,
} from '../../../shared/types';
import {
  computeUnsavedChangeCount,
  createDefaultSnapshot,
  evaluateFormulaSafe,
} from '../../../shared/defaults';
import type { QueuedMutationRecord } from '../lib/idbStore';

export type SyncStatus = 'connecting' | 'synced' | 'syncing' | 'offline' | 'conflict';

export interface RestorationBannerInfo {
  visible: boolean;
  reason: 'crash' | 'handoff' | 'reload';
  sourceDeviceName: string;
  dashboardName: string;
  workflowStep: number;
  unsavedCount: number;
}

interface StudioStoreState {
  snapshot: StateSnapshot;
  deviceId: string;
  deviceName: string;
  baseServerSeq: number;
  pendingDirtyKeys: string[];
  mutationTick: number;

  isOnline: boolean;
  simulatedOffline: boolean;
  syncStatus: SyncStatus;
  queuedMutationsCount: number;
  queuedMutationsPreview: QueuedMutationRecord[];
  activePeers: ActivePeer[];
  events: SyncEventLog[];

  conflicts: ConflictItem[];
  conflictLocalSnapshot: StateSnapshot | null;
  conflictRemoteSnapshot: StateSnapshot | null;

  restorationBanner: RestorationBannerInfo | null;
  toastMessage: string | null;

  // Identity & Network setters
  setIdentity: (workspaceId: string, deviceId: string, deviceName: string) => void;
  setOnline: (online: boolean) => void;
  toggleSimulatedOffline: () => void;
  setSyncStatus: (status: SyncStatus) => void;
  setQueueInfo: (count: number, preview: QueuedMutationRecord[]) => void;
  setPeers: (peers: ActivePeer[]) => void;
  setEvents: (events: SyncEventLog[]) => void;
  appendEvent: (event: SyncEventLog) => void;
  setToast: (msg: string | null) => void;
  dismissRestorationBanner: () => void;
  showRestorationBanner: (info: RestorationBannerInfo) => void;

  // Hydration & Sync
  hydrateSnapshot: (snapshot: StateSnapshot, baseServerSeq: number, dirtyKeys?: string[]) => void;
  markAcked: (snapshot: StateSnapshot, serverSeq: number) => void;
  applyRemoteSnapshot: (remote: StateSnapshot) => void;
  setConflictData: (
    conflicts: ConflictItem[],
    localSnapshot: StateSnapshot,
    remoteSnapshot: StateSnapshot
  ) => void;
  clearConflictData: () => void;

  // 1. UI Position
  setScroll: (scrollX: number, scrollY: number) => void;
  setZoom: (zoom: number) => void;
  toggleSidebar: () => void;
  toggleInspector: () => void;
  setActiveModal: (modal: 'conflict' | 'handoff' | null) => void;
  toggleStateDrawer: () => void;

  // 2. Dashboard Meta & Widgets
  setDashboardName: (name: string) => void;
  addWidget: (type: WidgetType) => void;
  updateWidget: (id: string, patch: Partial<WidgetEntity> & { dataPatch?: Partial<WidgetEntity['data']> }) => void;
  moveWidget: (id: string, x: number, y: number) => void;
  deleteWidget: (id: string) => void;

  // 3. Workflow Stage
  openWizard: () => void;
  setWorkflowStep: (step: 1 | 2 | 3 | 4) => void;
  setWorkflowFocusedField: (field: string | null) => void;
  updateWorkflowData: (
    section: 'step1Data' | 'step2Chart' | 'step3Styling' | 'step4Publish',
    patch: Record<string, unknown>
  ) => void;
  publishWorkflowWidget: () => void;

  // 4. Selection & Focus
  selectWidget: (id: string | null) => void;
  setFocusField: (activeFieldId: string | null, cursorOffset: number | null) => void;

  // 5. Scratchpad & Filters
  updateScratchpad: (expression: string, variables?: Record<string, number>) => void;
  updateFilters: (patch: Partial<FilterState>) => void;

  // 6. Navigation
  setActiveTab: (tab: ActiveTab) => void;
  toggleSubPanel: (panel: string) => void;

  // 7. Permissions
  setRole: (role: UserRole) => void;

  // 8. Partial Actions & Save Checkpoint
  updateAlertDraft: (patch: Partial<StateSnapshot['partialActions']['newAlertDraft']>) => void;
  setPendingCheckpointNote: (note: string) => void;
  saveCheckpoint: () => void;
}

function addDirtyKey(keys: string[], key: string): string[] {
  return keys.includes(key) ? keys : [...keys, key];
}

function withMutation(
  state: StudioStoreState,
  mutator: (draft: StateSnapshot) => void,
  dirtyKey?: string
): Partial<StudioStoreState> {
  const next = structuredClone(state.snapshot);
  next.lamportClock += 1;
  next.lastUpdatedBy = {
    deviceId: state.deviceId,
    deviceName: state.deviceName,
    timestamp: Date.now(),
  };
  mutator(next);
  next.unsavedChangeCount = computeUnsavedChangeCount(next);

  return {
    snapshot: next,
    pendingDirtyKeys: dirtyKey ? addDirtyKey(state.pendingDirtyKeys, dirtyKey) : state.pendingDirtyKeys,
    mutationTick: state.mutationTick + 1,
  };
}

export const useStudioStore = create<StudioStoreState>((set, get) => ({
  snapshot: createDefaultSnapshot('studio-alpha', 'init', 'Laptop A'),
  deviceId: 'init',
  deviceName: 'Laptop A',
  baseServerSeq: 1,
  pendingDirtyKeys: [],
  mutationTick: 0,

  isOnline: true,
  simulatedOffline: false,
  syncStatus: 'connecting',
  queuedMutationsCount: 0,
  queuedMutationsPreview: [],
  activePeers: [],
  events: [],

  conflicts: [],
  conflictLocalSnapshot: null,
  conflictRemoteSnapshot: null,

  restorationBanner: null,
  toastMessage: null,

  setIdentity: (workspaceId, deviceId, deviceName) =>
    set((s) => ({
      deviceId,
      deviceName,
      snapshot: { ...s.snapshot, workspaceId },
    })),

  setOnline: (isOnline) => set({ isOnline }),
  toggleSimulatedOffline: () =>
    set((s) => ({
      simulatedOffline: !s.simulatedOffline,
      syncStatus: !s.simulatedOffline ? 'offline' : 'syncing',
    })),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setQueueInfo: (queuedMutationsCount, queuedMutationsPreview) =>
    set({ queuedMutationsCount, queuedMutationsPreview }),
  setPeers: (activePeers) => set({ activePeers }),
  setEvents: (events) => set({ events }),
  appendEvent: (event) =>
    set((s) => ({
      events: [event, ...s.events.filter((e) => e.id !== event.id)].slice(0, 40),
    })),
  setToast: (toastMessage) => set({ toastMessage }),
  dismissRestorationBanner: () => set({ restorationBanner: null }),
  showRestorationBanner: (restorationBanner) => set({ restorationBanner }),

  hydrateSnapshot: (snapshot, baseServerSeq, dirtyKeys = []) =>
    set({
      snapshot: {
        ...snapshot,
        unsavedChangeCount: computeUnsavedChangeCount(snapshot),
      },
      baseServerSeq,
      pendingDirtyKeys: dirtyKeys,
    }),

  markAcked: (snapshot, serverSeq) =>
    set((s) => ({
      snapshot: {
        ...snapshot,
        // Preserve local active cursor focus & drawer/modal open states smoothly
        selection: s.snapshot.selection,
        uiPosition: {
          ...snapshot.uiPosition,
          stateDrawerOpen: s.snapshot.uiPosition.stateDrawerOpen,
          activeModal: s.snapshot.uiPosition.activeModal,
        },
        unsavedChangeCount: computeUnsavedChangeCount(snapshot),
      },
      baseServerSeq: serverSeq,
      pendingDirtyKeys: [],
      syncStatus: s.simulatedOffline || !s.isOnline ? 'offline' : 'synced',
    })),

  applyRemoteSnapshot: (remote) =>
    set((s) => ({
      snapshot: {
        ...remote,
        // Keep user's local drawer & modal state unless conflict
        uiPosition: {
          ...remote.uiPosition,
          stateDrawerOpen: s.snapshot.uiPosition.stateDrawerOpen,
          activeModal: s.conflicts.length > 0 ? 'conflict' : s.snapshot.uiPosition.activeModal,
        },
        unsavedChangeCount: computeUnsavedChangeCount(remote),
      },
      baseServerSeq: remote.serverSeq,
      pendingDirtyKeys: [],
      syncStatus: 'synced',
    })),

  setConflictData: (conflicts, conflictLocalSnapshot, conflictRemoteSnapshot) =>
    set((s) => ({
      conflicts,
      conflictLocalSnapshot,
      conflictRemoteSnapshot,
      syncStatus: 'conflict',
      snapshot: {
        ...s.snapshot,
        uiPosition: {
          ...s.snapshot.uiPosition,
          activeModal: 'conflict',
        },
      },
    })),

  clearConflictData: () =>
    set((s) => ({
      conflicts: [],
      conflictLocalSnapshot: null,
      conflictRemoteSnapshot: null,
      snapshot: {
        ...s.snapshot,
        uiPosition: {
          ...s.snapshot.uiPosition,
          activeModal: null,
        },
      },
    })),

  // 1. UI Position
  setScroll: (scrollX, scrollY) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.scrollX = Math.round(scrollX);
          draft.uiPosition.scrollY = Math.round(scrollY);
        },
        'uiPosition'
      )
    ),

  setZoom: (zoom) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.zoom = Math.max(0.5, Math.min(2, Number(zoom.toFixed(2))));
        },
        'uiPosition'
      )
    ),

  toggleSidebar: () =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.sidebarOpen = !draft.uiPosition.sidebarOpen;
        },
        'uiPosition'
      )
    ),

  toggleInspector: () =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.inspectorOpen = !draft.uiPosition.inspectorOpen;
        },
        'uiPosition'
      )
    ),

  setActiveModal: (activeModal) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.activeModal = activeModal;
        },
        'uiPosition'
      )
    ),

  toggleStateDrawer: () =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.uiPosition.stateDrawerOpen = !draft.uiPosition.stateDrawerOpen;
        },
        'uiPosition'
      )
    ),

  // 2. Dashboard Meta & Widgets
  setDashboardName: (name) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.dashboardName = name;
          draft.dashboardNameLamport = draft.lamportClock;
          draft.dashboardNameEditedByDeviceId = s.deviceId;
          draft.dashboardNameEditedByDeviceName = s.deviceName;
          draft.dashboardNameDirty = true;
          draft.navigation.breadcrumbs = ['Studio', name || 'Untitled', draft.navigation.activeTab];
        },
        'dashboardName'
      )
    );
  },

  addWidget: (type) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    const id = `w-${type}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const offset = (draft.widgetOrder.length % 5) * 32;
          const base: WidgetEntity = {
            id,
            type,
            title:
              type === 'kpi'
                ? 'New KPI Metric'
                : type === 'bar_chart'
                  ? 'New Regional Chart'
                  : type === 'formula'
                    ? 'New Formula Widget'
                    : 'New Operational Note',
            subtitle: 'Unsaved widget draft',
            x: 80 + offset,
            y: 80 + offset,
            w: type === 'bar_chart' || type === 'notes' ? 350 : 300,
            h: type === 'bar_chart' ? 240 : 200,
            accentColor:
              type === 'kpi'
                ? '#3b82f6'
                : type === 'bar_chart'
                  ? '#06b6d4'
                  : type === 'formula'
                    ? '#8b5cf6'
                    : '#10b981',
            data:
              type === 'kpi'
                ? { kpiValue: '$48,200', kpiDelta: '+12.1%', kpiUnit: 'USD', unsubmittedCommentDraft: '' }
                : type === 'bar_chart'
                  ? {
                      bars: [
                        { label: 'Q1', value: 45 },
                        { label: 'Q2', value: 62 },
                        { label: 'Q3', value: 78 },
                        { label: 'Q4', value: 91 },
                      ],
                      unsubmittedCommentDraft: '',
                    }
                  : type === 'formula'
                    ? {
                        formulaExpression: 'users * arpu',
                        formulaVars: { users: 1200, arpu: 49 },
                        unsubmittedCommentDraft: '',
                      }
                    : {
                        notesContent: 'Start typing collaborative notes...',
                        unsubmittedCommentDraft: '',
                      },
            lamport: draft.lamportClock,
            lastModifiedSeq: draft.serverSeq,
            lastEditedByDeviceId: s.deviceId,
            lastEditedByDeviceName: s.deviceName,
            updatedAt: Date.now(),
            isDirty: true,
          };
          draft.widgets[id] = base;
          draft.widgetOrder.push(id);
          draft.selection.selectedWidgetId = id;
          draft.uiPosition.inspectorOpen = true;
          draft.navigation.activeTab = 'canvas';
        },
        `widget:${id}`
      )
    );
  },

  updateWidget: (id, patch) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const existing = draft.widgets[id];
          if (!existing) return;
          const { dataPatch, ...rest } = patch;
          draft.widgets[id] = {
            ...existing,
            ...rest,
            data: dataPatch ? { ...existing.data, ...dataPatch } : existing.data,
            lamport: draft.lamportClock,
            lastEditedByDeviceId: s.deviceId,
            lastEditedByDeviceName: s.deviceName,
            updatedAt: Date.now(),
            isDirty: true,
          };
        },
        `widget:${id}`
      )
    );
  },

  moveWidget: (id, x, y) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const existing = draft.widgets[id];
          if (!existing) return;
          existing.x = Math.max(0, Math.round(x));
          existing.y = Math.max(0, Math.round(y));
          existing.lamport = draft.lamportClock;
          existing.lastEditedByDeviceId = s.deviceId;
          existing.lastEditedByDeviceName = s.deviceName;
          existing.updatedAt = Date.now();
          existing.isDirty = true;
        },
        `widget:${id}`
      )
    );
  },

  deleteWidget: (id) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          delete draft.widgets[id];
          draft.widgetOrder = draft.widgetOrder.filter((wid) => wid !== id);
          draft.deletedWidgetIds[id] = {
            lamport: draft.lamportClock,
            seq: draft.serverSeq,
            deviceId: s.deviceId,
          };
          if (draft.selection.selectedWidgetId === id) {
            draft.selection.selectedWidgetId = draft.widgetOrder[0] || null;
          }
        },
        `widget:${id}`
      )
    );
  },

  // 3. Workflow Stage
  openWizard: () =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.workflow.active = true;
          draft.navigation.activeTab = 'wizard';
          draft.navigation.breadcrumbs = ['Studio', draft.dashboardName, `Wizard Step ${draft.workflow.step}`];
        },
        'workflow'
      )
    ),

  setWorkflowStep: (step) => {
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.workflow.active = true;
          draft.workflow.step = step;
          draft.workflow.lamport = draft.lamportClock;
          draft.workflow.lastEditedByDeviceId = s.deviceId;
          draft.workflow.lastEditedByDeviceName = s.deviceName;
          draft.workflow.updatedAt = Date.now();
          draft.workflow.isDirty = true;
          draft.navigation.breadcrumbs = ['Studio', draft.dashboardName, `Wizard Step ${step}`];
        },
        'workflow'
      )
    );
  },

  setWorkflowFocusedField: (field) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.workflow.focusedField = field;
        },
        'workflow'
      )
    ),

  updateWorkflowData: (section, patch) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.workflow.active = true;
          const currentSec = draft.workflow[section] as Record<string, unknown>;
          (draft.workflow[section] as Record<string, unknown>) = { ...currentSec, ...patch };
          draft.workflow.lamport = draft.lamportClock;
          draft.workflow.lastEditedByDeviceId = s.deviceId;
          draft.workflow.lastEditedByDeviceName = s.deviceName;
          draft.workflow.updatedAt = Date.now();
          draft.workflow.isDirty = true;
        },
        'workflow'
      )
    );
  },

  publishWorkflowWidget: () => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    const wf = get().snapshot.workflow;
    const id = `w-wiz-${Math.random().toString(36).slice(2, 7)}`;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const offset = (draft.widgetOrder.length % 4) * 36;
          draft.widgets[id] = {
            id,
            type: wf.step2Chart.widgetType,
            title: wf.step2Chart.titleDraft || wf.step1Data.metric,
            subtitle: `${wf.step1Data.dataSource.toUpperCase()} • ${wf.step1Data.dateRange} (${wf.step2Chart.aggregation})`,
            x: 100 + offset,
            y: 120 + offset,
            w: 320,
            h: 210,
            accentColor: wf.step3Styling.accentColor,
            data:
              wf.step2Chart.widgetType === 'kpi'
                ? {
                    kpiValue: wf.step2Chart.targetValue || '118%',
                    kpiDelta: wf.step4Publish.publishNote || 'Published via Wizard',
                    unsubmittedCommentDraft: '',
                  }
                : wf.step2Chart.widgetType === 'bar_chart'
                  ? {
                      bars: [
                        { label: 'W1', value: 55 },
                        { label: 'W2', value: 74 },
                        { label: 'W3', value: 89 },
                        { label: 'W4', value: 96 },
                      ],
                      unsubmittedCommentDraft: '',
                    }
                  : wf.step2Chart.widgetType === 'formula'
                    ? {
                        formulaExpression: 'base * uplift',
                        formulaVars: { base: 100, uplift: 1.24 },
                        unsubmittedCommentDraft: '',
                      }
                    : {
                        notesContent: wf.step4Publish.publishNote || `Published ${wf.step1Data.metric}`,
                        unsubmittedCommentDraft: '',
                      },
            lamport: draft.lamportClock,
            lastModifiedSeq: draft.serverSeq,
            lastEditedByDeviceId: s.deviceId,
            lastEditedByDeviceName: s.deviceName,
            updatedAt: Date.now(),
            isDirty: true,
          };
          draft.widgetOrder.push(id);
          draft.selection.selectedWidgetId = id;
          draft.workflow.active = false;
          draft.workflow.step = 1;
          draft.workflow.isDirty = false;
          draft.navigation.activeTab = 'canvas';
          draft.navigation.breadcrumbs = ['Studio', draft.dashboardName, 'Canvas'];
        },
        `widget:${id}`
      )
    );
    // Also mark workflow dirty so server syncs wizard reset
    set((s) => ({ pendingDirtyKeys: addDirtyKey(s.pendingDirtyKeys, 'workflow') }));
  },

  // 4. Selection & Focus
  selectWidget: (id) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.selection.selectedWidgetId = id;
          if (id) draft.uiPosition.inspectorOpen = true;
        },
        'selection'
      )
    ),

  setFocusField: (activeFieldId, cursorOffset) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.selection.activeFieldId = activeFieldId;
          draft.selection.cursorOffset = cursorOffset;
        },
        'selection'
      )
    ),

  // 5. Scratchpad & Filters
  updateScratchpad: (expression, variables) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const nextVars = variables ?? draft.scratchpad.variables;
          draft.scratchpad.expression = expression;
          draft.scratchpad.variables = nextVars;
          draft.scratchpad.evaluatedResult = evaluateFormulaSafe(expression, nextVars);
          draft.scratchpad.lamport = draft.lamportClock;
          draft.scratchpad.lastEditedByDeviceId = s.deviceId;
          draft.scratchpad.lastEditedByDeviceName = s.deviceName;
          draft.scratchpad.updatedAt = Date.now();
          draft.scratchpad.isDirty = true;
        },
        'scratchpad'
      )
    );
  },

  updateFilters: (patch) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.filters = { ...draft.filters, ...patch, isDirty: true };
        },
        'filters'
      )
    ),

  // 6. Navigation
  setActiveTab: (tab) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.navigation.activeTab = tab;
          if (tab === 'wizard') draft.workflow.active = true;
          draft.navigation.breadcrumbs = [
            'Studio',
            draft.dashboardName,
            tab === 'wizard' ? `Wizard Step ${draft.workflow.step}` : tab,
          ];
        },
        'navigation'
      )
    ),

  toggleSubPanel: (panel) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          const exists = draft.navigation.openSubPanels.includes(panel);
          draft.navigation.openSubPanels = exists
            ? draft.navigation.openSubPanels.filter((p) => p !== panel)
            : [...draft.navigation.openSubPanels, panel];
        },
        'navigation'
      )
    ),

  // 7. Permissions
  setRole: (role) =>
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.permissions.role = role;
          draft.permissions.lamport = draft.lamportClock;
          draft.permissions.lastModifiedSeq = draft.serverSeq;
        },
        'permissions'
      )
    ),

  // 8. Partial Actions & Save Checkpoint
  updateAlertDraft: (patch) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.partialActions.newAlertDraft = {
            ...draft.partialActions.newAlertDraft,
            ...patch,
          };
        },
        'partialActions'
      )
    );
  },

  setPendingCheckpointNote: (note) => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.partialActions.pendingCheckpointNote = note;
        },
        'partialActions'
      )
    );
  },

  saveCheckpoint: () => {
    if (get().snapshot.permissions.role === 'Viewer') return;
    set((s) =>
      withMutation(
        s,
        (draft) => {
          draft.lastCommittedAt = Date.now();
          draft.dashboardNameDirty = false;
          draft.workflow.isDirty = false;
          draft.scratchpad.isDirty = false;
          draft.filters.isDirty = false;
          draft.partialActions.pendingCheckpointNote = '';
          for (const id of Object.keys(draft.widgets)) {
            draft.widgets[id].isDirty = false;
          }
        },
        'checkpoint'
      )
    );
  },
}));
