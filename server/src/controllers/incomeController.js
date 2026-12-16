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

const CATEGORY_POPULATE = { path: 'categoryRef', select: 'name icon color type' };
const UPDATABLE_INCOME_FIELDS = [
  'title',
  'description',
  'amount',
  'category',
  'source',
  'date',
  'notes',
  'isRecurring',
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
  const income = await findOwnedRecordById(
    Income,
    req.params.id,
    req.user._id,
    'Income record',
    { populate: CATEGORY_POPULATE }
  );

  return sendSuccess(res, {
    message: 'Income record retrieved successfully',
    data: income,
  });
});

exports.createIncome = asyncHandler(async (req, res) => {
  const { title, description, amount, category, source, date, notes, isRecurring } = req.body;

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
      isRecurring: Boolean(isRecurring),
    },
    { categoryType: 'income' }
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Income added successfully',
    data: income,
  });
});

exports.updateIncome = asyncHandler(async (req, res) => {
  const income = await updateOwnedRecord(
    Income,
    req.params.id,
    req.user._id,
    req.body,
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
