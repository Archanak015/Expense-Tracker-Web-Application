import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  DollarSign,
  PiggyBank,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { analyticsService } from '../services/financeService';
import { DashboardData } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, formatDate, getCurrentMonthKey } from '../utils/formatters';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { CategoryPieChart, IncomeVsExpenseChart } from '../components/charts/FinanceCharts';
import { getApiErrorMessage } from '../services/api';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { notifications } = useNotifications();
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const currency = user?.currency || 'USD';

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsService.getDashboard(month);
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const budgetMetrics = useMemo(() => {
    if (!data?.budgetProgress?.length) {
      return { totalBudget: 0, remainingBudget: 0, alertBudgets: [] };
    }
    const overall = data.budgetProgress.find((b) => b.category === 'Overall');
    const totalBudget = overall
      ? overall.limit
      : data.budgetProgress.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = overall
      ? overall.spent
      : data.budgetProgress.reduce((sum, b) => sum + b.spent, 0);
    const remainingBudget = Math.max(0, Number((totalBudget - totalSpent).toFixed(2)));
    const alertBudgets = data.budgetProgress.filter((b) => b.status !== 'ok');
    return { totalBudget, remainingBudget, alertBudgets };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time snapshot of your monthly cashflow, savings, and budget health.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="dashboard-month" className="text-xs font-medium text-slate-500">
            Month
          </label>
          <input
            id="dashboard-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={loadDashboard} />}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="glass-card h-28 animate-pulse bg-slate-200/60 dark:bg-slate-800/60"
            />
          ))}
        </div>
      ) : (
        data && (
          <>
            {budgetMetrics.alertBudgets.length > 0 && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="text-sm">
                  <p className="font-semibold">
                    Budget Alerts ({budgetMetrics.alertBudgets.length})
                  </p>
                  <p className="text-xs opacity-90">
                    {budgetMetrics.alertBudgets
                      .map((b) => `${b.category}: ${b.percentUsed}% used`)
                      .join(' • ')}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="Current Balance"
                value={formatCurrency(data.summary.currentBalance, currency)}
                subtitle="All-time net balance"
                icon={Wallet}
                tone="indigo"
              />
              <StatCard
                title="Total Income"
                value={formatCurrency(data.summary.totalIncome, currency)}
                subtitle={`Period: ${data.month}`}
                icon={TrendingUp}
                tone="emerald"
              />
              <StatCard
                title="Total Expenses"
                value={formatCurrency(data.summary.totalExpenses, currency)}
                subtitle={`Period: ${data.month}`}
                icon={TrendingDown}
                tone="rose"
              />
              <StatCard
                title="Monthly Budget"
                value={formatCurrency(budgetMetrics.totalBudget, currency)}
                subtitle={`${data.budgetProgress.length} active budget(s)`}
                icon={ShieldCheck}
                tone="indigo"
              />
              <StatCard
                title="Remaining Budget"
                value={formatCurrency(budgetMetrics.remainingBudget, currency)}
                subtitle="Available spending headroom"
                icon={DollarSign}
                tone="emerald"
              />
              <StatCard
                title="Savings & Cash Flow"
                value={formatCurrency(data.summary.savings, currency)}
                subtitle={`Savings rate: ${data.summary.savingsRate}%`}
                icon={PiggyBank}
                tone={data.summary.savings >= 0 ? 'sky' : 'amber'}
              />
            </div>

            {data.insights && data.insights.length > 0 && (
              <Card
                title="Financial Insights"
                subtitle="Automated health signals across savings, top categories, budgets, and goals"
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {data.insights.map((insight, idx) => (
                    <div
                      key={`${insight.title}-${idx}`}
                      className={`rounded-xl border p-3.5 ${
                        insight.level === 'positive'
                          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30'
                          : insight.level === 'warning'
                            ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
                            : 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/30'
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {insight.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {insight.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <Card
                title="Income vs Expenses (6-Month Trend)"
                subtitle="Compare monthly inflows against spending"
                action={
                  <Link
                    to="/analytics"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Full Analytics &rarr;
                  </Link>
                }
                className="xl:col-span-2"
              >
                <IncomeVsExpenseChart data={data.monthlyTrend} currency={currency} />
              </Card>

              <Card title="Expense Breakdown" subtitle="Spending distribution by category">
                <CategoryPieChart data={data.categories.expenseCategories} currency={currency} />
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <Card
                title="Budget Progress"
                action={
                  <Link
                    to="/budgets"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Manage Budgets &rarr;
                  </Link>
                }
              >
                {data.budgetProgress.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No budgets configured for {data.month}.{' '}
                    <Link to="/budgets" className="font-semibold text-indigo-600 underline">
                      Create one
                    </Link>
                  </p>
                ) : (
                  <div className="space-y-4">
                    {data.budgetProgress.map((b) => {
                      const barColor =
                        b.status === 'exceeded'
                          ? 'bg-rose-600'
                          : b.status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500';

                      return (
                        <div key={b._id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {b.name} ({b.category})
                            </span>
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              {formatCurrency(b.spent, currency)} /{' '}
                              {formatCurrency(b.limit, currency)} ({b.percentUsed}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all ${barColor}`}
                              style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card
                title="Recent Transactions"
                action={
                  <Link
                    to="/expenses"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    View All &rarr;
                  </Link>
                }
              >
                {data.recentTransactions.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center text-sm text-slate-500">
                    <DollarSign className="mb-2 h-6 w-6 text-slate-400" />
                    No transactions recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentTransactions.map((tx) => (
                      <div key={tx._id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`rounded-lg p-2 ${
                              tx.type === 'income'
                                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                                : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60'
                            }`}
                          >
                            {tx.type === 'income' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownRight className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900 dark:text-white">
                              {tx.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {tx.category} &bull; {formatDate(tx.date)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-sm font-semibold ${
                            tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card
                title="Notifications"
                subtitle={`${data.summary.unreadAlerts} unread alert(s)`}
                action={
                  <Link
                    to="/goals"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Goals &rarr;
                  </Link>
                }
              >
                {data.goalsSummary && (
                  <div className="mb-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <span>Savings Goals ({data.goalsSummary.activeCount} active)</span>
                      <span>{data.goalsSummary.overallProgress}%</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Saved {formatCurrency(data.goalsSummary.totalSaved, currency)} of{' '}
                      {formatCurrency(data.goalsSummary.totalTarget, currency)}
                    </p>
                  </div>
                )}
                {notifications.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center text-sm text-slate-500">
                    <Bell className="mb-2 h-6 w-6 text-slate-400" />
                    No active notifications.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {notifications.slice(0, 4).map((n) => (
                      <div
                        key={n._id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
};

export default DashboardPage;
