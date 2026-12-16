const mongoose = require('mongoose');
const { toMonthKey } = require('../helpers/dateHelper');

/**
 * Shared Mongoose schema definitions and helpers for financial transaction collections
 * (Income and Expense) to avoid duplicate validation, indexing, and aggregation logic.
 */
function positiveAmountField(label = 'Amount') {
  return {
    type: Number,
    required: [true, `${label} is required`],
    min: [0.01, `${label} must be greater than 0`],
    validate: {
      validator: (v) => typeof v === 'number' && Number.isFinite(v) && v > 0,
      message: `${label} must be a valid positive number`,
    },
  };
}

function validDateField() {
  return {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now,
    validate: {
      validator: (v) => v instanceof Date && !Number.isNaN(v.getTime()),
      message: 'Date must be a valid calendar date',
    },
  };
}

function categoryRefField() {
  return {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null,
    index: true,
  };
}

function attachTransactionBehaviors(schema) {
  schema.index({ user: 1, date: -1 });
  schema.index({ user: 1, category: 1, date: -1 });
  schema.index({ user: 1, amount: -1 });
  schema.index(
    { title: 'text', description: 'text', notes: 'text', category: 'text' },
    {
      name: 'transaction_text_search',
      weights: { title: 10, description: 6, category: 4, notes: 2 },
    }
  );

  schema.pre('validate', function syncDescriptionAndTitle(next) {
    if (!this.title && this.description) {
      this.title = this.description.slice(0, 120);
    } else if (this.title && !this.description) {
      this.description = this.title;
    }
    return next();
  });

  schema.virtual('monthKey').get(function getMonthKey() {
    return this.date ? toMonthKey(this.date) : null;
  });

  schema.statics.getTotalByUser = async function getTotalByUser(userId, dateRange = {}) {
    const match = { user: new mongoose.Types.ObjectId(userId) };
    if (dateRange.start || dateRange.end) {
      match.date = {};
      if (dateRange.start) match.date.$gte = new Date(dateRange.start);
      if (dateRange.end) match.date.$lt = new Date(dateRange.end);
    }

    const [row] = await this.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    return {
      total: Number((row?.total || 0).toFixed(2)),
      count: row?.count || 0,
    };
  };
}

module.exports = {
  positiveAmountField,
  validDateField,
  categoryRefField,
  attachTransactionBehaviors,
};
