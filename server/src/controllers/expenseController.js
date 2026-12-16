const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { paginateModel } = require('../utils/queryBuilder');
const { evaluateBudgetAlerts } = require('../services/budgetAlertService');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');

exports.getExpenses = asyncHandler(async (req, res) => {
  const result = await paginateModel(Expense, req.user._id, req.query);
  return sendSuccess(res, {
    message: 'Expenses retrieved successfully',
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

exports.getExpenseById = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    throw new ApiError(404, 'Expense record not found');
  }
  authorizeOwnership(expense.user, req.user._id, 'expense record');

  return sendSuccess(res, {
    message: 'Expense record retrieved successfully',
    data: expense,
  });
});

exports.createExpense = asyncHandler(async (req, res) => {
  const { title, amount, category, paymentMethod, date, notes, isRecurring } = req.body;

  const expense = await Expense.create({
    user: req.user._id,
    title,
    amount,
    category,
    paymentMethod: paymentMethod || 'Card',
    date: date || new Date(),
    notes: notes || '',
    isRecurring: Boolean(isRecurring),
  });

  const alerts = await evaluateBudgetAlerts(req.user._id, expense.date, expense.category);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Expense added successfully',
    data: expense,
    extra: { alerts },
  });
});

exports.updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    throw new ApiError(404, 'Expense record not found');
  }
  authorizeOwnership(expense.user, req.user._id, 'expense record');

  const updatable = ['title', 'amount', 'category', 'paymentMethod', 'date', 'notes', 'isRecurring'];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      expense[field] = req.body[field];
    }
  }
  await expense.save();

  const alerts = await evaluateBudgetAlerts(req.user._id, expense.date, expense.category);

  return sendSuccess(res, {
    message: 'Expense updated successfully',
    data: expense,
    extra: { alerts },
  });
});

exports.deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) {
    throw new ApiError(404, 'Expense record not found');
  }
  authorizeOwnership(expense.user, req.user._id, 'expense record');

  await expense.deleteOne();
  return sendSuccess(res, {
    message: 'Expense deleted successfully',
    data: {},
  });
});
