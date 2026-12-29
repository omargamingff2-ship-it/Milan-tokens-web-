const crypto = require('crypto');
const config = require('../config');

function getKey() {
  const raw = config.encryptionKey;
  if (!raw) throw new Error('TOKEN_ENCRYPTION_KEY missing');
  const buf = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, 'hex')
    : Buffer.from(raw, 'base64');
  if (buf.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes');
  return buf;
}

function encryptText(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return {
    accessTokenEnc: enc.toString('hex'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
}

function decryptText(doc) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(doc.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(doc.authTag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(doc.accessTokenEnc, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

module.exports = { encryptText, decryptText };
