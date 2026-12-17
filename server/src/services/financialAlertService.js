const mongoose = require('mongoose');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Notification = require('../models/Notification');
const { toMonthKey } = require('../helpers/dateHelper');

const LOW_BALANCE_ABSOLUTE_THRESHOLD = 200;

/**
 * Create a notification once per deduplication key so repeated checks do not spam users.
 */
async function createDedupedNotification(userId, payload, dedupFilter, session = null) {
  const query = Notification.findOne({ user: userId, ...dedupFilter });
  if (session) query.session(session);
  const existing = await query;
  if (existing) return null;

  const opts = session ? { session } : undefined;
  const [created] = await Notification.create([{ user: userId, ...payload }], opts);
  return created;
}

/**
 * Trigger milestone notifications (50%, 75%, 100%) whenever a savings goal progresses.
 */
async function notifyGoalMilestone(userId, goal, session = null) {
  if (!goal || !goal.targetAmount || goal.targetAmount <= 0) return [];
  const pct = (goal.currentAmount / goal.targetAmount) * 100;
  const thresholds = [100, 75, 50];
  const alreadyNotified = new Set(goal.milestonesNotified || []);
  const createdAlerts = [];

  for (const milestone of thresholds) {
    if (pct >= milestone && !alreadyNotified.has(milestone)) {
      const title =
        milestone === 100
          ? `Goal Achieved: ${goal.title}!`
          : `${milestone}% Milestone Reached: ${goal.title}`;
      const message =
        milestone === 100
          ? `Congratulations! You reached your ${goal.title} target of $${goal.targetAmount.toFixed(2)}.`
          : `You have saved $${goal.currentAmount.toFixed(2)} toward your $${goal.targetAmount.toFixed(2)} ${goal.title} goal.`;

      const notification = await createDedupedNotification(
        userId,
        {
          title,
          message,
          type: 'goal_milestone',
          metadata: {
            goalId: String(goal._id),
            milestone,
            completionPercentage: Number(Math.min(100, pct).toFixed(1)),
          },
        },
        {
          type: 'goal_milestone',
          'metadata.goalId': String(goal._id),
          'metadata.milestone': milestone,
        },
        session
      );

      alreadyNotified.add(milestone);
      if (notification) createdAlerts.push(notification);
    }
  }

  if (createdAlerts.length > 0 || alreadyNotified.size !== (goal.milestonesNotified || []).length) {
    goal.milestonesNotified = Array.from(alreadyNotified).sort((a, b) => a - b);
    await goal.save(session ? { session } : undefined);
  }

  return createdAlerts;
}

/**
 * Evaluate upcoming recurring payments and low-balance conditions for a user.
 */
async function evaluateFinancialAlerts(userId, now = new Date()) {
  const createdAlerts = [];
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [recurringExpenses, recurringIncome, incomeSum, expenseSum] = await Promise.all([
    Expense.find({
      user: userId,
      isRecurring: true,
      nextRecurringDate: { $ne: null, $gte: yesterday, $lte: sevenDaysAhead },
    })
      .select('title amount category nextRecurringDate recurringFrequency')
      .lean(),
    Income.find({
      user: userId,
      isRecurring: true,
      nextRecurringDate: { $ne: null, $gte: yesterday, $lte: sevenDaysAhead },
    })
      .select('title amount category nextRecurringDate recurringFrequency')
      .lean(),
    Income.aggregate([
      { $match: { user: objectUserId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { user: objectUserId } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  for (const item of [
    ...recurringExpenses.map((e) => ({ ...e, kind: 'expense' })),
    ...recurringIncome.map((i) => ({ ...i, kind: 'income' })),
  ]) {
    const dueKey = new Date(item.nextRecurringDate).toISOString().slice(0, 10);
    const created = await createDedupedNotification(
      userId,
      {
        title: `Upcoming Recurring ${item.kind === 'expense' ? 'Payment' : 'Income'}: ${item.title}`,
        message: `${item.title} (${item.category}, $${Number(item.amount).toFixed(2)}) is scheduled for ${dueKey}.`,
        type: 'recurring_due',
        metadata: {
          recordId: String(item._id),
          recordKind: item.kind,
          dueDateKey: dueKey,
        },
      },
      {
        type: 'recurring_due',
        'metadata.recordId': String(item._id),
        'metadata.dueDateKey': dueKey,
      }
    );
    if (created) createdAlerts.push(created);
  }

  const totalIncome = Number((incomeSum[0]?.total || 0).toFixed(2));
  const totalExpenses = Number((expenseSum[0]?.total || 0).toFixed(2));
  const balance = Number((totalIncome - totalExpenses).toFixed(2));

  if ((totalIncome > 0 || totalExpenses > 0) && balance < LOW_BALANCE_ABSOLUTE_THRESHOLD) {
    const monthKey = toMonthKey(now);
    const created = await createDedupedNotification(
      userId,
      {
        title: 'Low Balance Alert',
        message: `Your net balance ($${balance.toFixed(2)}) has dropped below $${LOW_BALANCE_ABSOLUTE_THRESHOLD.toFixed(2)}. Review upcoming expenses or budgets.`,
        type: 'low_balance',
        metadata: {
          monthKey,
          balance,
          threshold: LOW_BALANCE_ABSOLUTE_THRESHOLD,
        },
      },
      {
        type: 'low_balance',
        'metadata.monthKey': monthKey,
      }
    );
    if (created) createdAlerts.push(created);
  }

  return createdAlerts;
}

module.exports = {
  LOW_BALANCE_ABSOLUTE_THRESHOLD,
  notifyGoalMilestone,
  evaluateFinancialAlerts,
};
