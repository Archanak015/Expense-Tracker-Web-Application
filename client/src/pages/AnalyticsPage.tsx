import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { analyticsService, budgetService } from '../services/financeService';
import { Budget, CategoryAnalyticsItem, MonthlyAnalyticsPoint } from '../types';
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
  const [expenseCats, setExpenseCats] = useState<CategoryAnalyticsItem[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mData, cData, bData] = await Promise.all([
        analyticsService.getMonthly(monthsCount),
        analyticsService.getCategories(selectedMonth || undefined),
        budgetService.list(selectedMonth || undefined),
      ]);
      setMonthly(mData);
      setExpenseCats(cData.expenseCategories);
      setBudgets(bData);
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
