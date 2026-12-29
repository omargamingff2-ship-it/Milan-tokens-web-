require('dotenv').config();

function validateConfig() {
  const required = ['clientId', 'mongoUri', 'encryptionKey'];
  const missing = required.filter((k) => !module.exports[k]);
  if (missing.length) {
    throw new Error(`[CONFIG] Missing required env vars: ${missing.join(', ')}`);
  }
  const rawKey = module.exports.encryptionKey;
  const buf = /^[0-9a-fA-F]{64}$/.test(rawKey)
    ? Buffer.from(rawKey, 'hex')
    : Buffer.from(rawKey, 'base64');
  if (buf.length !== 32) {
    throw new Error('[CONFIG] TOKEN_ENCRYPTION_KEY must be exactly 32 bytes (64 hex chars).');
  }
}

module.exports = {
  clientId: process.env.CLIENT_ID,
  mongoUri: process.env.MONGO_URI,
  encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,
  web: {
    publicUrl: process.env.PUBLIC_URL || `http://127.0.0.1:${process.env.PORT || process.env.OAUTH_PORT || 3000}`,
  },
  oauth: {
    clientSecret: process.env.OAUTH_CLIENT_SECRET || '',
    redirectUri: process.env.OAUTH_REDIRECT_URI || 'http://127.0.0.1:3000/callback',
    port: Number(process.env.PORT || process.env.OAUTH_PORT || 3000),
  },
  brand: {
    name: 'Milan Tokens',
    subtitle: 'متجر الرصيد والأعضاء',
  },
  validateConfig,
};
