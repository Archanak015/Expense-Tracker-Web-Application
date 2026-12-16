const mongoose = require('mongoose');
const { BUDGET_STATUS } = require('../constants');
const { getMonthDateRange, toMonthKey } = require('../helpers/dateHelper');

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: 'Monthly Budget',
      maxlength: [100, 'Budget name cannot exceed 100 characters'],
    },
    month: {
      type: String,
      required: [true, 'Month (YYYY-MM) is required'],
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Overall',
    },
    categoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    limit: {
      type: Number,
      required: [true, 'Budget limit is required'],
      min: [1, 'Budget limit must be at least 1'],
      validate: {
        validator: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 1,
        message: 'Budget limit must be a valid positive number',
      },
    },
    remainingBudget: {
      type: Number,
      default: null,
      min: 0,
    },
    usagePercentage: {
      type: Number,
      default: 0,
      min: 0,
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    alertThreshold: {
      type: Number,
      min: [10, 'Alert threshold must be at least 10%'],
      max: [100, 'Alert threshold cannot exceed 100%'],
      default: 80,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

budgetSchema.index({ user: 1, month: 1, category: 1 }, { unique: true });
budgetSchema.index({ user: 1, startDate: 1, endDate: 1 });

budgetSchema.pre('validate', function syncBudgetWindow(next) {
  if (!this.month && this.startDate) {
    this.month = toMonthKey(this.startDate);
  }
  if (this.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(this.month)) {
    const { start, end } = getMonthDateRange(this.month);
    if (!this.startDate || (!this.isNew && this.isModified('month'))) {
      this.startDate = start;
    }
    if (!this.endDate || (!this.isNew && this.isModified('month'))) {
      this.endDate = new Date(end.getTime() - 1);
    }
  }
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    return next(new Error('Budget end date cannot be earlier than start date'));
  }
  if (this.remainingBudget === null && typeof this.limit === 'number') {
    this.remainingBudget = this.limit;
  }
  return next();
});

budgetSchema.virtual('isOverall').get(function isOverall() {
  return this.category === 'Overall';
});

budgetSchema.virtual('monthlyLimit').get(function getMonthlyLimit() {
  return this.limit;
});

budgetSchema.methods.calculateUsage = function calculateUsage(spentAmount = 0) {
  const spent = Number(Number(spentAmount).toFixed(2));
  const remaining = Math.max(0, Number((this.limit - spent).toFixed(2)));
  const percentUsed = this.limit > 0 ? Number(((spent / this.limit) * 100).toFixed(1)) : 0;

  let status = BUDGET_STATUS.OK;
  if (percentUsed >= 100) status = BUDGET_STATUS.EXCEEDED;
  else if (percentUsed >= (this.alertThreshold || 80)) status = BUDGET_STATUS.WARNING;

  return {
    ...this.toObject(),
    spent,
    remaining,
    remainingBudget: remaining,
    usagePercentage: percentUsed,
    overAmount: spent > this.limit ? Number((spent - this.limit).toFixed(2)) : 0,
    percentUsed,
    status,
  };
};

budgetSchema.statics.findByUserAndMonth = function findByUserAndMonth(userId, month) {
  const query = { user: userId };
  if (month) query.month = month;
  return this.find(query).sort({ month: -1, category: 1 });
};

module.exports = mongoose.model('Budget', budgetSchema);
