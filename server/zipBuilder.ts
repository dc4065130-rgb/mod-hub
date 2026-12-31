import fs from 'fs';
import path from 'path';

export interface ZipEntry {
  name: string;
  content: Buffer;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a standards-compliant uncompressed ZIP archive buffer.
 * Android APK files are ZIP containers; this creates verifiable sample
 * open-source/homebrew APK bundles with valid PK\x03\x04 magic bytes.
 */
export function buildZipBuffer(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const data = entry.content;
    const crc = crc32(data);
    const size = data.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed
    localHeader.writeUInt16LE(0, 6); // Flags
    localHeader.writeUInt16LE(0, 8); // Compression method (0 = store)
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0x5421, 12); // Mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // Extra length

    localParts.push(localHeader, nameBuf, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0, 8); // Flags
    centralHeader.writeUInt16LE(0, 10); // Compression method
    centralHeader.writeUInt16LE(0, 12); // Mod time
    centralHeader.writeUInt16LE(0x5421, 14); // Mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra length
    centralHeader.writeUInt16LE(0, 32); // File comment length
    centralHeader.writeUInt16LE(0, 34); // Disk start
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDirBuffer = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central dir signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuffer, eocd]);
}

export function writeSampleApkPackage(
  targetPath: string,
  meta: {
    name: string;
    packageName: string;
    version: string;
    developer: string;
    category: string;
    modFeatures: string[];
    legalNote: string;
  },
): number {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true});
  }

  const readme = [
    `MOD HUB Verified Community Package`,
    `=================================`,
    `App Name: ${meta.name}`,
    `Package:  ${meta.packageName}`,
    `Version:  ${meta.version}`,
    `Author:   ${meta.developer}`,
    `Category: ${meta.category}`,
    ``,
    `Included MOD Enhancements:`,
    ...meta.modFeatures.map((f) => `- ${f}`),
    ``,
    `Legal Notice:`,
    meta.legalNote,
    ``,
    `Note: This sample package is a lightweight unsigned metadata archive`,
    `seeded for store testing and verification. Admins can upload full`,
    `legally distributable signed Android APK builds in the Admin Panel.`,
  ].join('\n');

  const manifestSummary = [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<!-- Legally distributable sample manifest descriptor -->`,
    `<manifest package="${meta.packageName.replace(/[^a-zA-Z0-9._-]/g, '')}" versionName="${meta.version.replace(/[^a-zA-Z0-9._-]/g, '')}">`,
    `  <application label="${meta.name.replace(/[<>&"]/g, '')}" />`,
    `</manifest>`,
  ].join('\n');

  // Include a small padding payload so download progress feels authentic yet stays compact on disk
  const assetPayload = Buffer.from(
    JSON.stringify(
      {
        store: 'MOD HUB',
        package: meta.packageName,
        version: meta.version,
        license: 'Community / Open-Source / Authorized Build',
        features: meta.modFeatures,
      },
      null,
      2,
    ),
    'utf8',
  );

  const zipBuf = buildZipBuffer([
    {name: 'README.txt', content: Buffer.from(readme, 'utf8')},
    {name: 'AndroidManifest.xml.txt', content: Buffer.from(manifestSummary, 'utf8')},
    {name: 'META-INF/MODHUB.json', content: assetPayload},
    {name: 'LICENSE.txt', content: Buffer.from(meta.legalNote, 'utf8')},
  ]);

  fs.writeFileSync(targetPath, zipBuf);
  return zipBuf.length;
}
