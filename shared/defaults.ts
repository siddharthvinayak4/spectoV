import type { StateSnapshot, WidgetEntity } from './types.js';

export function evaluateFormulaSafe(expr: string, vars: Record<string, number>): string {
  try {
    const trimmed = expr.trim();
    if (!trimmed) return '0';
    let substituted = trimmed;
    const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
    for (const key of sortedKeys) {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      substituted = substituted.replace(new RegExp(`\\b${escaped}\\b`, 'g'), String(vars[key]));
    }
    if (!/^[0-9+\-*/().%\s]+$/.test(substituted)) {
      return 'Invalid expression';
    }
    // Safe arithmetic-only evaluation
    const fn = new Function(`"use strict"; return (${substituted});`);
    const result = fn();
    if (typeof result !== 'number' || !Number.isFinite(result)) {
      return 'NaN';
    }
    return Number.isInteger(result) ? String(result) : result.toFixed(2);
  } catch {
    return 'Syntax error';
  }
}

export function computeUnsavedChangeCount(snapshot: StateSnapshot): number {
  let count = 0;
  for (const id of snapshot.widgetOrder) {
    const w = snapshot.widgets[id];
    if (!w) continue;
    if (w.isDirty) count += 1;
    if (w.data.unsubmittedCommentDraft && w.data.unsubmittedCommentDraft.trim().length > 0) {
      count += 1;
    }
  }
  if (snapshot.dashboardNameDirty) count += 1;
  if (snapshot.workflow.isDirty) count += 1;
  if (snapshot.scratchpad.isDirty) count += 1;
  if (snapshot.filters.isDirty) count += 1;
  if (
    snapshot.partialActions.newAlertDraft.enabled &&
    snapshot.partialActions.newAlertDraft.metricName.trim().length > 0
  ) {
    count += 1;
  }
  if (snapshot.partialActions.pendingCheckpointNote.trim().length > 0) {
    count += 1;
  }
  return count;
}

export function createSeedWidgets(deviceId: string, deviceName: string, now: number): Record<string, WidgetEntity> {
  return {
    'w-kpi-mrr': {
      id: 'w-kpi-mrr',
      type: 'kpi',
      title: 'Monthly Recurring Revenue',
      subtitle: 'Live Stripe + Billing Stream',
      x: 40,
      y: 40,
      w: 300,
      h: 190,
      accentColor: '#3b82f6',
      data: {
        kpiValue: '$142,850',
        kpiDelta: '+18.4% vs last 30d',
        kpiUnit: 'USD',
        unsubmittedCommentDraft: '',
      },
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
    'w-bar-traffic': {
      id: 'w-bar-traffic',
      type: 'bar_chart',
      title: 'Active Sessions by Region',
      subtitle: 'Edge Telemetry (req/sec)',
      x: 370,
      y: 40,
      w: 360,
      h: 240,
      accentColor: '#06b6d4',
      data: {
        bars: [
          { label: 'US-East', value: 84 },
          { label: 'EU-West', value: 68 },
          { label: 'AP-South', value: 52 },
          { label: 'US-West', value: 76 },
        ],
        unsubmittedCommentDraft: '',
      },
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
    'w-formula-burn': {
      id: 'w-formula-burn',
      type: 'formula',
      title: 'Net Runway Estimator',
      subtitle: 'Interactive Operational Model',
      x: 40,
      y: 260,
      w: 300,
      h: 220,
      accentColor: '#8b5cf6',
      data: {
        formulaExpression: '(cash - reserve) / (burn - mrr)',
        formulaVars: { cash: 950000, reserve: 150000, burn: 185000, mrr: 142850 },
        unsubmittedCommentDraft: '',
      },
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
    'w-notes-ops': {
      id: 'w-notes-ops',
      type: 'notes',
      title: 'Q4 Launch Readiness Notes',
      subtitle: 'Collaborative Executive Scratchpad',
      x: 370,
      y: 310,
      w: 360,
      h: 210,
      accentColor: '#10b981',
      data: {
        notesContent:
          '• Verify multi-region failover latency < 45ms\n• Sync dashboard annotations before Friday review\n• Confirm Enterprise SLA tier metrics',
        unsubmittedCommentDraft: '',
      },
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
  };
}

export function createDefaultSnapshot(
  workspaceId: string,
  deviceId = 'seed',
  deviceName = 'Studio Origin'
): StateSnapshot {
  const now = Date.now();
  const widgets = createSeedWidgets(deviceId, deviceName, now);
  return {
    workspaceId,
    dashboardName: 'Revenue & Ops Command Center',
    dashboardNameLamport: 1,
    dashboardNameSeq: 1,
    dashboardNameEditedByDeviceId: deviceId,
    dashboardNameEditedByDeviceName: deviceName,
    dashboardNameDirty: false,
    serverSeq: 1,
    lamportClock: 1,
    uiPosition: {
      scrollX: 0,
      scrollY: 0,
      zoom: 1,
      sidebarOpen: true,
      inspectorOpen: true,
      activeModal: null,
      stateDrawerOpen: false,
    },
    widgets,
    widgetOrder: ['w-kpi-mrr', 'w-bar-traffic', 'w-formula-burn', 'w-notes-ops'],
    deletedWidgetIds: {},
    lastCommittedAt: now,
    unsavedChangeCount: 0,
    workflow: {
      active: false,
      step: 1,
      focusedField: null,
      step1Data: {
        dataSource: 'revenue',
        metric: 'Net Dollar Retention',
        dateRange: '30d',
      },
      step2Chart: {
        widgetType: 'kpi',
        titleDraft: 'NDR Cohort Health',
        aggregation: 'avg',
        targetValue: '115%',
        showTrend: true,
      },
      step3Styling: {
        accentColor: '#3b82f6',
        density: 'comfortable',
        showLegend: true,
      },
      step4Publish: {
        publishNote: '',
        visibility: 'team',
        notifyTeam: true,
      },
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
    selection: {
      selectedWidgetId: 'w-kpi-mrr',
      activeFieldId: null,
      cursorOffset: null,
    },
    scratchpad: {
      expression: 'mrr * 12 * growth',
      variables: { mrr: 142850, growth: 1.18 },
      evaluatedResult: '2022756.00',
      lamport: 1,
      lastModifiedSeq: 1,
      lastEditedByDeviceId: deviceId,
      lastEditedByDeviceName: deviceName,
      updatedAt: now,
      isDirty: false,
    },
    filters: {
      threshold: 25,
      dateWindow: '30d',
      searchQuery: '',
      categoryFilter: 'all',
      isDirty: false,
    },
    navigation: {
      activeTab: 'canvas',
      breadcrumbs: ['Studio', 'Revenue & Ops Command Center', 'Canvas'],
      openSubPanels: ['filters'],
    },
    permissions: {
      role: 'Editor',
      lamport: 1,
      lastModifiedSeq: 1,
    },
    partialActions: {
      newAlertDraft: {
        enabled: false,
        metricName: '',
        threshold: '90',
      },
      pendingCheckpointNote: '',
    },
    lastUpdatedBy: {
      deviceId,
      deviceName,
      timestamp: now,
    },
  };
}
