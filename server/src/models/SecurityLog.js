const mongoose = require('mongoose');
const { SECURITY_EVENTS } = require('../constants');

const securityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    event: {
      type: String,
      enum: SECURITY_EVENTS,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
    },
    ip: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
    path: {
      type: String,
      default: '',
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

securityLogSchema.index({ createdAt: -1 });
securityLogSchema.index({ event: 1, createdAt: -1 });
securityLogSchema.index({ user: 1, createdAt: -1 });
// Automatically expire routine audit logs after 180 days to bound storage growth
securityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

module.exports = mongoose.model('SecurityLog', securityLogSchema);
