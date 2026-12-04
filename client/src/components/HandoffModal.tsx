'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, Tablet, Wifi, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getServerUrl, spawnTabletBSession } from '../lib/socketClient';
import { useStudioStore } from '../store/useStudioStore';

export function HandoffModal() {
  const { snapshot, setActiveModal } = useStudioStore();
  const [copied, setCopied] = useState(false);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [useLanIp, setUseLanIp] = useState(false);

  const isOpen = snapshot.uiPosition.activeModal === 'handoff';

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalhost) return;

    fetch(`${getServerUrl()}/api/health`)
      .then((res) => res.json())
      .then((data: { lanIps?: string[] }) => {
        if (Array.isArray(data.lanIps) && data.lanIps.length > 0) {
          setLanIp(data.lanIps[0]);
        }
      })
      .catch(() => {
        // Ignore if server offline
      });
  }, [isOpen]);

  const handoffUrl = useMemo(() => {
    if (typeof window === 'undefined' || !isOpen) {
      return '';
    }
    if (useLanIp && lanIp) {
      const port = window.location.port ? `:${window.location.port}` : '';
      return spawnTabletBSession(`${window.location.protocol}//${lanIp}${port}`);
    }
    return spawnTabletBSession();
  }, [isOpen, snapshot.workspaceId, useLanIp, lanIp]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(handoffUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      data-testid="handoff-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">Spawn Tablet B</h2>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            aria-label="Close Tablet B modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center text-center space-y-3.5">
          <div className="p-3 rounded-xl bg-white shadow-inner">
            <QRCodeSVG value={handoffUrl || 'http://localhost:3000/?device=Tablet-B'} size={156} />
          </div>

          <div className="space-y-1">
            <div className="text-xs font-semibold text-white">Scan QR or Open in New Tab</div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Resumes workspace{' '}
              <span className="font-mono text-blue-300">{snapshot.workspaceId}</span> as{' '}
              <span className="font-mono text-cyan-300">Tablet-B</span>.
            </p>
          </div>

          {lanIp && (
            <button
              onClick={() => setUseLanIp((v) => !v)}
              className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                useLanIp
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              {useLanIp ? `Using LAN IP (${lanIp})` : `Switch QR to LAN IP (${lanIp}) for Phone`}
            </button>
          )}

          <div className="w-full flex items-center gap-1.5">
            <input
              type="text"
              readOnly
              data-testid="handoff-url-input"
              value={handoffUrl}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300"
            />
            <button
              onClick={() => void handleCopy()}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 flex items-center gap-1 cursor-pointer"
              title="Copy URL"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            onClick={() => {
              window.open(handoffUrl, '_blank', 'noopener,noreferrer');
              setActiveModal(null);
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition cursor-pointer"
          >
            <Tablet className="w-4 h-4" />
            Open Tablet B in New Tab
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
