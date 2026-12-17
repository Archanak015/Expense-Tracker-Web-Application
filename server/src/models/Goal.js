const mongoose = require('mongoose');
const { GOAL_STATUSES } = require('../constants');

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: [100, 'Goal title cannot exceed 100 characters'],
    },
    targetAmount: {
      type: Number,
      required: [true, 'Target amount is required'],
      min: [1, 'Target amount must be at least 1'],
    },
    currentAmount: {
      type: Number,
      default: 0,
      min: [0, 'Current amount cannot be negative'],
    },
    targetDate: {
      type: Date,
      required: [true, 'Target date is required'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Emergency Fund',
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    status: {
      type: String,
      enum: GOAL_STATUSES,
      default: 'active',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Notes cannot exceed 300 characters'],
    },
    milestonesNotified: {
      type: [Number],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

goalSchema.index({ user: 1, status: 1, targetDate: 1 });

goalSchema.virtual('remainingAmount').get(function getRemainingAmount() {
  return Number(Math.max(0, this.targetAmount - this.currentAmount).toFixed(2));
});

goalSchema.virtual('completionPercentage').get(function getCompletionPercentage() {
  if (!this.targetAmount || this.targetAmount <= 0) return 0;
  return Number(Math.min(100, (this.currentAmount / this.targetAmount) * 100).toFixed(1));
});

goalSchema.pre('save', function syncCompletionStatus(next) {
  if (this.currentAmount >= this.targetAmount) {
    this.status = 'completed';
  }
  return next();
});

goalSchema.methods.contribute = async function contribute(amount) {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Contribution amount must be greater than 0');
  }
  this.currentAmount = Number((this.currentAmount + numericAmount).toFixed(2));
  if (this.currentAmount >= this.targetAmount) {
    this.status = 'completed';
  }
  return this.save();
};

module.exports = mongoose.model('Goal', goalSchema);
