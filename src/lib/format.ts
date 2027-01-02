export function formatDownloadCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`;
  return String(count);
}

export function formatRelativeDate(iso: string): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function safeExternalHref(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractGoogleDriveFileId(raw: string | undefined): string | null {
  const safe = safeExternalHref(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (
      parsed.hostname === 'drive.google.com' ||
      parsed.hostname === 'drive.usercontent.google.com'
    ) {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
      const id = fileMatch?.[1] || parsed.searchParams.get('id');
      if (id && /^[a-zA-Z0-9_-]{10,80}$/.test(id)) {
        return id;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeDirectDownloadUrl(raw: string | undefined): string | null {
  const safe = safeExternalHref(raw);
  if (!safe) return null;
  const id = extractGoogleDriveFileId(safe);
  if (id) {
    return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
  }
  return safe;
}

export function ensureApkFilename(raw: string | undefined, fallbackId = 'app'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = cleaned.replace(/\.[a-z0-9]+$/i, '') || `ModFlix_${fallbackId}`;
  return `${base.slice(0, 80)}.apk`;
}

export function triggerApkDownload(
  appId: string,
  suggestedName?: string,
  externalUrl?: string,
): void {
  const apkName = ensureApkFilename(suggestedName, appId);
  const driveId = extractGoogleDriveFileId(externalUrl);
  const safeUrl = normalizeDirectDownloadUrl(externalUrl);
  const link = document.createElement('a');
  if (driveId) {
    // Same-origin streaming endpoint forces .apk MIME & filename so Android
    // Download Manager never saves the package as an uninstallable .bin file.
    link.href = `/api/apk-proxy?id=${encodeURIComponent(driveId)}&name=${encodeURIComponent(apkName)}`;
    link.download = apkName;
    link.rel = 'noopener';
  } else if (safeUrl) {
    link.href = safeUrl;
    link.download = apkName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  } else {
    link.href = `/api/apps/${encodeURIComponent(appId)}/download`;
    link.download = apkName;
    link.rel = 'noopener';
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildAppShareUrl(app: {id: string; slug?: string}): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://mod-hub-x4lu.onrender.com/';
  const key = app.slug || app.id;
  return `${base}?app=${encodeURIComponent(key)}`;
}

export function buildWhatsAppShareUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

export function buildTelegramShareUrl(text: string, url: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/**
 * Returns 'NEW' for apps published within the last 72 hours,
 * 'UPDATED' for apps updated within 72 hours after initial publish,
 * or null otherwise. Zero extra database reads required.
 */
export function getAppStatusBadge(app: {
  createdAt: string;
  updatedAt: string;
  versionHistory?: unknown[];
}): 'NEW' | 'UPDATED' | null {
  const now = Date.now();
  const windowMs = 72 * 60 * 60 * 1000;
  const createdMs = new Date(app.createdAt).getTime();
  const updatedMs = new Date(app.updatedAt).getTime();

  const hasMultipleVersions = (app.versionHistory?.length || 0) > 1;
  const meaningfullyUpdated =
    Number.isFinite(updatedMs) &&
    Number.isFinite(createdMs) &&
    (hasMultipleVersions || updatedMs - createdMs > 5 * 60 * 1000) &&
    now - updatedMs <= windowMs;

  if (meaningfullyUpdated) {
    return 'UPDATED';
  }
  if (Number.isFinite(createdMs) && now - createdMs <= windowMs) {
    return 'NEW';
  }
  return null;
}

