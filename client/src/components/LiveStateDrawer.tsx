'use client';

import React, { useState } from 'react';
import { Braces, Check, Copy, Database, X } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

export function LiveStateDrawer() {
  const { snapshot, toggleStateDrawer, queuedMutationsPreview, baseServerSeq, pendingDirtyKeys } =
    useStudioStore();
  const [copied, setCopied] = useState(false);

  if (!snapshot.uiPosition.stateDrawerOpen) return null;

  const jsonString = JSON.stringify(snapshot, null, 2);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-lg bg-zinc-950/98 border-l border-zinc-800 shadow-2xl z-50 flex flex-col">
      <div className="h-14 px-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Braces className="w-4 h-4 text-blue-400" />
          <div>
            <div className="text-sm font-semibold text-white">Live Operational State JSON</div>
            <div className="text-[11px] text-zinc-400 font-mono">
              Lamport #{snapshot.lamportClock} • ServerSeq #{snapshot.serverSeq} (Base #{baseServerSeq})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleCopy()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={toggleStateDrawer}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* IndexedDB Queue & Dirty Keys Summary */}
      <div className="p-3 border-b border-zinc-800 bg-zinc-900/60 space-y-2 shrink-0">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-zinc-300 font-medium">
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            IndexedDB Offline Queue ({queuedMutationsPreview.length})
          </span>
          <span className="text-[11px] font-mono text-amber-300">
            Dirty: {pendingDirtyKeys.length > 0 ? pendingDirtyKeys.join(', ') : 'none'}
          </span>
        </div>

        {queuedMutationsPreview.length > 0 && (
          <div className="max-h-24 overflow-y-auto space-y-1">
            {queuedMutationsPreview.map((q, idx) => (
              <div
                key={q.id ?? idx}
                className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-amber-200 truncate"
              >
                [{new Date(q.createdAt).toLocaleTimeString()}] {q.summary}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live JSON Tree */}
      <pre className="flex-1 overflow-auto p-4 text-[11px] leading-relaxed font-mono text-blue-200/90 bg-zinc-950">
        {jsonString}
      </pre>
    </div>
  );
}
