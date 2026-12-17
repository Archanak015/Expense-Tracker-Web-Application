import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_COLORS } from '../../constants';
import {
  Budget,
  CategoryAnalyticsItem,
  CurrencyCode,
  MonthlyAnalyticsPoint,
  YearlyAnalyticsPoint,
} from '../../types';
import { formatCurrency, formatMonthLabel } from '../../utils/formatters';

export const createTooltipFormatter =
  (currency: CurrencyCode) =>
  (value: number): string =>
    formatCurrency(value, currency);

function useMonthlyLabels(data: MonthlyAnalyticsPoint[]) {
  return useMemo(() => data.map((d) => ({ ...d, label: formatMonthLabel(d.month) })), [data]);
}

export const IncomeVsExpenseChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const formatted = useMonthlyLabels(data);
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Legend />
          <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
IncomeVsExpenseChart.displayName = 'IncomeVsExpenseChart';

export const MonthlyIncomeBarChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const formatted = useMonthlyLabels(data);
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Bar dataKey="income" name="Monthly Income" fill="#10B981" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
MonthlyIncomeBarChart.displayName = 'MonthlyIncomeBarChart';

export const MonthlyExpensesBarChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const formatted = useMonthlyLabels(data);
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Bar dataKey="expenses" name="Monthly Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
MonthlyExpensesBarChart.displayName = 'MonthlyExpensesBarChart';

export const CashFlowTrendChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const formatted = useMonthlyLabels(data);
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Legend />
          <Area
            type="monotone"
            dataKey="savings"
            name="Net Cash Flow"
            stroke="#4F46E5"
            fill="#4F46E5"
            fillOpacity={0.18}
            strokeWidth={2.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
});
CashFlowTrendChart.displayName = 'CashFlowTrendChart';

export const SavingsTrendLineChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const formatted = useMonthlyLabels(data);
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Legend />
          <Line
            type="monotone"
            dataKey="savings"
            name="Net Savings"
            stroke="#4F46E5"
            strokeWidth={3}
            dot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="#F59E0B"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
});
SavingsTrendLineChart.displayName = 'SavingsTrendLineChart';

export const CategoryPieChart: React.FC<{
  data: CategoryAnalyticsItem[];
  currency?: CurrencyCode;
  emptyLabel?: string;
}> = React.memo(
  ({ data, currency = 'USD', emptyLabel = 'No category data available for this period.' }) => {
    const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

    if (!data.length) {
      return (
        <div className="flex h-72 items-center justify-center text-sm text-slate-400">
          {emptyLabel}
        </div>
      );
    }

    return (
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="category"
              cx="50%"
              cy="50%"
              outerRadius={95}
              innerRadius={52}
              paddingAngle={3}
            >
              {data.map((entry, idx) => (
                <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={tooltipFormatter} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  }
);
CategoryPieChart.displayName = 'CategoryPieChart';

export const BudgetUsageChart: React.FC<{
  budgets: Budget[];
  currency?: CurrencyCode;
}> = React.memo(({ budgets, currency = 'USD' }) => {
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  if (!budgets.length) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-slate-400">
        No budgets configured for this month.
      </div>
    );
  }

  const chartData = budgets.map((b) => ({
    name: b.category,
    spent: b.spent,
    remaining: b.remaining,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Legend />
          <Bar dataKey="spent" name="Spent" stackId="budget" fill="#4F46E5" radius={[0, 0, 0, 0]} />
          <Bar
            dataKey="remaining"
            name="Remaining"
            stackId="budget"
            fill="#10B981"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
BudgetUsageChart.displayName = 'BudgetUsageChart';

export const YearlyComparisonChart: React.FC<{
  data: YearlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = React.memo(({ data, currency = 'USD' }) => {
  const tooltipFormatter = useMemo(() => createTooltipFormatter(currency), [currency]);

  if (!data.length) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-slate-400">
        No yearly data available yet.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="year" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={tooltipFormatter} />
          <Legend />
          <Bar dataKey="income" name="Yearly Income" fill="#10B981" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expenses" name="Yearly Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
          <Bar dataKey="savings" name="Net Savings" fill="#4F46E5" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});
YearlyComparisonChart.displayName = 'YearlyComparisonChart';
