const mongoose = require('mongoose');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Notification = require('../models/Notification');
const { computeBudgetUsage } = require('./budgetAlertService');
const { buildMonthKeys, getMonthDateRange } = require('../helpers/dateHelper');

function buildMonthlyTotalsPipeline(objectUserId, startDate) {
  return [
    { $match: { user: objectUserId, date: { $gte: startDate } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

function buildCategoryBreakdownPipeline(match) {
  return [
    { $match: match },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { total: -1 } },
  ];
}

async function getMonthlyAnalytics(userId, monthsCount = 6) {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const monthKeys = buildMonthKeys(monthsCount);
  const firstMonthStart = getMonthDateRange(monthKeys[0]).start;

  const [incomeAgg, expenseAgg] = await Promise.all([
    Income.aggregate(buildMonthlyTotalsPipeline(objectUserId, firstMonthStart)),
    Expense.aggregate(buildMonthlyTotalsPipeline(objectUserId, firstMonthStart)),
  ]);

  const incomeMap = Object.fromEntries(incomeAgg.map((i) => [i._id, i.total]));
  const expenseMap = Object.fromEntries(expenseAgg.map((e) => [e._id, e.total]));

  return monthKeys.map((month) => {
    const income = Number((incomeMap[month] || 0).toFixed(2));
    const expenses = Number((expenseMap[month] || 0).toFixed(2));
    const savings = Number((income - expenses).toFixed(2));
    return { month, income, expenses, savings };
  });
}

async function getCategoryAnalytics(userId, month) {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const match = { user: objectUserId };
  if (month) {
    const { start, end } = getMonthDateRange(month);
    match.date = { $gte: start, $lt: end };
  }

  const [expenseCategories, incomeCategories] = await Promise.all([
    Expense.aggregate(buildCategoryBreakdownPipeline(match)),
    Income.aggregate(buildCategoryBreakdownPipeline(match)),
  ]);

  const totalExpense = expenseCategories.reduce((sum, item) => sum + item.total, 0);
  const totalIncome = incomeCategories.reduce((sum, item) => sum + item.total, 0);

  return {
    expenseCategories: expenseCategories.map((c) => ({
      category: c._id,
      total: Number(c.total.toFixed(2)),
      count: c.count,
      percentage: totalExpense > 0 ? Number(((c.total / totalExpense) * 100).toFixed(1)) : 0,
    })),
    incomeCategories: incomeCategories.map((c) => ({
      category: c._id,
      total: Number(c.total.toFixed(2)),
      count: c.count,
      percentage: totalIncome > 0 ? Number(((c.total / totalIncome) * 100).toFixed(1)) : 0,
    })),
  };
}

async function getIncomeVsExpenseAnalytics(userId, monthsCount = 6) {
  const series = await getMonthlyAnalytics(userId, monthsCount);
  const totals = series.reduce(
    (acc, item) => ({
      totalIncome: Number((acc.totalIncome + item.income).toFixed(2)),
      totalExpenses: Number((acc.totalExpenses + item.expenses).toFixed(2)),
      netSavings: Number((acc.netSavings + item.savings).toFixed(2)),
    }),
    { totalIncome: 0, totalExpenses: 0, netSavings: 0 }
  );

  return {
    months: monthsCount,
    totals,
    series,
  };
}

/**
 * Compute monthly net savings, savings rate percentage, and cumulative savings trend.
 */
async function getSavingsTrendAnalytics(userId, monthsCount = 6) {
  const series = await getMonthlyAnalytics(userId, monthsCount);
  let cumulative = 0;

  return series.map((point) => {
    cumulative = Number((cumulative + point.savings).toFixed(2));
    const savingsRate =
      point.income > 0 ? Number(((point.savings / point.income) * 100).toFixed(1)) : 0;
    return {
      ...point,
      savingsRate,
      cumulativeSavings: cumulative,
    };
  });
}

/**
 * Aggregate budget usage breakdown for a user and optional month.
 */
async function getBudgetUsageAnalytics(userId, month) {
  const budgets = await Budget.findByUserAndMonth(userId, month);
  const enriched = await computeBudgetUsage(userId, budgets);

  const summary = enriched.reduce(
    (acc, item) => ({
      totalLimit: Number((acc.totalLimit + item.limit).toFixed(2)),
      totalSpent: Number((acc.totalSpent + item.spent).toFixed(2)),
      totalRemaining: Number((acc.totalRemaining + item.remaining).toFixed(2)),
      alertsCount: acc.alertsCount + (item.status === 'ok' ? 0 : 1),
    }),
    { totalLimit: 0, totalSpent: 0, totalRemaining: 0, alertsCount: 0 }
  );

  return { summary, budgets: enriched };
}

async function getDashboardSummary(userId, month) {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const activeMonth =
    month || `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const { start, end } = getMonthDateRange(activeMonth);

  const [
    allIncomeAgg,
    allExpenseAgg,
    monthIncomeAgg,
    monthExpenseAgg,
    recentExpenses,
    recentIncome,
    budgets,
    unreadAlerts,
    monthlyTrend,
    categories,
  ] = await Promise.all([
    Income.aggregate([
      { $match: { user: objectUserId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { user: objectUserId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Income.aggregate([
      { $match: { user: objectUserId, date: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { user: objectUserId, date: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.find({ user: userId })
      .select('title description amount category categoryRef paymentMethod date')
      .populate('categoryRef', 'name icon color')
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Income.find({ user: userId })
      .select('title description amount category categoryRef source date')
      .populate('categoryRef', 'name icon color')
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Budget.find({ user: userId, month: activeMonth }),
    Notification.countUnread(userId),
    getMonthlyAnalytics(userId, 6),
    getCategoryAnalytics(userId, activeMonth),
  ]);

  const totalIncomeAllTime = Number((allIncomeAgg[0]?.total || 0).toFixed(2));
  const totalExpensesAllTime = Number((allExpenseAgg[0]?.total || 0).toFixed(2));
  const currentBalance = Number((totalIncomeAllTime - totalExpensesAllTime).toFixed(2));

  const monthlyIncome = Number((monthIncomeAgg[0]?.total || 0).toFixed(2));
  const monthlyExpenses = Number((monthExpenseAgg[0]?.total || 0).toFixed(2));
  const monthlySavings = Number((monthlyIncome - monthlyExpenses).toFixed(2));
  const savingsRate =
    monthlyIncome > 0 ? Number(((monthlySavings / monthlyIncome) * 100).toFixed(1)) : 0;

  const budgetProgress = await computeBudgetUsage(userId, budgets);

  const recentTransactions = [
    ...recentIncome.map((i) => ({ ...i, type: 'income' })),
    ...recentExpenses.map((e) => ({ ...e, type: 'expense' })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return {
    month: activeMonth,
    summary: {
      totalIncome: monthlyIncome,
      totalExpenses: monthlyExpenses,
      currentBalance,
      savings: monthlySavings,
      savingsRate,
      allTimeIncome: totalIncomeAllTime,
      allTimeExpenses: totalExpensesAllTime,
      unreadAlerts,
    },
    budgetProgress,
    recentTransactions,
    monthlyTrend,
    categories,
  };
}

module.exports = {
  buildMonthlyTotalsPipeline,
  buildCategoryBreakdownPipeline,
  getMonthlyAnalytics,
  getCategoryAnalytics,
  getIncomeVsExpenseAnalytics,
  getSavingsTrendAnalytics,
  getBudgetUsageAnalytics,
  getDashboardSummary,
};
