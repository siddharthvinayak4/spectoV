'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  Braces,
  CheckCircle2,
  Laptop,
  QrCode,
  RefreshCw,
  RotateCcw,
  Tablet,
  Trash2,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  resetDemoWorkspace,
  triggerSimulatedCrash,
} from '../lib/socketClient';

export function DemoControlBar() {
  const {
    snapshot,
    deviceId,
    deviceName,
    syncStatus,
    simulatedOffline,
    isOnline,
    queuedMutationsCount,
    activePeers,
    toggleSimulatedOffline,
    toggleStateDrawer,
    setActiveModal,
  } = useStudioStore();

  const effectiveOffline = simulatedOffline || !isOnline;

  return (
    <header className="h-14 shrink-0 border-b border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md px-3 lg:px-4 flex items-center justify-between gap-2 z-40 overflow-x-auto">
      {/* Left: Brand + Session Status */}
      <div className="flex items-center gap-2 lg:gap-3 min-w-0 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
            <Zap className="w-4 h-4" />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-sm font-semibold text-zinc-100 tracking-tight">StateSync Studio</div>
            <div className="text-[11px] text-zinc-400">
              WS: <span className="text-blue-400 font-mono">{snapshot.workspaceId}</span>
            </div>
          </div>
        </div>

        <div className="h-6 w-px bg-zinc-800 hidden md:block" />

        {/* Active Device Badge */}
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 shrink-0"
          title={`Device ID: ${deviceId}`}
        >
          {deviceName.toLowerCase().includes('tablet') ? (
            <Tablet className="w-3.5 h-3.5 text-cyan-400" />
          ) : (
            <Laptop className="w-3.5 h-3.5 text-blue-400" />
          )}
          <span className="font-medium">{deviceName}</span>
          <span className="text-[10px] font-mono text-zinc-500 hidden lg:inline">
            #{snapshot.lamportClock}
          </span>
        </div>

        {/* Sync Status Pill */}
        {syncStatus === 'conflict' ? (
          <button
            onClick={() => setActiveModal('conflict')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-xs font-medium text-rose-300 hover:bg-rose-500/25 transition shrink-0"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Conflict Detected
          </button>
        ) : effectiveOffline ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-300 shrink-0">
            <WifiOff className="w-3.5 h-3.5" />
            <span>Offline</span>
            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-[10px] font-mono">
              {queuedMutationsCount} queued
            </span>
          </div>
        ) : syncStatus === 'syncing' || syncStatus === 'connecting' ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-500/40 text-xs font-medium text-blue-300 shrink-0">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>{syncStatus === 'connecting' ? 'Connecting...' : 'Syncing...'}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-medium text-emerald-300 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Synced</span>
            <span className="text-[10px] font-mono text-emerald-400/80 hidden md:inline">
              seq {snapshot.serverSeq}
            </span>
          </div>
        )}

        {/* Peer Count */}
        <div className="hidden xl:flex items-center gap-1.5 text-xs text-zinc-400 px-2">
          <Activity className="w-3.5 h-3.5 text-zinc-500" />
          <span>{activePeers.length} online</span>
        </div>
      </div>

      {/* Right: Hackathon Demo Control Bar */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => void triggerSimulatedCrash()}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium transition cursor-pointer"
          title="Flush to IndexedDB and hard-reload browser to simulate crash recovery"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Simulate Crash (Hard Reload)</span>
          <span className="xl:hidden">Crash</span>
        </button>

        <button
          onClick={toggleSimulatedOffline}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
            simulatedOffline
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-200 hover:bg-amber-500/30'
              : 'bg-zinc-900 border-zinc-700/80 text-zinc-200 hover:bg-zinc-800'
          }`}
          title="Toggle simulated offline mode to queue mutations in IndexedDB"
        >
          {simulatedOffline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span className="hidden lg:inline">
            {simulatedOffline ? 'Go Back Online' : 'Toggle Offline Mode'}
          </span>
          <span className="lg:hidden">{simulatedOffline ? 'Online' : 'Offline'}</span>
        </button>

        <button
          onClick={() => setActiveModal('handoff')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium shadow-sm shadow-blue-950/50 transition cursor-pointer"
          title="Show QR code or open the same workspace as Tablet-B"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Spawn Tablet B</span>
        </button>

        <button
          onClick={toggleStateDrawer}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
            snapshot.uiPosition.stateDrawerOpen
              ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
              : 'bg-zinc-900 border-zinc-700/80 text-zinc-200 hover:bg-zinc-800'
          }`}
          title="Inspect the live StateSnapshot JSON tree"
        >
          <Braces className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Inspect Live State JSON</span>
          <span className="xl:hidden">JSON</span>
        </button>

        <button
          onClick={() => void resetDemoWorkspace()}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
          title="Clear IndexedDB, reset server workspace to default dashboard, and reload"
        >
          <Trash2 className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden lg:inline">Reset Demo</span>
        </button>
      </div>
    </header>
  );
}
