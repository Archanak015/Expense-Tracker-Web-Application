const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('../constants');
const {
  positiveAmountField,
  validDateField,
  categoryRefField,
  sharedTransactionMetaFields,
  attachTransactionBehaviors,
} = require('./sharedFields');

const expenseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    amount: positiveAmountField('Expense amount'),
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      default: 'Others',
    },
    categoryRef: categoryRefField(),
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'Card',
    },
    date: validDateField(),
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
    ...sharedTransactionMetaFields(),
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

attachTransactionBehaviors(expenseSchema);
expenseSchema.index({ user: 1, paymentMethod: 1, date: -1 });

expenseSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id,
    title: this.title,
    description: this.description,
    amount: this.amount,
    category: this.category,
    categoryRef: this.categoryRef,
    paymentMethod: this.paymentMethod,
    date: this.date,
    monthKey: this.monthKey,
  };
};

module.exports = mongoose.model('Expense', expenseSchema);
