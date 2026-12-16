const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../helpers/responseHelper');
const {
  getMonthlyAnalytics,
  getCategoryAnalytics,
  getIncomeVsExpenseAnalytics,
  getSavingsTrendAnalytics,
  getBudgetUsageAnalytics,
  getDashboardSummary,
} = require('../services/analyticsService');

exports.getMonthly = asyncHandler(async (req, res) => {
  const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
  const data = await getMonthlyAnalytics(req.user._id, months);
  return sendSuccess(res, {
    message: 'Monthly analytics retrieved successfully',
    data,
  });
});

exports.getCategories = asyncHandler(async (req, res) => {
  const data = await getCategoryAnalytics(req.user._id, req.query.month);
  return sendSuccess(res, {
    message: 'Category analytics retrieved successfully',
    data,
  });
});

exports.getIncomeVsExpense = asyncHandler(async (req, res) => {
  const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
  const data = await getIncomeVsExpenseAnalytics(req.user._id, months);
  return sendSuccess(res, {
    message: 'Income vs expense comparison retrieved successfully',
    data,
  });
});

exports.getSavingsTrend = asyncHandler(async (req, res) => {
  const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
  const data = await getSavingsTrendAnalytics(req.user._id, months);
  return sendSuccess(res, {
    message: 'Savings trend retrieved successfully',
    data,
  });
});

exports.getBudgetUsage = asyncHandler(async (req, res) => {
  const data = await getBudgetUsageAnalytics(req.user._id, req.query.month);
  return sendSuccess(res, {
    message: 'Budget usage analytics retrieved successfully',
    data,
  });
});

exports.getDashboard = asyncHandler(async (req, res) => {
  const data = await getDashboardSummary(req.user._id, req.query.month);
  return sendSuccess(res, {
    message: 'Dashboard summary retrieved successfully',
    data,
  });
});
