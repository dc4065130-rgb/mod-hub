import type {User} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppRequest,
  type BootstrapPayload,
  type BrokenLinkReport,
  type ModApp,
  type MovieCategory,
  type MovieItem,
  type OttPlatform,
  type ReportStatus,
  type RequestStatus,
  type StoreSettings,
  type UpdateNotification,
  type VersionEntry,
} from '../../shared/types.ts';
import {OperationType, db, handleFirestoreError} from './firebase.ts';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'dc8128881660@gmail.com';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'ModFlix',
  telegramUrl: 'https://t.me/modapp60',
  telegramLabel: 'Join ModFlix on Telegram',
  supportEmail: 'community@modhub.example',
  announcementText:
    'All hosted packages are community-verified open-source, homebrew, or developer-authorized builds.',
  legalNotice:
    'ModFlix exclusively distributes legally shareable Android APK files (open-source, homebrew, creative-commons, and developer-authorized modifications). We never host pirated software, cracked paid licenses, or copyrighted material without authorization.',
  showTelegramPopup: true,
  showAnnouncementBanner: false,
  announcementBannerText: '',
  showSponsorBanner: false,
  sponsorBannerTitle: '',
  sponsorBannerSubtitle: '',
  sponsorBannerImageUrl: '',
  sponsorBannerButtonLabel: 'Check Offer',
  sponsorBannerUrl: '',
  showAdBanner: true,
  adBannerKey: 'e58c489ff8b4abe9bb755a682918c420',
  adBannerScriptUrl: 'https://bauval.org/22/e58c489ff8b4abe9bb755a682918c420',
  adBannerSize: '320x50',
};

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as {toDate: () => Date}).toDate === 'function') {
    return (val as {toDate: () => Date}).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}-${rand}`;
}

function sanitizeHttpUrl(raw: string, maxLen: number): string {
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
    return '';
  } catch {
    return '';
  }
}

export function isAllowedIconUrl(raw: string): boolean {
  if (!raw) return true;
  if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(raw)) {
    return raw.length <= 180000;
  }
  return sanitizeHttpUrl(raw, 180000).length > 0;
}

/**
 * Compresses an uploaded image file directly in the browser to a compact
 * WebP/JPEG data URL (< 180 KB) so uploaded icons persist permanently in
 * Firestore even when the host container restarts.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 192,
  maxLength = 160000,
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image compression is unavailable in this browser.');
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.82, 0.68, 0.52, 0.38]) {
      const webp = canvas.toDataURL('image/webp', quality);
      if (webp.startsWith('data:image/webp;base64,') && webp.length <= maxLength) {
        return webp;
      }
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (jpeg.length <= maxLength) {
        return jpeg;
      }
    }
    throw new Error('Selected image is too large. Please pick a smaller image or paste an image URL.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function normalizeAppDoc(id: string, data: Record<string, unknown>): ModApp {
  return {
    id,
    slug: String(data.slug || id),
    name: String(data.name || ''),
    packageName: String(data.packageName || ''),
    developer: String(data.developer || 'Community Release'),
    category: (data.category as AppCategory) || 'New MOD APK',
    version: String(data.version || '1.0.0'),
    minAndroid: String(data.minAndroid || 'Android 8.0+'),
    fileSizeBytes: Number(data.fileSizeBytes || 0),
    fileSizeLabel: String(data.fileSizeLabel || 'APK'),
    description: String(data.description || ''),
    modFeatures: Array.isArray(data.modFeatures)
      ? data.modFeatures.map((s) => String(s))
      : [],
    changelog: String(data.changelog || ''),
    iconUrl: String(data.iconUrl || ''),
    iconScale: typeof data.iconScale === 'number' ? data.iconScale : undefined,
    accentHue: typeof data.accentHue === 'string' ? data.accentHue : '#8B5CF6',
    screenshots: Array.isArray(data.screenshots)
      ? data.screenshots.map((s) => String(s))
      : [],
    apkFileName: String(data.apkFileName || `${id}.apk`),
    apkStoredName: String(data.apkStoredName || ''),
    apkDownloadUrl: String(data.apkDownloadUrl || ''),
    mirrorDownloadUrl: String(data.mirrorDownloadUrl || ''),
    sha256: String(data.sha256 || ''),
    downloads: Number(data.downloads || 0),
    rating: Number(data.rating || 4.8),
    isTrending: Boolean(data.isTrending),
    isFeatured: Boolean(data.isFeatured),
    legalNote: String(data.legalNote || ''),
    releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate : undefined,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
    versionHistory: Array.isArray(data.versionHistory)
      ? (data.versionHistory as VersionEntry[])
      : [],
  };
}

function normalizeUpdateDoc(
  id: string,
  data: Record<string, unknown>,
): UpdateNotification {
  return {
    id,
    appId: String(data.appId || ''),
    appName: String(data.appName || ''),
    appIcon: String(data.appIcon || ''),
    iconScale: typeof data.iconScale === 'number' ? data.iconScale : undefined,
    category: (data.category as AppCategory) || 'New MOD APK',
    version: String(data.version || '1.0.0'),
    type: data.type === 'update' ? 'update' : 'new',
    summary: String(data.summary || ''),
    date: toIsoString(data.createdAt),
  };
}

function normalizeRequestDoc(
  id: string,
  data: Record<string, unknown>,
): AppRequest {
  return {
    id,
    authorId: typeof data.authorId === 'string' ? data.authorId : undefined,
    appName: String(data.appName || ''),
    category: (data.category as AppCategory) || 'New MOD APK',
    requestedVersion: String(data.requestedVersion || 'Latest'),
    details: String(data.details || ''),
    status: (data.status as RequestStatus) || 'pending',
    adminNote: String(data.adminNote || ''),
    upvoteCount: Number(data.upvoteCount || 0),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    // Non-admin lookup failure simply means not an admin
    void adminPath;
    return false;
  }
}

export async function fetchStoreBootstrap(): Promise<BootstrapPayload> {
  // 1. Settings
  let settings: StoreSettings = {...DEFAULT_STORE_SETTINGS};
  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'public'));
    if (settingsSnap.exists()) {
      const d = settingsSnap.data();
      settings = {
        storeName: String(d.storeName || DEFAULT_STORE_SETTINGS.storeName),
        telegramUrl: String(d.telegramUrl || DEFAULT_STORE_SETTINGS.telegramUrl),
        telegramLabel: String(
          d.telegramLabel || DEFAULT_STORE_SETTINGS.telegramLabel,
        ),
        supportEmail: String(
          d.supportEmail || DEFAULT_STORE_SETTINGS.supportEmail,
        ),
        announcementText: String(
          d.announcementText || DEFAULT_STORE_SETTINGS.announcementText,
        ),
        legalNotice: String(d.legalNotice || DEFAULT_STORE_SETTINGS.legalNotice),
        showTelegramPopup:
          typeof d.showTelegramPopup === 'boolean' ? d.showTelegramPopup : true,
        showAnnouncementBanner:
          typeof d.showAnnouncementBanner === 'boolean'
            ? d.showAnnouncementBanner
            : false,
        announcementBannerText: String(d.announcementBannerText || ''),
        showSponsorBanner:
          typeof d.showSponsorBanner === 'boolean' ? d.showSponsorBanner : false,
        sponsorBannerTitle: String(d.sponsorBannerTitle || ''),
        sponsorBannerSubtitle: String(d.sponsorBannerSubtitle || ''),
        sponsorBannerImageUrl: String(d.sponsorBannerImageUrl || ''),
        sponsorBannerButtonLabel: String(
          d.sponsorBannerButtonLabel || 'Check Offer',
        ),
        sponsorBannerUrl: String(d.sponsorBannerUrl || ''),
        showAdBanner:
          typeof d.showAdBanner === 'boolean'
            ? d.showAdBanner
            : DEFAULT_STORE_SETTINGS.showAdBanner,
        adBannerKey: String(
          d.adBannerKey ?? DEFAULT_STORE_SETTINGS.adBannerKey ?? '',
        ),
        adBannerScriptUrl: String(
          d.adBannerScriptUrl ?? DEFAULT_STORE_SETTINGS.adBannerScriptUrl ?? '',
        ),
        adBannerSize:
          d.adBannerSize === '300x250'
            ? '300x250'
            : d.adBannerSize === '320x50'
              ? '320x50'
              : DEFAULT_STORE_SETTINGS.adBannerSize || '320x50',
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/public');
  }

  // 2. Apps
  let apps: ModApp[] = [];
  try {
    const appsQ = query(
      collection(db, 'apps'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(appsQ);
    apps = snap.docs.map((d) => normalizeAppDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }

  // 3. Updates
  let updates: UpdateNotification[] = [];
  try {
    const updQ = query(
      collection(db, 'updates'),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const snap = await getDocs(updQ);
    updates = snap.docs.map((d) => normalizeUpdateDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'updates');
  }

  // 4. Pending request count (public non-PII queue)
  let pendingRequestsCount = 0;
  try {
    const reqQ = query(
      collection(db, 'requests'),
      where('status', '==', 'pending'),
      limit(100),
    );
    const snap = await getDocs(reqQ);
    pendingRequestsCount = snap.size;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }

  const totalDownloads = apps.reduce((sum, a) => sum + (a.downloads || 0), 0);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentUpdatesCount = updates.filter(
    (u) => new Date(u.date).getTime() >= weekAgo,
  ).length;

  return {
    apps,
    updates,
    settings,
    stats: {
      totalApps: apps.length,
      totalDownloads,
      recentUpdatesCount,
      pendingRequestsCount,
    },
    categories: APP_CATEGORIES,
  };
}

export async function fetchPublicRequests(): Promise<AppRequest[]> {
  try {
    const reqQ = query(
      collection(db, 'requests'),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(reqQ);
    return snap.docs.map((d) => normalizeRequestDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }
}

export async function submitAppRequest(
  user: User,
  payload: {
    appName: string;
    category: AppCategory;
    requestedVersion: string;
    details: string;
    contactHandle: string;
  },
): Promise<AppRequest> {
  const id = makeSafeId('req');
  const appName = payload.appName.trim().slice(0, 100);
  const requestedVersion = (payload.requestedVersion.trim() || 'Latest').slice(0, 40);
  const details = payload.details.trim().slice(0, 1000);
  const contactHandle = payload.contactHandle.trim().slice(0, 60);

  if (appName.length < 2) throw new Error('App name must be at least 2 characters.');
  if (details.length < 8) {
    throw new Error('Please include brief details about the requested app.');
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'requests', id), {
    id,
    authorId: user.uid,
    appName,
    category: payload.category,
    requestedVersion,
    details,
    status: 'pending',
    adminNote: '',
    upvoteCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (contactHandle) {
    batch.set(doc(db, 'requests', id, 'private', 'contact'), {
      authorId: user.uid,
      contactHandle,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `requests/${id}`);
  }

  const now = new Date().toISOString();
  return {
    id,
    authorId: user.uid,
    appName,
    category: payload.category,
    requestedVersion,
    details,
    status: 'pending',
    adminNote: '',
    upvoteCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function fetchUserUpvotedRequestIds(
  user: User | null,
  requestIds: string[],
): Promise<string[]> {
  if (!user || !user.emailVerified || requestIds.length === 0) return [];
  const checks = await Promise.all(
    requestIds.slice(0, 50).map(async (id) => {
      try {
        const snap = await getDoc(doc(db, 'requests', id, 'upvotes', user.uid));
        return snap.exists() ? id : null;
      } catch {
        return null;
      }
    }),
  );
  return checks.filter((id): id is string => id !== null);
}

export async function toggleRequestUpvote(
  requestId: string,
  user: User,
  currentlyUpvoted: boolean,
): Promise<void> {
  const path = `requests/${requestId}`;
  const batch = writeBatch(db);
  const voteRef = doc(db, 'requests', requestId, 'upvotes', user.uid);
  const reqRef = doc(db, 'requests', requestId);

  if (currentlyUpvoted) {
    batch.delete(voteRef);
    batch.update(reqRef, {
      upvoteCount: increment(-1),
    });
  } else {
    batch.set(voteRef, {
      userId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reqRef, {
      upvoteCount: increment(1),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordAppDownloadCount(
  appId: string,
  user: User | null,
): Promise<void> {
  if (!user || !user.emailVerified) return;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      downloads: increment(1),
    });
  } catch {
    // Non-fatal: download already started via direct URL
  }
}

export interface SaveAppInput {
  name: string;
  developer: string;
  packageName: string;
  category: AppCategory;
  version: string;
  minAndroid: string;
  fileSizeLabel: string;
  description: string;
  modFeatures: string[];
  changelog: string;
  iconUrl: string;
  screenshots: string[];
  apkDownloadUrl: string;
  mirrorDownloadUrl?: string;
  sha256: string;
  legalNote: string;
  releaseDate?: string;
  isTrending: boolean;
  isFeatured: boolean;
}

export async function adminCreateApp(
  user: User,
  input: SaveAppInput,
  existingApps: ModApp[],
): Promise<void> {
  const name = input.name.trim().slice(0, 80);
  const developer = (input.developer.trim() || 'Community Release').slice(0, 80);
  const packageName = (
    input.packageName.trim() || `org.modhub.${makeSlug(name).replace(/-/g, '')}`
  ).slice(0, 120);
  const version = (input.version.trim() || '1.0.0').slice(0, 32);
  const minAndroid = (input.minAndroid.trim() || 'Android 9.0+').slice(0, 40);
  const fileSizeLabel = (input.fileSizeLabel.trim() || 'APK').slice(0, 32);
  const description = input.description.trim().slice(0, 2500);
  const changelog = (input.changelog.trim() || 'Release published on ModFlix.').slice(
    0,
    800,
  );
  const legalNote = (
    input.legalNote.trim() ||
    'Confirmed open-source, homebrew, or developer-authorized package.'
  ).slice(0, 300);
  const apkDownloadUrl = sanitizeHttpUrl(input.apkDownloadUrl, 1000);
  const mirrorDownloadUrl = sanitizeHttpUrl(input.mirrorDownloadUrl || '', 1000);
  const sha256 = input.sha256.trim().slice(0, 128);
  const modFeatures = input.modFeatures
    .map((f) => f.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 12);
  if (modFeatures.length === 0) modFeatures.push('Community-verified build');

  if (name.length < 2) throw new Error('App name must be at least 2 characters.');
  if (description.length < 10) {
    throw new Error('Description must be at least 10 characters.');
  }
  if (!apkDownloadUrl) {
    throw new Error(
      'Please enter a valid https:// APK download link (e.g., Google Drive, GitHub Releases, or MediaFire).',
    );
  }
  if (!isAllowedIconUrl(input.iconUrl)) {
    throw new Error('Icon must be a valid https:// image URL or compressed image.');
  }

  const id = makeSafeId('app');
  const updId = makeSafeId('upd');
  const slug = `${makeSlug(name) || 'app'}-${id.slice(-4)}`.slice(0, 120);
  const apkFileName = `${slug}_v${version}.apk`.slice(0, 160);
  const nowIso = new Date().toISOString();

  const batch = writeBatch(db);
  if (input.isFeatured) {
    for (const other of existingApps) {
      if (other.isFeatured) {
        batch.update(doc(db, 'apps', other.id), {
          isFeatured: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  batch.set(doc(db, 'apps', id), {
    id,
    slug,
    name,
    packageName,
    developer,
    category: input.category,
    version,
    minAndroid,
    fileSizeBytes: 0,
    fileSizeLabel,
    description,
    modFeatures,
    changelog,
    iconUrl: input.iconUrl.slice(0, 180000),
    accentHue: '#8B5CF6',
    screenshots: input.screenshots.slice(0, 6),
    apkFileName,
    apkStoredName: '',
    apkDownloadUrl,
    mirrorDownloadUrl,
    sha256,
    downloads: 0,
    rating: 4.8,
    isTrending: input.isTrending,
    isFeatured: input.isFeatured,
    legalNote,
    releaseDate: (input.releaseDate || '').trim().slice(0, 40),
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    versionHistory: [
      {
        version,
        date: nowIso,
        changelog,
        fileSizeLabel,
      },
    ],
  });

  batch.set(doc(db, 'updates', updId), {
    id: updId,
    appId: id,
    appName: name,
    appIcon: input.iconUrl.slice(0, 180000),
    category: input.category,
    version,
    type: 'new',
    summary: changelog,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `apps/${id}`);
  }
}

export async function adminUpdateApp(
  user: User,
  existingApp: ModApp,
  input: SaveAppInput,
  allApps: ModApp[],
): Promise<void> {
  const name = input.name.trim().slice(0, 80);
  const developer = (input.developer.trim() || existingApp.developer).slice(0, 80);
  const packageName = (input.packageName.trim() || existingApp.packageName).slice(0, 120);
  const version = (input.version.trim() || existingApp.version).slice(0, 32);
  const minAndroid = (input.minAndroid.trim() || existingApp.minAndroid).slice(0, 40);
  const fileSizeLabel = (input.fileSizeLabel.trim() || existingApp.fileSizeLabel).slice(0, 32);
  const description = input.description.trim().slice(0, 2500);
  const changelog = (input.changelog.trim() || existingApp.changelog).slice(0, 800);
  const legalNote = (input.legalNote.trim() || existingApp.legalNote).slice(0, 300);
  const apkDownloadUrl = sanitizeHttpUrl(
    input.apkDownloadUrl || existingApp.apkDownloadUrl || '',
    1000,
  );
  const mirrorDownloadUrl = sanitizeHttpUrl(
    input.mirrorDownloadUrl !== undefined
      ? input.mirrorDownloadUrl
      : existingApp.mirrorDownloadUrl || '',
    1000,
  );
  const sha256 = input.sha256.trim().slice(0, 128);
  const modFeatures = input.modFeatures
    .map((f) => f.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 12);
  if (modFeatures.length === 0) modFeatures.push(...existingApp.modFeatures);

  if (name.length < 2) throw new Error('App name must be at least 2 characters.');
  if (description.length < 10) {
    throw new Error('Description must be at least 10 characters.');
  }
  if (!apkDownloadUrl) {
    throw new Error('Please provide a valid https:// APK download link.');
  }

  const versionChanged = version !== existingApp.version;
  const nowIso = new Date().toISOString();
  const nextHistory = versionChanged
    ? [
        {version, date: nowIso, changelog, fileSizeLabel},
        ...existingApp.versionHistory,
      ].slice(0, 15)
    : existingApp.versionHistory.slice(0, 15);

  const batch = writeBatch(db);
  if (input.isFeatured) {
    for (const other of allApps) {
      if (other.id !== existingApp.id && other.isFeatured) {
        batch.update(doc(db, 'apps', other.id), {
          isFeatured: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
  }

  batch.update(doc(db, 'apps', existingApp.id), {
    slug: existingApp.slug,
    name,
    packageName,
    developer,
    category: input.category,
    version,
    minAndroid,
    fileSizeBytes: existingApp.fileSizeBytes || 0,
    fileSizeLabel,
    description,
    modFeatures,
    changelog,
    iconUrl: (input.iconUrl || existingApp.iconUrl).slice(0, 180000),
    accentHue: existingApp.accentHue || '#8B5CF6',
    screenshots:
      input.screenshots.length > 0
        ? input.screenshots.slice(0, 6)
        : existingApp.screenshots.slice(0, 6),
    apkFileName: `${existingApp.slug}_v${version}.apk`.slice(0, 160),
    apkStoredName: existingApp.apkStoredName || '',
    apkDownloadUrl,
    mirrorDownloadUrl,
    sha256,
    downloads: existingApp.downloads || 0,
    rating: existingApp.rating || 4.8,
    isTrending: input.isTrending,
    isFeatured: input.isFeatured,
    legalNote,
    releaseDate: (input.releaseDate ?? existingApp.releaseDate ?? '').trim().slice(0, 40),
    updatedAt: serverTimestamp(),
    versionHistory: nextHistory,
  });

  if (versionChanged) {
    const updId = makeSafeId('upd');
    batch.set(doc(db, 'updates', updId), {
      id: updId,
      appId: existingApp.id,
      appName: name,
      appIcon: (input.iconUrl || existingApp.iconUrl).slice(0, 180000),
      category: input.category,
      version,
      type: 'update',
      summary: changelog,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${existingApp.id}`);
  }
}

export async function adminDeleteApp(appId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'apps', appId));
  try {
    const updQ = query(
      collection(db, 'updates'),
      where('appId', '==', appId),
      limit(50),
    );
    const snap = await getDocs(updQ);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}`);
  }
}

export async function adminListRequests(): Promise<AppRequest[]> {
  try {
    const reqQ = query(
      collection(db, 'requests'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(reqQ);
    const baseList = snap.docs.map((d) => normalizeRequestDoc(d.id, d.data()));

    const enriched = await Promise.all(
      baseList.map(async (item) => {
        try {
          const privateSnap = await getDoc(
            doc(db, 'requests', item.id, 'private', 'contact'),
          );
          if (privateSnap.exists()) {
            return {
              ...item,
              contactHandle: String(privateSnap.data().contactHandle || ''),
            };
          }
        } catch {
          // Optional contact doc may not exist
        }
        return item;
      }),
    );
    return enriched;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'requests');
  }
}

export async function adminUpdateRequest(
  id: string,
  status: RequestStatus,
  adminNote: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'requests', id), {
      status,
      adminNote: adminNote.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `requests/${id}`);
  }
}

export async function adminDeleteRequest(id: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'requests', id, 'private', 'contact'));
  batch.delete(doc(db, 'requests', id));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `requests/${id}`);
  }
}

export async function adminSaveSettings(
  next: Partial<StoreSettings>,
): Promise<StoreSettings> {
  const tgUrl = sanitizeHttpUrl(next.telegramUrl ?? DEFAULT_STORE_SETTINGS.telegramUrl, 300);
  if ((next.telegramUrl || '').trim() && !tgUrl) {
    throw new Error('Telegram URL must start with https:// or http://');
  }
  const sponsorUrlRaw = (next.sponsorBannerUrl ?? '').trim();
  const sponsorBannerUrl = sanitizeHttpUrl(sponsorUrlRaw, 500);
  if (sponsorUrlRaw && !sponsorBannerUrl) {
    throw new Error('Sponsor link must start with https:// or http://');
  }
  const sponsorImageRaw = (next.sponsorBannerImageUrl ?? '').trim();
  if (sponsorImageRaw && !isAllowedIconUrl(sponsorImageRaw)) {
    throw new Error(
      'Sponsor image must be a valid https:// URL or compressed image.',
    );
  }
  const adBannerKey = (next.adBannerKey ?? '').trim();
  if (adBannerKey && !/^[a-zA-Z0-9_-]{8,64}$/.test(adBannerKey)) {
    throw new Error(
      'Ad Unit Key must be 8–64 letters/numbers (copy only the key value).',
    );
  }
  const adBannerScriptUrl = (next.adBannerScriptUrl ?? '').trim();
  if (
    adBannerScriptUrl &&
    !/^https:\/\/[^\s"'<>\\]{6,380}$/.test(adBannerScriptUrl)
  ) {
    throw new Error(
      'Ad Script URL must start with https:// (e.g., https://.../invoke.js).',
    );
  }
  const adBannerSize: '320x50' | '300x250' =
    next.adBannerSize === '300x250' ? '300x250' : '320x50';
  const merged: StoreSettings = {
    storeName: (next.storeName || DEFAULT_STORE_SETTINGS.storeName).trim().slice(0, 80),
    telegramUrl: tgUrl,
    telegramLabel: (next.telegramLabel || DEFAULT_STORE_SETTINGS.telegramLabel)
      .trim()
      .slice(0, 80),
    supportEmail: (next.supportEmail ?? DEFAULT_STORE_SETTINGS.supportEmail)
      .trim()
      .slice(0, 120),
    announcementText: (
      next.announcementText ?? DEFAULT_STORE_SETTINGS.announcementText
    )
      .trim()
      .slice(0, 300),
    legalNotice: (next.legalNotice ?? DEFAULT_STORE_SETTINGS.legalNotice)
      .trim()
      .slice(0, 800),
    showTelegramPopup:
      typeof next.showTelegramPopup === 'boolean' ? next.showTelegramPopup : true,
    showAnnouncementBanner:
      typeof next.showAnnouncementBanner === 'boolean'
        ? next.showAnnouncementBanner
        : false,
    announcementBannerText: (next.announcementBannerText ?? '')
      .trim()
      .slice(0, 160),
    showSponsorBanner:
      typeof next.showSponsorBanner === 'boolean'
        ? next.showSponsorBanner
        : false,
    sponsorBannerTitle: (next.sponsorBannerTitle ?? '').trim().slice(0, 80),
    sponsorBannerSubtitle: (next.sponsorBannerSubtitle ?? '').trim().slice(0, 160),
    sponsorBannerImageUrl: sponsorImageRaw.slice(0, 180000),
    sponsorBannerButtonLabel: (
      next.sponsorBannerButtonLabel || 'Check Offer'
    )
      .trim()
      .slice(0, 32),
    sponsorBannerUrl,
    showAdBanner: Boolean(next.showAdBanner),
    adBannerKey,
    adBannerScriptUrl,
    adBannerSize,
  };
  try {
    await setDoc(doc(db, 'settings', 'public'), {
      ...merged,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/public');
  }
  return merged;
}

// ── Star Ratings (/apps/{appId}/ratings/{userId}) ───────────────────────────

export interface AppRatingsSummary {
  average: number;
  count: number;
  userStars: number;
}

export async function fetchAppRatings(
  appId: string,
  user: User | null,
): Promise<AppRatingsSummary> {
  const path = `apps/${appId}/ratings`;
  try {
    const q = query(collection(db, 'apps', appId, 'ratings'), limit(200));
    const snap = await getDocs(q);
    if (snap.empty) {
      return {average: 0, count: 0, userStars: 0};
    }
    let total = 0;
    let userStars = 0;
    for (const d of snap.docs) {
      const stars = Number(d.data().stars || 0);
      total += stars;
      if (user && d.id === user.uid) {
        userStars = stars;
      }
    }
    return {
      average: Number((total / snap.size).toFixed(1)),
      count: snap.size,
      userStars,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitAppRating(
  appId: string,
  user: User,
  stars: number,
): Promise<void> {
  const clamped = Math.max(1, Math.min(5, Math.round(stars)));
  const path = `apps/${appId}/ratings/${user.uid}`;
  try {
    await setDoc(doc(db, 'apps', appId, 'ratings', user.uid), {
      userId: user.uid,
      appId,
      stars: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ── Broken Link Reports (/reports/{reportId}) ───────────────────────────────

function normalizeReportDoc(
  id: string,
  data: Record<string, unknown>,
): BrokenLinkReport {
  return {
    id,
    appId: String(data.appId || ''),
    appName: String(data.appName || ''),
    version: String(data.version || ''),
    note: String(data.note || ''),
    reporterId: String(data.reporterId || ''),
    status: data.status === 'resolved' ? 'resolved' : 'open',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function submitBrokenLinkReport(
  user: User,
  app: ModApp,
  note: string,
): Promise<void> {
  const id = makeSafeId('rpt');
  const path = `reports/${id}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      appId: app.id,
      appName: app.name.slice(0, 80),
      version: app.version.slice(0, 32),
      note: note.trim().slice(0, 400),
      reporterId: user.uid,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminListReports(): Promise<BrokenLinkReport[]> {
  try {
    const q = query(
      collection(db, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeReportDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function adminUpdateReportStatus(
  id: string,
  status: ReportStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${id}`);
  }
}

export async function adminDeleteReport(id: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'reports', id));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reports/${id}`);
  }
}

// ── CinePulse: Movies, Trailers & Web Series (/movies/{movieId}) ────────────

function normalizeMovieDoc(
  id: string,
  data: Record<string, unknown>,
): MovieItem {
  return {
    id,
    title: String(data.title || ''),
    type: data.type === 'series' ? 'series' : 'movie',
    category: (data.category as MovieCategory) || 'Upcoming',
    language: String(data.language || 'Hindi'),
    releaseDate: String(data.releaseDate || ''),
    ottPlatform: (data.ottPlatform as OttPlatform) || 'Theatres',
    watchUrl: String(data.watchUrl || ''),
    trailerUrl: String(data.trailerUrl || ''),
    posterUrl: String(data.posterUrl || ''),
    synopsis: String(data.synopsis || ''),
    cast: String(data.cast || ''),
    rating: Number(data.rating || 0),
    durationOrEpisodes: String(data.durationOrEpisodes || ''),
    isFeatured: Boolean(data.isFeatured),
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export interface SaveMovieInput {
  title: string;
  type: 'movie' | 'series';
  category: MovieCategory;
  language: string;
  releaseDate: string;
  ottPlatform: OttPlatform;
  watchUrl: string;
  trailerUrl: string;
  posterUrl: string;
  synopsis: string;
  cast: string;
  rating: number;
  durationOrEpisodes: string;
  isFeatured: boolean;
}

export async function fetchMovies(): Promise<MovieItem[]> {
  try {
    const q = query(
      collection(db, 'movies'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeMovieDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'movies');
  }
}

export async function adminCreateMovie(
  user: User,
  input: SaveMovieInput,
): Promise<void> {
  const title = input.title.trim().slice(0, 100);
  if (!title) throw new Error('Title is required.');
  if (!isAllowedIconUrl(input.posterUrl)) {
    throw new Error('Poster must be a valid https:// URL or compressed image.');
  }
  const trailerUrl = sanitizeHttpUrl(input.trailerUrl, 500);
  const watchUrl = sanitizeHttpUrl(input.watchUrl, 500);
  const rating = Math.max(0, Math.min(10, Number(input.rating) || 0));
  const id = makeSafeId('mov');
  const path = `movies/${id}`;

  try {
    await setDoc(doc(db, 'movies', id), {
      id,
      title,
      type: input.type === 'series' ? 'series' : 'movie',
      category: input.category,
      language: (input.language.trim() || 'Hindi').slice(0, 40),
      releaseDate: input.releaseDate.trim().slice(0, 40),
      ottPlatform: input.ottPlatform,
      watchUrl,
      trailerUrl,
      posterUrl: input.posterUrl.slice(0, 180000),
      synopsis: input.synopsis.trim().slice(0, 1500),
      cast: input.cast.trim().slice(0, 300),
      rating: Number(rating.toFixed(1)),
      durationOrEpisodes: input.durationOrEpisodes.trim().slice(0, 60),
      isFeatured: Boolean(input.isFeatured),
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminUpdateMovie(
  existing: MovieItem,
  input: SaveMovieInput,
): Promise<void> {
  const title = input.title.trim().slice(0, 100);
  if (!title) throw new Error('Title is required.');
  if (!isAllowedIconUrl(input.posterUrl)) {
    throw new Error('Poster must be a valid https:// URL or compressed image.');
  }
  const trailerUrl = sanitizeHttpUrl(input.trailerUrl, 500);
  const watchUrl = sanitizeHttpUrl(input.watchUrl, 500);
  const rating = Math.max(0, Math.min(10, Number(input.rating) || 0));
  const path = `movies/${existing.id}`;

  try {
    await updateDoc(doc(db, 'movies', existing.id), {
      title,
      type: input.type === 'series' ? 'series' : 'movie',
      category: input.category,
      language: (input.language.trim() || 'Hindi').slice(0, 40),
      releaseDate: input.releaseDate.trim().slice(0, 40),
      ottPlatform: input.ottPlatform,
      watchUrl,
      trailerUrl,
      posterUrl: (input.posterUrl || existing.posterUrl).slice(0, 180000),
      synopsis: input.synopsis.trim().slice(0, 1500),
      cast: input.cast.trim().slice(0, 300),
      rating: Number(rating.toFixed(1)),
      durationOrEpisodes: input.durationOrEpisodes.trim().slice(0, 60),
      isFeatured: Boolean(input.isFeatured),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminDeleteMovie(movieId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'movies', movieId));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `movies/${movieId}`);
  }
}

