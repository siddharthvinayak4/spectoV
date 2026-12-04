'use client';

import React from 'react';
import {
  BarChart3,
  Calculator,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  LayoutGrid,
  Lock,
  Save,
  Shield,
  Sliders,
  Sparkles,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import type { ActiveTab, UserRole, WidgetType } from '../../../shared/types';
import { useStudioStore } from '../store/useStudioStore';

export function Sidebar() {
  const {
    snapshot,
    toggleSidebar,
    setDashboardName,
    setActiveTab,
    addWidget,
    setRole,
    setFocusField,
    setPendingCheckpointNote,
    saveCheckpoint,
  } = useStudioStore();

  const { sidebarOpen } = snapshot.uiPosition;
  const role = snapshot.permissions.role;
  const isViewer = role === 'Viewer';

  if (!sidebarOpen) {
    return (
      <aside className="w-12 shrink-0 border-r border-zinc-800/90 bg-zinc-950 flex flex-col items-center py-3 gap-3">
        <button
          onClick={toggleSidebar}
          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition cursor-pointer"
          title="Expand Sidebar"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTab('canvas')}
          className={`p-2 rounded-lg transition cursor-pointer ${
            snapshot.navigation.activeTab === 'canvas'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Canvas"
        >
          <LayoutGrid className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTab('wizard')}
          className={`p-2 rounded-lg transition cursor-pointer ${
            snapshot.navigation.activeTab === 'wizard'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Workflow Wizard"
        >
          <Workflow className="w-4 h-4" />
        </button>
        <button
          onClick={() => setActiveTab('scratchpad')}
          className={`p-2 rounded-lg transition cursor-pointer ${
            snapshot.navigation.activeTab === 'scratchpad'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
          title="Scratchpad & Filters"
        >
          <Sliders className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'canvas', label: 'Dashboard Canvas', icon: <LayoutGrid className="w-4 h-4" /> },
    {
      id: 'wizard',
      label: 'Workflow Wizard',
      icon: <Workflow className="w-4 h-4" />,
      badge: `Step ${snapshot.workflow.step}`,
    },
    { id: 'scratchpad', label: 'Scratchpad & Filters', icon: <Sliders className="w-4 h-4" /> },
    { id: 'activity', label: 'Sync Event Log', icon: <History className="w-4 h-4" /> },
  ];

  const widgetButtons: { type: WidgetType; label: string; icon: React.ReactNode }[] = [
    { type: 'kpi', label: 'KPI Card', icon: <TrendingUp className="w-3.5 h-3.5 text-blue-400" /> },
    {
      type: 'bar_chart',
      label: 'Bar Chart',
      icon: <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />,
    },
    {
      type: 'formula',
      label: 'Formula Calc',
      icon: <Calculator className="w-3.5 h-3.5 text-violet-400" />,
    },
    { type: 'notes', label: 'Notes', icon: <FileText className="w-3.5 h-3.5 text-emerald-400" /> },
  ];

  const roles: UserRole[] = ['Admin', 'Editor', 'Viewer'];

  return (
    <aside className="w-68 shrink-0 border-r border-zinc-800/90 bg-zinc-950 flex flex-col overflow-y-auto">
      {/* Header + Collapse */}
      <div className="p-3.5 border-b border-zinc-800/80 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <label className="block text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mb-1">
            Dashboard Title
          </label>
          <input
            type="text"
            data-field-id="dashboard:name"
            value={snapshot.dashboardName}
            disabled={isViewer}
            onChange={(e) => {
              setDashboardName(e.target.value);
              setFocusField('dashboard:name', e.target.selectionStart);
            }}
            onFocus={(e) => setFocusField('dashboard:name', e.target.selectionStart)}
            onKeyUp={(e) => setFocusField('dashboard:name', e.currentTarget.selectionStart)}
            onClick={(e) => setFocusField('dashboard:name', e.currentTarget.selectionStart)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-blue-500 focus:outline-none text-xs font-medium text-zinc-100 disabled:opacity-60"
          />
        </div>
        <button
          onClick={toggleSidebar}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 transition cursor-pointer mt-4"
          title="Collapse Sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="p-3 border-b border-zinc-800/80 space-y-1">
        <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold px-2 mb-1.5">
          Navigation
        </div>
        {navItems.map((item) => {
          const active = snapshot.navigation.activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                {item.icon}
                {item.label}
              </span>
              {item.badge && (
                <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-mono">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Add Widgets */}
      <div className="p-3 border-b border-zinc-800/80">
        <div className="flex items-center justify-between px-1 mb-2">
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
            Add Widget
          </span>
          {isViewer && (
            <span className="flex items-center gap-1 text-[10px] text-amber-400">
              <Lock className="w-3 h-3" /> Read-only
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {widgetButtons.map((btn) => (
            <button
              key={btn.type}
              disabled={isViewer}
              onClick={() => addWidget(btn.type)}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Simulated Role Permissions */}
      <div className="p-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-1.5 px-1 mb-2">
          <Shield className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
            Simulated Role
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
          {roles.map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
                role === r
                  ? r === 'Viewer'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-blue-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-zinc-500 mt-1.5 px-1">
          {role === 'Viewer'
            ? 'Viewer role locks widget dragging, editing, and checkpoints—persists on resume.'
            : `${role} role can mutate canvas, wizard, and formulas.`}
        </p>
      </div>

      {/* Unsaved Work & Save Checkpoint */}
      <div className="p-3 mt-auto space-y-2.5">
        <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Unsaved Changes
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold ${
                snapshot.unsavedChangeCount > 0
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {snapshot.unsavedChangeCount}
            </span>
          </div>

          <input
            type="text"
            data-field-id="checkpoint:note"
            placeholder="Optional checkpoint note..."
            disabled={isViewer}
            value={snapshot.partialActions.pendingCheckpointNote}
            onChange={(e) => {
              setPendingCheckpointNote(e.target.value);
              setFocusField('checkpoint:note', e.target.selectionStart);
            }}
            onFocus={(e) => setFocusField('checkpoint:note', e.target.selectionStart)}
            className="w-full px-2 py-1.5 rounded-md bg-zinc-950 border border-zinc-800 focus:border-blue-500 focus:outline-none text-[11px] text-zinc-200 disabled:opacity-50"
          />

          <button
            disabled={isViewer}
            onClick={saveCheckpoint}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-medium transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5" />
            Save Checkpoint
          </button>
        </div>
      </div>
    </aside>
  );
}
