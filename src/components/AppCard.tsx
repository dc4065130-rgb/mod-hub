import {Check, Download, Heart, Share2} from 'lucide-react';
import type {ModApp} from '../../shared/types.ts';
import {
  formatDownloadCount,
  formatRelativeDate,
  getAppStatusBadge,
} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

interface AppGridCardProps {
  app: ModApp;
  isFavorite: boolean;
  justDownloaded?: boolean;
  onOpen: (app: ModApp) => void;
  onDownload: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
}

export function AppGridCard({
  app,
  isFavorite,
  justDownloaded = false,
  onOpen,
  onDownload,
  onToggleFavorite,
}: AppGridCardProps) {
  const statusBadge = getAppStatusBadge(app);
  const hue = app.accentHue || '#FACC15';

  return (
    <article
      onClick={() => onOpen(app)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(app);
        }
      }}
      className="group relative flex flex-col items-center text-center rounded-2xl bg-[#111828] p-4 sm:p-5 border border-white/[0.07] hover:border-amber-400/45 hover:bg-[#151E31] active:scale-[0.985] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {/* Top quiet row: optional fresh release label + favorite action */}
      <div className="flex w-full items-center justify-between min-h-[28px] -mt-1 -mx-1 mb-2">
        <div className="min-w-0">
          {statusBadge && (
            <span
              className={`text-[10px] font-bold tracking-wider uppercase ${
                statusBadge === 'NEW' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {statusBadge}
            </span>
          )}
        </div>
        <button
          type="button"
          aria-label={
            isFavorite
              ? `Remove ${app.name} from favorites`
              : `Save ${app.name} to favorites`
          }
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(app.id);
          }}
          className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
            isFavorite
              ? 'text-amber-400 hover:bg-amber-400/10'
              : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Centered large app icon with subtle ambient color halo */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1 rounded-full blur-xl opacity-25 group-hover:opacity-45 transition-opacity duration-200"
          style={{backgroundColor: hue}}
        />
        <AppIcon
          src={app.iconUrl}
          name={app.name}
          size="2xl"
          scale={app.iconScale}
          accentHue={hue}
          className="relative group-hover:scale-[1.03] transition-transform duration-200"
        />
      </div>

      {/* App Title */}
      <h3 className="mt-4 w-full line-clamp-2 min-h-[2.6rem] font-display text-[15px] font-semibold leading-snug text-[#F5F7FA] group-hover:text-amber-200 transition-colors">
        {app.name}
      </h3>

      {/* Unboxed tabular version & size metadata */}
      <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] font-mono tabular-nums text-amber-300/95">
        <span>v{app.version}</span>
        {app.fileSizeLabel && (
          <>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="text-zinc-300">{app.fileSizeLabel}</span>
          </>
        )}
      </div>

      {/* Unboxed download count */}
      <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-400">
        ↓ {formatDownloadCount(app.downloads)} downloads
      </div>

      {/* Primary Download CTA */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDownload(app);
        }}
        className={`mt-4 inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold tracking-wide active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap ${
          justDownloaded
            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
            : 'bg-amber-400/12 border-amber-400/35 text-amber-300 hover:bg-amber-400 hover:text-[#0A0E17] hover:border-amber-400'
        }`}
      >
        {justDownloaded ? (
          <>
            <Check className="h-3.5 w-3.5" />
            Started
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5" />
            GET APK
          </>
        )}
      </button>
    </article>
  );
}

interface AppCardProps {
  app: ModApp;
  isFavorite: boolean;
  onOpen: (app: ModApp) => void;
  onDownload: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
  onShare?: (app: ModApp) => void;
}

export function AppCard({
  app,
  isFavorite,
  onOpen,
  onDownload,
  onToggleFavorite,
  onShare,
}: AppCardProps) {
  const statusBadge = getAppStatusBadge(app);
  return (
    <article
      onClick={() => onOpen(app)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(app);
        }
      }}
      className="group relative flex flex-col justify-between rounded-2xl bg-[#111828] p-5 border border-white/[0.07] hover:border-amber-400/40 hover:bg-[#151E31] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <div>
        <div className="flex items-start gap-4">
          <AppIcon
            src={app.iconUrl}
            name={app.name}
            size="md"
            scale={app.iconScale}
            accentHue={app.accentHue}
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="truncate font-display font-semibold text-[15px] text-[#F5F7FA] group-hover:text-amber-200 transition-colors">
                {app.name}
              </h3>
              {statusBadge && (
                <span
                  className={`shrink-0 text-[10px] font-bold tracking-wider uppercase ${
                    statusBadge === 'NEW' ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {statusBadge}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-400">
              {app.category}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-amber-300/90">
              <span>v{app.version}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="text-zinc-400">{app.fileSizeLabel}</span>
            </div>
          </div>
          <div className="flex items-center -mt-1 -mr-1.5 shrink-0">
            {onShare && (
              <button
                type="button"
                aria-label={`Share ${app.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onShare(app);
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-amber-300 hover:bg-amber-400/10 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label={
                isFavorite
                  ? `Remove ${app.name} from favorites`
                  : `Save ${app.name} to favorites`
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(app.id);
              }}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                isFavorite
                  ? 'text-amber-400 hover:bg-amber-400/15'
                  : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <p className="mt-4 line-clamp-2 text-[13px] leading-relaxed text-zinc-400">
          {app.modFeatures[0] || app.description}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono tabular-nums">
          <span>↓ {formatDownloadCount(app.downloads)}</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span>{formatRelativeDate(app.updatedAt)}</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload(app);
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#0A0E17] hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          APK
        </button>
      </div>
    </article>
  );
}

interface AppCompactRowProps {
  index: number;
  app: ModApp;
  onOpen: (app: ModApp) => void;
  onDownload: (app: ModApp) => void;
}

export function AppCompactRow({
  index,
  app,
  onOpen,
  onDownload,
}: AppCompactRowProps) {
  const statusBadge = getAppStatusBadge(app);
  return (
    <div
      onClick={() => onOpen(app)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(app);
        }
      }}
      className="group flex items-center gap-3.5 py-3.5 active:bg-white/[0.03] hover:bg-white/[0.02] transition-colors cursor-pointer"
    >
      <span className="sr-only">{index}</span>
      <AppIcon
        src={app.iconUrl}
        name={app.name}
        size="md"
        scale={app.iconScale}
        accentHue={app.accentHue}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <div className="truncate font-display text-[15px] font-semibold text-[#F5F7FA] group-hover:text-amber-200 transition-colors">
            {app.name}
          </div>
          {statusBadge && (
            <span
              className={`shrink-0 text-[10px] font-bold tracking-wider uppercase ${
                statusBadge === 'NEW' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {statusBadge}
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate text-xs text-zinc-400">
          {app.modFeatures[0] || app.category}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-400">
          <span className="text-amber-300/90">v{app.version}</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span>{app.fileSizeLabel}</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span>↓ {formatDownloadCount(app.downloads)}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDownload(app);
        }}
        className="inline-flex min-h-[38px] min-w-[66px] items-center justify-center rounded-xl bg-amber-400/15 border border-amber-400/35 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400 hover:text-[#0A0E17] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
      >
        GET
      </button>
    </div>
  );
}
