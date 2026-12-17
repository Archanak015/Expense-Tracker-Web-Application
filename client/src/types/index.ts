export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD' | 'JPY';
export type RecurringFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface User {
  _id: string;
  name: string;
  email: string;
  role?: 'user' | 'manager' | 'admin';
  isEmailVerified?: boolean;
  avatar?: string;
  phone?: string;
  occupation?: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  notificationsEnabled: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    refreshToken?: string;
    user: User;
  };
}

export interface Income {
  _id: string;
  user: string;
  title: string;
  amount: number;
  category: string;
  source?: string;
  date: string;
  notes?: string;
  tags?: string[];
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  nextRecurringDate?: string | null;
  createdAt?: string;
}

export interface Expense {
  _id: string;
  user: string;
  title: string;
  amount: number;
  category: string;
  paymentMethod: 'Card' | 'Cash' | 'Bank Transfer' | 'UPI' | 'Wallet' | 'Other';
  date: string;
  notes?: string;
  tags?: string[];
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  nextRecurringDate?: string | null;
  createdAt?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  totalAmount: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Budget {
  _id: string;
  name: string;
  month: string;
  category: string;
  limit: number;
  alertThreshold: number;
  spent: number;
  remaining: number;
  overAmount: number;
  percentUsed: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export interface Category {
  _id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  isDefault: boolean;
}

export interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type:
    | 'budget_warning'
    | 'budget_exceeded'
    | 'recurring_due'
    | 'low_balance'
    | 'goal_milestone'
    | 'info'
    | 'security';
  isRead: boolean;
  createdAt: string;
}

export interface MonthlyAnalyticsPoint {
  month: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface YearlyAnalyticsPoint {
  year: string;
  income: number;
  expenses: number;
  savings: number;
  savingsRate: number;
}

export interface FinancialInsight {
  level: 'positive' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface Goal {
  _id: string;
  user: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  remainingAmount: number;
  completionPercentage: number;
  targetDate: string;
  category: string;
  status: 'active' | 'completed' | 'paused';
  notes?: string;
  createdAt?: string;
}

export interface GoalsSummary {
  totalGoals: number;
  activeCount: number;
  completedCount: number;
  totalTarget: number;
  totalSaved: number;
  overallProgress: number;
}

export interface CategoryAnalyticsItem {
  category: string;
  total: number;
  count: number;
  percentage: number;
}

export interface DashboardTransaction {
  _id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  type: 'income' | 'expense';
  tags?: string[];
  isRecurring?: boolean;
}

export interface DashboardData {
  month: string;
  summary: {
    totalIncome: number;
    totalExpenses: number;
    currentBalance: number;
    cashFlow?: number;
    savings: number;
    savingsRate: number;
    allTimeIncome: number;
    allTimeExpenses: number;
    unreadAlerts: number;
  };
  budgetProgress: Budget[];
  recentTransactions: DashboardTransaction[];
  monthlyTrend: MonthlyAnalyticsPoint[];
  categories: {
    expenseCategories: CategoryAnalyticsItem[];
    incomeCategories: CategoryAnalyticsItem[];
  };
  topSpendingCategories?: CategoryAnalyticsItem[];
  goalsSummary?: GoalsSummary;
  insights?: FinancialInsight[];
}

export interface MonthlyReportData {
  month: string;
  generatedAt: string;
  userName: string;
  summary: {
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
    savingsRate: number;
    currentBalance: number;
    transactionCount: number;
  };
  budgets: Budget[];
  topCategories: CategoryAnalyticsItem[];
  goals: Array<
    Pick<
      Goal,
      | '_id'
      | 'title'
      | 'category'
      | 'targetAmount'
      | 'currentAmount'
      | 'completionPercentage'
      | 'status'
      | 'targetDate'
    >
  >;
  transactions: DashboardTransaction[];
}
