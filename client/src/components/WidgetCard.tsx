'use client';

import React from 'react';
import { BarChart3, Calculator, FileText, GripVertical, TrendingUp } from 'lucide-react';
import type { WidgetEntity } from '../../../shared/types';
import { evaluateFormulaSafe } from '../../../shared/defaults';

interface WidgetCardProps {
  widget: WidgetEntity;
  isSelected: boolean;
  isViewer: boolean;
  thresholdFilter: number;
  onSelect: () => void;
  onStartDrag: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export function WidgetCard({
  widget,
  isSelected,
  isViewer,
  thresholdFilter,
  onSelect,
  onStartDrag,
}: WidgetCardProps) {
  const typeIcon =
    widget.type === 'kpi' ? (
      <TrendingUp className="w-3.5 h-3.5" style={{ color: widget.accentColor }} />
    ) : widget.type === 'bar_chart' ? (
      <BarChart3 className="w-3.5 h-3.5" style={{ color: widget.accentColor }} />
    ) : widget.type === 'formula' ? (
      <Calculator className="w-3.5 h-3.5" style={{ color: widget.accentColor }} />
    ) : (
      <FileText className="w-3.5 h-3.5" style={{ color: widget.accentColor }} />
    );

  const formulaResult =
    widget.type === 'formula'
      ? evaluateFormulaSafe(widget.data.formulaExpression || '0', widget.data.formulaVars || {})
      : null;

  return (
    <div
      data-testid={`widget-card-${widget.id}`}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{
        transform: `translate(${widget.x}px, ${widget.y}px)`,
        width: widget.w,
        minHeight: widget.h,
      }}
      className={`absolute top-0 left-0 rounded-xl bg-zinc-900/95 backdrop-blur-sm border transition-shadow select-none flex flex-col overflow-hidden ${
        isSelected
          ? 'border-blue-500 ring-2 ring-blue-500/30 shadow-xl shadow-blue-950/30 z-20'
          : 'border-zinc-800 hover:border-zinc-700 shadow-lg shadow-black/40 z-10'
      }`}
    >
      {/* Top Drag Handle & Header */}
      <div
        onPointerDown={(e) => {
          onSelect();
          if (!isViewer) onStartDrag(e);
        }}
        className={`px-3.5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between gap-2 ${
          isViewer ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isViewer && <GripVertical className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
          {typeIcon}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-100 truncate">{widget.title}</div>
            <div className="text-[10px] text-zinc-500 truncate">{widget.subtitle}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {widget.isDirty && (
            <span
              className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[9px] font-semibold text-amber-300 uppercase"
              title="Modified since last committed checkpoint"
            >
              Unsaved
            </span>
          )}
          <span className="text-[9px] font-mono text-zinc-500">L{widget.lamport}</span>
        </div>
      </div>

      {/* Body by Widget Type */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
        {widget.type === 'kpi' && (
          <div className="space-y-1.5 my-auto">
            <div className="text-2xl font-bold tracking-tight text-white">
              {widget.data.kpiValue || '$0'}
            </div>
            <div className="text-xs font-medium" style={{ color: widget.accentColor }}>
              {widget.data.kpiDelta || '+0.0%'}
            </div>
          </div>
        )}

        {widget.type === 'bar_chart' && (
          <div className="flex items-end gap-2.5 h-28 pt-2">
            {(widget.data.bars || []).map((bar) => {
              const aboveThreshold = bar.value >= thresholdFilter;
              return (
                <div key={bar.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] font-mono text-zinc-400">{bar.value}</span>
                  <div className="w-full bg-zinc-800/70 rounded-t-md h-full flex items-end overflow-hidden">
                    <div
                      className="w-full rounded-t-md transition-all duration-300"
                      style={{
                        height: `${Math.min(100, Math.max(8, bar.value))}%`,
                        backgroundColor: aboveThreshold ? widget.accentColor : '#3f3f46',
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-zinc-400 truncate max-w-full">{bar.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {widget.type === 'formula' && (
          <div className="space-y-2 my-auto">
            <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-violet-300 truncate">
              {widget.data.formulaExpression || '0'}
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] text-zinc-500">Live Result</span>
              <span className="text-xl font-bold font-mono text-white">{formulaResult}</span>
            </div>
          </div>
        )}

        {widget.type === 'notes' && (
          <div className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed line-clamp-5">
            {widget.data.notesContent || 'Empty note...'}
          </div>
        )}

        {/* Footer Metadata */}
        <div className="pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[10px] text-zinc-500">
          <span>
            ({widget.x}, {widget.y})
          </span>
          <span className="truncate max-w-[140px]">Edited by {widget.lastEditedByDeviceName}</span>
        </div>
      </div>
    </div>
  );
}
