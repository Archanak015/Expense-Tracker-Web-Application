const Income = require('../models/Income');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../helpers/responseHelper');
const {
  findPaginatedRecords,
  findOwnedRecordById,
  createOwnedRecord,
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
const UPDATABLE_INCOME_FIELDS = [
  'title',
  'description',
  'amount',
  'category',
  'source',
  'date',
  'notes',
  'tags',
  'isRecurring',
  'recurringFrequency',
  'nextRecurringDate',
];

exports.getIncomes = asyncHandler(async (req, res) => {
  const result = await findPaginatedRecords(Income, req.user._id, req.query, {
    populate: CATEGORY_POPULATE,
  });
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
  const income = await findOwnedRecordById(Income, req.params.id, req.user._id, 'Income record', {
    populate: CATEGORY_POPULATE,
  });

  return sendSuccess(res, {
    message: 'Income record retrieved successfully',
    data: income,
  });
});

exports.createIncome = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    amount,
    category,
    source,
    date,
    notes,
    tags,
    isRecurring,
    recurringFrequency,
    nextRecurringDate,
  } = req.body;

  const income = await createOwnedRecord(
    Income,
    req.user._id,
    {
      title,
      description: description || title,
      amount,
      category,
      source: source || '',
      date: date || new Date(),
      notes: notes || '',
      tags: normalizeTags(tags),
      isRecurring: Boolean(isRecurring),
      recurringFrequency: recurringFrequency || (isRecurring ? 'monthly' : 'none'),
      nextRecurringDate: nextRecurringDate || null,
    },
    { categoryType: 'income' }
  );

  recordTransactionMetric('income', income.category);
  if (income.isRecurring && income.nextRecurringDate) {
    await evaluateFinancialAlerts(req.user._id);
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Income added successfully',
    data: income,
  });
});

exports.updateIncome = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.tags !== undefined) {
    payload.tags = normalizeTags(payload.tags);
  }
  const income = await updateOwnedRecord(
    Income,
    req.params.id,
    req.user._id,
    payload,
    UPDATABLE_INCOME_FIELDS,
    'Income record',
    { categoryType: 'income' }
  );

  return sendSuccess(res, {
    message: 'Income updated successfully',
    data: income,
  });
});

exports.deleteIncome = asyncHandler(async (req, res) => {
  await deleteOwnedRecord(Income, req.params.id, req.user._id, 'Income record');
  return sendSuccess(res, {
    message: 'Income deleted successfully',
    data: {},
  });
});

exports.exportIncomes = asyncHandler(async (req, res) => {
  const csv = await exportTransactionsCsv(Income, req.user._id, req.query, 'income');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="income-export.csv"');
  return res.status(200).send(csv);
});

exports.importIncomes = asyncHandler(async (req, res) => {
  const result = await importTransactionsFromCsv(Income, req.user._id, req.body.csv, 'income');
  return sendSuccess(res, {
    statusCode: 201,
    message: `Imported ${result.importedCount} income records`,
    data: result,
  });
});
