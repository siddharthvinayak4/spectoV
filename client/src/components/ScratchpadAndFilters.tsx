'use client';

import React from 'react';
import { Calculator, History, Search, Sliders } from 'lucide-react';
import type { WidgetType } from '../../../shared/types';
import { useStudioStore } from '../store/useStudioStore';

export function ScratchpadAndFilters() {
  const { snapshot, updateScratchpad, updateFilters, setFocusField } = useStudioStore();
  const isViewer = snapshot.permissions.role === 'Viewer';

  const handleVarChange = (key: string, val: number) => {
    const nextVars = { ...snapshot.scratchpad.variables, [key]: val };
    updateScratchpad(snapshot.scratchpad.expression, nextVars);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-zinc-950">
      <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Scratchpad Calculator */}
        <div className="p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-violet-400" />
              <h2 className="text-sm font-semibold text-white">Temporary Formula Scratchpad</h2>
            </div>
            {snapshot.scratchpad.isDirty && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                UNCOMMITTED
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Expression</label>
            <input
              type="text"
              data-field-id="scratchpad:expr"
              disabled={isViewer}
              value={snapshot.scratchpad.expression}
              onChange={(e) => {
                updateScratchpad(e.target.value);
                setFocusField('scratchpad:expr', e.target.selectionStart);
              }}
              onFocus={(e) => setFocusField('scratchpad:expr', e.target.selectionStart)}
              onKeyUp={(e) => setFocusField('scratchpad:expr', e.currentTarget.selectionStart)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none font-mono text-sm text-violet-300 disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {Object.entries(snapshot.scratchpad.variables).map(([k, v]) => (
              <div key={k}>
                <label className="block text-[11px] font-mono text-zinc-400 mb-1">{k}</label>
                <input
                  type="number"
                  step="any"
                  disabled={isViewer}
                  value={v}
                  onChange={(e) => handleVarChange(k, Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-xs text-zinc-100 disabled:opacity-50"
                />
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
            <span className="text-xs text-zinc-400">Evaluated Result</span>
            <span className="text-2xl font-bold font-mono text-emerald-400">
              {snapshot.scratchpad.evaluatedResult}
            </span>
          </div>
        </div>

        {/* Uncommitted Filter Sliders */}
        <div className="p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-white">Live Canvas Filters</h2>
            </div>
            {snapshot.filters.isDirty && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-semibold">
                UNCOMMITTED
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-zinc-400">Bar Chart Highlight Threshold</span>
              <span className="font-mono text-blue-300">{snapshot.filters.threshold}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={snapshot.filters.threshold}
              onChange={(e) => updateFilters({ threshold: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Canvas Search Query</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                data-field-id="filters:search"
                placeholder="Filter widgets by title or type..."
                value={snapshot.filters.searchQuery}
                onChange={(e) => {
                  updateFilters({ searchQuery: e.target.value });
                  setFocusField('filters:search', e.target.selectionStart);
                }}
                onFocus={(e) => setFocusField('filters:search', e.target.selectionStart)}
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Category</label>
              <select
                value={snapshot.filters.categoryFilter}
                onChange={(e) =>
                  updateFilters({ categoryFilter: e.target.value as 'all' | WidgetType })
                }
                className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              >
                <option value="all">All Widgets</option>
                <option value="kpi">KPI Cards</option>
                <option value="bar_chart">Bar Charts</option>
                <option value="formula">Formulas</option>
                <option value="notes">Notes</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Date Window</label>
              <select
                value={snapshot.filters.dateWindow}
                onChange={(e) =>
                  updateFilters({
                    dateWindow: e.target.value as '24h' | '7d' | '30d' | '90d',
                  })
                }
                className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              >
                <option value="24h">Last 24h</option>
                <option value="7d">Last 7d</option>
                <option value="30d">Last 30d</option>
                <option value="90d">Last 90d</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ActivityLogView() {
  const { events, activePeers } = useStudioStore();

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-zinc-950">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
            Connected Devices ({activePeers.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {activePeers.map((peer) => (
              <div
                key={peer.deviceId}
                className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 flex items-center gap-2"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="font-medium">{peer.deviceName}</span>
                <span className="text-[10px] font-mono text-zinc-500">({peer.role})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">Real-Time Sync & Merge Ledger</h2>
          </div>

          {events.length === 0 ? (
            <div className="text-xs text-zinc-500 py-4">No sync events recorded yet.</div>
          ) : (
            <div className="space-y-1.5">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono uppercase mr-2 ${
                        evt.eventType === 'conflict_detected'
                          ? 'bg-rose-500/20 text-rose-300'
                          : evt.eventType === 'conflict_resolved' || evt.eventType === 'merge'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-blue-500/15 text-blue-300'
                      }`}
                    >
                      {evt.eventType}
                    </span>
                    <span className="text-zinc-200">{evt.summary}</span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 shrink-0">
                    seq #{evt.serverSeq} • {new Date(evt.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
