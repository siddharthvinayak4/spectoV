'use client';

import React from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Lock, Rocket } from 'lucide-react';
import type { WidgetType } from '../../../shared/types';
import { useStudioStore } from '../store/useStudioStore';

export function WorkflowWizard() {
  const {
    snapshot,
    setWorkflowStep,
    setWorkflowFocusedField,
    updateWorkflowData,
    publishWorkflowWidget,
    setFocusField,
  } = useStudioStore();

  const wf = snapshot.workflow;
  const isViewer = snapshot.permissions.role === 'Viewer';

  const steps = [
    { num: 1 as const, label: 'Select Data' },
    { num: 2 as const, label: 'Configure Chart' },
    { num: 3 as const, label: 'Styling' },
    { num: 4 as const, label: 'Publish' },
  ];

  const handleFieldFocus = (
    fieldId: string,
    e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setWorkflowFocusedField(fieldId);
    const offset =
      'selectionStart' in e.currentTarget ? e.currentTarget.selectionStart : null;
    setFocusField(fieldId, offset);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-zinc-950">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-white">Guided Widget Creation Wizard</h1>
            <p className="text-xs text-zinc-400">
              Every step, selection, and half-typed sub-field is captured continuously and resumes
              across crashes or devices.
            </p>
          </div>
          {isViewer && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs text-amber-300">
              <Lock className="w-3.5 h-3.5" /> Viewer Locked
            </span>
          )}
        </div>

        {/* Stepper Header */}
        <div className="grid grid-cols-4 gap-2">
          {steps.map((s) => {
            const isCurrent = wf.step === s.num;
            const isDone = wf.step > s.num;
            return (
              <button
                key={s.num}
                onClick={() => setWorkflowStep(s.num)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  isCurrent
                    ? 'bg-blue-600/20 border-blue-500 text-white'
                    : isDone
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span>STEP {s.num}</span>
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                </div>
                <div className="text-xs font-semibold">{s.label}</div>
              </button>
            );
          })}
        </div>

        {/* Step Body */}
        <div className="p-6 rounded-2xl bg-zinc-900/90 border border-zinc-800 space-y-5">
          {wf.step === 1 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-white">Step 1: Select Data Source & Metric</h2>
              <div className="grid grid-cols-2 gap-3">
                {(['revenue', 'users', 'latency', 'pipeline'] as const).map((src) => (
                  <button
                    key={src}
                    disabled={isViewer}
                    onClick={() => updateWorkflowData('step1Data', { dataSource: src })}
                    className={`p-3 rounded-xl border text-left text-xs capitalize transition cursor-pointer disabled:opacity-50 ${
                      wf.step1Data.dataSource === src
                        ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="font-semibold">{src} Telemetry</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Real-time streaming source</div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Metric Name</label>
                <input
                  type="text"
                  data-field-id="wizard:metric"
                  disabled={isViewer}
                  value={wf.step1Data.metric}
                  onChange={(e) => {
                    updateWorkflowData('step1Data', { metric: e.target.value });
                    handleFieldFocus('wizard:metric', e);
                  }}
                  onFocus={(e) => handleFieldFocus('wizard:metric', e)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-sm text-zinc-100 disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Date Window</label>
                <div className="flex gap-2">
                  {(['24h', '7d', '30d', '90d'] as const).map((win) => (
                    <button
                      key={win}
                      disabled={isViewer}
                      onClick={() => updateWorkflowData('step1Data', { dateRange: win })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                        wf.step1Data.dateRange === win
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                      }`}
                    >
                      {win}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wf.step === 2 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-white">Step 2: Configure Chart & Target</h2>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Visualization Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['kpi', 'bar_chart', 'formula', 'notes'] as WidgetType[]).map((t) => (
                    <button
                      key={t}
                      disabled={isViewer}
                      onClick={() => updateWorkflowData('step2Chart', { widgetType: t })}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium capitalize cursor-pointer ${
                        wf.step2Chart.widgetType === t
                          ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {t.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Widget Title Draft</label>
                <input
                  type="text"
                  data-field-id="wizard:titleDraft"
                  disabled={isViewer}
                  value={wf.step2Chart.titleDraft}
                  onChange={(e) => {
                    updateWorkflowData('step2Chart', { titleDraft: e.target.value });
                    handleFieldFocus('wizard:titleDraft', e);
                  }}
                  onFocus={(e) => handleFieldFocus('wizard:titleDraft', e)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-sm text-zinc-100 disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Aggregation</label>
                  <select
                    data-field-id="wizard:aggregation"
                    disabled={isViewer}
                    value={wf.step2Chart.aggregation}
                    onChange={(e) => {
                      updateWorkflowData('step2Chart', { aggregation: e.target.value });
                      handleFieldFocus('wizard:aggregation', e);
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100"
                  >
                    <option value="avg">Average</option>
                    <option value="sum">Sum</option>
                    <option value="p95">p95 Latency</option>
                    <option value="count">Count</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Target Value</label>
                  <input
                    type="text"
                    data-field-id="wizard:targetValue"
                    disabled={isViewer}
                    value={wf.step2Chart.targetValue}
                    onChange={(e) => {
                      updateWorkflowData('step2Chart', { targetValue: e.target.value });
                      handleFieldFocus('wizard:targetValue', e);
                    }}
                    onFocus={(e) => handleFieldFocus('wizard:targetValue', e)}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-mono text-zinc-100"
                  />
                </div>
              </div>
            </div>
          )}

          {wf.step === 3 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-white">Step 3: Styling & Density</h2>
              <div>
                <label className="block text-xs text-zinc-400 mb-2">Accent Color</label>
                <div className="flex items-center gap-3">
                  {['#3b82f6', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b'].map((c) => (
                    <button
                      key={c}
                      disabled={isViewer}
                      onClick={() => updateWorkflowData('step3Styling', { accentColor: c })}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                        wf.step3Styling.accentColor === c
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900'
                          : ''
                      }`}
                    >
                      {wf.step3Styling.accentColor === c && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(['comfortable', 'compact'] as const).map((d) => (
                  <button
                    key={d}
                    disabled={isViewer}
                    onClick={() => updateWorkflowData('step3Styling', { density: d })}
                    className={`p-3 rounded-xl border text-xs capitalize cursor-pointer ${
                      wf.step3Styling.density === d
                        ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {d} Density
                  </button>
                ))}
              </div>
            </div>
          )}

          {wf.step === 4 && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-white">Step 4: Publish to Canvas</h2>
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 space-y-1">
                <div>
                  <span className="text-zinc-500">Title:</span> {wf.step2Chart.titleDraft}
                </div>
                <div>
                  <span className="text-zinc-500">Source:</span> {wf.step1Data.dataSource} (
                  {wf.step1Data.metric}) • {wf.step1Data.dateRange}
                </div>
                <div>
                  <span className="text-zinc-500">Type:</span> {wf.step2Chart.widgetType} • Target{' '}
                  {wf.step2Chart.targetValue}
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Publish Release Note</label>
                <textarea
                  rows={3}
                  data-field-id="wizard:publishNote"
                  disabled={isViewer}
                  placeholder="Describe this widget update..."
                  value={wf.step4Publish.publishNote}
                  onChange={(e) => {
                    updateWorkflowData('step4Publish', { publishNote: e.target.value });
                    handleFieldFocus('wizard:publishNote', e);
                  }}
                  onFocus={(e) => handleFieldFocus('wizard:publishNote', e)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-sm text-zinc-100"
                />
              </div>
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
            <button
              disabled={wf.step === 1}
              onClick={() => setWorkflowStep((wf.step - 1) as 1 | 2 | 3 | 4)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-medium text-zinc-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Previous
            </button>

            {wf.step < 4 ? (
              <button
                onClick={() => setWorkflowStep((wf.step + 1) as 1 | 2 | 3 | 4)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white cursor-pointer"
              >
                Next Step
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                disabled={isViewer}
                onClick={publishWorkflowWidget}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-medium text-white cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5" />
                Publish Widget to Canvas
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
