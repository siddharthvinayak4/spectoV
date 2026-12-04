'use client';

import React from 'react';
import { Bell, ChevronRight, Lock, MessageSquarePlus, PanelRightClose, Trash2 } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { evaluateFormulaSafe } from '../../../shared/defaults';

export function InspectorPanel() {
  const {
    snapshot,
    toggleInspector,
    updateWidget,
    deleteWidget,
    setFocusField,
    updateAlertDraft,
  } = useStudioStore();

  const { inspectorOpen } = snapshot.uiPosition;
  const selectedId = snapshot.selection.selectedWidgetId;
  const widget = selectedId ? snapshot.widgets[selectedId] : null;
  const isViewer = snapshot.permissions.role === 'Viewer';

  if (!inspectorOpen) {
    return (
      <div className="w-10 shrink-0 border-l border-zinc-800/90 bg-zinc-950 flex flex-col items-center py-3">
        <button
          onClick={toggleInspector}
          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
          title="Open Inspector"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
        </button>
      </div>
    );
  }

  const accentPalette = ['#3b82f6', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e'];

  const handleFocusTrack = (
    fieldId: string,
    e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFocusField(fieldId, e.currentTarget.selectionStart);
  };

  return (
    <aside className="w-80 shrink-0 border-l border-zinc-800/90 bg-zinc-950 flex flex-col overflow-y-auto">
      <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold text-zinc-100">Inspector Panel</div>
          <div className="text-[11px] text-zinc-500">
            {widget ? `Editing ${widget.type.replace('_', ' ')}` : 'No widget selected'}
          </div>
        </div>
        <button
          onClick={toggleInspector}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
          title="Collapse Inspector"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {isViewer && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Viewer role active — properties are read-only.</span>
        </div>
      )}

      {widget ? (
        <div className="p-4 space-y-4">
          {/* Title & Subtitle */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Widget Title</label>
              <input
                type="text"
                data-field-id={`widget:${widget.id}:title`}
                disabled={isViewer}
                value={widget.title}
                onChange={(e) => {
                  updateWidget(widget.id, { title: e.target.value });
                  handleFocusTrack(`widget:${widget.id}:title`, e);
                }}
                onFocus={(e) => handleFocusTrack(`widget:${widget.id}:title`, e)}
                onKeyUp={(e) => handleFocusTrack(`widget:${widget.id}:title`, e)}
                onClick={(e) => handleFocusTrack(`widget:${widget.id}:title`, e)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-100 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Subtitle</label>
              <input
                type="text"
                data-field-id={`widget:${widget.id}:subtitle`}
                disabled={isViewer}
                value={widget.subtitle}
                onChange={(e) => {
                  updateWidget(widget.id, { subtitle: e.target.value });
                  handleFocusTrack(`widget:${widget.id}:subtitle`, e);
                }}
                onFocus={(e) => handleFocusTrack(`widget:${widget.id}:subtitle`, e)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-100 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Coordinates */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Canvas X</label>
              <input
                type="number"
                disabled={isViewer}
                value={widget.x}
                onChange={(e) => updateWidget(widget.id, { x: Number(e.target.value) || 0 })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Canvas Y</label>
              <input
                type="number"
                disabled={isViewer}
                value={widget.y}
                onChange={(e) => updateWidget(widget.id, { y: Number(e.target.value) || 0 })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1.5">Accent Color</label>
            <div className="flex items-center gap-2">
              {accentPalette.map((color) => (
                <button
                  key={color}
                  disabled={isViewer}
                  onClick={() => updateWidget(widget.id, { accentColor: color })}
                  style={{ backgroundColor: color }}
                  className={`w-6 h-6 rounded-full transition cursor-pointer disabled:opacity-50 ${
                    widget.accentColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-950' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Type-Specific Controls */}
          {widget.type === 'kpi' && (
            <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">KPI Value</label>
                <input
                  type="text"
                  data-field-id={`widget:${widget.id}:kpiValue`}
                  disabled={isViewer}
                  value={widget.data.kpiValue || ''}
                  onChange={(e) => {
                    updateWidget(widget.id, { dataPatch: { kpiValue: e.target.value } });
                    handleFocusTrack(`widget:${widget.id}:kpiValue`, e);
                  }}
                  onFocus={(e) => handleFocusTrack(`widget:${widget.id}:kpiValue`, e)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs font-mono text-zinc-100 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Delta Subtitle</label>
                <input
                  type="text"
                  data-field-id={`widget:${widget.id}:kpiDelta`}
                  disabled={isViewer}
                  value={widget.data.kpiDelta || ''}
                  onChange={(e) => {
                    updateWidget(widget.id, { dataPatch: { kpiDelta: e.target.value } });
                    handleFocusTrack(`widget:${widget.id}:kpiDelta`, e);
                  }}
                  onFocus={(e) => handleFocusTrack(`widget:${widget.id}:kpiDelta`, e)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-100 disabled:opacity-50"
                />
              </div>
            </div>
          )}

          {widget.type === 'bar_chart' && (
            <div className="space-y-2 pt-2 border-t border-zinc-800/80">
              <div className="text-[11px] text-zinc-400">Bar Values (0–100)</div>
              {(widget.data.bars || []).map((bar, idx) => (
                <div key={bar.label} className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400 w-16 truncate">{bar.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    disabled={isViewer}
                    value={bar.value}
                    onChange={(e) => {
                      const nextBars = [...(widget.data.bars || [])];
                      nextBars[idx] = { ...bar, value: Number(e.target.value) };
                      updateWidget(widget.id, { dataPatch: { bars: nextBars } });
                    }}
                    className="flex-1 accent-blue-500"
                  />
                  <span className="text-xs font-mono text-zinc-300 w-8 text-right">{bar.value}</span>
                </div>
              ))}
            </div>
          )}

          {widget.type === 'formula' && (
            <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Formula Expression</label>
                <input
                  type="text"
                  data-field-id={`widget:${widget.id}:formula`}
                  disabled={isViewer}
                  value={widget.data.formulaExpression || ''}
                  onChange={(e) => {
                    updateWidget(widget.id, { dataPatch: { formulaExpression: e.target.value } });
                    handleFocusTrack(`widget:${widget.id}:formula`, e);
                  }}
                  onFocus={(e) => handleFocusTrack(`widget:${widget.id}:formula`, e)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs font-mono text-violet-300 disabled:opacity-50"
                />
              </div>
              <div className="text-[11px] text-zinc-400">
                Result:{' '}
                <span className="font-mono text-white font-semibold">
                  {evaluateFormulaSafe(
                    widget.data.formulaExpression || '0',
                    widget.data.formulaVars || {}
                  )}
                </span>
              </div>
            </div>
          )}

          {widget.type === 'notes' && (
            <div className="space-y-2 pt-2 border-t border-zinc-800/80">
              <label className="block text-[11px] text-zinc-400">Notes Content</label>
              <textarea
                rows={4}
                data-field-id={`widget:${widget.id}:notes`}
                disabled={isViewer}
                value={widget.data.notesContent || ''}
                onChange={(e) => {
                  updateWidget(widget.id, { dataPatch: { notesContent: e.target.value } });
                  handleFocusTrack(`widget:${widget.id}:notes`, e);
                }}
                onFocus={(e) => handleFocusTrack(`widget:${widget.id}:notes`, e)}
                onKeyUp={(e) => handleFocusTrack(`widget:${widget.id}:notes`, e)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-100 disabled:opacity-50"
              />
            </div>
          )}

          {/* Partially Completed Action: Unsubmitted Comment Draft */}
          <div className="pt-3 border-t border-zinc-800/80 space-y-2">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
              <MessageSquarePlus className="w-3.5 h-3.5" />
              Unsubmitted Annotation Draft
            </label>
            <textarea
              rows={2}
              data-field-id={`widget:${widget.id}:comment`}
              disabled={isViewer}
              placeholder="Half-typed review comment (preserved before submit)..."
              value={widget.data.unsubmittedCommentDraft || ''}
              onChange={(e) => {
                updateWidget(widget.id, { dataPatch: { unsubmittedCommentDraft: e.target.value } });
                handleFocusTrack(`widget:${widget.id}:comment`, e);
              }}
              onFocus={(e) => handleFocusTrack(`widget:${widget.id}:comment`, e)}
              onKeyUp={(e) => handleFocusTrack(`widget:${widget.id}:comment`, e)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-200 disabled:opacity-50"
            />
          </div>

          <button
            disabled={isViewer}
            onClick={() => deleteWidget(widget.id)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium transition cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Widget
          </button>
        </div>
      ) : (
        <div className="p-4 text-xs text-zinc-500">
          Click any widget on the canvas to inspect and edit its live operational properties.
        </div>
      )}

      {/* Unsubmitted Threshold Alert Rule Draft */}
      <div className="mt-auto p-4 border-t border-zinc-800/80 bg-zinc-900/40 space-y-2">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
            <Bell className="w-3.5 h-3.5 text-blue-400" />
            Partial Alert Rule Draft
          </span>
          <input
            type="checkbox"
            disabled={isViewer}
            checked={snapshot.partialActions.newAlertDraft.enabled}
            onChange={(e) => updateAlertDraft({ enabled: e.target.checked })}
            className="accent-blue-500"
          />
        </div>
        <input
          type="text"
          data-field-id="partial:alertMetric"
          disabled={isViewer}
          placeholder="Alert metric (e.g. Churn Rate > 5%)"
          value={snapshot.partialActions.newAlertDraft.metricName}
          onChange={(e) => {
            updateAlertDraft({ metricName: e.target.value, enabled: true });
            handleFocusTrack('partial:alertMetric', e);
          }}
          onFocus={(e) => handleFocusTrack('partial:alertMetric', e)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs text-zinc-200 disabled:opacity-50"
        />
      </div>
    </aside>
  );
}
