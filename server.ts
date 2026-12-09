import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const isBundledServer = __filename.endsWith('.js');
const isProd = process.env.NODE_ENV === 'production' || isBundledServer;

const rawPort = process.env.PORT;
const isNamedPipe = Boolean(rawPort && Number.isNaN(Number(rawPort)));
const PORT: string | number = rawPort ? (isNamedPipe ? rawPort : Number(rawPort)) : 3000;

// Allow up to 12MB JSON bodies for cover & gallery image uploads
app.use(express.json({ limit: '12mb' }));

function findDistPath(): string {
  const candidates = [
    __dirname,
    path.resolve(__dirname, 'dist'),
    path.resolve(process.cwd(), 'dist'),
    path.resolve(__dirname, '../dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), 'dist');
}

function findPublicPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public'),
    path.resolve(__dirname, 'public'),
    path.resolve(__dirname, '../public'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  return candidates[0];
}

function canWriteDirectory(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write_probe_${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves a persistent uploads directory OUTSIDE the ephemeral Hostinger release folder
 * (`versions/<build-uuid>`) so deploying new Git updates NEVER wipes previously uploaded photos.
 */
function resolvePersistentUploadsDir(): string {
  const explicitDir = process.env.UPLOADS_DIR?.trim();
  if (explicitDir && canWriteDirectory(explicitDir)) {
    return explicitDir;
  }

  if (isProd) {
    const homeDir = os.homedir();
    if (homeDir && homeDir !== '/' && homeDir !== process.cwd()) {
      const persistentHomeUploads = path.join(homeDir, '.holisticspa_uploads');
      if (canWriteDirectory(persistentHomeUploads)) {
        return persistentHomeUploads;
      }
    }
  }

  const fallback = path.join(findPublicPath(), 'uploads');
  try {
    fs.mkdirSync(fallback, { recursive: true });
  } catch (err) {
    console.warn('Could not pre-create uploads directory:', err);
  }
  return fallback;
}

const uploadsDir = resolvePersistentUploadsDir();
const legacyPublicUploadsDir = path.join(findPublicPath(), 'uploads');

// Serve persistent uploads first, with fallback to any bundled public/uploads files
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));
if (legacyPublicUploadsDir !== uploadsDir && fs.existsSync(legacyPublicUploadsDir)) {
  app.use('/uploads', express.static(legacyPublicUploadsDir, { maxAge: '7d' }));
}

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Direct cover & gallery image upload endpoint (used by the Admin Editor)
app.post('/api/upload', (req, res) => {
  try {
    const { dataUrl, fileName } = req.body ?? {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Formato de imagen inválido. Usa JPG, PNG o WebP.' });
      return;
    }

    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'No se pudo procesar el archivo de imagen.' });
      return;
    }

    const mimeType = match[1].toLowerCase();
    const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Solo se admiten imágenes JPG, PNG o WebP.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    const maxBytes = 8 * 1024 * 1024;
    if (buffer.length > maxBytes) {
      res.status(413).json({ error: 'La imagen supera el límite de 8 MB.' });
      return;
    }

    const safeBase =
      String(fileName || 'cover')
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40) || 'cover';

    const finalName = `${safeBase}_${Date.now()}${ext}`;
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, finalName), buffer);

    res.status(200).json({ url: `/uploads/${finalName}` });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Error interno al guardar la imagen.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: isProd ? 'production' : 'development',
    persistentUploads: uploadsDir !== legacyPublicUploadsDir,
  });
});

function startListening() {
  const server = isNamedPipe
    ? app.listen(PORT as string, () => {
        console.log(`Server listening on socket ${PORT}`);
      })
    : app.listen(PORT as number, '0.0.0.0', () => {
        console.log(
          `Server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'dev'})`,
        );
      });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
      console.log(`Port ${PORT} already managed externally.`);
      return;
    }
    console.error('Server error:', err);
  });
}

if (isProd) {
  // 100% synchronous production setup (ZERO top-level await for Hostinger/Passenger require(esm))
  const distPath = findDistPath();
  const publicPath = findPublicPath();

  // Serve hashed static assets with caching, but NEVER cache index.html across Hostinger deploys
  app.use(
    express.static(distPath, {
      index: false,
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
      },
    }),
  );
  if (fs.existsSync(publicPath)) {
    app.use(express.static(publicPath, { index: false, maxAge: '1d' }));
  }

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const indexFile = path.join(distPath, 'index.html');
    if (fs.existsSync(indexFile)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(indexFile);
    } else {
      res.status(503).send('Build pendiente: ejecuta npm run build.');
    }
  });

  startListening();
} else {
  // Development mode with Vite middleware (no top-level await)
  void (async () => {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });

    startListening();
  })();
}

export default app;
export { app };
