import {useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Heart,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type {ModApp, StoreSettings} from '../../shared/types.ts';
import {
  formatDownloadCount,
  formatShortDate,
  safeExternalHref,
} from '../lib/format.ts';
import {AppCard} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

interface AppDetailViewProps {
  app: ModApp;
  allApps: ModApp[];
  settings: StoreSettings;
  favorites: string[];
  isFavorite: boolean;
  onBack: () => void;
  onOpenApp: (app: ModApp) => void;
  onDownload: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
}

export function AppDetailView({
  app,
  allApps,
  settings,
  favorites,
  isFavorite,
  onBack,
  onOpenApp,
  onDownload,
  onToggleFavorite,
}: AppDetailViewProps) {
  const [copiedHash, setCopiedHash] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const telegramHref = safeExternalHref(settings.telegramUrl);
  const related = allApps
    .filter((a) => a.id !== app.id && a.category === app.category)
    .concat(allApps.filter((a) => a.id !== app.id && a.category !== app.category))
    .slice(0, 3);

  const handleDownloadClick = () => {
    setDownloading(true);
    onDownload(app);
    window.setTimeout(() => setDownloading(false), 1800);
  };

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(app.sha256);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // clipboard API unavailable in restricted context
    }
  };

  return (
    <div className="space-y-10 animate-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to store
      </button>

      {/* Main Header Block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <AppIcon
              src={app.iconUrl}
              name={app.name}
              size="xl"
              scale={app.iconScale}
              accentHue={app.accentHue}
            />
            <div className="space-y-2 min-w-0">
              <div className="text-xs font-medium text-violet-300">
                {app.category}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {app.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-zinc-400">
                <span>{app.developer}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-zinc-300">
                  v{app.version}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {app.fileSizeLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{app.minAndroid}</span>
              </div>
            </div>
          </div>

          {/* Screenshots or Authentic Preview Cards */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Preview</h2>
            {app.screenshots && app.screenshots.length > 0 ? (
              <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                {app.screenshots.map((shot, idx) => (
                  <img
                    key={`${shot}-${idx}`}
                    src={shot}
                    alt={`${app.name} screenshot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-64 w-auto rounded-2xl border border-white/[0.08] object-cover shrink-0 bg-[#13131C]"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Overview
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                      {formatDownloadCount(app.downloads)}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Direct community downloads
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Package
                  </div>
                  <div>
                    <div className="font-mono text-sm text-violet-200 break-all">
                      {app.packageName}
                    </div>
                    <div className="mt-2 text-xs text-zinc-400">
                      {app.minAndroid} · Verified ZIP/APK container
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#13131C] border border-white/[0.07] p-5 flex flex-col justify-between min-h-[168px]">
                  <div className="text-[11px] font-medium text-zinc-500">
                    Latest build
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-white">
                      v{app.version}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Updated {formatShortDate(app.updatedAt)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Description */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">About this release</h2>
            <p className="text-[15px] leading-relaxed text-zinc-300 max-w-3xl">
              {app.description}
            </p>
          </section>

          {/* MOD Features */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Included MOD features</h2>
            <ul className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {app.modFeatures.map((feature, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 py-3.5 text-sm text-zinc-200"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Version & Update History */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Version history</h2>
            <div className="space-y-4">
              {app.versionHistory.map((entry, idx) => (
                <div
                  key={`${entry.version}-${idx}`}
                  className="rounded-2xl bg-[#13131C] border border-white/[0.06] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      Version {entry.version}
                      {idx === 0 ? ' · Current' : ''}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400">
                      {formatShortDate(entry.date)} · {entry.fileSizeLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {entry.changelog}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sticky Download Module */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="rounded-2xl bg-[#13131C] border border-white/[0.08] p-6 space-y-5">
            <button
              type="button"
              onClick={handleDownloadClick}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all cursor-pointer"
            >
              {downloading ? (
                <>
                  <Check className="h-4 w-4" />
                  Download started
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download APK ({app.fileSizeLabel})
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onToggleFavorite(app.id)}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  isFavorite
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-200'
                    : 'border-white/[0.1] text-zinc-200 hover:bg-white/[0.05]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                {isFavorite ? 'Saved' : 'Favorite'}
              </button>
              {telegramHref && (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/[0.1] text-xs font-medium text-zinc-200 hover:border-violet-500/40 hover:bg-violet-500/10 transition-colors"
                >
                  <Send className="h-3.5 w-3.5 text-violet-300" />
                  Telegram
                </a>
              )}
            </div>

            <dl className="divide-y divide-white/[0.06] text-xs pt-1">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-zinc-400">Version</dt>
                <dd className="font-mono tabular-nums text-white">{app.version}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-zinc-400">File size</dt>
                <dd className="font-mono tabular-nums text-white">{app.fileSizeLabel}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-zinc-400">Last updated</dt>
                <dd className="font-mono tabular-nums text-white">
                  {formatShortDate(app.updatedAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-zinc-400">Downloads</dt>
                <dd className="font-mono tabular-nums text-white">
                  {formatDownloadCount(app.downloads)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-zinc-400">Compatibility</dt>
                <dd className="text-white">{app.minAndroid}</dd>
              </div>
              {app.sha256 && (
                <div className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-400">SHA-256 checksum</dt>
                    <button
                      type="button"
                      onClick={handleCopyHash}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200 cursor-pointer"
                    >
                      {copiedHash ? (
                        <>
                          <Check className="h-3 w-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <dd className="font-mono text-[10px] leading-relaxed text-zinc-500 break-all">
                    {app.sha256}
                  </dd>
                </div>
              )}
            </dl>

            <div className="rounded-xl bg-[#0D0D14] p-3.5 text-xs leading-relaxed text-zinc-400 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-violet-400 mt-0.5" />
              <span>{app.legalNote}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Related Apps */}
      {related.length > 0 && (
        <section className="space-y-5 pt-6 border-t border-white/[0.06]">
          <h2 className="text-xl font-semibold text-white">More apps to explore</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((item) => (
              <AppCard
                key={item.id}
                app={item}
                isFavorite={favorites.includes(item.id)}
                onOpen={onOpenApp}
                onDownload={onDownload}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
