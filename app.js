/**
 * Hostinger Express Application Entry Point
 * Configured for Hostinger Application type: Express and Entry file: app.js
 */
import app from './dist/server.js';
import fs from 'fs';

try {
  fs.writeFileSync(
    'debug_hostinger.txt',
    `Hostinger Puebla Platform booted successfully at ${new Date().toISOString()}\nPORT=${process.env.PORT || 3000}\nNODE_ENV=${process.env.NODE_ENV || 'production'}\n`,
  );
} catch {
  // Ignore if filesystem is read-only
}

process.on('uncaughtException', (err) => {
  if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
    console.log('[Hostinger] Port already managed by supervisor.');
    return;
  }
  console.error('[Hostinger Process Warning]:', err);
});

export default app;
export { app };
