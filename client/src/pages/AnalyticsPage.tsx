import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { analyticsService, budgetService } from '../services/financeService';
import {
  Budget,
  CategoryAnalyticsItem,
  MonthlyAnalyticsPoint,
  YearlyAnalyticsPoint,
} from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { exportRowsToCsv, formatCurrency, formatMonthLabel, getCurrentMonthKey } from '../utils/formatters';
import {
  BudgetUsageChart,
  CashFlowTrendChart,
  CategoryPieChart,
  IncomeVsExpenseChart,
  MonthlyExpensesBarChart,
  MonthlyIncomeBarChart,
  YearlyComparisonChart,
} from '../components/charts/FinanceCharts';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { Loader } from '../components/ui/Loader';
import { getApiErrorMessage } from '../services/api';

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [monthsCount, setMonthsCount] = useState(6);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [monthly, setMonthly] = useState<MonthlyAnalyticsPoint[]>([]);
  const [yearly, setYearly] = useState<YearlyAnalyticsPoint[]>([]);
  const [expenseCats, setExpenseCats] = useState<CategoryAnalyticsItem[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mData, cData, bData, yData] = await Promise.all([
        analyticsService.getMonthly(monthsCount),
        analyticsService.getCategories(selectedMonth || undefined),
        budgetService.list(selectedMonth || undefined),
        typeof analyticsService.getYearly === 'function'
          ? Promise.resolve(analyticsService.getYearly(3)).then((r) => r || []).catch(() => [])
          : Promise.resolve([]),
      ]);
      setMonthly(mData);
      setExpenseCats(cData.expenseCategories);
      setBudgets(bData);
      setYearly(yData);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load analytics');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [monthsCount, selectedMonth, pushToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportReport = () => {
    exportRowsToCsv(
      `monthly-analytics-${monthsCount}m.csv`,
      ['Month', 'Income', 'Expenses', 'Net Savings'],
      monthly.map((m) => [m.month, m.income, m.expenses, m.savings])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Analytics &amp; Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Recharts visualizations of monthly income, expenses, budgets, categories, and cashflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={monthsCount}
            onChange={(e) => setMonthsCount(Number(e.target.value))}
            aria-label="Timeframe months"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value={3}>Last 3 Months</option>
            <option value={6}>Last 6 Months</option>
            <option value={12}>Last 12 Months</option>
          </select>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Category breakdown month"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />

          <Button variant="secondary" onClick={handleExportReport} disabled={monthly.length === 0}>
            <Download className="h-4 w-4" />
            Export Report
          </Button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadAnalytics} />
      ) : loading ? (
        <Loader label="Generating analytics..." />
      ) : (
        <>
          {(() => {
            const totalIncome = monthly.reduce((sum, m) => sum + m.income, 0);
            const totalExpenses = monthly.reduce((sum, m) => sum + m.expenses, 0);
            const netSavings = totalIncome - totalExpenses;
            const savingsRate =
              totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;
            return (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card title={`Income (${monthsCount}M)`}>
                  <p className="text-xl font-bold text-emerald-600">
                    {formatCurrency(totalIncome, currency)}
                  </p>
                </Card>
                <Card title={`Expenses (${monthsCount}M)`}>
                  <p className="text-xl font-bold text-rose-600">
                    {formatCurrency(totalExpenses, currency)}
                  </p>
                </Card>
                <Card title="Period Net Cash Flow">
                  <p className="text-xl font-bold text-indigo-600">
                    {formatCurrency(netSavings, currency)}
                  </p>
                </Card>
                <Card title="Period Savings Rate">
                  <p className="text-xl font-bold text-slate-900 dark:text-white">
                    {savingsRate}%
                  </p>
                </Card>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Income vs Expenses">
              <IncomeVsExpenseChart data={monthly} currency={currency} />
            </Card>

            <Card title="Cash Flow Trend">
              <CashFlowTrendChart data={monthly} currency={currency} />
            </Card>

            <Card title="Monthly Income">
              <MonthlyIncomeBarChart data={monthly} currency={currency} />
            </Card>

            <Card title="Monthly Expenses">
              <MonthlyExpensesBarChart data={monthly} currency={currency} />
            </Card>

            <Card title="Yearly Comparison (3 Years)">
              <YearlyComparisonChart data={yearly} currency={currency} />
            </Card>

            <Card title="Top Spending Categories">
              {expenseCats.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  No spending categories recorded for this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {expenseCats.slice(0, 6).map((item) => (
                    <div key={item.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="text-slate-700 dark:text-slate-200">{item.category}</span>
                        <span className="text-slate-500">
                          {formatCurrency(item.total, currency)} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-rose-500"
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Expense Category Pie Chart">
              <CategoryPieChart data={expenseCats} currency={currency} />
            </Card>

            <Card title="Budget Usage">
              <BudgetUsageChart budgets={budgets} currency={currency} />
            </Card>
          </div>

          <div className="glass-card overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Monthly Summary Statement
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-6 py-3">Month</th>
                    <th className="px-6 py-3 text-right">Income</th>
                    <th className="px-6 py-3 text-right">Expenses</th>
                    <th className="px-6 py-3 text-right">Net Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monthly.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-medium text-slate-900 dark:text-white">
                        {formatMonthLabel(row.month)}
                      </td>
                      <td className="px-6 py-3 text-right font-medium text-emerald-600">
                        {formatCurrency(row.income, currency)}
                      </td>
                      <td className="px-6 py-3 text-right font-medium text-rose-600">
                        {formatCurrency(row.expenses, currency)}
                      </td>
                      <td
                        className={`px-6 py-3 text-right font-semibold ${
                          row.savings >= 0 ? 'text-indigo-600' : 'text-amber-600'
                        }`}
                      >
                        {formatCurrency(row.savings, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsPage;
