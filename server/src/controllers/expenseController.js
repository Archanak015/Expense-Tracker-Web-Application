const Expense = require('../models/Expense');
const asyncHandler = require('../utils/asyncHandler');
const { evaluateBudgetAlerts } = require('../services/budgetAlertService');
const { sendSuccess } = require('../helpers/responseHelper');
const {
  findPaginatedRecords,
  findOwnedRecordById,
  createExpenseWithBudgetSync,
  updateOwnedRecord,
  deleteOwnedRecord,
} = require('../services/databaseService');

const CATEGORY_POPULATE = { path: 'categoryRef', select: 'name icon color type' };
const UPDATABLE_EXPENSE_FIELDS = [
  'title',
  'description',
  'amount',
  'category',
  'paymentMethod',
  'date',
  'notes',
  'isRecurring',
];

exports.getExpenses = asyncHandler(async (req, res) => {
  const result = await findPaginatedRecords(Expense, req.user._id, req.query, {
    populate: CATEGORY_POPULATE,
  });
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
  const expense = await findOwnedRecordById(
    Expense,
    req.params.id,
    req.user._id,
    'Expense record',
    { populate: CATEGORY_POPULATE }
  );

  return sendSuccess(res, {
    message: 'Expense record retrieved successfully',
    data: expense,
  });
});

exports.createExpense = asyncHandler(async (req, res) => {
  const { title, description, amount, category, paymentMethod, date, notes, isRecurring } =
    req.body;

  const { expense, alerts } = await createExpenseWithBudgetSync(req.user._id, {
    title,
    description: description || title,
    amount,
    category,
    paymentMethod: paymentMethod || 'Card',
    date: date || new Date(),
    notes: notes || '',
    isRecurring: Boolean(isRecurring),
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Expense added successfully',
    data: expense,
    extra: { alerts },
  });
});

exports.updateExpense = asyncHandler(async (req, res) => {
  const expense = await updateOwnedRecord(
    Expense,
    req.params.id,
    req.user._id,
    req.body,
    UPDATABLE_EXPENSE_FIELDS,
    'Expense record',
    { categoryType: 'expense' }
  );

  const alerts = await evaluateBudgetAlerts(req.user._id, expense.date, expense.category);

  return sendSuccess(res, {
    message: 'Expense updated successfully',
    data: expense,
    extra: { alerts },
  });
});

exports.deleteExpense = asyncHandler(async (req, res) => {
  await deleteOwnedRecord(Expense, req.params.id, req.user._id, 'Expense record');
  return sendSuccess(res, {
    message: 'Expense deleted successfully',
    data: {},
  });
});
