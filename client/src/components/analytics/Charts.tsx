import React from 'react';
import {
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
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend as ChartLegend,
  LinearScale,
  Tooltip as ChartTooltip,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { CategoryAnalyticsItem, CurrencyCode, MonthlyAnalyticsPoint } from '../../types';
import { formatCurrency, formatMonthLabel } from '../../utils/formatters';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, ChartTooltip, ChartLegend);

const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#64748B'];

export const IncomeExpenseBarChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = ({ data, currency = 'USD' }) => {
  const formatted = data.map((d) => ({
    ...d,
    label: formatMonthLabel(d.month),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value: number) => formatCurrency(value, currency)} />
          <Legend />
          <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const SavingsTrendLineChart: React.FC<{
  data: MonthlyAnalyticsPoint[];
  currency?: CurrencyCode;
}> = ({ data, currency = 'USD' }) => {
  const formatted = data.map((d) => ({
    ...d,
    label: formatMonthLabel(d.month),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formatted} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value: number) => formatCurrency(value, currency)} />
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
};

export const CategoryBreakdownPieChart: React.FC<{
  data: CategoryAnalyticsItem[];
  currency?: CurrencyCode;
}> = ({ data, currency = 'USD' }) => {
  if (!data.length) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-slate-400">
        No category data available for this period.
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
              <Cell key={entry.category} fill={COLORS[idx % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => formatCurrency(value, currency)} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const CategoryDoughnutChartJs: React.FC<{
  data: CategoryAnalyticsItem[];
}> = ({ data }) => {
  if (!data.length) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-slate-400">
        No income category data yet.
      </div>
    );
  }

  const chartData = {
    labels: data.map((d) => d.category),
    datasets: [
      {
        data: data.map((d) => d.total),
        backgroundColor: data.map((_, i) => COLORS[i % COLORS.length]),
        borderWidth: 0,
      },
    ],
  };

  return (
    <div className="mx-auto h-72 max-w-xs">
      <Doughnut
        data={chartData}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom' },
          },
        }}
      />
    </div>
  );
};
