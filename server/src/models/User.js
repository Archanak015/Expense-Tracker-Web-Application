const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { CURRENCIES, USER_ROLES } = require('../constants');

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
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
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
        delete ret.refreshTokenHash;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpire;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

userSchema.index({ isActive: 1, role: 1 });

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

// Relationship virtuals for User -> domain collections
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
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.createPasswordResetToken = function createPasswordResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  this.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
  return rawToken;
};

userSchema.methods.setRefreshToken = function setRefreshToken(rawRefreshToken) {
  this.refreshTokenHash = rawRefreshToken
    ? crypto.createHash('sha256').update(rawRefreshToken).digest('hex')
    : undefined;
};

userSchema.methods.matchesRefreshToken = function matchesRefreshToken(rawRefreshToken) {
  if (!this.refreshTokenHash || !rawRefreshToken) return false;
  const incomingHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
  return this.refreshTokenHash === incomingHash;
};

userSchema.methods.markLogin = function markLogin() {
  this.lastLoginAt = new Date();
  return this;
};

userSchema.statics.findByEmail = function findByEmail(email, includeSecrets = false) {
  const query = this.findOne({ email: String(email || '').toLowerCase().trim() });
  if (includeSecrets) {
    query.select('+password +refreshTokenHash');
  }
  return query;
};

userSchema.statics.findActiveById = function findActiveById(id) {
  return this.findOne({ _id: id, isActive: true }).lean();
};

module.exports = mongoose.model('User', userSchema);
