import {Download, Heart, Share2} from 'lucide-react';
import type {ModApp} from '../../shared/types.ts';
import {formatDownloadCount, formatRelativeDate, getAppStatusBadge} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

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
      className="group relative flex flex-col justify-between rounded-2xl bg-[#13131C] p-5 border border-white/[0.06] hover:border-violet-500/35 hover:bg-[#171723] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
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
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="truncate font-semibold text-[15px] text-[#F4F3F8] group-hover:text-violet-200 transition-colors">
                {app.name}
              </h3>
              {statusBadge && (
                <span
                  className={`shrink-0 text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded ${
                    statusBadge === 'NEW'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-violet-500/20 text-violet-200'
                  }`}
                >
                  {statusBadge}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-400">
              {app.category}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-500">
              <span>v{app.version}</span>
              <span aria-hidden="true">·</span>
              <span>{app.fileSizeLabel}</span>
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
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-violet-300 hover:bg-violet-500/10 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label={isFavorite ? `Remove ${app.name} from favorites` : `Save ${app.name} to favorites`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(app.id);
              }}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                isFavorite
                  ? 'text-violet-400 hover:bg-violet-500/15'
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
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-mono tabular-nums">
          <span>{formatDownloadCount(app.downloads)} dl</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeDate(app.updatedAt)}</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload(app);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/90 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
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

export function AppCompactRow({index, app, onOpen, onDownload}: AppCompactRowProps) {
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
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="truncate text-[15px] font-semibold text-[#F4F3F8] group-hover:text-violet-200 transition-colors">
            {app.name}
          </div>
          {statusBadge && (
            <span
              className={`shrink-0 text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded ${
                statusBadge === 'NEW'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-violet-500/20 text-violet-200'
              }`}
            >
              {statusBadge}
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate text-xs text-zinc-400">
          {app.modFeatures[0] || app.category}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-500">
          <span>{app.fileSizeLabel}</span>
          <span aria-hidden="true">·</span>
          <span>v{app.version}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDownloadCount(app.downloads)} dl</span>
        </div>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDownload(app);
        }}
        className="inline-flex min-h-[38px] min-w-[66px] items-center justify-center rounded-xl bg-violet-600/20 border border-violet-500/35 px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-600 hover:text-white active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
      >
        GET
      </button>
    </div>
  );
}
