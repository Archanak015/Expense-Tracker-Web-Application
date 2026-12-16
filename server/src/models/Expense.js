const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('../constants');
const { toMonthKey } = require('../helpers/dateHelper');

const expenseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Expense amount must be greater than 0'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      default: 'Others',
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'Card',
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

expenseSchema.index({ user: 1, date: -1 });
expenseSchema.index({ user: 1, category: 1 });

expenseSchema.virtual('monthKey').get(function getMonthKey() {
  return this.date ? toMonthKey(this.date) : null;
});

expenseSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id,
    title: this.title,
    amount: this.amount,
    category: this.category,
    paymentMethod: this.paymentMethod,
    date: this.date,
    monthKey: this.monthKey,
  };
};

module.exports = mongoose.model('Expense', expenseSchema);
