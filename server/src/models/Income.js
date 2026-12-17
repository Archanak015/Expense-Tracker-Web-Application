const mongoose = require('mongoose');
const {
  positiveAmountField,
  validDateField,
  categoryRefField,
  sharedTransactionMetaFields,
  attachTransactionBehaviors,
} = require('./sharedFields');

const incomeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Income title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    amount: positiveAmountField('Income amount'),
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      default: 'Salary',
    },
    categoryRef: categoryRefField(),
    source: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Source cannot exceed 100 characters'],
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

attachTransactionBehaviors(incomeSchema);

incomeSchema.methods.toSummary = function toSummary() {
  return {
    id: this._id,
    title: this.title,
    description: this.description,
    amount: this.amount,
    category: this.category,
    categoryRef: this.categoryRef,
    date: this.date,
    monthKey: this.monthKey,
  };
};

module.exports = mongoose.model('Income', incomeSchema);
