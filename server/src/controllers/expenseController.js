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
const { normalizeTags } = require('../utils/csvHelper');
const {
  exportTransactionsCsv,
  importTransactionsFromCsv,
} = require('../services/transactionCsvService');
const { evaluateFinancialAlerts } = require('../services/financialAlertService');
const { recordTransactionMetric } = require('../middleware/metricsMiddleware');

const CATEGORY_POPULATE = { path: 'categoryRef', select: 'name icon color type' };
const UPDATABLE_EXPENSE_FIELDS = [
  'title',
  'description',
  'amount',
  'category',
  'paymentMethod',
  'date',
  'notes',
  'tags',
  'isRecurring',
  'recurringFrequency',
  'nextRecurringDate',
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
  const {
    title,
    description,
    amount,
    category,
    paymentMethod,
    date,
    notes,
    tags,
    isRecurring,
    recurringFrequency,
    nextRecurringDate,
  } = req.body;

  const { expense, alerts } = await createExpenseWithBudgetSync(req.user._id, {
    title,
    description: description || title,
    amount,
    category,
    paymentMethod: paymentMethod || 'Card',
    date: date || new Date(),
    notes: notes || '',
    tags: normalizeTags(tags),
    isRecurring: Boolean(isRecurring),
    recurringFrequency: recurringFrequency || (isRecurring ? 'monthly' : 'none'),
    nextRecurringDate: nextRecurringDate || null,
  });

  recordTransactionMetric('expense', expense.category);
  const financialAlerts = await evaluateFinancialAlerts(req.user._id);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Expense added successfully',
    data: expense,
    extra: { alerts: [...alerts, ...financialAlerts] },
  });
});

exports.updateExpense = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.tags !== undefined) {
    payload.tags = normalizeTags(payload.tags);
  }
  const expense = await updateOwnedRecord(
    Expense,
    req.params.id,
    req.user._id,
    payload,
    UPDATABLE_EXPENSE_FIELDS,
    'Expense record',
    { categoryType: 'expense' }
  );

  const alerts = await evaluateBudgetAlerts(req.user._id, expense.date, expense.category);
  const financialAlerts = await evaluateFinancialAlerts(req.user._id);

  return sendSuccess(res, {
    message: 'Expense updated successfully',
    data: expense,
    extra: { alerts: [...alerts, ...financialAlerts] },
  });
});

exports.deleteExpense = asyncHandler(async (req, res) => {
  await deleteOwnedRecord(Expense, req.params.id, req.user._id, 'Expense record');
  return sendSuccess(res, {
    message: 'Expense deleted successfully',
    data: {},
  });
});

exports.exportExpenses = asyncHandler(async (req, res) => {
  const csv = await exportTransactionsCsv(Expense, req.user._id, req.query, 'expense');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="expenses-export.csv"');
  return res.status(200).send(csv);
});

exports.importExpenses = asyncHandler(async (req, res) => {
  const result = await importTransactionsFromCsv(Expense, req.user._id, req.body.csv, 'expense');
  const financialAlerts = await evaluateFinancialAlerts(req.user._id);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Imported ${result.importedCount} expense records`,
    data: { ...result, alertsCount: financialAlerts.length },
  });
});
