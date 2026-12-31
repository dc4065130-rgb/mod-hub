import {useState} from 'react';
import {Download, Heart, Trash2} from 'lucide-react';
import type {LocalDownloadEntry, ModApp} from '../../shared/types.ts';
import {formatRelativeDate} from '../lib/format.ts';
import {AppCard} from './AppCard.tsx';
import {AppIcon} from './AppIcon.tsx';

interface LibraryViewProps {
  apps: ModApp[];
  favorites: string[];
  history: LocalDownloadEntry[];
  onOpenApp: (app: ModApp) => void;
  onDownloadApp: (app: ModApp) => void;
  onToggleFavorite: (appId: string) => void;
  onClearHistory: () => void;
  onBrowseAll: () => void;
}

export function LibraryView({
  apps,
  favorites,
  history,
  onOpenApp,
  onDownloadApp,
  onToggleFavorite,
  onClearHistory,
  onBrowseAll,
}: LibraryViewProps) {
  const [tab, setTab] = useState<'favorites' | 'history'>('favorites');
  const favApps = apps.filter((a) => favorites.includes(a.id));

  return (
    <div className="space-y-8 animate-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Your library
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Saved favorites and recent APK downloads stored right in your browser — no account needed.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#13131C] p-1 border border-white/[0.06] self-start">
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'favorites'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Favorites ({favApps.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'history'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            Download history ({history.length})
          </button>
        </div>
      </div>

      {tab === 'favorites' ? (
        favApps.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {favApps.map((app) => (
              <AppCard
                key={app.id}
                app={app}
                isFavorite
                onOpen={onOpenApp}
                onDownload={onDownloadApp}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-12 text-center">
            <Heart className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-3 text-base font-medium text-white">
              No favorite apps saved yet
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Tap the heart icon on any app to bookmark it for quick downloads.
            </p>
            <button
              type="button"
              onClick={onBrowseAll}
              className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
            >
              Browse MOD APKs
            </button>
          </div>
        )
      ) : history.length > 0 ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear history
            </button>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] divide-y divide-white/[0.06]">
            {history.map((item) => {
              const live = apps.find((a) => a.id === item.appId);
              return (
                <div
                  key={`${item.appId}-${item.downloadedAt}`}
                  className="flex items-center gap-4 p-4"
                >
                  <AppIcon
                    src={item.iconUrl}
                    name={item.name}
                    size="sm"
                    scale={item.iconScale}
                  />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={!live}
                      onClick={() => live && onOpenApp(live)}
                      className="truncate text-sm font-semibold text-white hover:text-violet-200 disabled:text-zinc-400 cursor-pointer disabled:cursor-default text-left block"
                    >
                      {item.name}
                    </button>
                    <div className="mt-0.5 text-xs font-mono tabular-nums text-zinc-500">
                      v{item.version} · {item.fileSizeLabel} · {formatRelativeDate(item.downloadedAt)}
                    </div>
                  </div>
                  {live && (
                    <button
                      type="button"
                      onClick={() => onDownloadApp(live)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-violet-500/40 hover:bg-violet-500/10 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download again
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.07] bg-[#13131C] p-12 text-center">
          <Download className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-3 text-base font-medium text-white">
            Your download history is empty
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Downloaded APK packages will appear here for easy re-downloading.
          </p>
          <button
            type="button"
            onClick={onBrowseAll}
            className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 cursor-pointer"
          >
            Explore catalog
          </button>
        </div>
      )}
    </div>
  );
}
