const mongoose = require('mongoose');

const AuthAccountSchema = new mongoose.Schema(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    username: { type: String, default: '' },
    accessTokenEnc: { type: String, required: true },
    refreshTokenEnc: { type: String, default: '' },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    expiresAt: { type: Date, default: null },
    guildsJoined: { type: [String], default: [] },
    failCount: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuthAccount', AuthAccountSchema);
