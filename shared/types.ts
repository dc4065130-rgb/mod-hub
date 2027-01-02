export const APP_CATEGORIES = [
  'Trending Drama Apps',
  'OTT MODS',
  'Video Editors',
  'Photo Editors',
  'Music Mods',
  'VPN & Tools',
  'Education',
] as const;

export type AppCategory = (typeof APP_CATEGORIES)[number];

export interface VersionEntry {
  version: string;
  date: string;
  changelog: string;
  fileSizeLabel: string;
}

export interface ModApp {
  id: string;
  slug: string;
  name: string;
  packageName: string;
  developer: string;
  category: AppCategory;
  version: string;
  minAndroid: string;
  fileSizeBytes: number;
  fileSizeLabel: string;
  description: string;
  modFeatures: string[];
  changelog: string;
  iconUrl: string;
  iconScale?: number;
  accentHue?: string;
  screenshots: string[];
  apkFileName: string;
  apkStoredName: string;
  apkDownloadUrl?: string;
  mirrorDownloadUrl?: string;
  sha256: string;
  downloads: number;
  rating: number;
  ratingCount?: number;
  isTrending: boolean;
  isFeatured: boolean;
  legalNote: string;
  releaseDate?: string;
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
  versionHistory: VersionEntry[];
}

export interface AppRating {
  userId: string;
  appId: string;
  stars: number;
  updatedAt: string;
}

export type ReportStatus = 'open' | 'resolved';

export interface BrokenLinkReport {
  id: string;
  appId: string;
  appName: string;
  version: string;
  note: string;
  reporterId: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface AppRequest {
  id: string;
  authorId?: string;
  appName: string;
  category: AppCategory;
  requestedVersion: string;
  details: string;
  contactHandle?: string;
  status: RequestStatus;
  adminNote: string;
  upvoteCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateNotification {
  id: string;
  appId: string;
  appName: string;
  appIcon: string;
  iconScale?: number;
  category: AppCategory;
  version: string;
  type: 'new' | 'update';
  summary: string;
  date: string;
}

export interface StoreSettings {
  storeName: string;
  telegramUrl: string;
  telegramLabel: string;
  supportEmail: string;
  announcementText: string;
  legalNotice: string;
  showTelegramPopup?: boolean;
  showAnnouncementBanner?: boolean;
  announcementBannerText?: string;
  showSponsorBanner?: boolean;
  sponsorBannerTitle?: string;
  sponsorBannerSubtitle?: string;
  sponsorBannerImageUrl?: string;
  sponsorBannerButtonLabel?: string;
  sponsorBannerUrl?: string;
  showAdBanner?: boolean;
  adBannerKey?: string;
  adBannerScriptUrl?: string;
  adBannerSize?: '320x50' | '300x250';
}

export interface StoreStats {
  totalApps: number;
  totalDownloads: number;
  recentUpdatesCount: number;
  pendingRequestsCount: number;
}

export interface BootstrapPayload {
  apps: ModApp[];
  updates: UpdateNotification[];
  settings: StoreSettings;
  stats: StoreStats;
  categories: readonly AppCategory[];
}

export interface AdminStatus {
  source: 'env' | 'claimed' | 'unconfigured';
  authenticated: boolean;
}

export interface LocalDownloadEntry {
  appId: string;
  name: string;
  version: string;
  fileSizeLabel: string;
  iconUrl: string;
  iconScale?: number;
  downloadedAt: string;
}

// ── CinePulse: Movies, Trailers & Web Series (removable module) ─────────────
export const MOVIE_CATEGORIES = [
  'Bollywood',
  'South Hindi',
  'Hollywood',
  'Web Series',
  'Short Story',
  'Upcoming',
] as const;

export type MovieCategory = (typeof MOVIE_CATEGORIES)[number];

export const OTT_PLATFORMS = [
  'Theatres',
  'Story TV',
  'Quick TV',
  'Netflix',
  'Prime Video',
  'JioHotstar',
  'SonyLIV',
  'ZEE5',
  'MX Player',
  'YouTube',
  'Other',
] as const;

export type OttPlatform = (typeof OTT_PLATFORMS)[number];

export interface MovieItem {
  id: string;
  title: string;
  type: 'movie' | 'series';
  category: MovieCategory;
  language: string;
  releaseDate: string;
  ottPlatform: OttPlatform;
  watchUrl?: string;
  trailerUrl: string;
  posterUrl: string;
  synopsis: string;
  cast: string;
  rating: number;
  durationOrEpisodes: string;
  isFeatured: boolean;
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
}

