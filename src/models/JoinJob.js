const mongoose = require('mongoose');

const JoinLogEntrySchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    type: { type: String, enum: ['ok', 'fail', 'info', 'warn'], default: 'info' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const JoinJobSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    discordId: { type: String, required: true, index: true },
    guildId: { type: String, required: true, index: true },
    guildName: { type: String, default: '' },
    mode: { type: String, enum: ['fast', 'slow'], default: 'fast' },
    discoveryLabel: { type: String, default: 'Discovery (Fast)' },
    stockAtStart: { type: Number, default: 0 },
    requested: { type: Number, required: true },
    joined: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    processed: { type: Number, default: 0 },
    refunded: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['running', 'completed', 'cancelled', 'failed'],
      default: 'running',
      index: true,
    },
    statusMessage: { type: String, default: 'جاري بدء التدخيل...' },
    logs: { type: [JoinLogEntrySchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('JoinJob', JoinJobSchema);
