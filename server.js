/**
 * Hostinger Production Entry Point (Alternative Entry File: server.js)
 */
import app from './dist/server.js';

process.on('uncaughtException', (err) => {
  if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
    console.log('[Hostinger] Port already managed by supervisor.');
    return;
  }
  console.error('[Hostinger Process Warning]:', err);
});

export default app;
export { app };
