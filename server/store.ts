import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  AppRequest,
  ModApp,
  StoreSettings,
  UpdateNotification,
} from '../shared/types.ts';
import type {ScryptCredential} from './security.ts';
import {sha256File} from './security.ts';
import {writeSampleApkPackage} from './zipBuilder.ts';

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    fs.mkdirSync(path.resolve(preferred, 'uploads', 'apks'), {recursive: true});
    fs.mkdirSync(path.resolve(preferred, 'uploads', 'media'), {recursive: true});
    const probe = path.join(preferred, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'modhub-data');
    fs.mkdirSync(path.resolve(fallback, 'uploads', 'apks'), {recursive: true});
    fs.mkdirSync(path.resolve(fallback, 'uploads', 'media'), {recursive: true});
    return fallback;
  }
}

export const DATA_DIR = resolveWritableDataDir();
export const APKS_DIR = path.resolve(DATA_DIR, 'uploads', 'apks');
export const MEDIA_DIR = path.resolve(DATA_DIR, 'uploads', 'media');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

export interface DatabaseSchema {
  adminCredential: ScryptCredential | null;
  settings: StoreSettings;
  apps: ModApp[];
  updates: UpdateNotification[];
  requests: AppRequest[];
}

function ensureDirs(): void {
  fs.mkdirSync(APKS_DIR, {recursive: true});
  fs.mkdirSync(MEDIA_DIR, {recursive: true});
}

function defaultSettings(): StoreSettings {
  return {
    storeName: 'MOD HUB',
    telegramUrl: 'https://t.me/modhub_official',
    telegramLabel: 'Join MOD HUB on Telegram',
    supportEmail: 'community@modhub.example',
    announcementText:
      'All hosted packages are community-verified open-source, homebrew, or developer-authorized builds.',
    legalNotice:
      'MOD HUB exclusively distributes legally shareable Android APK files (open-source, homebrew, creative-commons, and developer-authorized modifications). We never host pirated software, cracked paid licenses, or copyrighted material without authorization.',
  };
}

interface SeedSpec {
  id: string;
  slug: string;
  name: string;
  packageName: string;
  developer: string;
  category: ModApp['category'];
  version: string;
  minAndroid: string;
  displaySizeBytes: number;
  description: string;
  modFeatures: string[];
  changelog: string;
  iconUrl: string;
  iconScale?: number;
  accentHue?: string;
  downloads: number;
  rating: number;
  isTrending: boolean;
  isFeatured: boolean;
  legalNote: string;
  daysAgoCreated: number;
  daysAgoUpdated: number;
  prevVersion?: {version: string; changelog: string; daysAgo: number; fileSizeLabel: string};
}

const SEED_APPS: SeedSpec[] = [
  {
    id: 'app-pixelcraft',
    slug: 'pixelcraft-sandbox-mod',
    name: 'PixelCraft Sandbox Mod',
    packageName: 'org.modhub.pixelcraft.ce',
    developer: 'VoxelForge Collective',
    category: 'Games MOD APK',
    version: '3.4.2',
    minAndroid: 'Android 9.0+',
    displaySizeBytes: 84_500_000,
    description:
      'An open-source voxel building sandbox enhanced with shader packs, unlimited creative blocks, custom biome presets, and smooth 120Hz touch controls for modern Android screens.',
    modFeatures: [
      'Unlocked community shader packs and night lighting',
      'Zero ads and fully offline creative world saving',
      'Expanded blueprint export for local map sharing',
      'Native 90Hz and 120Hz frame-pacing patch',
    ],
    changelog:
      'Added procedural obsidian cavern biome, reduced chunk loading hitch by 38%, and fixed multi-touch camera drift on tablet aspect ratios.',
    iconUrl: '/src/assets/images/icon_pixelcraft_1798686178488.jpg',
    accentHue: '#8B5CF6',
    downloads: 42810,
    rating: 4.8,
    isTrending: true,
    isFeatured: true,
    legalNote: 'Apache-2.0 licensed open-source community sandbox build.',
    daysAgoCreated: 28,
    daysAgoUpdated: 1,
    prevVersion: {
      version: '3.3.8',
      changelog: 'Introduced custom block palettes and cloud-free ZIP backups.',
      daysAgo: 12,
      fileSizeLabel: '81.2 MB',
    },
  },
  {
    id: 'app-vortex-player',
    slug: 'vortex-player-oss',
    name: 'Vortex Player OSS',
    packageName: 'org.modhub.vortex.media',
    developer: 'KinoLabs Open Source',
    category: 'Entertainment Apps',
    version: '2.9.0',
    minAndroid: 'Android 8.0+',
    displaySizeBytes: 38_200_000,
    description:
      'High-efficiency Android media player built on FFmpeg with hardware AV1 decoding, gesture brightness/volume sliders, dual-language subtitle sync, and OLED pure-black controls.',
    modFeatures: [
      'Pure OLED black theme with violet progress accents',
      'Built-in 10-band preamp and loudness normalization',
      'Background audio playback with lockscreen controls',
      'No trackers, telemetry, or network permissions required',
    ],
    changelog:
      'Enabled AV1 software fallback for older Snapdragon chipsets, upgraded subtitle styling menu, and fixed picture-in-picture gesture return.',
    iconUrl: '/src/assets/images/icon_vortex_player_1798686178950.jpg',
    accentHue: '#A78BFA',
    downloads: 36420,
    rating: 4.9,
    isTrending: true,
    isFeatured: false,
    legalNote: 'GPLv3 licensed open-source video and audio player.',
    daysAgoCreated: 45,
    daysAgoUpdated: 2,
    prevVersion: {
      version: '2.8.4',
      changelog: 'Refined SRT/ASS font rendering and gesture seek sensitivity.',
      daysAgo: 18,
      fileSizeLabel: '36.9 MB',
    },
  },
  {
    id: 'app-aeronotes',
    slug: 'aeronotes-enhanced',
    name: 'AeroNotes Enhanced',
    packageName: 'org.modhub.aeronotes',
    developer: 'Draftline Studio',
    category: 'Premium Apps',
    version: '1.14.5',
    minAndroid: 'Android 10+',
    displaySizeBytes: 24_600_000,
    description:
      'A fast, local-first Markdown workspace tailored for mobile writing. Includes split preview, encrypted vault folders, LaTeX math blocks, and instant full-text search across thousands of notes.',
    modFeatures: [
      'Extended community plugin loader pre-enabled',
      'Custom typography packs and dark editorial themes',
      'One-tap PDF, HTML, and Markdown archive export',
      'Biometric folder lock with local AES-256 storage',
    ],
    changelog:
      'Added quick-capture home screen widget, improved keyboard toolbar spacing on compact phones, and sped up tag indexing.',
    iconUrl: '/src/assets/images/icon_aeronotes_1798686177281.jpg',
    accentHue: '#C4B5FD',
    downloads: 29150,
    rating: 4.7,
    isTrending: true,
    isFeatured: false,
    legalNote: 'MIT licensed community fork released with author permission.',
    daysAgoCreated: 35,
    daysAgoUpdated: 4,
    prevVersion: {
      version: '1.13.9',
      changelog: 'Added nested checklists and tablet sidebar resizing.',
      daysAgo: 21,
      fileSizeLabel: '23.8 MB',
    },
  },
  {
    id: 'app-pulse-eq',
    slug: 'pulse-equalizer-ce',
    name: 'Pulse Equalizer CE',
    packageName: 'org.modhub.pulse.audio',
    developer: 'SubBass Audio Lab',
    category: 'Tools & Utilities',
    version: '4.1.0',
    minAndroid: 'Android 9.0+',
    displaySizeBytes: 16_400_000,
    description:
      'System-wide parametric audio equalizer featuring AutoEQ headphone profiles, precision limiter protection, bass shelf tuning, and automatic Bluetooth device preset switching.',
    modFeatures: [
      '32-band parametric mode unlocked for all presets',
      'AutoEQ catalog synced for offline headphone tuning',
      'Zero battery drain foreground service architecture',
      'Custom dark anodized fader skin included',
    ],
    changelog:
      'Added 180+ new wireless IEM tuning profiles, smoother fader haptics, and corrected stereo balance slider precision.',
    iconUrl: '/src/assets/images/icon_pulse_eq_1798686179743.jpg',
    iconScale: 1.32,
    accentHue: '#7C3AED',
    downloads: 51930,
    rating: 4.9,
    isTrending: true,
    isFeatured: false,
    legalNote: 'GPLv3 audio DSP utility — free and open-source build.',
    daysAgoCreated: 60,
    daysAgoUpdated: 3,
    prevVersion: {
      version: '4.0.2',
      changelog: 'Added Bluetooth LDAC profile memory and quick-tile toggle.',
      daysAgo: 25,
      fileSizeLabel: '15.8 MB',
    },
  },
  {
    id: 'app-chrono-launcher',
    slug: 'chrono-launcher-pro',
    name: 'Chrono Launcher',
    packageName: 'org.modhub.chrono.home',
    developer: 'Monolith UI',
    category: 'New MOD APK',
    version: '5.0.3',
    minAndroid: 'Android 10+',
    displaySizeBytes: 19_800_000,
    description:
      'A distraction-free Android home screen replacement built around rapid swipe gestures, custom icon geometry, folder blur layers, and featherlight memory usage under 45 MB RAM.',
    modFeatures: [
      'Custom icon pack engine with adaptive violet tints',
      'Multi-gesture shortcuts for instant app launch',
      'Exportable layout snapshots without cloud accounts',
      'Ultra-smooth 120Hz drawer spring physics',
    ],
    changelog:
      'Initial 5.0 release with redesigned frosted app drawer, adaptive dock opacity slider, and faster predictive search.',
    iconUrl: '/src/assets/images/icon_chrono_launcher_1798686180898.jpg',
    accentHue: '#9333EA',
    downloads: 18440,
    rating: 4.6,
    isTrending: false,
    isFeatured: false,
    legalNote: 'Apache-2.0 open-source launcher customization build.',
    daysAgoCreated: 5,
    daysAgoUpdated: 1,
  },
  {
    id: 'app-relay-social',
    slug: 'relay-social-client',
    name: 'Relay Social Client',
    packageName: 'org.modhub.relay.fed',
    developer: 'OpenFeed Guild',
    category: 'Social Media Apps',
    version: '2.2.7',
    minAndroid: 'Android 8.1+',
    displaySizeBytes: 27_900_000,
    description:
      'A clean, ad-free client for decentralized and open social feeds (ActivityPub / RSS / Atom). Features chronological timelines, smart mute filters, media pre-fetching, and dark-room reading mode.',
    modFeatures: [
      'Chronological feed without algorithmic clutter',
      'Built-in high-resolution image and video saver',
      'Custom keyword filtering and quiet hours mode',
      'Multi-account switcher with isolated local caches',
    ],
    changelog:
      'Added inline poll voting support, compact thread folding, and reduced mobile data consumption on auto-scroll.',
    iconUrl: '',
    accentHue: '#8B5CF6',
    downloads: 14620,
    rating: 4.7,
    isTrending: false,
    isFeatured: false,
    legalNote: 'MPL-2.0 licensed open federated social reader.',
    daysAgoCreated: 14,
    daysAgoUpdated: 5,
    prevVersion: {
      version: '2.1.9',
      changelog: 'Improved bookmark sync via local JSON export.',
      daysAgo: 20,
      fileSizeLabel: '26.5 MB',
    },
  },
];

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

async function seedDatabase(): Promise<DatabaseSchema> {
  ensureDirs();
  const apps: ModApp[] = [];
  const updates: UpdateNotification[] = [];

  for (const spec of SEED_APPS) {
    const storedName = `${spec.slug}-${spec.version}.apk`;
    const filePath = path.join(APKS_DIR, storedName);
    const actualBytes = writeSampleApkPackage(filePath, {
      name: spec.name,
      packageName: spec.packageName,
      version: spec.version,
      developer: spec.developer,
      category: spec.category,
      modFeatures: spec.modFeatures,
      legalNote: spec.legalNote,
    });
    const sha256 = await sha256File(filePath);
    const createdAt = daysAgoIso(spec.daysAgoCreated);
    const updatedAt = daysAgoIso(spec.daysAgoUpdated);

    const versionHistory = [
      {
        version: spec.version,
        date: updatedAt,
        changelog: spec.changelog,
        fileSizeLabel: `${(actualBytes / 1024).toFixed(1)} KB`,
      },
    ];
    if (spec.prevVersion) {
      versionHistory.push({
        version: spec.prevVersion.version,
        date: daysAgoIso(spec.prevVersion.daysAgo),
        changelog: spec.prevVersion.changelog,
        fileSizeLabel: spec.prevVersion.fileSizeLabel,
      });
    }

    apps.push({
      id: spec.id,
      slug: spec.slug,
      name: spec.name,
      packageName: spec.packageName,
      developer: spec.developer,
      category: spec.category,
      version: spec.version,
      minAndroid: spec.minAndroid,
      fileSizeBytes: actualBytes,
      fileSizeLabel: `${(actualBytes / 1024).toFixed(1)} KB`,
      description: spec.description,
      modFeatures: spec.modFeatures,
      changelog: spec.changelog,
      iconUrl: spec.iconUrl,
      iconScale: spec.iconScale,
      accentHue: spec.accentHue,
      screenshots: [],
      apkFileName: `${spec.slug}_v${spec.version}.apk`,
      apkStoredName: storedName,
      sha256,
      downloads: spec.downloads,
      rating: spec.rating,
      isTrending: spec.isTrending,
      isFeatured: spec.isFeatured,
      legalNote: spec.legalNote,
      createdAt,
      updatedAt,
      versionHistory,
    });

    updates.push({
      id: `upd-${spec.id}-${spec.version}`,
      appId: spec.id,
      appName: spec.name,
      appIcon: spec.iconUrl,
      iconScale: spec.iconScale,
      category: spec.category,
      version: spec.version,
      type: spec.prevVersion ? 'update' : 'new',
      summary: spec.changelog,
      date: updatedAt,
    });
  }

  updates.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const requests: AppRequest[] = [
    {
      id: 'req-seed-1',
      appName: 'VectorDraw OSS Mobile',
      category: 'Tools & Utilities',
      requestedVersion: '2.1.x',
      details: 'Looking for the open-source tablet stylus build with pressure curve tweaks enabled.',
      contactHandle: '@design_karen',
      status: 'approved',
      adminNote: 'Queued for signature check and packaging this week.',
      createdAt: daysAgoIso(3),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 'req-seed-2',
      appName: 'Orbit Synth Lab',
      category: 'Entertainment Apps',
      requestedVersion: '1.6.0',
      details: 'Homebrew FM synthesizer APK with MIDI OTG latency patch.',
      contactHandle: '@audio_marco',
      status: 'pending',
      adminNote: '',
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(2),
    },
    {
      id: 'req-seed-3',
      appName: 'Pulse Equalizer CE',
      category: 'Tools & Utilities',
      requestedVersion: '4.1.0',
      details: 'Please publish the 4.1 AutoEQ update with the latest wireless IEM presets.',
      contactHandle: '@hifi_nadia',
      status: 'completed',
      adminNote: 'Published v4.1.0 — available now in Tools & Utilities.',
      createdAt: daysAgoIso(6),
      updatedAt: daysAgoIso(3),
    },
  ];

  const db: DatabaseSchema = {
    adminCredential: null,
    settings: defaultSettings(),
    apps: [],
    updates: [],
    requests: [],
  };

  saveDatabase(db);
  return db;
}

let cachedDb: DatabaseSchema | null = null;

export async function loadDatabase(): Promise<DatabaseSchema> {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.apps) && parsed.settings) {
        cachedDb = parsed;
        // Verify seeded APK files still exist on disk
        for (const app of cachedDb.apps) {
          const full = path.join(APKS_DIR, path.basename(app.apkStoredName));
          if (!fs.existsSync(full) && app.id.startsWith('app-')) {
            const bytes = writeSampleApkPackage(full, {
              name: app.name,
              packageName: app.packageName,
              version: app.version,
              developer: app.developer,
              category: app.category,
              modFeatures: app.modFeatures,
              legalNote: app.legalNote,
            });
            app.fileSizeBytes = bytes;
            app.fileSizeLabel = `${(bytes / 1024).toFixed(1)} KB`;
          }
        }
        return cachedDb;
      }
    } catch {
      // fall through to re-seed
    }
  }
  cachedDb = await seedDatabase();
  return cachedDb;
}

export function saveDatabase(db: DatabaseSchema): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}
