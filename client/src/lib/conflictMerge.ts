import type { ConflictItem, StateSnapshot, WidgetEntity } from '../../../shared/types';
import { computeUnsavedChangeCount, evaluateFormulaSafe } from '../../../shared/defaults';

export type ConflictChoice = 'local' | 'remote' | 'merge';

export function mergeTwoWidgets(localW: WidgetEntity, remoteW: WidgetEntity): WidgetEntity {
  const mergedTitle =
    localW.title.trim() === remoteW.title.trim()
      ? localW.title
      : `${localW.title.trim()} + ${remoteW.title.trim()}`;

  const mergedSubtitle =
    localW.subtitle.trim() === remoteW.subtitle.trim()
      ? localW.subtitle
      : `${localW.subtitle} | ${remoteW.subtitle}`;

  const mergedNotes =
    localW.data.notesContent && remoteW.data.notesContent && localW.data.notesContent !== remoteW.data.notesContent
      ? `${localW.data.notesContent}\n\n--- Merged from ${remoteW.lastEditedByDeviceName} ---\n${remoteW.data.notesContent}`
      : localW.data.notesContent ?? remoteW.data.notesContent;

  const mergedCommentDraft =
    localW.data.unsubmittedCommentDraft &&
    remoteW.data.unsubmittedCommentDraft &&
    localW.data.unsubmittedCommentDraft !== remoteW.data.unsubmittedCommentDraft
      ? `${localW.data.unsubmittedCommentDraft} / ${remoteW.data.unsubmittedCommentDraft}`
      : localW.data.unsubmittedCommentDraft || remoteW.data.unsubmittedCommentDraft || '';

  const mergedVars = {
    ...(remoteW.data.formulaVars || {}),
    ...(localW.data.formulaVars || {}),
  };

  // Prefer whichever had higher Lamport timestamp for numeric KPI/coordinates when both differ
  const preferLocalPrimary = localW.lamport >= remoteW.lamport;

  return {
    ...remoteW,
    ...localW,
    title: mergedTitle,
    subtitle: mergedSubtitle,
    x: preferLocalPrimary ? localW.x : remoteW.x,
    y: preferLocalPrimary ? localW.y : remoteW.y,
    accentColor: preferLocalPrimary ? localW.accentColor : remoteW.accentColor,
    data: {
      ...remoteW.data,
      ...localW.data,
      kpiValue:
        localW.data.kpiValue && remoteW.data.kpiValue && localW.data.kpiValue !== remoteW.data.kpiValue
          ? preferLocalPrimary
            ? localW.data.kpiValue
            : remoteW.data.kpiValue
          : localW.data.kpiValue ?? remoteW.data.kpiValue,
      notesContent: mergedNotes,
      formulaVars: mergedVars,
      unsubmittedCommentDraft: mergedCommentDraft,
    },
    lamport: Math.max(localW.lamport, remoteW.lamport) + 1,
    updatedAt: Date.now(),
    isDirty: true,
  };
}

export function buildResolvedSnapshot(
  localSnapshot: StateSnapshot,
  remoteSnapshot: StateSnapshot,
  conflicts: ConflictItem[],
  choices: Record<string, ConflictChoice>,
  deviceId: string,
  deviceName: string
): { resolved: StateSnapshot; summary: string } {
  // Start with remote as base, then merge non-conflicting local additions/updates
  const resolved: StateSnapshot = structuredClone(remoteSnapshot);
  const conflictKeys = new Set(conflicts.map((c) => c.entityKey));

  // Preserve non-conflicting local widgets
  for (const id of localSnapshot.widgetOrder) {
    const key = `widget:${id}`;
    if (conflictKeys.has(key)) continue;
    const localW = localSnapshot.widgets[id];
    const remoteW = remoteSnapshot.widgets[id];
    if (localW && (!remoteW || localW.lamport > remoteW.lamport)) {
      resolved.widgets[id] = structuredClone(localW);
      if (!resolved.widgetOrder.includes(id)) {
        resolved.widgetOrder.push(id);
      }
    }
  }

  // Apply explicit conflict choices
  const choiceSummaries: string[] = [];
  for (const conflict of conflicts) {
    const choice: ConflictChoice = choices[conflict.entityKey] || 'merge';
    choiceSummaries.push(`${conflict.entityLabel}: ${choice}`);

    if (conflict.entityType === 'dashboardName') {
      if (choice === 'local') {
        resolved.dashboardName = localSnapshot.dashboardName;
      } else if (choice === 'remote') {
        resolved.dashboardName = remoteSnapshot.dashboardName;
      } else {
        resolved.dashboardName =
          localSnapshot.dashboardName === remoteSnapshot.dashboardName
            ? localSnapshot.dashboardName
            : `${localSnapshot.dashboardName} & ${remoteSnapshot.dashboardName}`;
      }
      resolved.dashboardNameLamport =
        Math.max(localSnapshot.dashboardNameLamport, remoteSnapshot.dashboardNameLamport) + 1;
      resolved.dashboardNameDirty = true;
    }

    if (conflict.entityType === 'widget') {
      const widgetId = conflict.entityKey.slice('widget:'.length);
      const localW = localSnapshot.widgets[widgetId];
      const remoteW = remoteSnapshot.widgets[widgetId];

      if (choice === 'local') {
        if (!localW) {
          delete resolved.widgets[widgetId];
          resolved.widgetOrder = resolved.widgetOrder.filter((id) => id !== widgetId);
        } else {
          resolved.widgets[widgetId] = structuredClone(localW);
          if (!resolved.widgetOrder.includes(widgetId)) resolved.widgetOrder.push(widgetId);
        }
      } else if (choice === 'remote') {
        if (!remoteW) {
          delete resolved.widgets[widgetId];
          resolved.widgetOrder = resolved.widgetOrder.filter((id) => id !== widgetId);
        } else {
          resolved.widgets[widgetId] = structuredClone(remoteW);
          if (!resolved.widgetOrder.includes(widgetId)) resolved.widgetOrder.push(widgetId);
        }
      } else {
        if (localW && remoteW) {
          resolved.widgets[widgetId] = mergeTwoWidgets(localW, remoteW);
        } else if (localW || remoteW) {
          const surviving = (localW || remoteW)!;
          resolved.widgets[widgetId] = structuredClone(surviving);
          if (!resolved.widgetOrder.includes(widgetId)) resolved.widgetOrder.push(widgetId);
        }
      }
    }

    if (conflict.entityType === 'workflow') {
      if (choice === 'local') {
        resolved.workflow = structuredClone(localSnapshot.workflow);
      } else if (choice === 'remote') {
        resolved.workflow = structuredClone(remoteSnapshot.workflow);
      } else {
        const highestStep = Math.max(localSnapshot.workflow.step, remoteSnapshot.workflow.step) as
          | 1
          | 2
          | 3
          | 4;
        resolved.workflow = {
          ...remoteSnapshot.workflow,
          ...localSnapshot.workflow,
          step: highestStep,
          step4Publish: {
            ...remoteSnapshot.workflow.step4Publish,
            ...localSnapshot.workflow.step4Publish,
            publishNote:
              localSnapshot.workflow.step4Publish.publishNote &&
              remoteSnapshot.workflow.step4Publish.publishNote &&
              localSnapshot.workflow.step4Publish.publishNote !==
                remoteSnapshot.workflow.step4Publish.publishNote
                ? `${localSnapshot.workflow.step4Publish.publishNote} | ${remoteSnapshot.workflow.step4Publish.publishNote}`
                : localSnapshot.workflow.step4Publish.publishNote ||
                  remoteSnapshot.workflow.step4Publish.publishNote,
          },
          lamport: Math.max(localSnapshot.workflow.lamport, remoteSnapshot.workflow.lamport) + 1,
          isDirty: true,
        };
      }
    }

    if (conflict.entityType === 'scratchpad') {
      if (choice === 'local') {
        resolved.scratchpad = structuredClone(localSnapshot.scratchpad);
      } else if (choice === 'remote') {
        resolved.scratchpad = structuredClone(remoteSnapshot.scratchpad);
      } else {
        const mergedVars = {
          ...remoteSnapshot.scratchpad.variables,
          ...localSnapshot.scratchpad.variables,
        };
        const expr =
          localSnapshot.scratchpad.lamport >= remoteSnapshot.scratchpad.lamport
            ? localSnapshot.scratchpad.expression
            : remoteSnapshot.scratchpad.expression;
        resolved.scratchpad = {
          ...localSnapshot.scratchpad,
          expression: expr,
          variables: mergedVars,
          evaluatedResult: evaluateFormulaSafe(expr, mergedVars),
          lamport: Math.max(localSnapshot.scratchpad.lamport, remoteSnapshot.scratchpad.lamport) + 1,
          isDirty: true,
        };
      }
    }
  }

  // Keep user's current operational viewport & selection
  resolved.uiPosition = { ...localSnapshot.uiPosition, activeModal: null };
  resolved.selection = structuredClone(localSnapshot.selection);
  resolved.navigation = structuredClone(localSnapshot.navigation);
  resolved.filters = structuredClone(localSnapshot.filters);
  resolved.partialActions = structuredClone(localSnapshot.partialActions);
  resolved.lamportClock = Math.max(localSnapshot.lamportClock, remoteSnapshot.lamportClock) + 1;
  resolved.lastUpdatedBy = {
    deviceId,
    deviceName,
    timestamp: Date.now(),
  };
  resolved.unsavedChangeCount = computeUnsavedChangeCount(resolved);

  return {
    resolved,
    summary: choiceSummaries.join('; '),
  };
}
