import type {BootstrapPayload, LocalDownloadEntry, ModApp} from '../../shared/types.ts';

const FAVORITES_KEY = 'modhub_favorites_v1';
const HISTORY_KEY = 'modhub_download_history_v1';
const SEEN_UPDATES_KEY = 'modhub_seen_updates_v1';
const TELEGRAM_POPUP_KEY = 'modhub_tg_popup_dismissed_v1';
const CATALOG_CACHE_KEY = 'modhub_catalog_cache_v1';

export function readFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeFavorites(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export function readDownloadHistory(): LocalDownloadEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendDownloadHistory(app: ModApp): LocalDownloadEntry[] {
  const current = readDownloadHistory();
  const next: LocalDownloadEntry[] = [
    {
      appId: app.id,
      name: app.name,
      version: app.version,
      fileSizeLabel: app.fileSizeLabel,
      iconUrl: app.iconUrl,
      iconScale: app.iconScale,
      downloadedAt: new Date().toISOString(),
    },
    ...current.filter((entry) => entry.appId !== app.id),
  ].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearDownloadHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function readLastSeenUpdateId(): string {
  try {
    return localStorage.getItem(SEEN_UPDATES_KEY) || '';
  } catch {
    return '';
  }
}

export function writeLastSeenUpdateId(id: string): void {
  try {
    localStorage.setItem(SEEN_UPDATES_KEY, id);
  } catch {
    // ignore
  }
}

export function readTelegramPopupDismissed(): boolean {
  try {
    return localStorage.getItem(TELEGRAM_POPUP_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeTelegramPopupDismissed(): void {
  try {
    localStorage.setItem(TELEGRAM_POPUP_KEY, '1');
  } catch {
    // ignore
  }
}

export function readCachedCatalog(): BootstrapPayload | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BootstrapPayload;
    if (!parsed || !Array.isArray(parsed.apps) || !parsed.settings) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedCatalog(payload: BootstrapPayload): void {
  try {
    // Keep cache compact by omitting large base64 screenshot arrays
    const compact: BootstrapPayload = {
      ...payload,
      apps: payload.apps.slice(0, 60).map((app) => ({
        ...app,
        screenshots: [],
        iconUrl: app.iconUrl.startsWith('data:') && app.iconUrl.length > 40000
          ? ''
          : app.iconUrl,
      })),
      updates: payload.updates.slice(0, 30).map((upd) => ({
        ...upd,
        appIcon: upd.appIcon.startsWith('data:') && upd.appIcon.length > 40000
          ? ''
          : upd.appIcon,
      })),
    };
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota errors
  }
}

const WATCHLIST_KEY = 'cinepulse_watchlist_v1';

export function readMovieWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeMovieWatchlist(ids: string[]): void {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}


