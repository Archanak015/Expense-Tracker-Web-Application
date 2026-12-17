const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { CURRENCIES, PASSWORD_HISTORY_LIMIT, USER_ROLES } = require('../constants');
const { env } = require('../config/env');

const sessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    userAgent: { type: String, default: 'Unknown device' },
    ip: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { _id: false }
);

const passwordHistorySchema = new mongoose.Schema(
  {
    hash: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      trim: true,
      maxlength: [40, 'First name cannot exceed 40 characters'],
      default: '',
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [40, 'Last name cannot exceed 40 characters'],
      default: '',
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    passwordHistory: {
      type: [passwordHistorySchema],
      default: [],
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: Date.now,
    },
    passwordExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + env.passwordExpiresDays * 24 * 60 * 60 * 1000),
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'user',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    occupation: {
      type: String,
      trim: true,
      default: '',
    },
    currency: {
      type: String,
      enum: CURRENCIES,
      default: 'USD',
    },
    monthlySavingsGoal: {
      type: Number,
      min: 0,
      default: 0,
    },
    notificationsEnabled: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    suspendedReason: {
      type: String,
      default: '',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
      select: false,
    },
    emailVerificationExpire: {
      type: Date,
      select: false,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    lockUntil: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    sessions: {
      type: [sessionSchema],
      default: [],
      select: false,
    },
    refreshTokenHash: {
      type: String,
      select: false,
    },
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpire: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.password;
        delete ret.passwordHistory;
        delete ret.sessions;
        delete ret.refreshTokenHash;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.emailVerificationToken;
        delete ret.emailVerificationExpire;
        delete ret.failedLoginAttempts;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

userSchema.index({ isActive: 1, role: 1 });
userSchema.index({ lockUntil: 1 });

userSchema.virtual('fullName').get(function getFullName() {
  if (this.firstName || this.lastName) {
    return [this.firstName, this.lastName].filter(Boolean).join(' ').trim();
  }
  return this.name || '';
});

userSchema.virtual('initials').get(function getInitials() {
  const source = this.fullName || this.name;
  if (!source) return 'U';
  return source
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
});

userSchema.virtual('incomes', {
  ref: 'Income',
  localField: '_id',
  foreignField: 'user',
});

userSchema.virtual('expenses', {
  ref: 'Expense',
  localField: '_id',
  foreignField: 'user',
});

userSchema.virtual('budgets', {
  ref: 'Budget',
  localField: '_id',
  foreignField: 'user',
});

userSchema.virtual('notifications', {
  ref: 'Notification',
  localField: '_id',
  foreignField: 'user',
});

userSchema.pre('validate', function syncNameParts(next) {
  if (this.name && (!this.firstName || this.isModified('name'))) {
    const parts = this.name.trim().split(/\s+/);
    this.firstName = parts[0] || '';
    if (!this.lastName || this.isModified('name')) {
      this.lastName = parts.slice(1).join(' ');
    }
  } else if (!this.name && (this.firstName || this.lastName)) {
    this.name = [this.firstName, this.lastName].filter(Boolean).join(' ').trim();
  }
  return next();
});

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  const hashed = await bcrypt.hash(this.password, salt);
  this.password = hashed;
  this.passwordChangedAt = new Date();
  this.passwordExpiresAt = new Date(Date.now() + env.passwordExpiresDays * 24 * 60 * 60 * 1000);

  const existingHistory = Array.isArray(this.passwordHistory) ? this.passwordHistory : [];
  this.passwordHistory = [{ hash: hashed, changedAt: new Date() }, ...existingHistory].slice(
    0,
    PASSWORD_HISTORY_LIMIT
  );
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isPasswordReused = async function isPasswordReused(candidatePassword) {
  if (this.password && (await bcrypt.compare(candidatePassword, this.password))) {
    return true;
  }
  const history = Array.isArray(this.passwordHistory) ? this.passwordHistory : [];
  for (const entry of history) {
    if (entry.hash && (await bcrypt.compare(candidatePassword, entry.hash))) {
      return true;
    }
  }
  return false;
};

userSchema.methods.isPasswordExpired = function isPasswordExpired() {
  return Boolean(this.passwordExpiresAt && this.passwordExpiresAt.getTime() <= Date.now());
};

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

userSchema.methods.recordFailedLogin = function recordFailedLogin(
  maxAttempts = env.lockoutMaxAttempts,
  lockDurationMs = env.lockoutDurationMs
) {
  this.failedLoginAttempts = (this.failedLoginAttempts || 0) + 1;
  if (this.failedLoginAttempts >= maxAttempts) {
    this.lockUntil = new Date(Date.now() + lockDurationMs);
    return true;
  }
  return false;
};

userSchema.methods.resetLoginAttempts = function resetLoginAttempts() {
  this.failedLoginAttempts = 0;
  this.lockUntil = null;
};

userSchema.methods.createPasswordResetToken = function createPasswordResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  this.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
  return rawToken;
};

userSchema.methods.createEmailVerificationToken = function createEmailVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  this.emailVerificationToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  this.emailVerificationExpire = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return rawToken;
};

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

userSchema.methods.setRefreshToken = function setRefreshToken(rawRefreshToken) {
  this.refreshTokenHash = rawRefreshToken ? hashToken(rawRefreshToken) : undefined;
};

userSchema.methods.matchesRefreshToken = function matchesRefreshToken(rawRefreshToken) {
  if (!this.refreshTokenHash || !rawRefreshToken) return false;
  return this.refreshTokenHash === hashToken(rawRefreshToken);
};

userSchema.methods.addSession = function addSession({
  sessionId,
  rawRefreshToken,
  userAgent = 'Unknown device',
  ip = '',
  ttlMs = 30 * 24 * 60 * 60 * 1000,
}) {
  const now = Date.now();
  const active = (Array.isArray(this.sessions) ? this.sessions : []).filter(
    (s) => s.expiresAt && s.expiresAt.getTime() > now && s.sessionId !== sessionId
  );
  active.push({
    sessionId,
    tokenHash: hashToken(rawRefreshToken),
    userAgent: String(userAgent).slice(0, 180),
    ip: String(ip).slice(0, 64),
    createdAt: new Date(now),
    lastUsedAt: new Date(now),
    expiresAt: new Date(now + ttlMs),
  });
  this.sessions = active.slice(-5);
  this.setRefreshToken(rawRefreshToken);
};

userSchema.methods.rotateSession = function rotateSession({
  sessionId,
  oldRawToken,
  newRawToken,
  userAgent = '',
  ip = '',
  ttlMs = 30 * 24 * 60 * 60 * 1000,
}) {
  const incomingHash = hashToken(oldRawToken);
  const sessions = Array.isArray(this.sessions) ? this.sessions : [];

  if (sessions.length > 0 && sessionId) {
    const idx = sessions.findIndex((s) => s.sessionId === sessionId);
    if (idx === -1) {
      return 'reuse_detected';
    }
    if (sessions[idx].tokenHash !== incomingHash) {
      return 'reuse_detected';
    }
    sessions[idx].tokenHash = hashToken(newRawToken);
    sessions[idx].lastUsedAt = new Date();
    sessions[idx].expiresAt = new Date(Date.now() + ttlMs);
    if (userAgent) sessions[idx].userAgent = String(userAgent).slice(0, 180);
    if (ip) sessions[idx].ip = String(ip).slice(0, 64);
    this.setRefreshToken(newRawToken);
    return 'rotated';
  }

  if (this.matchesRefreshToken(oldRawToken)) {
    this.setRefreshToken(newRawToken);
    return 'rotated';
  }

  return 'reuse_detected';
};

userSchema.methods.removeSession = function removeSession(sessionId) {
  if (!Array.isArray(this.sessions)) return false;
  const before = this.sessions.length;
  this.sessions = this.sessions.filter((s) => s.sessionId !== sessionId);
  if (this.sessions.length === 0) {
    this.refreshTokenHash = undefined;
  }
  return this.sessions.length < before;
};

userSchema.methods.revokeAllSessions = function revokeAllSessions() {
  this.sessions = [];
  this.refreshTokenHash = undefined;
};

userSchema.methods.markLogin = function markLogin() {
  this.lastLoginAt = new Date();
  return this;
};

userSchema.statics.findByEmail = function findByEmail(email, includeSecrets = false) {
  const query = this.findOne({
    email: String(email || '')
      .toLowerCase()
      .trim(),
  });
  if (includeSecrets) {
    query.select('+password +refreshTokenHash +sessions +failedLoginAttempts +passwordHistory');
  }
  return query;
};

userSchema.statics.findActiveById = function findActiveById(id) {
  return this.findOne({ _id: id, isActive: true, isSuspended: false }).lean();
};

module.exports = mongoose.model('User', userSchema);
