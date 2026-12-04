'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, GitMerge, Laptop, Tablet } from 'lucide-react';
import type { ConflictItem, WidgetEntity } from '../../../shared/types';
import { buildResolvedSnapshot, type ConflictChoice } from '../lib/conflictMerge';
import { emitConflictResolution } from '../lib/socketClient';
import { useStudioStore } from '../store/useStudioStore';

function renderConflictValueSummary(conflict: ConflictItem, value: unknown): React.ReactNode {
  if (conflict.entityType === 'dashboardName') {
    return <div className="text-sm font-semibold text-white">{String(value)}</div>;
  }

  if (conflict.entityType === 'widget') {
    const w = value as WidgetEntity & { deleted?: boolean };
    if (w?.deleted) {
      return <div className="text-xs italic text-rose-300">Widget deleted</div>;
    }
    if (!w) return null;
    return (
      <div className="space-y-1.5 text-xs">
        <div className="font-semibold text-white">{w.title}</div>
        <div className="text-zinc-400">{w.subtitle}</div>
        <div className="text-[11px] font-mono text-zinc-400">
          pos: ({w.x}, {w.y})
        </div>
        {w.data?.kpiValue && (
          <div className="text-blue-300 font-mono">KPI: {w.data.kpiValue}</div>
        )}
        {w.data?.formulaExpression && (
          <div className="text-violet-300 font-mono">Expr: {w.data.formulaExpression}</div>
        )}
        {w.data?.notesContent && (
          <div className="p-2 rounded bg-zinc-950 border border-zinc-800 text-zinc-300 whitespace-pre-wrap max-h-20 overflow-y-auto">
            {w.data.notesContent}
          </div>
        )}
      </div>
    );
  }

  return (
    <pre className="text-[11px] font-mono text-zinc-300 whitespace-pre-wrap max-h-24 overflow-y-auto">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function ConflictModal() {
  const {
    snapshot,
    conflicts,
    conflictLocalSnapshot,
    conflictRemoteSnapshot,
    deviceId,
    deviceName,
  } = useStudioStore();

  const [choices, setChoices] = useState<Record<string, ConflictChoice>>({});

  useEffect(() => {
    const initial: Record<string, ConflictChoice> = {};
    for (const c of conflicts) {
      initial[c.entityKey] = 'merge';
    }
    setChoices(initial);
  }, [conflicts]);

  if (
    snapshot.uiPosition.activeModal !== 'conflict' ||
    conflicts.length === 0 ||
    !conflictLocalSnapshot ||
    !conflictRemoteSnapshot
  ) {
    return null;
  }

  const applyAllChoice = (choice: ConflictChoice) => {
    const next: Record<string, ConflictChoice> = {};
    for (const c of conflicts) next[c.entityKey] = choice;
    const { resolved, summary } = buildResolvedSnapshot(
      conflictLocalSnapshot,
      conflictRemoteSnapshot,
      conflicts,
      next,
      deviceId,
      deviceName
    );
    emitConflictResolution(resolved, summary);
  };

  const handleConfirm = () => {
    const { resolved, summary } = buildResolvedSnapshot(
      conflictLocalSnapshot,
      conflictRemoteSnapshot,
      conflicts,
      choices,
      deviceId,
      deviceName
    );
    emitConflictResolution(resolved, summary);
  };

  return (
    <div
      data-testid="conflict-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-zinc-900 border border-rose-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-rose-500/10 border-b border-rose-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Sync Conflict Detected ({conflicts.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Offline edits on {deviceName} diverged from concurrent remote changes. Choose how to
                reconcile each entity.
              </p>
            </div>
          </div>
        </div>

        {/* Conflict Items */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {conflicts.map((c) => {
            const selected = choices[c.entityKey] || 'merge';
            return (
              <div
                key={c.id}
                className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-blue-300">{c.entityLabel}</span>
                  <span className="text-[11px] font-mono text-zinc-500">{c.entityKey}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Local */}
                  <div
                    onClick={() => setChoices((p) => ({ ...p, [c.entityKey]: 'local' }))}
                    className={`p-3 rounded-xl border transition cursor-pointer ${
                      selected === 'local'
                        ? 'bg-blue-600/15 border-blue-500'
                        : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="flex items-center gap-1.5 font-semibold text-blue-300">
                        <Laptop className="w-3.5 h-3.5" />
                        Local ({c.localDeviceName})
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        Lamport #{c.localLamport}
                      </span>
                    </div>
                    {renderConflictValueSummary(c, c.localValue)}
                  </div>

                  {/* Remote */}
                  <div
                    onClick={() => setChoices((p) => ({ ...p, [c.entityKey]: 'remote' }))}
                    className={`p-3 rounded-xl border transition cursor-pointer ${
                      selected === 'remote'
                        ? 'bg-cyan-600/15 border-cyan-500'
                        : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                        <Tablet className="w-3.5 h-3.5" />
                        Remote ({c.remoteDeviceName})
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        Lamport #{c.remoteLamport}
                      </span>
                    </div>
                    {renderConflictValueSummary(c, c.remoteValue)}
                  </div>
                </div>

                {/* Per-item resolution buttons */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    onClick={() => setChoices((p) => ({ ...p, [c.entityKey]: 'local' }))}
                    className={`py-1.5 px-3 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      selected === 'local'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    Keep Local ({c.localDeviceName})
                  </button>
                  <button
                    onClick={() => setChoices((p) => ({ ...p, [c.entityKey]: 'remote' }))}
                    className={`py-1.5 px-3 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      selected === 'remote'
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    Keep Remote ({c.remoteDeviceName})
                  </button>
                  <button
                    onClick={() => setChoices((p) => ({ ...p, [c.entityKey]: 'merge' }))}
                    className={`py-1.5 px-3 rounded-lg text-xs font-medium border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      selected === 'merge'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    Merge Both
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Quick Actions */}
        <div
          className={`px-6 py-4 border-t border-zinc-800 bg-zinc-950 flex flex-wrap items-center gap-2 ${
            conflicts.length > 1 ? 'justify-between' : 'justify-end'
          }`}
        >
          {conflicts.length > 1 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => applyAllChoice('local')}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
              >
                Keep Local ({deviceName})
              </button>
              <button
                onClick={() => applyAllChoice('remote')}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
              >
                Keep Remote ({conflicts[0]?.remoteDeviceName || 'Tablet B'})
              </button>
              <button
                onClick={() => applyAllChoice('merge')}
                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs text-emerald-300 cursor-pointer"
              >
                Merge Both
              </button>
            </div>
          )}

          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
          >
            Apply Selected Resolution
          </button>
        </div>
      </div>
    </div>
  );
}
