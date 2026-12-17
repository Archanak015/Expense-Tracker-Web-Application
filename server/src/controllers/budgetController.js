const Budget = require('../models/Budget');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { computeBudgetUsage } = require('../services/budgetAlertService');
const { resolveCategoryReference } = require('../services/databaseService');
const { authorizeOwnership } = require('../middleware/authMiddleware');
const { sendSuccess } = require('../helpers/responseHelper');
const { invalidateUserCache } = require('../utils/cacheService');

exports.getBudgets = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.month) {
    filter.month = req.query.month;
  }

  const budgets = await Budget.find(filter).sort({ month: -1, category: 1 });
  const enriched = await computeBudgetUsage(req.user._id, budgets);

  return sendSuccess(res, {
    message: 'Budgets retrieved successfully',
    data: enriched,
  });
});

exports.getBudgetById = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }
  authorizeOwnership(budget.user, req.user._id, 'budget');

  const [enriched] = await computeBudgetUsage(req.user._id, [budget]);

  return sendSuccess(res, {
    message: 'Budget retrieved successfully',
    data: enriched,
  });
});

exports.createBudget = asyncHandler(async (req, res) => {
  const { name, month, category = 'Overall', limit, alertThreshold = 80 } = req.body;

  const existing = await Budget.findOne({
    user: req.user._id,
    month,
    category,
  });

  if (existing) {
    throw new ApiError(409, `A budget for ${category} in ${month} already exists`);
  }

  const categoryRef = await resolveCategoryReference(req.user._id, category, 'expense');
  const budget = await Budget.create({
    user: req.user._id,
    name: name || `${category} Budget`,
    month,
    category,
    categoryRef,
    limit,
    alertThreshold,
  });

  const [enriched] = await computeBudgetUsage(req.user._id, [budget]);
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Budget created successfully',
    data: enriched,
  });
});

exports.updateBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }
  authorizeOwnership(budget.user, req.user._id, 'budget');

  const updatable = ['name', 'month', 'category', 'limit', 'alertThreshold'];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      budget[field] = req.body[field];
    }
  }
  if (req.body.category !== undefined) {
    budget.categoryRef = await resolveCategoryReference(req.user._id, budget.category, 'expense');
  }
  await budget.save();

  const [enriched] = await computeBudgetUsage(req.user._id, [budget]);
  invalidateUserCache(req.user._id);

  return sendSuccess(res, {
    message: 'Budget updated successfully',
    data: enriched,
  });
});

exports.deleteBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findById(req.params.id);
  if (!budget) {
    throw new ApiError(404, 'Budget not found');
  }
  authorizeOwnership(budget.user, req.user._id, 'budget');

  await budget.deleteOne();
  invalidateUserCache(req.user._id);
  return sendSuccess(res, {
    message: 'Budget deleted successfully',
    data: {},
  });
});
