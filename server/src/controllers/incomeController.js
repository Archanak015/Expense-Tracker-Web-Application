const Income = require('../models/Income');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { paginateModel } = require('../utils/queryBuilder');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');

exports.getIncomes = asyncHandler(async (req, res) => {
  const result = await paginateModel(Income, req.user._id, req.query);
  return sendSuccess(res, {
    message: 'Income records retrieved successfully',
    data: result.data,
    extra: {
      total: result.total,
      totalAmount: result.totalAmount,
      page: result.page,
      limit: result.limit,
      pages: result.pages,
    },
  });
});

exports.getIncomeById = asyncHandler(async (req, res) => {
  const income = await Income.findById(req.params.id);
  if (!income) {
    throw new ApiError(404, 'Income record not found');
  }
  authorizeOwnership(income.user, req.user._id, 'income record');

  return sendSuccess(res, {
    message: 'Income record retrieved successfully',
    data: income,
  });
});

exports.createIncome = asyncHandler(async (req, res) => {
  const { title, amount, category, source, date, notes, isRecurring } = req.body;

  const income = await Income.create({
    user: req.user._id,
    title,
    amount,
    category,
    source: source || '',
    date: date || new Date(),
    notes: notes || '',
    isRecurring: Boolean(isRecurring),
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Income added successfully',
    data: income,
  });
});

exports.updateIncome = asyncHandler(async (req, res) => {
  const income = await Income.findById(req.params.id);
  if (!income) {
    throw new ApiError(404, 'Income record not found');
  }
  authorizeOwnership(income.user, req.user._id, 'income record');

  const updatable = ['title', 'amount', 'category', 'source', 'date', 'notes', 'isRecurring'];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      income[field] = req.body[field];
    }
  }
  await income.save();

  return sendSuccess(res, {
    message: 'Income updated successfully',
    data: income,
  });
});

exports.deleteIncome = asyncHandler(async (req, res) => {
  const income = await Income.findById(req.params.id);
  if (!income) {
    throw new ApiError(404, 'Income record not found');
  }
  authorizeOwnership(income.user, req.user._id, 'income record');

  await income.deleteOne();
  return sendSuccess(res, {
    message: 'Income deleted successfully',
    data: {},
  });
});
