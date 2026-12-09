import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Allow up to 12MB JSON bodies for cover image uploads
app.use(express.json({ limit: '12mb' }));

// Resolve uploads directory reliably in both dev and bundled dist/server.js
function resolveUploadsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'public/uploads'),
    path.resolve(__dirname, 'public/uploads'),
    path.resolve(__dirname, '../public/uploads'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  const target = candidates[0];
  fs.mkdirSync(target, { recursive: true });
  return target;
}

const uploadsDir = resolveUploadsDir();
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Direct cover image upload endpoint (used by the Admin Editor)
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

    const safeBase = String(fileName || 'cover')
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
  res.json({ ok: true });
});

async function setupFrontend() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Fallback for client routes (/puebla/landing1..5)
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
  } else {
    const distCandidates = [
      path.resolve(process.cwd(), 'dist'),
      path.resolve(__dirname, 'dist'),
      path.resolve(__dirname),
    ];
    const distPath =
      distCandidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ||
      distCandidates[0];

    app.use(express.static(distPath, { maxAge: '1d' }));

    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

await setupFrontend();

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Port ${PORT} already in use (managed externally).`);
    return;
  }
  console.error('Server error:', err);
});

export default app;
export { app };
