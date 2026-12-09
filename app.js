/**
 * Hostinger Express Application Entry Point
 */
import app from './dist/server.js';

process.on('uncaughtException', (err) => {
  if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
    return;
  }
  console.error('[Hostinger Process Warning]:', err);
});

export default app;
export { app };
