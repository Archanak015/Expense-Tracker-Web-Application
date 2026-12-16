const mongoose = require('mongoose');
const { toMonthKey } = require('../helpers/dateHelper');

const incomeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Income title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Income amount must be greater than 0'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      default: 'Salary',
    },
    source: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Source cannot exceed 100 characters'],
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

incomeSchema.index({ user: 1, date: -1 });
incomeSchema.index({ user: 1, category: 1 });

incomeSchema.virtual('monthKey').get(function getMonthKey() {
  return this.date ? toMonthKey(this.date) : null;
});

incomeSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id,
    title: this.title,
    amount: this.amount,
    category: this.category,
    date: this.date,
    monthKey: this.monthKey,
  };
};

module.exports = mongoose.model('Income', incomeSchema);
