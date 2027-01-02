import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {Readable} from 'stream';
import express, {type NextFunction, type Request, type Response} from 'express';
import multer from 'multer';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppRequest,
  type ModApp,
  type RequestStatus,
  type StoreSettings,
} from './shared/types.ts';
import {
  createRateLimiter,
  createSessionToken,
  formatBytes,
  hasZipMagicBytes,
  hashPassword,
  isSafeAssetOrHttpUrl,
  isSafeHttpUrl,
  isValidSessionToken,
  revokeSessionToken,
  safeResolveInside,
  sanitizeDownloadFilename,
  sha256File,
  slugify,
  verifyPassword,
  verifyPlainSecret,
} from './server/security.ts';
import {
  APKS_DIR,
  MEDIA_DIR,
  loadDatabase,
  saveDatabase,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const VALID_CATEGORIES = new Set<string>(APP_CATEGORIES);
const VALID_STATUSES = new Set<string>(['pending', 'approved', 'rejected', 'completed']);

const loginLimiter = createRateLimiter(10, 15 * 60 * 1000);
const requestSubmitLimiter = createRateLimiter(8, 10 * 60 * 1000);

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function getBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!isValidSessionToken(token)) {
    res.status(401).json({error: 'Admin authentication required.'});
    return;
  }
  next();
}

function cleanupUploadedFiles(files: Express.Multer.File[] | undefined): void {
  if (!files) return;
  for (const file of files) {
    try {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    } catch {
      // ignore cleanup failures
    }
  }
}

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    const dir = file.fieldname === 'apk' ? APKS_DIR : MEDIA_DIR;
    fs.mkdirSync(dir, {recursive: true});
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const ext =
      file.fieldname === 'apk'
        ? '.apk'
        : ALLOWED_IMAGE_EXT.has(rawExt)
          ? rawExt
          : '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 150 * 1024 * 1024, // 150 MB max per file
    files: 8,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.fieldname === 'apk') {
      if (ext !== '.apk') {
        cb(new Error('Only .apk package files are permitted for app uploads.'));
        return;
      }
      cb(null, true);
      return;
    }
    if (file.fieldname === 'icon' || file.fieldname === 'screenshots') {
      if (!ALLOWED_IMAGE_EXT.has(ext)) {
        cb(new Error('Only PNG, JPG, JPEG, and WebP images are permitted.'));
        return;
      }
      cb(null, true);
      return;
    }
    cb(new Error('Unexpected upload field.'));
  },
});

const appUploadFields = upload.fields([
  {name: 'apk', maxCount: 1},
  {name: 'icon', maxCount: 1},
  {name: 'screenshots', maxCount: 6},
]);

function parseFeatures(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((s) => String(s).trim())
      .filter((s) => s.length > 0 && s.length <= 160)
      .slice(0, 12);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((s) => String(s).trim())
            .filter((s) => s.length > 0 && s.length <= 160)
            .slice(0, 12);
        }
      } catch {
        // fall through to newline split
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter((line) => line.length > 0 && line.length <= 160)
      .slice(0, 12);
  }
  return [];
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function buildPublicStats(db: Awaited<ReturnType<typeof loadDatabase>>) {
  const totalDownloads = db.apps.reduce((sum, a) => sum + (a.downloads || 0), 0);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentUpdatesCount = db.updates.filter(
    (u) => new Date(u.date).getTime() >= weekAgo,
  ).length;
  const pendingRequestsCount = db.requests.filter(
    (r) => r.status === 'pending',
  ).length;
  return {
    totalApps: db.apps.length,
    totalDownloads,
    recentUpdatesCount,
    pendingRequestsCount,
  };
}

async function startServer() {
  await loadDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '1mb'}));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // SSRF-safe streaming helper for Google Drive APK links: strictly accepts only
  // an alphanumeric Drive file ID and forces Android .apk headers so mobile
  // Download Manager never saves the package as an uninstallable .bin file.
  const ALLOWED_DRIVE_HOSTS = new Set([
    'drive.google.com',
    'drive.usercontent.google.com',
    'docs.google.com',
  ]);
  const isAllowedDriveHost = (hostname: string) =>
    ALLOWED_DRIVE_HOSTS.has(hostname) ||
    hostname.endsWith('.googleusercontent.com');

  app.get('/api/apk-proxy', async (req, res) => {
    const fileId = String(req.query.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
      res.status(400).json({error: 'Invalid download identifier.'});
      return;
    }

    const rawName = String(req.query.name || 'ModFlix_App.apk').trim();
    const baseName = sanitizeDownloadFilename(rawName).replace(/\.[a-z0-9]+$/i, '');
    const downloadName = `${baseName || 'ModFlix_App'}.apk`;
    const initialUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
    const viewFallback = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;

    const rawRange = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    const safeRange = /^bytes=\d*-\d*$/.test(rawRange) ? rawRange : '';

    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClose);

    try {
      const fetchAllowed = async (startUrl: string): Promise<globalThis.Response> => {
        let currentUrl = startUrl;
        for (let hop = 0; hop < 6; hop += 1) {
          const parsed = new URL(currentUrl);
          if (parsed.protocol !== 'https:' || !isAllowedDriveHost(parsed.hostname)) {
            throw new Error('Blocked non-Drive redirect.');
          }
          const headers: Record<string, string> = {
            'User-Agent':
              'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
          };
          if (safeRange) {
            headers.Range = safeRange;
          }
          const resp = await fetch(parsed.toString(), {
            redirect: 'manual',
            signal: controller.signal,
            headers,
          });
          if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get('location');
            if (!loc) throw new Error('Redirect without location.');
            currentUrl = new URL(loc, parsed).toString();
            continue;
          }
          return resp;
        }
        throw new Error('Too many redirects.');
      };

      let upstream = await fetchAllowed(initialUrl);
      let ct = (upstream.headers.get('content-type') || '').toLowerCase();

      if (ct.includes('text/html')) {
        const html = await upstream.text();
        const uuidMatch = html.match(/name="uuid"\s+value="([a-zA-Z0-9_-]{8,128})"/);
        const confirmMatch = html.match(/name="confirm"\s+value="([a-zA-Z0-9_-]{1,32})"/);
        if (uuidMatch?.[1]) {
          const confirmToken = confirmMatch?.[1] || 't';
          const confirmedUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=${encodeURIComponent(confirmToken)}&uuid=${encodeURIComponent(uuidMatch[1])}`;
          upstream = await fetchAllowed(confirmedUrl);
          ct = (upstream.headers.get('content-type') || '').toLowerCase();
        }
      }

      if (!upstream.ok || ct.includes('text/html') || !upstream.body) {
        res.off('close', onClose);
        res.redirect(302, viewFallback);
        return;
      }

      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${downloadName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
      );
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      const len = upstream.headers.get('content-length');
      if (len && /^\d+$/.test(len)) {
        res.setHeader('Content-Length', len);
      }
      const contentRange = upstream.headers.get('content-range');
      if (contentRange && /^bytes\s+\d+-\d+\/(\d+|\*)$/.test(contentRange)) {
        res.setHeader('Content-Range', contentRange);
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream,
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch {
      res.off('close', onClose);
      if (!res.headersSent) {
        res.redirect(302, viewFallback);
      } else {
        res.end();
      }
    }
  });

  app.get('/api/bootstrap', async (_req, res) => {
    const db = await loadDatabase();
    res.json({
      apps: db.apps,
      updates: db.updates.slice(0, 30),
      settings: db.settings,
      stats: buildPublicStats(db),
      categories: APP_CATEGORIES,
    });
  });

  app.get('/api/apps', async (req, res) => {
    const db = await loadDatabase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'latest').trim();

    let list = [...db.apps];
    if (category && category !== 'All') {
      list = list.filter((a) => a.category === category);
    }
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.developer.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.modFeatures.some((f) => f.toLowerCase().includes(q)),
      );
    }

    if (sort === 'popular') {
      list.sort((a, b) => b.downloads - a.downloads);
    } else if (sort === 'updated') {
      list.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    } else if (sort === 'trending') {
      list.sort(
        (a, b) => Number(b.isTrending) - Number(a.isTrending) || b.downloads - a.downloads,
      );
    } else {
      list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }

    res.json({apps: list});
  });

  app.get('/api/apps/:id', async (req, res) => {
    const db = await loadDatabase();
    const target = db.apps.find(
      (a) => a.id === req.params.id || a.slug === req.params.id,
    );
    if (!target) {
      res.status(404).json({error: 'App not found.'});
      return;
    }
    res.json({app: target});
  });

  app.get('/api/apps/:id/download', async (req, res) => {
    const db = await loadDatabase();
    const target = db.apps.find(
      (a) => a.id === req.params.id || a.slug === req.params.id,
    );
    if (!target) {
      res.status(404).json({error: 'APK record not found.'});
      return;
    }

    const filePath = safeResolveInside(APKS_DIR, target.apkStoredName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({error: 'APK file is missing from storage.'});
      return;
    }

    target.downloads += 1;
    saveDatabase(db);

    const downloadName = sanitizeDownloadFilename(
      target.apkFileName || `${target.slug}_v${target.version}.apk`,
    );
    const stat = fs.statSync(filePath);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadName}"`,
    );
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-MODHUB-SHA256', target.sha256);

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({error: 'Failed to stream APK file.'});
      }
    });
    stream.pipe(res);
  });

  app.get('/api/media/:filename', (req, res) => {
    const ext = path.extname(req.params.filename || '').toLowerCase();
    if (!ALLOWED_IMAGE_EXT.has(ext)) {
      res.status(400).json({error: 'Unsupported media type.'});
      return;
    }
    const filePath = safeResolveInside(MEDIA_DIR, req.params.filename);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({error: 'Media file not found.'});
      return;
    }
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(filePath).pipe(res);
  });

  app.get('/api/updates', async (_req, res) => {
    const db = await loadDatabase();
    res.json({updates: db.updates});
  });

  app.get('/api/requests', async (_req, res) => {
    const db = await loadDatabase();
    // Redact private contactHandle from public status board
    const publicRequests = db.requests.map(({contactHandle: _omit, ...rest}) => rest);
    res.json({requests: publicRequests});
  });

  app.post('/api/requests', async (req, res) => {
    if (!requestSubmitLimiter(getClientIp(req))) {
      res
        .status(429)
        .json({error: 'Too many requests submitted. Please wait a few minutes.'});
      return;
    }

    const appName = String(req.body?.appName || '').trim().slice(0, 100);
    const categoryRaw = String(req.body?.category || 'OTT MODS').trim();
    const requestedVersion = String(req.body?.requestedVersion || 'Latest')
      .trim()
      .slice(0, 40);
    const details = String(req.body?.details || '').trim().slice(0, 1000);
    const contactHandle = String(req.body?.contactHandle || '').trim().slice(0, 60);

    if (appName.length < 2) {
      res.status(400).json({error: 'Please enter a valid app name (at least 2 characters).'});
      return;
    }
    if (!VALID_CATEGORIES.has(categoryRaw)) {
      res.status(400).json({error: 'Please choose a valid category.'});
      return;
    }
    if (details.length < 8) {
      res
        .status(400)
        .json({error: 'Please include brief details about the requested features or version.'});
      return;
    }

    const db = await loadDatabase();
    const now = new Date().toISOString();
    const entry: AppRequest = {
      id: `req-${crypto.randomUUID().slice(0, 8)}`,
      appName,
      category: categoryRaw as AppCategory,
      requestedVersion: requestedVersion || 'Latest',
      details,
      contactHandle,
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };
    db.requests.unshift(entry);
    saveDatabase(db);

    const {contactHandle: _omit, ...publicEntry} = entry;
    res.status(201).json({request: publicEntry});
  });

  // ── Admin Auth Endpoints ─────────────────────────────────────────────────

  app.get('/api/admin/status', async (req, res) => {
    const db = await loadDatabase();
    const envPass = getEnvAdminPassword();
    const source = envPass
      ? 'env'
      : db.adminCredential
        ? 'claimed'
        : 'unconfigured';
    const authenticated = isValidSessionToken(getBearerToken(req));
    res.json({source, authenticated});
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    if (!loginLimiter(getClientIp(req))) {
      res.status(429).json({error: 'Too many attempts. Please wait before retrying.'});
      return;
    }
    const db = await loadDatabase();
    if (getEnvAdminPassword() || db.adminCredential) {
      res.status(409).json({
        error: 'Admin password is already configured. Please sign in instead.',
      });
      return;
    }
    const password = String(req.body?.password || '');
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Admin password must be between 8 and 128 characters.',
      });
      return;
    }
    db.adminCredential = await hashPassword(password);
    saveDatabase(db);
    const token = createSessionToken();
    res.status(201).json({token, source: 'claimed'});
  });

  app.post('/api/admin/login', async (req, res) => {
    if (!loginLimiter(getClientIp(req))) {
      res.status(429).json({error: 'Too many login attempts. Please try again later.'});
      return;
    }
    const password = String(req.body?.password || '');
    if (!password) {
      res.status(400).json({error: 'Password is required.'});
      return;
    }

    const db = await loadDatabase();
    const envPass = getEnvAdminPassword();

    let ok = false;
    if (envPass) {
      ok = verifyPlainSecret(password, envPass);
    } else if (db.adminCredential) {
      ok = await verifyPassword(password, db.adminCredential);
    } else {
      res.status(409).json({
        error: 'No admin password has been set yet. Complete first-run setup.',
      });
      return;
    }

    if (!ok) {
      res.status(401).json({error: 'Invalid admin password.'});
      return;
    }
    const token = createSessionToken();
    res.json({token, source: envPass ? 'env' : 'claimed'});
  });

  app.post('/api/admin/logout', (req, res) => {
    revokeSessionToken(getBearerToken(req));
    res.json({ok: true});
  });

  // ── Admin App Management ─────────────────────────────────────────────────

  app.post('/api/admin/apps', requireAdmin, appUploadFields, async (req, res) => {
    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const allUploaded = [
      ...(filesMap.apk || []),
      ...(filesMap.icon || []),
      ...(filesMap.screenshots || []),
    ];

    try {
      const legalConfirmed =
        String(req.body?.legalConfirmed || '').toLowerCase() === 'true';
      if (!legalConfirmed) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({
          error:
            'You must confirm this APK is legally distributable and does not infringe copyright.',
        });
        return;
      }

      const name = String(req.body?.name || '').trim().slice(0, 80);
      const developer = String(req.body?.developer || 'Community Release')
        .trim()
        .slice(0, 80);
      const packageName = String(req.body?.packageName || '')
        .trim()
        .slice(0, 120);
      const categoryRaw = String(req.body?.category || 'OTT MODS').trim();
      const version = String(req.body?.version || '1.0.0').trim().slice(0, 32);
      const minAndroid = String(req.body?.minAndroid || 'Android 8.0+')
        .trim()
        .slice(0, 40);
      const description = String(req.body?.description || '').trim().slice(0, 2500);
      const changelog = String(req.body?.changelog || 'Initial release uploaded to MOD HUB.')
        .trim()
        .slice(0, 800);
      const legalNote = String(
        req.body?.legalNote ||
          'Confirmed legally distributable open-source / authorized build.',
      )
        .trim()
        .slice(0, 300);
      const customFileSize = String(req.body?.fileSizeLabel || '').trim().slice(0, 32);
      const modFeatures = parseFeatures(req.body?.modFeatures);
      const isTrending = String(req.body?.isTrending || '').toLowerCase() === 'true';
      const isFeatured = String(req.body?.isFeatured || '').toLowerCase() === 'true';

      if (name.length < 2) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({error: 'App name must be at least 2 characters.'});
        return;
      }
      if (!VALID_CATEGORIES.has(categoryRaw)) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({error: 'Invalid category selected.'});
        return;
      }
      if (description.length < 10) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({error: 'Please provide a descriptive app summary.'});
        return;
      }

      const apkFile = filesMap.apk?.[0];
      if (!apkFile) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({error: 'Please attach a valid .apk file to publish.'});
        return;
      }
      if (!hasZipMagicBytes(apkFile.path)) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({
          error:
            'The uploaded file is not a valid ZIP/APK archive. Please upload an authentic .apk package.',
        });
        return;
      }

      const iconFile = filesMap.icon?.[0];
      const iconUrlFromBody = String(req.body?.iconUrl || '').trim();
      const finalIconUrl = iconFile
        ? `/api/media/${iconFile.filename}`
        : isSafeAssetOrHttpUrl(iconUrlFromBody)
          ? iconUrlFromBody
          : '';

      const screenshotFiles = filesMap.screenshots || [];
      const screenshots = screenshotFiles.map((f) => `/api/media/${f.filename}`);

      const sha256 = await sha256File(apkFile.path);
      const now = new Date().toISOString();
      const id = `app-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${slugify(name) || 'app'}-${id.slice(-4)}`;
      const fileSizeBytes = apkFile.size;
      const fileSizeLabel = customFileSize || formatBytes(fileSizeBytes);

      const db = await loadDatabase();
      if (isFeatured) {
        for (const existing of db.apps) existing.isFeatured = false;
      }

      const newApp: ModApp = {
        id,
        slug,
        name,
        packageName: packageName || `org.modhub.${slugify(name).replace(/-/g, '')}`,
        developer,
        category: categoryRaw as AppCategory,
        version,
        minAndroid,
        fileSizeBytes,
        fileSizeLabel,
        description,
        modFeatures: modFeatures.length > 0 ? modFeatures : ['Community-verified build'],
        changelog,
        iconUrl: finalIconUrl,
        accentHue: '#8B5CF6',
        screenshots,
        apkFileName: sanitizeDownloadFilename(apkFile.originalname || `${slug}_v${version}.apk`),
        apkStoredName: apkFile.filename,
        sha256,
        downloads: 0,
        rating: 4.8,
        isTrending,
        isFeatured,
        legalNote,
        createdAt: now,
        updatedAt: now,
        versionHistory: [
          {
            version,
            date: now,
            changelog,
            fileSizeLabel,
          },
        ],
      };

      db.apps.unshift(newApp);
      db.updates.unshift({
        id: `upd-${crypto.randomUUID().slice(0, 8)}`,
        appId: newApp.id,
        appName: newApp.name,
        appIcon: newApp.iconUrl,
        category: newApp.category,
        version: newApp.version,
        type: 'new',
        summary: changelog,
        date: now,
      });
      saveDatabase(db);

      res.status(201).json({app: newApp});
    } catch (err) {
      cleanupUploadedFiles(allUploaded);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to publish app.',
      });
    }
  });

  app.put('/api/admin/apps/:id', requireAdmin, appUploadFields, async (req, res) => {
    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const allUploaded = [
      ...(filesMap.apk || []),
      ...(filesMap.icon || []),
      ...(filesMap.screenshots || []),
    ];

    try {
      const db = await loadDatabase();
      const target = db.apps.find((a) => a.id === req.params.id);
      if (!target) {
        cleanupUploadedFiles(allUploaded);
        res.status(404).json({error: 'App not found.'});
        return;
      }

      const prevVersion = target.version;
      const newVersion = String(req.body?.version ?? target.version).trim().slice(0, 32);
      const name = String(req.body?.name ?? target.name).trim().slice(0, 80);
      const developer = String(req.body?.developer ?? target.developer).trim().slice(0, 80);
      const packageName = String(req.body?.packageName ?? target.packageName)
        .trim()
        .slice(0, 120);
      const categoryRaw = String(req.body?.category ?? target.category).trim();
      const minAndroid = String(req.body?.minAndroid ?? target.minAndroid)
        .trim()
        .slice(0, 40);
      const description = String(req.body?.description ?? target.description)
        .trim()
        .slice(0, 2500);
      const changelog = String(req.body?.changelog ?? target.changelog)
        .trim()
        .slice(0, 800);
      const legalNote = String(req.body?.legalNote ?? target.legalNote)
        .trim()
        .slice(0, 300);

      if (!VALID_CATEGORIES.has(categoryRaw)) {
        cleanupUploadedFiles(allUploaded);
        res.status(400).json({error: 'Invalid category.'});
        return;
      }

      const apkFile = filesMap.apk?.[0];
      if (apkFile) {
        if (!hasZipMagicBytes(apkFile.path)) {
          cleanupUploadedFiles(allUploaded);
          res.status(400).json({
            error: 'Uploaded replacement file is not a valid ZIP/APK archive.',
          });
          return;
        }
        const legalConfirmed =
          String(req.body?.legalConfirmed || '').toLowerCase() === 'true';
        if (!legalConfirmed) {
          cleanupUploadedFiles(allUploaded);
          res.status(400).json({
            error: 'Please confirm the updated APK is legally distributable.',
          });
          return;
        }
        const oldApkPath = safeResolveInside(APKS_DIR, target.apkStoredName);
        if (oldApkPath && fs.existsSync(oldApkPath)) {
          try {
            fs.unlinkSync(oldApkPath);
          } catch {
            // ignore unlink errors
          }
        }
        target.apkStoredName = apkFile.filename;
        target.apkFileName = sanitizeDownloadFilename(
          apkFile.originalname || `${target.slug}_v${newVersion}.apk`,
        );
        target.fileSizeBytes = apkFile.size;
        target.sha256 = await sha256File(apkFile.path);
      }

      const customFileSize = String(req.body?.fileSizeLabel || '').trim().slice(0, 32);
      if (customFileSize) {
        target.fileSizeLabel = customFileSize;
      } else if (apkFile) {
        target.fileSizeLabel = formatBytes(apkFile.size);
      }

      const iconFile = filesMap.icon?.[0];
      if (iconFile) {
        if (target.iconUrl.startsWith('/api/media/')) {
          const oldMedia = safeResolveInside(MEDIA_DIR, target.iconUrl.replace('/api/media/', ''));
          if (oldMedia && fs.existsSync(oldMedia)) {
            try {
              fs.unlinkSync(oldMedia);
            } catch {
              // ignore
            }
          }
        }
        target.iconUrl = `/api/media/${iconFile.filename}`;
      } else if (typeof req.body?.iconUrl === 'string' && req.body.iconUrl.trim()) {
        if (isSafeAssetOrHttpUrl(req.body.iconUrl.trim())) {
          target.iconUrl = req.body.iconUrl.trim();
        }
      }

      const screenshotFiles = filesMap.screenshots || [];
      if (screenshotFiles.length > 0) {
        const added = screenshotFiles.map((f) => `/api/media/${f.filename}`);
        target.screenshots = [...target.screenshots, ...added].slice(0, 6);
      }

      if (req.body?.modFeatures !== undefined) {
        const parsed = parseFeatures(req.body.modFeatures);
        if (parsed.length > 0) target.modFeatures = parsed;
      }

      const isFeatured =
        req.body?.isFeatured !== undefined
          ? String(req.body.isFeatured).toLowerCase() === 'true'
          : target.isFeatured;
      if (isFeatured) {
        for (const existing of db.apps) {
          if (existing.id !== target.id) existing.isFeatured = false;
        }
      }

      const isTrending =
        req.body?.isTrending !== undefined
          ? String(req.body.isTrending).toLowerCase() === 'true'
          : target.isTrending;

      const now = new Date().toISOString();
      target.name = name || target.name;
      target.developer = developer || target.developer;
      target.packageName = packageName || target.packageName;
      target.category = categoryRaw as AppCategory;
      target.version = newVersion || target.version;
      target.minAndroid = minAndroid || target.minAndroid;
      target.description = description || target.description;
      target.changelog = changelog || target.changelog;
      target.legalNote = legalNote || target.legalNote;
      target.isFeatured = isFeatured;
      target.isTrending = isTrending;
      target.updatedAt = now;

      if (apkFile || newVersion !== prevVersion) {
        target.versionHistory.unshift({
          version: target.version,
          date: now,
          changelog: target.changelog,
          fileSizeLabel: target.fileSizeLabel,
        });
        target.versionHistory = target.versionHistory.slice(0, 15);
        db.updates.unshift({
          id: `upd-${crypto.randomUUID().slice(0, 8)}`,
          appId: target.id,
          appName: target.name,
          appIcon: target.iconUrl,
          iconScale: target.iconScale,
          category: target.category,
          version: target.version,
          type: 'update',
          summary: target.changelog,
          date: now,
        });
      }

      saveDatabase(db);
      res.json({app: target});
    } catch (err) {
      cleanupUploadedFiles(allUploaded);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update app.',
      });
    }
  });

  app.delete('/api/admin/apps/:id', requireAdmin, async (req, res) => {
    const db = await loadDatabase();
    const index = db.apps.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      res.status(404).json({error: 'App not found.'});
      return;
    }
    const [removed] = db.apps.splice(index, 1);

    const apkPath = safeResolveInside(APKS_DIR, removed.apkStoredName);
    if (apkPath && fs.existsSync(apkPath)) {
      try {
        fs.unlinkSync(apkPath);
      } catch {
        // ignore
      }
    }
    const mediaUrls = [removed.iconUrl, ...removed.screenshots];
    for (const url of mediaUrls) {
      if (url && url.startsWith('/api/media/')) {
        const mediaPath = safeResolveInside(MEDIA_DIR, url.replace('/api/media/', ''));
        if (mediaPath && fs.existsSync(mediaPath)) {
          try {
            fs.unlinkSync(mediaPath);
          } catch {
            // ignore
          }
        }
      }
    }
    db.updates = db.updates.filter((u) => u.appId !== removed.id);
    saveDatabase(db);
    res.json({ok: true, deletedId: removed.id});
  });

  // ── Admin Requests Management ────────────────────────────────────────────

  app.get('/api/admin/requests', requireAdmin, async (_req, res) => {
    const db = await loadDatabase();
    res.json({requests: db.requests});
  });

  app.patch('/api/admin/requests/:id', requireAdmin, async (req, res) => {
    const db = await loadDatabase();
    const target = db.requests.find((r) => r.id === req.params.id);
    if (!target) {
      res.status(404).json({error: 'Request not found.'});
      return;
    }
    const statusRaw = String(req.body?.status || '').trim();
    if (!VALID_STATUSES.has(statusRaw)) {
      res.status(400).json({error: 'Invalid request status.'});
      return;
    }
    target.status = statusRaw as RequestStatus;
    if (typeof req.body?.adminNote === 'string') {
      target.adminNote = req.body.adminNote.trim().slice(0, 400);
    }
    target.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({request: target});
  });

  app.delete('/api/admin/requests/:id', requireAdmin, async (req, res) => {
    const db = await loadDatabase();
    const index = db.requests.findIndex((r) => r.id === req.params.id);
    if (index === -1) {
      res.status(404).json({error: 'Request not found.'});
      return;
    }
    db.requests.splice(index, 1);
    saveDatabase(db);
    res.json({ok: true});
  });

  // ── Admin Settings (Telegram link, Legal banner, etc.) ───────────────────

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    const db = await loadDatabase();
    const next: StoreSettings = {...db.settings};

    if (typeof req.body?.telegramUrl === 'string') {
      const tg = req.body.telegramUrl.trim();
      if (tg && !isSafeHttpUrl(tg)) {
        res
          .status(400)
          .json({error: 'Telegram URL must start with https:// or http://.'});
        return;
      }
      next.telegramUrl = tg;
    }
    if (typeof req.body?.telegramLabel === 'string') {
      next.telegramLabel = req.body.telegramLabel.trim().slice(0, 80) || next.telegramLabel;
    }
    if (typeof req.body?.supportEmail === 'string') {
      next.supportEmail = req.body.supportEmail.trim().slice(0, 120);
    }
    if (typeof req.body?.announcementText === 'string') {
      next.announcementText = req.body.announcementText.trim().slice(0, 300);
    }
    if (typeof req.body?.legalNotice === 'string') {
      next.legalNotice = req.body.legalNotice.trim().slice(0, 800);
    }

    db.settings = next;
    saveDatabase(db);
    res.json({settings: db.settings});
  });

  // Error handler for multer and API errors
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({error: err.message});
      return;
    }
    const msg = err instanceof Error ? err.message : 'Server error occurred.';
    res.status(400).json({error: msg});
  });

  // Unknown API route
  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API endpoint not found.'});
  });

  // Vite dev middleware or static production assets
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    const indexPath = path.resolve(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOD HUB server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MOD HUB server:', err);
  process.exit(1);
});
