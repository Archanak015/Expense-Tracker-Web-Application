const mongoose = require('mongoose');
const { BUDGET_STATUS } = require('../constants');

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
    limit: {
      type: Number,
      required: [true, 'Budget limit is required'],
      min: [1, 'Budget limit must be at least 1'],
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

budgetSchema.virtual('isOverall').get(function isOverall() {
  return this.category === 'Overall';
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
    overAmount: spent > this.limit ? Number((spent - this.limit).toFixed(2)) : 0,
    percentUsed,
    status,
  };
};

module.exports = mongoose.model('Budget', budgetSchema);
