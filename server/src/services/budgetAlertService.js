const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Expense = require('../models/Expense');
const Notification = require('../models/Notification');
const { getMonthDateRange } = require('../helpers/dateHelper');

async function computeBudgetUsage(userId, budgets, session = null) {
  if (!budgets.length) return [];

  const objectUserId = new mongoose.Types.ObjectId(userId);
  const months = [...new Set(budgets.map((b) => b.month))];

  const spendingByMonthCategory = {};
  for (const monthStr of months) {
    const { start, end } = getMonthDateRange(monthStr);
    const aggQuery = Expense.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
        },
      },
    ]);
    if (session) aggQuery.session(session);
    const agg = await aggQuery;

    const catMap = {};
    let overallTotal = 0;
    for (const row of agg) {
      catMap[row._id] = row.total;
      overallTotal += row.total;
    }
    spendingByMonthCategory[monthStr] = { overallTotal, catMap };
  }

  return budgets.map((budget) => {
    const monthData = spendingByMonthCategory[budget.month] || { overallTotal: 0, catMap: {} };
    const spent =
      budget.category === 'Overall'
        ? monthData.overallTotal
        : monthData.catMap[budget.category] || 0;
    return budget.calculateUsage(spent);
  });
}

async function evaluateBudgetAlerts(userId, expenseDate, category, session = null) {
  const d = new Date(expenseDate);
  const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

  const budgetQuery = Budget.find({
    user: userId,
    month,
    category: { $in: ['Overall', category] },
  });
  if (session) budgetQuery.session(session);
  const matchingBudgets = await budgetQuery;

  if (!matchingBudgets.length) return [];

  const enriched = await computeBudgetUsage(userId, matchingBudgets, session);
  const createdAlerts = [];

  for (let i = 0; i < enriched.length; i += 1) {
    const b = enriched[i];
    const doc = matchingBudgets[i];

    // Keep persisted budget usage snapshot synchronized
    if (
      doc &&
      (doc.remainingBudget !== b.remainingBudget || doc.usagePercentage !== b.usagePercentage)
    ) {
      doc.remainingBudget = b.remainingBudget;
      doc.usagePercentage = b.usagePercentage;
      await doc.save(session ? { session } : undefined);
    }

    if (b.status === 'ok') continue;
    const alertType = b.status === 'exceeded' ? 'budget_exceeded' : 'budget_warning';
    const existingQuery = Notification.findOne({
      user: userId,
      type: alertType,
      isRead: false,
      'metadata.budgetId': b._id.toString(),
      'metadata.month': month,
    });
    if (session) existingQuery.session(session);
    const existing = await existingQuery;

    if (existing) continue;

    const title =
      b.status === 'exceeded'
        ? `Budget Exceeded: ${b.category}`
        : `Budget Alert (${b.percentUsed}%): ${b.category}`;
    const message =
      b.status === 'exceeded'
        ? `You have spent $${b.spent.toFixed(2)} of your $${b.limit.toFixed(2)} ${b.category} budget for ${month}.`
        : `You have reached ${b.percentUsed}% ($${b.spent.toFixed(2)} / $${b.limit.toFixed(2)}) of your ${b.category} budget for ${month}.`;

    const [notification] = await Notification.create(
      [
        {
          user: userId,
          title,
          message,
          type: alertType,
          metadata: {
            budgetId: b._id.toString(),
            month,
            category: b.category,
            percentUsed: b.percentUsed,
          },
        },
      ],
      session ? { session } : undefined
    );
    createdAlerts.push(notification);
  }

  return createdAlerts;
}

module.exports = {
  computeBudgetUsage,
  evaluateBudgetAlerts,
};
