const { startStandaloneWebServer } = require('./src/oauthServer');

let server = null;

startStandaloneWebServer().catch((err) => {
  console.error('[WEB_BOOT_ERR]', err);
  process.exit(1);
});

async function shutdown(signal) {
  console.log(`[WEB_SHUTDOWN] ${signal}`);
  try {
    if (server) server.close();
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
