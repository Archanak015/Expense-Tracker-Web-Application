const mongoose = require('mongoose');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');
const Notification = require('../models/Notification');
const { computeBudgetUsage } = require('./budgetAlertService');
const { buildMonthKeys, getMonthDateRange } = require('../helpers/dateHelper');
const { analyticsCache, buildCacheKey } = require('../utils/cacheService');

function buildYearlyTotalsPipeline(objectUserId, startYearDate) {
  return [
    { $match: { user: objectUserId, date: { $gte: startYearDate } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y', date: '$date', timezone: 'UTC' } },
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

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
  const cacheKey = buildCacheKey(userId, 'monthly', String(monthsCount));
  const cached = analyticsCache.get(cacheKey);
  if (cached) return cached;

  const objectUserId = new mongoose.Types.ObjectId(userId);
  const monthKeys = buildMonthKeys(monthsCount);
  const firstMonthStart = getMonthDateRange(monthKeys[0]).start;

  const [incomeAgg, expenseAgg] = await Promise.all([
    Income.aggregate(buildMonthlyTotalsPipeline(objectUserId, firstMonthStart)),
    Expense.aggregate(buildMonthlyTotalsPipeline(objectUserId, firstMonthStart)),
  ]);

  const incomeMap = Object.fromEntries(incomeAgg.map((i) => [i._id, i.total]));
  const expenseMap = Object.fromEntries(expenseAgg.map((e) => [e._id, e.total]));

  const result = monthKeys.map((month) => {
    const income = Number((incomeMap[month] || 0).toFixed(2));
    const expenses = Number((expenseMap[month] || 0).toFixed(2));
    const savings = Number((income - expenses).toFixed(2));
    return { month, income, expenses, savings };
  });
  return analyticsCache.set(cacheKey, result);
}

async function getYearlyComparison(userId, yearsCount = 3) {
  const cacheKey = buildCacheKey(userId, 'yearly', String(yearsCount));
  const cached = analyticsCache.get(cacheKey);
  if (cached) return cached;

  const currentYear = new Date().getUTCFullYear();
  const years = Array.from({ length: yearsCount }, (_, i) =>
    String(currentYear - (yearsCount - 1 - i))
  );
  const startYearDate = new Date(Date.UTC(Number(years[0]), 0, 1));
  const objectUserId = new mongoose.Types.ObjectId(userId);

  const [incomeAgg, expenseAgg] = await Promise.all([
    Income.aggregate(buildYearlyTotalsPipeline(objectUserId, startYearDate)),
    Expense.aggregate(buildYearlyTotalsPipeline(objectUserId, startYearDate)),
  ]);

  const incomeMap = Object.fromEntries(incomeAgg.map((i) => [i._id, i.total]));
  const expenseMap = Object.fromEntries(expenseAgg.map((e) => [e._id, e.total]));

  const result = years.map((year) => {
    const income = Number((incomeMap[year] || 0).toFixed(2));
    const expenses = Number((expenseMap[year] || 0).toFixed(2));
    const savings = Number((income - expenses).toFixed(2));
    const savingsRate = income > 0 ? Number(((savings / income) * 100).toFixed(1)) : 0;
    return { year, income, expenses, savings, savingsRate };
  });
  return analyticsCache.set(cacheKey, result);
}

async function getCategoryAnalytics(userId, month) {
  const cacheKey = buildCacheKey(userId, 'categories', month || 'all');
  const cached = analyticsCache.get(cacheKey);
  if (cached) return cached;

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

  const result = {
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
  return analyticsCache.set(cacheKey, result);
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

function generateFinancialInsights({
  monthlyIncome,
  monthlyExpenses,
  savingsRate,
  budgetProgress,
  topCategories,
  goalsSummary,
}) {
  const insights = [];

  if (monthlyIncome > 0) {
    if (savingsRate >= 20) {
      insights.push({
        level: 'positive',
        title: 'Strong Savings Momentum',
        detail: `You saved ${savingsRate}% of your monthly income, exceeding the 20% target.`,
      });
    } else if (monthlyExpenses > monthlyIncome) {
      insights.push({
        level: 'warning',
        title: 'Negative Monthly Cash Flow',
        detail: `Monthly expenses ($${monthlyExpenses.toFixed(2)}) exceed income ($${monthlyIncome.toFixed(2)}).`,
      });
    } else {
      insights.push({
        level: 'info',
        title: 'Savings Optimization Opportunity',
        detail: `Current savings rate is ${savingsRate}%. Trimming top variable expenses can lift this toward 20%.`,
      });
    }
  }

  if (topCategories.length > 0) {
    const top = topCategories[0];
    insights.push({
      level: 'info',
      title: `Top Spending: ${top.category}`,
      detail: `${top.category} accounts for ${top.percentage}% ($${top.total.toFixed(2)}) of your expenses this period.`,
    });
  }

  const exceededCount = budgetProgress.filter((b) => b.status === 'exceeded').length;
  const warningCount = budgetProgress.filter((b) => b.status === 'warning').length;
  if (exceededCount > 0) {
    insights.push({
      level: 'warning',
      title: `${exceededCount} Budget Limit Exceeded`,
      detail: `Review ${exceededCount} overspent budget(s) to bring monthly cash flow back under control.`,
    });
  } else if (warningCount > 0) {
    insights.push({
      level: 'info',
      title: `${warningCount} Budget Near Threshold`,
      detail: `${warningCount} budget(s) have crossed their warning threshold.`,
    });
  }

  if (goalsSummary.activeCount > 0) {
    insights.push({
      level: 'positive',
      title: 'Savings Goals In Progress',
      detail: `${goalsSummary.activeCount} active goal(s) are ${goalsSummary.overallProgress}% funded overall.`,
    });
  }

  return insights;
}

async function getDashboardSummary(userId, month) {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const activeMonth =
    month || `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const cacheKey = buildCacheKey(userId, 'dashboard', activeMonth);
  const cached = analyticsCache.get(cacheKey);
  if (cached) return cached;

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
    goals,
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
      .select('title description amount category categoryRef paymentMethod date tags isRecurring')
      .populate('categoryRef', 'name icon color')
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Income.find({ user: userId })
      .select('title description amount category categoryRef source date tags isRecurring')
      .populate('categoryRef', 'name icon color')
      .sort({ date: -1 })
      .limit(5)
      .lean(),
    Budget.find({ user: userId, month: activeMonth }),
    Notification.countUnread(userId),
    getMonthlyAnalytics(userId, 6),
    getCategoryAnalytics(userId, activeMonth),
    Goal.find({ user: userId }).select('title targetAmount currentAmount status targetDate').lean(),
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

  const topSpendingCategories = (categories.expenseCategories || []).slice(0, 5);
  const totalGoalTarget = goals.reduce((s, g) => s + (g.targetAmount || 0), 0);
  const totalGoalSaved = goals.reduce((s, g) => s + (g.currentAmount || 0), 0);
  const goalsSummary = {
    totalGoals: goals.length,
    activeCount: goals.filter((g) => g.status === 'active').length,
    completedCount: goals.filter((g) => g.status === 'completed').length,
    totalTarget: Number(totalGoalTarget.toFixed(2)),
    totalSaved: Number(totalGoalSaved.toFixed(2)),
    overallProgress:
      totalGoalTarget > 0
        ? Number(Math.min(100, (totalGoalSaved / totalGoalTarget) * 100).toFixed(1))
        : 0,
  };

  const insights = generateFinancialInsights({
    monthlyIncome,
    monthlyExpenses,
    savingsRate,
    budgetProgress,
    topCategories: topSpendingCategories,
    goalsSummary,
  });

  const payload = {
    month: activeMonth,
    summary: {
      totalIncome: monthlyIncome,
      totalExpenses: monthlyExpenses,
      currentBalance,
      cashFlow: monthlySavings,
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
    topSpendingCategories,
    goalsSummary,
    insights,
  };

  return analyticsCache.set(cacheKey, payload);
}

module.exports = {
  buildMonthlyTotalsPipeline,
  buildYearlyTotalsPipeline,
  buildCategoryBreakdownPipeline,
  getMonthlyAnalytics,
  getYearlyComparison,
  getCategoryAnalytics,
  getIncomeVsExpenseAnalytics,
  getSavingsTrendAnalytics,
  getBudgetUsageAnalytics,
  getDashboardSummary,
};
