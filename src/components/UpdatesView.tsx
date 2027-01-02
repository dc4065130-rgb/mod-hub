import {useState} from 'react';
import {Bell, Check, Download} from 'lucide-react';
import type {ModApp, UpdateNotification} from '../../shared/types.ts';
import {formatRelativeDate, formatShortDate} from '../lib/format.ts';
import {AppIcon} from './AppIcon.tsx';

interface UpdatesViewProps {
  updates: UpdateNotification[];
  apps: ModApp[];
  lastSeenUpdateId: string;
  onMarkAllSeen: () => void;
  onOpenApp: (app: ModApp) => void;
  onDownloadApp: (app: ModApp) => void;
}

export function UpdatesView({
  updates,
  apps,
  lastSeenUpdateId,
  onMarkAllSeen,
  onOpenApp,
  onDownloadApp,
}: UpdatesViewProps) {
  const [filter, setFilter] = useState<'all' | 'new' | 'update'>('all');
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [statusMessage, setStatusMessage] = useState('');

  const filtered = updates.filter((u) => (filter === 'all' ? true : u.type === filter));
  const hasUnread = Boolean(updates[0] && updates[0].id !== lastSeenUpdateId);

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatusMessage('Browser notifications are not supported in this view. In-app alerts remain active.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
      if (result === 'granted') {
        setStatusMessage('Release notifications enabled for new uploads and version updates.');
      } else {
        setStatusMessage('Notification permission was declined. You can always check updates right here.');
      }
    } catch {
      setStatusMessage('Could not enable system notifications in this embedded browser frame.');
    }
  };

  return (
    <div className="space-y-8 animate-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Updates & releases
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Track newly published MOD APKs, version upgrades, and full changelogs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnread && (
            <button
              type="button"
              onClick={onMarkAllSeen}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/[0.1] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              Mark read
            </button>
          )}
          <button
            type="button"
            onClick={handleEnableNotifications}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              notifStatus === 'granted'
                ? 'bg-amber-400/15 text-amber-200 border border-amber-400/35'
                : 'bg-amber-400 text-[#0A0E17] hover:bg-amber-300'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            {notifStatus === 'granted' ? 'Alerts enabled' : 'Enable alerts'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-[#111828] border border-amber-400/30 px-4 py-3 text-xs text-amber-100">
          {statusMessage}
        </div>
      )}

      <div className="flex items-center gap-1 rounded-xl bg-[#111828] p-1 border border-white/[0.07] w-fit">
        {(
          [
            ['all', 'All activity'],
            ['new', 'New uploads'],
            ['update', 'Version updates'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filter === key
                ? 'bg-amber-400 text-[#0A0E17] font-bold'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length > 0 ? (
          filtered.map((item) => {
            const liveApp = apps.find((a) => a.id === item.appId);
            return (
              <article
                key={item.id}
                className="rounded-2xl bg-[#111828] border border-white/[0.07] p-5 flex flex-col sm:flex-row sm:items-center gap-5 hover:border-amber-400/30 transition-colors"
              >
                <AppIcon
                  src={item.appIcon}
                  name={item.appName}
                  size="md"
                  scale={item.iconScale}
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <button
                      type="button"
                      disabled={!liveApp}
                      onClick={() => liveApp && onOpenApp(liveApp)}
                      className="font-display font-semibold text-base text-white hover:text-amber-200 cursor-pointer disabled:cursor-default text-left"
                    >
                      {item.appName}
                    </button>
                    <span className="font-mono text-xs tabular-nums text-amber-300">
                      v{item.version}
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="text-xs text-zinc-400">
                      {item.type === 'new' ? 'New upload' : 'Updated release'}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-300">
                    {item.summary}
                  </p>
                  <div className="text-xs text-zinc-500">
                    {item.category} · {formatShortDate(item.date)} ({formatRelativeDate(item.date)})
                  </div>
                </div>
                {liveApp && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenApp(liveApp)}
                      className="min-h-[38px] rounded-xl border border-white/[0.1] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.05] cursor-pointer whitespace-nowrap"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadApp(liveApp)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#0A0E17] hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      APK
                    </button>
                  </div>
                )}
              </article>
            );
          })
        ) : (
          <div className="rounded-2xl bg-[#111828] border border-white/[0.07] p-12 text-center text-sm text-zinc-400">
            No updates match this filter yet.
          </div>
        )}
      </div>
    </div>
  );
}
