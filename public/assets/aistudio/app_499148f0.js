/**
 * Hostinger Express Application Entry Point
 * Brenda Hernández Exclusive Platform
 *
 * Configured specifically for Hostinger's Application type: Express and Entry file: app.js
 */
import app from './dist/server.js';
import fs from 'fs';

try {
  fs.writeFileSync('debug_hostinger.txt', `Hostinger Brenda Platform booted successfully at ${new Date().toISOString()}\nPORT=${process.env.PORT || 3000}\nNODE_ENV=${process.env.NODE_ENV}\n`);
} catch (e) {}

// Prevent uncaught exceptions from terminating the Node process in Hostinger
process.on('uncaughtException', (err) => {
  if (err && (err.code === 'EADDRINUSE' || err.code === 'EACCES')) {
    console.log('[Hostinger] Port already managed by supervisor.');
    return;
  }
  console.error('[Hostinger Process Warning]:', err);
});

export default app;
export { app };
