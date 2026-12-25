import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let robotsTxtContent = 'User-agent: *\nAllow: /\n';
let sitemapXmlContent = '';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectProjectFiles(rootDir: string): { relPath: string; absPath: string }[] {
  const allowedTopFiles = new Set([
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'vercel.json',
    'index.html',
    'metadata.json',
    '.env.example',
    '.gitignore',
    'server.ts',
  ]);
  const allowedDirs = new Set(['src', 'public']);
  const results: { relPath: string; absPath: string }[] = [];

  for (const name of allowedTopFiles) {
    const absPath = path.join(rootDir, name);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      results.push({ relPath: name, absPath });
    }
  }

  function walkDir(currentAbs: string, currentRel: string) {
    const entries = fs.readdirSync(currentAbs, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const nextAbs = path.join(currentAbs, entry.name);
      const nextRel = `${currentRel}/${entry.name}`;
      if (entry.isDirectory()) {
        walkDir(nextAbs, nextRel);
      } else if (entry.isFile()) {
        results.push({ relPath: nextRel, absPath: nextAbs });
      }
    }
  }

  for (const dirName of allowedDirs) {
    const absDir = path.join(rootDir, dirName);
    if (fs.existsSync(absDir) && fs.statSync(absDir).isDirectory()) {
      walkDir(absDir, dirName);
    }
  }

  return results;
}

function createProjectZipBuffer(rootDir: string): Buffer {
  const files = collectProjectFiles(rootDir);
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.absPath);
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);
    const nameBuf = Buffer.from(file.relPath, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(robotsTxtContent);
  });

  app.get('/sitemap.xml', (_req, res) => {
    if (!sitemapXmlContent.trim()) {
      res
        .status(404)
        .type('text/plain')
        .send('No sitemap.xml configured yet. Add your sitemap XML in Site Admin.');
      return;
    }
    res.type('application/xml').send(sitemapXmlContent);
  });

  app.get('/api/download-project-zip', (_req, res) => {
    try {
      const zipBuf = createProjectZipBuffer(__dirname);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="aegisgrid-vercel-project.zip"'
      );
      res.send(zipBuf);
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to package project archive.' });
    }
  });

  app.post('/api/site-state', (req, res) => {
    const body = req.body as {
      robotsTxtContent?: string;
      sitemapXmlContent?: string;
    };
    if (typeof body.robotsTxtContent === 'string') {
      robotsTxtContent = body.robotsTxtContent;
    }
    if (typeof body.sitemapXmlContent === 'string') {
      sitemapXmlContent = body.sitemapXmlContent;
    }
    res.json({ ok: true });
  });

  app.post('/api/audit-request', (req, res) => {
    const { fullName, workEmail, organization, scope } = req.body as Record<string, string>;
    if (!fullName?.trim() || !workEmail?.trim() || !organization?.trim()) {
      res.status(400).json({ ok: false, error: 'Missing required fields.' });
      return;
    }
    res.json({
      ok: true,
      receivedAt: new Date().toISOString(),
      scope: scope || 'Security Audit',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AegisGrid server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
