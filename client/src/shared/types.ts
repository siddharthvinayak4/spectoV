export type UserRole = 'Admin' | 'Editor' | 'Viewer';
export type WidgetType = 'kpi' | 'bar_chart' | 'formula' | 'notes';
export type ActiveTab = 'canvas' | 'wizard' | 'scratchpad' | 'activity';

export interface BarDatum {
  label: string;
  value: number;
}

export interface WidgetData {
  kpiValue?: string;
  kpiDelta?: string;
  kpiUnit?: string;
  bars?: BarDatum[];
  formulaExpression?: string;
  formulaVars?: Record<string, number>;
  notesContent?: string;
  unsubmittedCommentDraft?: string;
}

export interface WidgetEntity {
  id: string;
  type: WidgetType;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accentColor: string;
  data: WidgetData;
  // Lamport + entity version metadata
  lamport: number;
  lastModifiedSeq: number;
  lastEditedByDeviceId: string;
  lastEditedByDeviceName: string;
  updatedAt: number;
  isDirty: boolean;
}

export interface WorkflowWizardState {
  active: boolean;
  step: 1 | 2 | 3 | 4;
  focusedField: string | null;
  step1Data: {
    dataSource: 'revenue' | 'users' | 'latency' | 'pipeline';
    metric: string;
    dateRange: '24h' | '7d' | '30d' | '90d';
  };
  step2Chart: {
    widgetType: WidgetType;
    titleDraft: string;
    aggregation: 'sum' | 'avg' | 'p95' | 'count';
    targetValue: string;
    showTrend: boolean;
  };
  step3Styling: {
    accentColor: string;
    density: 'compact' | 'comfortable';
    showLegend: boolean;
  };
  step4Publish: {
    publishNote: string;
    visibility: 'team' | 'public' | 'private';
    notifyTeam: boolean;
  };
  lamport: number;
  lastModifiedSeq: number;
  lastEditedByDeviceId: string;
  lastEditedByDeviceName: string;
  updatedAt: number;
  isDirty: boolean;
}

export interface ScratchpadState {
  expression: string;
  variables: Record<string, number>;
  evaluatedResult: string;
  lamport: number;
  lastModifiedSeq: number;
  lastEditedByDeviceId: string;
  lastEditedByDeviceName: string;
  updatedAt: number;
  isDirty: boolean;
}

export interface FilterState {
  threshold: number;
  dateWindow: '24h' | '7d' | '30d' | '90d';
  searchQuery: string;
  categoryFilter: 'all' | WidgetType;
  isDirty: boolean;
}

export interface StateSnapshot {
  workspaceId: string;
  dashboardName: string;
  dashboardNameLamport: number;
  dashboardNameSeq: number;
  dashboardNameEditedByDeviceId: string;
  dashboardNameEditedByDeviceName: string;
  dashboardNameDirty: boolean;

  serverSeq: number;
  lamportClock: number;

  // 1. UI Position
  uiPosition: {
    scrollX: number;
    scrollY: number;
    zoom: number;
    sidebarOpen: boolean;
    inspectorOpen: boolean;
    activeModal: 'conflict' | 'handoff' | null;
    stateDrawerOpen: boolean;
  };

  // 2. Unsaved Work & Dashboard Widgets
  widgets: Record<string, WidgetEntity>;
  widgetOrder: string[];
  deletedWidgetIds: Record<string, { lamport: number; seq: number; deviceId: string }>;
  lastCommittedAt: number | null;
  unsavedChangeCount: number;

  // 3. Workflow Stage
  workflow: WorkflowWizardState;

  // 4. Selected Components & Active Cursor Focus
  selection: {
    selectedWidgetId: string | null;
    activeFieldId: string | null;
    cursorOffset: number | null;
  };

  // 5. Temporary Calculations & Uncommitted Filters
  scratchpad: ScratchpadState;
  filters: FilterState;

  // 6. Navigation State
  navigation: {
    activeTab: ActiveTab;
    breadcrumbs: string[];
    openSubPanels: string[];
  };

  // 7. Permissions
  permissions: {
    role: UserRole;
    lamport: number;
    lastModifiedSeq: number;
  };

  // 8. Partially Completed Actions
  partialActions: {
    newAlertDraft: {
      enabled: boolean;
      metricName: string;
      threshold: string;
    };
    pendingCheckpointNote: string;
  };

  // Provenance
  lastUpdatedBy: {
    deviceId: string;
    deviceName: string;
    timestamp: number;
  };
}

export interface ConflictItem {
  id: string;
  entityKey: string; // e.g., "widget:w-kpi-1" or "scratchpad" or "workflow" or "dashboardName"
  entityType: 'widget' | 'workflow' | 'scratchpad' | 'dashboardName';
  entityLabel: string;
  localValue: unknown;
  remoteValue: unknown;
  localLamport: number;
  remoteLamport: number;
  localDeviceName: string;
  remoteDeviceName: string;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}

export interface SyncEventLog {
  id: number;
  workspaceId: string;
  serverSeq: number;
  deviceId: string;
  deviceName: string;
  eventType: 'join' | 'sync' | 'merge' | 'conflict_detected' | 'conflict_resolved' | 'checkpoint';
  summary: string;
  createdAt: number;
}

export interface ActivePeer {
  deviceId: string;
  deviceName: string;
  role: UserRole;
  connectedAt: number;
  lastSeenAt: number;
}

export interface StatePushPayload {
  workspaceId: string;
  deviceId: string;
  deviceName: string;
  baseServerSeq: number;
  snapshot: StateSnapshot;
  dirtyEntityKeys: string[];
}

export interface StateAckPayload {
  workspaceId: string;
  serverSeq: number;
  lamportClock: number;
  snapshot: StateSnapshot;
  mergedNotice?: string;
}

export interface StateConflictPayload {
  workspaceId: string;
  serverSeq: number;
  conflicts: ConflictItem[];
  localSnapshot: StateSnapshot;
  remoteSnapshot: StateSnapshot;
}

export interface ConflictResolutionPayload {
  workspaceId: string;
  deviceId: string;
  deviceName: string;
  resolvedSnapshot: StateSnapshot;
  resolutionSummary: string;
}
