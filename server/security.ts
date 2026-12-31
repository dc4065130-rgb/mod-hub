import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface ScryptCredential {
  salt: string;
  hash: string;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessions = new Map<string, {expiresAt: number}>();

export function hashPassword(password: string): Promise<ScryptCredential> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve({salt, hash: derivedKey.toString('hex')});
    });
  });
}

export function verifyPassword(
  password: string,
  cred: ScryptCredential,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, cred.salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      const expected = Buffer.from(cred.hash, 'hex');
      if (expected.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(expected, derivedKey));
    });
  });
}

export function verifyPlainSecret(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  purgeExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {expiresAt: Date.now() + SESSION_TTL_MS});
  return token;
}

export function isValidSessionToken(token: string | undefined): boolean {
  if (!token || typeof token !== 'string' || token.length < 32) return false;
  const entry = sessions.get(token);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function revokeSessionToken(token: string | undefined): void {
  if (token) sessions.delete(token);
}

function purgeExpiredSessions(): void {
  const now = Date.now();
  for (const [token, info] of sessions.entries()) {
    if (now > info.expiresAt) sessions.delete(token);
  }
}

export function createRateLimiter(maxAttempts: number, windowMs: number) {
  const buckets = new Map<string, {count: number; resetAt: number}>();
  return function checkLimit(key: string): boolean {
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      buckets.set(key, {count: 1, resetAt: now + windowMs});
      return true;
    }
    if (bucket.count >= maxAttempts) {
      return false;
    }
    bucket.count += 1;
    return true;
  };
}

export function safeResolveInside(baseDir: string, fileName: string): string | null {
  const normalizedBase = path.resolve(baseDir);
  const safeName = path.basename(fileName);
  if (!safeName || safeName === '.' || safeName === '..') return null;
  const resolved = path.resolve(normalizedBase, safeName);
  if (!resolved.startsWith(normalizedBase + path.sep)) return null;
  return resolved;
}

export function hasZipMagicBytes(filePath: string): boolean {
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, buf, 0, 4, 0);
    if (bytesRead < 4) return false;
    // PK\x03\x04, PK\x05\x06 (empty zip), or PK\x07\x08 (spanned zip)
    return (
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      ((buf[2] === 0x03 && buf[3] === 0x04) ||
        (buf[2] === 0x05 && buf[3] === 0x06) ||
        (buf[2] === 0x07 && buf[3] === 0x08))
    );
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close errors
      }
    }
  }
}

export function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeAssetOrHttpUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  if (raw.startsWith('/src/assets/') || raw.startsWith('/api/media/')) {
    return !raw.includes('..');
  }
  return isSafeHttpUrl(raw);
}

export function sanitizeDownloadFilename(raw: string): string {
  const base = raw
    .replace(/[\r\n"\\/:*?<>|]/g, '-')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 80);
  if (!base) return 'modhub_app.apk';
  return base.toLowerCase().endsWith('.apk') ? base : `${base}.apk`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
