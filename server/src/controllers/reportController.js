const mongoose = require('mongoose');
const Income = require('../models/Income');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const Goal = require('../models/Goal');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../helpers/responseHelper');
const { getMonthDateRange } = require('../helpers/dateHelper');
const { computeBudgetUsage } = require('../services/budgetAlertService');
const { getCategoryAnalytics } = require('../services/analyticsService');
const { buildMonthlyPdfReport } = require('../utils/pdfReportBuilder');
const { serializeCsv } = require('../utils/csvHelper');

async function buildMonthlyReportData(user, requestedMonth) {
  const now = new Date();
  const month =
    requestedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)
      ? requestedMonth
      : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

  const { start, end } = getMonthDateRange(month);
  const objectUserId = new mongoose.Types.ObjectId(user._id);

  const [incomes, expenses, allIncomeAgg, allExpenseAgg, rawBudgets, categories, goals] =
    await Promise.all([
      Income.find({ user: user._id, date: { $gte: start, $lt: end } })
        .sort({ date: -1 })
        .lean(),
      Expense.find({ user: user._id, date: { $gte: start, $lt: end } })
        .sort({ date: -1 })
        .lean(),
      Income.aggregate([
        { $match: { user: objectUserId } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { user: objectUserId } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Budget.find({ user: user._id, month }),
      getCategoryAnalytics(user._id, month),
      Goal.find({ user: user._id }).sort({ status: 1, targetDate: 1 }),
    ]);

  const totalIncome = Number(incomes.reduce((sum, i) => sum + i.amount, 0).toFixed(2));
  const totalExpenses = Number(expenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2));
  const netSavings = Number((totalIncome - totalExpenses).toFixed(2));
  const savingsRate = totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;
  const currentBalance = Number(
    ((allIncomeAgg[0]?.total || 0) - (allExpenseAgg[0]?.total || 0)).toFixed(2)
  );

  const budgets = await computeBudgetUsage(user._id, rawBudgets);

  const transactions = [
    ...incomes.map((i) => ({ ...i, type: 'income' })),
    ...expenses.map((e) => ({ ...e, type: 'expense' })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    month,
    generatedAt: new Date().toISOString(),
    userName: user.fullName || user.email,
    summary: {
      totalIncome,
      totalExpenses,
      netSavings,
      savingsRate,
      currentBalance,
      transactionCount: transactions.length,
    },
    budgets,
    topCategories: categories.expenseCategories,
    goals: goals.map((g) => ({
      _id: g._id,
      title: g.title,
      category: g.category,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      completionPercentage: g.completionPercentage,
      status: g.status,
      targetDate: g.targetDate,
    })),
    transactions,
  };
}

exports.getMonthlyReport = asyncHandler(async (req, res) => {
  const report = await buildMonthlyReportData(req.user, req.query.month);
  return sendSuccess(res, {
    message: 'Monthly financial report generated successfully',
    data: report,
  });
});

exports.downloadMonthlyPdfReport = asyncHandler(async (req, res) => {
  const report = await buildMonthlyReportData(req.user, req.query.month);
  const pdfBuffer = buildMonthlyPdfReport(report);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="expense-tracker-report-${report.month}.pdf"`
  );
  res.setHeader('Content-Length', pdfBuffer.length);
  return res.status(200).send(pdfBuffer);
});

exports.downloadMonthlyCsvReport = asyncHandler(async (req, res) => {
  const report = await buildMonthlyReportData(req.user, req.query.month);
  const csv = serializeCsv(
    [
      { label: 'Date', value: (r) => new Date(r.date).toISOString().slice(0, 10) },
      { label: 'Type', key: 'type' },
      { label: 'Title', key: 'title' },
      { label: 'Category', key: 'category' },
      { label: 'Amount', value: (r) => Number(r.amount).toFixed(2) },
      { label: 'Tags', value: (r) => (Array.isArray(r.tags) ? r.tags.join('; ') : '') },
      {
        label: 'Recurring',
        value: (r) => (r.isRecurring ? r.recurringFrequency || 'monthly' : 'no'),
      },
      { label: 'Notes', key: 'notes' },
    ],
    report.transactions
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="expense-tracker-transactions-${report.month}.csv"`
  );
  return res.status(200).send(csv);
});
