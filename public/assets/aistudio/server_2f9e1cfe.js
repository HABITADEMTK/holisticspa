/**
 * Hostinger Production Entry Point (Direct Node.js / Alternative)
 * Brenda Hernández Exclusive Platform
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
