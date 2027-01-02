import {useEffect, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Share2,
  X,
} from 'lucide-react';
import type {ModApp} from '../../shared/types.ts';
import {
  ensureApkFilename,
  extractGoogleDriveFileId,
  normalizeDirectDownloadUrl,
  safeExternalHref,
} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

interface DownloadSheetProps {
  app: ModApp;
  usedMirror: boolean;
  onRetry: (app: ModApp, useMirror?: boolean) => void;
  onShare: (app: ModApp) => void;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function DownloadSheet({
  app,
  usedMirror,
  onRetry,
  onShare,
  onClose,
  onToast,
}: DownloadSheetProps) {
  const [countdown, setCountdown] = useState(5);
  const [copiedLink, setCopiedLink] = useState(false);

  const mirrorHref = safeExternalHref(app.mirrorDownloadUrl);
  const apkName = ensureApkFilename(app.apkFileName || app.name, app.id);

  useEffect(() => {
    setCountdown(5);
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [app.id, usedMirror]);

  const buildDirectUrlForCopy = (useMirror: boolean): string => {
    const raw =
      useMirror && app.mirrorDownloadUrl
        ? app.mirrorDownloadUrl
        : app.apkDownloadUrl;
    const driveId = extractGoogleDriveFileId(raw);
    if (driveId) {
      return `${window.location.origin}/api/apk-proxy?id=${encodeURIComponent(driveId)}&name=${encodeURIComponent(apkName)}`;
    }
    return (
      normalizeDirectDownloadUrl(raw) ||
      `${window.location.origin}/api/apps/${encodeURIComponent(app.id)}/download`
    );
  };

  const handleCopyDirectLink = async () => {
    const url = buildDirectUrlForCopy(usedMirror);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      onToast('Direct .apk link copied — paste in Chrome if needed');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onToast(url);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4 animate-enter"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111828] border border-amber-400/30 p-5 sm:p-6 pb-7 space-y-5 shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div
          aria-hidden="true"
          className="sm:hidden mx-auto -mt-1 mb-1 h-1.5 w-10 rounded-full bg-white/[0.18]"
        />

        {/* Top header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppIcon
              src={app.iconUrl}
              name={app.name}
              size="lg"
              scale={app.iconScale}
              accentHue={app.accentHue}
              className="ring-amber-400/30"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Download started</span>
              </div>
              <h2
                id="download-sheet-title"
                className="mt-0.5 truncate font-display text-lg font-bold text-white"
              >
                {app.name}
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-mono tabular-nums text-zinc-400">
                <span className="text-amber-300">v{app.version}</span>
                <span aria-hidden="true">·</span>
                <span>{app.fileSizeLabel}</span>
                <span aria-hidden="true">·</span>
                <span>.apk</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close download sheet"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Calm clear instructions */}
        <div className="rounded-2xl bg-[#0A0E17] border border-white/[0.07] p-4 space-y-2.5 text-xs leading-relaxed text-zinc-300">
          <p className="font-medium text-white">
            Check your notification bar — your <span className="font-mono text-amber-300">.apk</span> file is downloading.
          </p>
          <ol className="space-y-1.5 text-zinc-400">
            <li>
              <span className="font-semibold text-amber-300">1.</span> Wait for it to finish (don&apos;t tap again).
            </li>
            <li>
              <span className="font-semibold text-amber-300">2.</span> Tap the finished file &amp; allow <span className="text-zinc-200">Install unknown apps</span> once.
            </li>
            <li>
              <span className="font-semibold text-amber-300">3.</span> If an older file saved as <span className="font-mono text-zinc-200">.bin</span>, rename it to <span className="font-mono text-zinc-200">.apk</span> in File Manager.
            </li>
          </ol>
        </div>

        {/* Primary quick recovery actions */}
        <div className="space-y-2.5">
          {mirrorHref && !usedMirror && (
            <button
              type="button"
              onClick={() => onRetry(app, true)}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-[#0A0E17] hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ExternalLink className="h-4 w-4" />
              Slow? Try Backup Download Link
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={countdown > 0}
              onClick={() => onRetry(app, usedMirror)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0A0E17] border border-amber-400/35 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-400/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {countdown > 0 ? `Retry in ${countdown}s` : 'Download again'}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyDirectLink()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0A0E17] border border-white/[0.12] px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Link copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy for Chrome
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => onShare(app)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.05] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share app
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.14] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
