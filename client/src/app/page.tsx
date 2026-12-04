'use client';

import React, { useEffect } from 'react';
import { initStateSyncEngine } from '../lib/socketClient';
import { useStudioStore } from '../store/useStudioStore';
import { DemoControlBar } from '../components/DemoControlBar';
import { RestorationBanner } from '../components/RestorationBanner';
import { Sidebar } from '../components/Sidebar';
import { DashboardCanvas } from '../components/DashboardCanvas';
import { InspectorPanel } from '../components/InspectorPanel';
import { WorkflowWizard } from '../components/WorkflowWizard';
import { ActivityLogView, ScratchpadAndFilters } from '../components/ScratchpadAndFilters';
import { LiveStateDrawer } from '../components/LiveStateDrawer';
import { ConflictModal } from '../components/ConflictModal';
import { HandoffModal } from '../components/HandoffModal';

export default function StudioPage() {
  const { snapshot, toastMessage } = useStudioStore();
  const activeTab = snapshot.navigation.activeTab;

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void initStateSyncEngine().then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden">
      <DemoControlBar />
      <RestorationBanner />

      <div className="flex-1 flex min-h-0 overflow-hidden mt-1">
        <Sidebar />

        {activeTab === 'canvas' && <DashboardCanvas />}
        {activeTab === 'wizard' && <WorkflowWizard />}
        {activeTab === 'scratchpad' && <ScratchpadAndFilters />}
        {activeTab === 'activity' && <ActivityLogView />}

        <InspectorPanel />
      </div>

      {/* Overlays & Modals */}
      <LiveStateDrawer />
      <ConflictModal />
      <HandoffModal />

      {toastMessage && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-zinc-900 border border-blue-500/40 text-xs font-medium text-blue-200 shadow-xl z-50">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
