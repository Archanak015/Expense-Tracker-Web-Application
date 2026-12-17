import { CurrencyCode, Expense } from '../types';

export const TOKEN_STORAGE_KEY = 'expense_tracker_token';
export const REFRESH_TOKEN_STORAGE_KEY = 'expense_tracker_refresh_token';
export const THEME_STORAGE_KEY = 'expense_tracker_theme';

export const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'INR', label: 'INR (₹)' },
  { code: 'CAD', label: 'CAD ($)' },
  { code: 'AUD', label: 'AUD ($)' },
  { code: 'JPY', label: 'JPY (¥)' },
];

export const PAYMENT_METHODS: Expense['paymentMethod'][] = [
  'Card',
  'Cash',
  'Bank Transfer',
  'UPI',
  'Wallet',
  'Other',
];

export const CHART_COLORS = [
  '#4F46E5',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
  '#64748B',
];

export const RECURRING_FREQUENCIES: {
  value: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  label: string;
}[] = [
  { value: 'none', label: 'One-time' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/income': 'Income Management',
  '/expenses': 'Expense Management',
  '/budgets': 'Budgets & Alerts',
  '/goals': 'Savings Goals',
  '/analytics': 'Analytics & Insights',
  '/reports': 'Monthly Reports',
  '/profile': 'Profile & Security',
};
