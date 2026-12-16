import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { analyticsService } from '../services/financeService';
import { DashboardData } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, getCurrentMonthKey } from '../utils/formatters';
import { StatCard } from '../components/common/StatCard';
import {
  CategoryBreakdownPieChart,
  IncomeExpenseBarChart,
} from '../components/analytics/Charts';
import { getApiErrorMessage } from '../services/api';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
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

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card h-28 animate-pulse bg-slate-200/60 dark:bg-slate-800/60" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Current Balance"
                value={formatCurrency(data.summary.currentBalance, currency)}
                subtitle="All-time net balance"
                icon={Wallet}
                tone="indigo"
              />
              <StatCard
                title="Monthly Income"
                value={formatCurrency(data.summary.totalIncome, currency)}
                subtitle={`Selected period: ${data.month}`}
                icon={TrendingUp}
                tone="emerald"
              />
              <StatCard
                title="Monthly Expenses"
                value={formatCurrency(data.summary.totalExpenses, currency)}
                subtitle={`Selected period: ${data.month}`}
                icon={TrendingDown}
                tone="rose"
              />
              <StatCard
                title="Monthly Savings"
                value={formatCurrency(data.summary.savings, currency)}
                subtitle={`Savings rate: ${data.summary.savingsRate}%`}
                icon={PiggyBank}
                tone={data.summary.savings >= 0 ? 'sky' : 'amber'}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="glass-card p-6 xl:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      Income vs Expenses (6-Month Trend)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Compare monthly inflows against spending
                    </p>
                  </div>
                  <Link
                    to="/analytics"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Full Analytics &rarr;
                  </Link>
                </div>
                <IncomeExpenseBarChart data={data.monthlyTrend} currency={currency} />
              </div>

              <div className="glass-card p-6">
                <div className="mb-4">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Expense Breakdown
                  </h2>
                  <p className="text-xs text-slate-500">Spending distribution by category</p>
                </div>
                <CategoryBreakdownPieChart
                  data={data.categories.expenseCategories}
                  currency={currency}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="glass-card p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Budget Progress
                  </h2>
                  <Link
                    to="/budgets"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Manage Budgets &rarr;
                  </Link>
                </div>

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
                              {formatCurrency(b.spent, currency)} / {formatCurrency(b.limit, currency)}{' '}
                              ({b.percentUsed}%)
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
              </div>

              <div className="glass-card p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Recent Transactions
                  </h2>
                  <Link
                    to="/expenses"
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    View All &rarr;
                  </Link>
                </div>

                {data.recentTransactions.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center text-sm text-slate-500">
                    <DollarSign className="mb-2 h-6 w-6 text-slate-400" />
                    No transactions recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recentTransactions.map((tx) => (
                      <div key={tx._id} className="flex items-center justify-between py-3">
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
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
};
