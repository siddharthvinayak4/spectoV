'use client';

import React from 'react';
import { Crosshair, Sparkles, X } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { restoreDomFocusAndScroll } from '../lib/stateCapture';

export function RestorationBanner() {
  const { restorationBanner, dismissRestorationBanner, snapshot } = useStudioStore();

  if (!restorationBanner?.visible) return null;

  return (
    <div
      role="status"
      data-testid="restoration-banner"
      className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600/20 via-cyan-600/15 to-zinc-900 border border-blue-500/40 flex items-center justify-between gap-4 shadow-lg shadow-blue-950/20 shrink-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-blue-500/25 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="text-xs sm:text-sm text-zinc-100 leading-snug">
          <span className="font-semibold text-blue-300 mr-1.5">Session Reconstructed:</span>
          Welcome back! You were editing{' '}
          <span className="font-semibold text-white">{restorationBanner.dashboardName}</span> on{' '}
          <span className="font-semibold text-cyan-300">{restorationBanner.sourceDeviceName}</span>,
          at Workflow Stage{' '}
          <span className="font-semibold text-blue-200">Step {restorationBanner.workflowStep}</span>
          , with{' '}
          <span className="font-semibold text-amber-300">
            {restorationBanner.unsavedCount} unsaved change
            {restorationBanner.unsavedCount === 1 ? '' : 's'}
          </span>
          . Everything has been restored.
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => restoreDomFocusAndScroll(snapshot)}
          className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-xs font-medium text-blue-200 transition cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          Jump to Focus
        </button>
        <button
          onClick={dismissRestorationBanner}
          className="p-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
          aria-label="Dismiss restoration banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
