'use client';

import React, { useEffect, useRef } from 'react';
import { ChevronRight, Lock, Minus, Plus, RotateCcw } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { WidgetCard } from './WidgetCard';

export function DashboardCanvas() {
  const {
    snapshot,
    selectWidget,
    moveWidget,
    setScroll,
    setZoom,
    setActiveTab,
  } = useStudioStore();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isRestoringScrollRef = useRef(false);
  const { zoom, scrollX, scrollY } = snapshot.uiPosition;
  const isViewer = snapshot.permissions.role === 'Viewer';

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (Math.abs(el.scrollLeft - scrollX) > 2 || Math.abs(el.scrollTop - scrollY) > 2) {
      isRestoringScrollRef.current = true;
      el.scrollLeft = scrollX;
      el.scrollTop = scrollY;
      const frame = requestAnimationFrame(() => {
        isRestoringScrollRef.current = false;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [scrollX, scrollY]);

  const visibleWidgets = snapshot.widgetOrder
    .map((id) => snapshot.widgets[id])
    .filter((w) => {
      if (!w) return false;
      if (snapshot.filters.categoryFilter !== 'all' && w.type !== snapshot.filters.categoryFilter) {
        return false;
      }
      if (snapshot.filters.searchQuery.trim()) {
        const q = snapshot.filters.searchQuery.toLowerCase();
        return (
          w.title.toLowerCase().includes(q) ||
          w.subtitle.toLowerCase().includes(q) ||
          w.type.toLowerCase().includes(q)
        );
      }
      return true;
    });

  const handleStartDrag = (widgetId: string, startX: number, startY: number, e: React.PointerEvent) => {
    if (isViewer) return;
    e.preventDefault();
    const initialClientX = e.clientX;
    const initialClientY = e.clientY;

    const onMove = (moveEvt: PointerEvent) => {
      const dx = (moveEvt.clientX - initialClientX) / zoom;
      const dy = (moveEvt.clientY - initialClientY) / zoom;
      moveWidget(widgetId, startX + dx, startY + dy);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
      {/* Canvas Sub-Toolbar (Breadcrumbs + Zoom + Scroll Telemetry) */}
      <div className="h-10 shrink-0 border-b border-zinc-800/80 bg-zinc-950/80 px-4 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-zinc-400 truncate">
          {snapshot.navigation.breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={`${crumb}-${idx}`}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />}
              <span className={idx === snapshot.navigation.breadcrumbs.length - 1 ? 'text-zinc-200 font-medium' : ''}>
                {crumb}
              </span>
            </React.Fragment>
          ))}
          {isViewer && (
            <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-300">
              <Lock className="w-3 h-3" /> Viewer Mode (Read-Only)
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setActiveTab('wizard')}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 text-[11px] font-medium transition cursor-pointer"
          >
            + Configure via Wizard (Step {snapshot.workflow.step}/4)
          </button>

          <span className="text-[11px] font-mono text-zinc-500 hidden md:inline">
            scroll({scrollX}, {scrollY})
          </span>

          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-1 py-0.5">
            <button
              onClick={() => setZoom(zoom - 0.1)}
              className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              title="Zoom Out"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-1.5 text-[11px] font-mono text-zinc-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(zoom + 0.1)}
              className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
              title="Zoom In"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable, Zoomable Interactive Grid Canvas */}
      <div
        id="studio-canvas-scroller"
        ref={scrollerRef}
        onScroll={(e) => {
          if (isRestoringScrollRef.current) return;
          setScroll(e.currentTarget.scrollLeft, e.currentTarget.scrollTop);
        }}
        onPointerDown={() => selectWidget(null)}
        className="flex-1 overflow-auto studio-grid-bg relative"
      >
        <div
          style={{
            width: 1800 * zoom,
            height: 1200 * zoom,
          }}
          className="relative"
        >
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: 1800,
              height: 1200,
            }}
            className="relative"
          >
            {visibleWidgets.map((widget) => (
              <WidgetCard
                key={widget.id}
                widget={widget}
                isSelected={snapshot.selection.selectedWidgetId === widget.id}
                isViewer={isViewer}
                thresholdFilter={snapshot.filters.threshold}
                onSelect={() => selectWidget(widget.id)}
                onStartDrag={(e) => handleStartDrag(widget.id, widget.x, widget.y, e)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
