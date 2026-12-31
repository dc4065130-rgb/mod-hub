import type {LocalDownloadEntry, ModApp} from '../../shared/types.ts';

const FAVORITES_KEY = 'modhub_favorites_v1';
const HISTORY_KEY = 'modhub_download_history_v1';
const SEEN_UPDATES_KEY = 'modhub_seen_updates_v1';
const TELEGRAM_POPUP_KEY = 'modhub_tg_popup_dismissed_v1';
const TELEGRAM_POPUP_KEY = 'modhub_tg_popup_dismissed_v1';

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
