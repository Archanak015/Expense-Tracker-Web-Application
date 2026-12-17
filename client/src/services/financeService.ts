import { apiClient } from './api';
import {
  Budget,
  Category,
  CategoryAnalyticsItem,
  DashboardData,
  Expense,
  Goal,
  Income,
  MonthlyAnalyticsPoint,
  MonthlyReportData,
  NotificationItem,
  PaginatedResponse,
  User,
  YearlyAnalyticsPoint,
} from '../types';

export interface TransactionQueryParams {
  search?: string;
  category?: string;
  tag?: string;
  isRecurring?: string;
  month?: string;
  startDate?: string;
  endDate?: string;
  sort?: 'latest' | 'oldest' | 'highest' | 'lowest';
  page?: number;
  limit?: number;
}

export const userService = {
  async getProfile(): Promise<User> {
    const { data } = await apiClient.get<{ success: boolean; data: { user: User } }>(
      '/users/profile'
    );
    return data.data.user;
  },
  async updateProfile(payload: Partial<User>): Promise<User> {
    const { data } = await apiClient.put<{ success: boolean; data: { user: User } }>(
      '/users/profile',
      payload
    );
    return data.data.user;
  },
  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<string> {
    const { data } = await apiClient.put<{ success: boolean; message: string }>(
      '/users/change-password',
      payload
    );
    return data.message;
  },
  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('avatar', file);
    const { data } = await apiClient.post<{ success: boolean; data: { user: User } }>(
      '/users/avatar',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return data.data.user;
  },
  async deleteAccount(): Promise<void> {
    await apiClient.delete('/users/account');
  },
};

export const incomeService = {
  async list(params: TransactionQueryParams = {}): Promise<PaginatedResponse<Income>> {
    const { data } = await apiClient.get<PaginatedResponse<Income>>('/income', { params });
    return data;
  },
  async create(payload: Omit<Income, '_id' | 'user' | 'createdAt'>): Promise<Income> {
    const { data } = await apiClient.post<{ success: boolean; data: Income }>('/income', payload);
    return data.data;
  },
  async update(id: string, payload: Partial<Income>): Promise<Income> {
    const { data } = await apiClient.put<{ success: boolean; data: Income }>(
      `/income/${id}`,
      payload
    );
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/income/${id}`);
  },
  async importCsv(csv: string): Promise<{ importedCount: number; skippedCount: number }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: { importedCount: number; skippedCount: number };
    }>('/income/import', { csv });
    return data.data;
  },
  async exportCsv(params: TransactionQueryParams = {}): Promise<Blob> {
    const response = await apiClient.get('/income/export', { params, responseType: 'blob' });
    return response.data as Blob;
  },
};

export const expenseService = {
  async list(params: TransactionQueryParams = {}): Promise<PaginatedResponse<Expense>> {
    const { data } = await apiClient.get<PaginatedResponse<Expense>>('/expenses', { params });
    return data;
  },
  async create(
    payload: Omit<Expense, '_id' | 'user' | 'createdAt'>
  ): Promise<{ expense: Expense; alerts: NotificationItem[] }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: Expense;
      alerts: NotificationItem[];
    }>('/expenses', payload);
    return { expense: data.data, alerts: data.alerts || [] };
  },
  async update(
    id: string,
    payload: Partial<Expense>
  ): Promise<{ expense: Expense; alerts: NotificationItem[] }> {
    const { data } = await apiClient.put<{
      success: boolean;
      data: Expense;
      alerts: NotificationItem[];
    }>(`/expenses/${id}`, payload);
    return { expense: data.data, alerts: data.alerts || [] };
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/expenses/${id}`);
  },
  async importCsv(csv: string): Promise<{ importedCount: number; skippedCount: number }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: { importedCount: number; skippedCount: number };
    }>('/expenses/import', { csv });
    return data.data;
  },
  async exportCsv(params: TransactionQueryParams = {}): Promise<Blob> {
    const response = await apiClient.get('/expenses/export', { params, responseType: 'blob' });
    return response.data as Blob;
  },
};

export const budgetService = {
  async list(month?: string): Promise<Budget[]> {
    const { data } = await apiClient.get<{ success: boolean; data: Budget[] }>('/budgets', {
      params: month ? { month } : {},
    });
    return data.data;
  },
  async create(payload: {
    name?: string;
    month: string;
    category: string;
    limit: number;
    alertThreshold?: number;
  }): Promise<Budget> {
    const { data } = await apiClient.post<{ success: boolean; data: Budget }>('/budgets', payload);
    return data.data;
  },
  async update(id: string, payload: Partial<Budget>): Promise<Budget> {
    const { data } = await apiClient.put<{ success: boolean; data: Budget }>(
      `/budgets/${id}`,
      payload
    );
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/budgets/${id}`);
  },
};

export const categoryService = {
  async list(type?: 'income' | 'expense'): Promise<Category[]> {
    const { data } = await apiClient.get<{ success: boolean; data: Category[] }>('/categories', {
      params: type ? { type } : {},
    });
    return data.data;
  },
  async create(payload: {
    name: string;
    type: 'income' | 'expense';
    icon?: string;
    color?: string;
  }): Promise<Category> {
    const { data } = await apiClient.post<{ success: boolean; data: Category }>(
      '/categories',
      payload
    );
    return data.data;
  },
  async update(
    id: string,
    payload: { name?: string; icon?: string; color?: string }
  ): Promise<Category> {
    const { data } = await apiClient.put<{ success: boolean; data: Category }>(
      `/categories/${id}`,
      payload
    );
    return data.data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/categories/${id}`);
  },
};

export const notificationService = {
  async list(): Promise<{ unreadCount: number; data: NotificationItem[] }> {
    const { data } = await apiClient.get<{
      success: boolean;
      unreadCount: number;
      data: NotificationItem[];
    }>('/notifications');
    return { unreadCount: data.unreadCount, data: data.data };
  },
  async checkAlerts(): Promise<{ unreadCount: number; data: NotificationItem[] }> {
    const { data } = await apiClient.post<{
      success: boolean;
      unreadCount: number;
      data: NotificationItem[];
    }>('/notifications/check-alerts');
    return { unreadCount: data.unreadCount, data: data.data };
  },
  async markRead(id: string): Promise<void> {
    await apiClient.put(`/notifications/${id}/read`);
  },
  async markAllRead(): Promise<void> {
    await apiClient.put('/notifications/read-all');
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/notifications/${id}`);
  },
};

export const goalService = {
  async list(status?: string): Promise<{
    data: Goal[];
    summary: { totalTarget: number; totalSaved: number; completedCount: number };
  }> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: Goal[];
      summary: { totalTarget: number; totalSaved: number; completedCount: number };
    }>('/goals', { params: status && status !== 'all' ? { status } : {} });
    return { data: data.data, summary: data.summary };
  },
  async create(payload: {
    title: string;
    targetAmount: number;
    currentAmount?: number;
    targetDate: string;
    category?: string;
    notes?: string;
  }): Promise<{ goal: Goal; alerts: NotificationItem[] }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: Goal;
      alerts?: NotificationItem[];
    }>('/goals', payload);
    return { goal: data.data, alerts: data.alerts || [] };
  },
  async update(
    id: string,
    payload: Partial<Goal>
  ): Promise<{ goal: Goal; alerts: NotificationItem[] }> {
    const { data } = await apiClient.put<{
      success: boolean;
      data: Goal;
      alerts?: NotificationItem[];
    }>(`/goals/${id}`, payload);
    return { goal: data.data, alerts: data.alerts || [] };
  },
  async contribute(
    id: string,
    amount: number
  ): Promise<{ goal: Goal; alerts: NotificationItem[] }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: Goal;
      alerts?: NotificationItem[];
    }>(`/goals/${id}/contribute`, { amount });
    return { goal: data.data, alerts: data.alerts || [] };
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/goals/${id}`);
  },
};

export const reportService = {
  async getMonthly(month?: string): Promise<MonthlyReportData> {
    const { data } = await apiClient.get<{ success: boolean; data: MonthlyReportData }>(
      '/reports/monthly',
      { params: month ? { month } : {} }
    );
    return data.data;
  },
  async downloadPdf(month?: string): Promise<Blob> {
    const response = await apiClient.get('/reports/monthly/pdf', {
      params: month ? { month } : {},
      responseType: 'blob',
    });
    return response.data as Blob;
  },
  async downloadCsv(month?: string): Promise<Blob> {
    const response = await apiClient.get('/reports/monthly/csv', {
      params: month ? { month } : {},
      responseType: 'blob',
    });
    return response.data as Blob;
  },
};

export const analyticsService = {
  async getDashboard(month?: string): Promise<DashboardData> {
    const { data } = await apiClient.get<{ success: boolean; data: DashboardData }>(
      '/analytics/dashboard',
      {
        params: month ? { month } : {},
      }
    );
    return data.data;
  },
  async getMonthly(months = 6): Promise<MonthlyAnalyticsPoint[]> {
    const { data } = await apiClient.get<{ success: boolean; data: MonthlyAnalyticsPoint[] }>(
      '/analytics/monthly',
      {
        params: { months },
      }
    );
    return data.data;
  },
  async getYearly(years = 3): Promise<YearlyAnalyticsPoint[]> {
    const { data } = await apiClient.get<{ success: boolean; data: YearlyAnalyticsPoint[] }>(
      '/analytics/yearly',
      {
        params: { years },
      }
    );
    return data.data;
  },
  async getCategories(month?: string): Promise<{
    expenseCategories: CategoryAnalyticsItem[];
    incomeCategories: CategoryAnalyticsItem[];
  }> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: {
        expenseCategories: CategoryAnalyticsItem[];
        incomeCategories: CategoryAnalyticsItem[];
      };
    }>('/analytics/category', { params: month ? { month } : {} });
    return data.data;
  },
  async getIncomeVsExpense(months = 6): Promise<{
    months: number;
    totals: { totalIncome: number; totalExpenses: number; netSavings: number };
    series: MonthlyAnalyticsPoint[];
  }> {
    const { data } = await apiClient.get<{
      success: boolean;
      data: {
        months: number;
        totals: { totalIncome: number; totalExpenses: number; netSavings: number };
        series: MonthlyAnalyticsPoint[];
      };
    }>('/analytics/income-vs-expense', { params: { months } });
    return data.data;
  },
};
