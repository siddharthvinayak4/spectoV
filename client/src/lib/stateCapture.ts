'use client';

import type { StateSnapshot } from '../../../shared/types';
import { makeStorageKey, saveLocalSnapshot } from './idbStore';
import { useStudioStore } from '../store/useStudioStore';

export function restoreDomFocusAndScroll(snapshot: StateSnapshot): void {
  if (typeof window === 'undefined') return;

  // Restore canvas scroll position on next animation frame after layout
  requestAnimationFrame(() => {
    const canvasEl = document.getElementById('studio-canvas-scroller');
    if (canvasEl) {
      canvasEl.scrollLeft = snapshot.uiPosition.scrollX;
      canvasEl.scrollTop = snapshot.uiPosition.scrollY;
    }

    const fieldId = snapshot.selection.activeFieldId || snapshot.workflow.focusedField;
    if (fieldId) {
      const target = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[data-field-id="${CSS.escape(fieldId)}"]`
      );
      if (target && !target.disabled && !target.readOnly) {
        target.focus({ preventScroll: false });
        const offset = snapshot.selection.cursorOffset;
        if (typeof offset === 'number' && typeof target.setSelectionRange === 'function') {
          const safeOffset = Math.min(offset, target.value.length);
          try {
            target.setSelectionRange(safeOffset, safeOffset);
          } catch {
            // Some input types (e.g. range/number) do not support setSelectionRange
          }
        }
      }
    }
  });
}

export async function flushSnapshotNow(crashPendingRestore = false): Promise<void> {
  const state = useStudioStore.getState();
  const { snapshot, deviceId, deviceName, baseServerSeq, pendingDirtyKeys } = state;
  await saveLocalSnapshot({
    storageKey: makeStorageKey(snapshot.workspaceId, deviceId),
    workspaceId: snapshot.workspaceId,
    deviceId,
    deviceName,
    snapshot: structuredClone(snapshot),
    baseServerSeq,
    dirtyEntityKeys: [...pendingDirtyKeys],
    crashPendingRestore,
    lastSavedAt: Date.now(),
  });
}
