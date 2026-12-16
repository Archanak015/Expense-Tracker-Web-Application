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

export const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/income': 'Income Management',
  '/expenses': 'Expense Management',
  '/budgets': 'Budgets & Alerts',
  '/analytics': 'Analytics & Reports',
  '/profile': 'Profile & Security',
};
