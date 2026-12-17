import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../routes/AppRoutes';
import { TOKEN_STORAGE_KEY } from '../constants';
import { AuthProvider } from '../context/AuthContext';
import { FinanceProvider } from '../context/FinanceContext';
import { NotificationProvider } from '../context/NotificationContext';
import { ThemeProvider } from '../context/ThemeContext';
import { UserProvider } from '../context/UserContext';
import { authService } from '../services/authService';
import {
  analyticsService,
  budgetService,
  categoryService,
  expenseService,
  goalService,
  incomeService,
  notificationService,
  reportService,
  userService,
} from '../services/financeService';

vi.mock('../services/authService');
vi.mock('../services/financeService');

const mockUser = {
  _id: 'u1',
  name: 'Alex Rivera',
  email: 'alex@company.com',
  currency: 'USD' as const,
  monthlySavingsGoal: 1000,
  notificationsEnabled: true,
};

function renderAt(route: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <UserProvider>
          <FinanceProvider>
            <NotificationProvider>
              <MemoryRouter initialEntries={[route]}>
                <AppRoutes />
              </MemoryRouter>
            </NotificationProvider>
          </FinanceProvider>
        </UserProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Application Routing & Page Workflows', () => {
  beforeAll(async () => {
    await Promise.all([
      import('../pages/LoginPage'),
      import('../pages/RegisterPage'),
      import('../pages/ForgotPasswordPage'),
      import('../pages/ResetPasswordPage'),
      import('../pages/DashboardPage'),
      import('../pages/IncomePage'),
      import('../pages/ExpensesPage'),
      import('../pages/BudgetsPage'),
      import('../pages/GoalsPage'),
      import('../pages/AnalyticsPage'),
      import('../pages/ReportsPage'),
      import('../pages/ProfilePage'),
      import('../pages/UnauthorizedPage'),
      import('../pages/NotFoundPage'),
    ]);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    vi.mocked(authService.getMe).mockResolvedValue(mockUser);
    vi.mocked(authService.logout).mockResolvedValue();
    vi.mocked(notificationService.list).mockResolvedValue({ unreadCount: 0, data: [] });
    vi.mocked(categoryService.list).mockResolvedValue([
      {
        _id: 'c1',
        name: 'Salary',
        type: 'income',
        icon: 'briefcase',
        color: '#10B981',
        isDefault: true,
      },
      {
        _id: 'c2',
        name: 'Food & Dining',
        type: 'expense',
        icon: 'utensils',
        color: '#EF4444',
        isDefault: true,
      },
    ]);
  });

  it('logs in from LoginPage, handles errors, views Dashboard KPIs, toggles theme/sidebar, and signs out', async () => {
    vi.mocked(authService.login)
      .mockRejectedValueOnce(new Error('Invalid credentials'))
      .mockResolvedValueOnce({
        token: 'jwt-123',
        refreshToken: 'ref-123',
        user: mockUser,
      });
    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      month: '2026-12',
      summary: {
        totalIncome: 5000,
        totalExpenses: 1200,
        currentBalance: 4200,
        savings: 3800,
        savingsRate: 76,
        allTimeIncome: 5400,
        allTimeExpenses: 1200,
        unreadAlerts: 0,
      },
      budgetProgress: [
        {
          _id: 'b1',
          name: 'Monthly Dining',
          month: '2026-12',
          category: 'Food & Dining',
          limit: 500,
          alertThreshold: 80,
          spent: 200,
          remaining: 300,
          overAmount: 0,
          percentUsed: 40,
          status: 'ok',
        },
      ],
      recentTransactions: [
        {
          _id: 't1',
          title: 'Salary Deposit',
          amount: 5000,
          category: 'Salary',
          date: '2026-12-01T00:00:00.000Z',
          type: 'income',
        },
      ],
      monthlyTrend: [{ month: '2026-12', income: 5000, expenses: 1200, savings: 3800 }],
      categories: {
        expenseCategories: [{ category: 'Food & Dining', total: 1200, count: 4, percentage: 100 }],
        incomeCategories: [{ category: 'Salary', total: 5000, count: 1, percentage: 100 }],
      },
    });

    renderAt('/login');

    await waitFor(() => expect(screen.getByLabelText(/email address/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@company.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'WrongPassword!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials'));

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(
      () => {
        expect(screen.getByText('Financial Overview')).toBeInTheDocument();
        expect(screen.getByText('$4,200.00')).toBeInTheDocument();
        expect(screen.getByText('$500.00')).toBeInTheDocument();
        expect(screen.getByText('$300.00')).toBeInTheDocument();
      },
      { timeout: 6000 }
    );

    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-11' } });
    await waitFor(() => expect(analyticsService.getDashboard).toHaveBeenCalledWith('2026-11'));

    fireEvent.click(screen.getByLabelText('Open sidebar'));
    fireEvent.click(screen.getByLabelText('Close sidebar'));
    fireEvent.click(screen.getByLabelText('Toggle dark mode'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => expect(authService.logout).toHaveBeenCalled());
  });

  it('handles RegisterPage, ForgotPasswordPage, ResetPasswordPage, UnauthorizedPage, and 404', async () => {
    vi.mocked(authService.register).mockResolvedValue({
      token: 'jwt-new',
      user: mockUser,
    });
    vi.mocked(authService.forgotPassword).mockResolvedValue({
      success: true,
      message: 'Reset token generated',
      resetToken: 'tok-xyz',
    });
    vi.mocked(authService.resetPassword).mockResolvedValue({
      token: 'jwt-reset',
      user: mockUser,
    });
    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      month: '2026-12',
      summary: {
        totalIncome: 0,
        totalExpenses: 0,
        currentBalance: 0,
        savings: 0,
        savingsRate: 0,
        allTimeIncome: 0,
        allTimeExpenses: 0,
        unreadAlerts: 0,
      },
      budgetProgress: [],
      recentTransactions: [],
      monthlyTrend: [],
      categories: { expenseCategories: [], incomeCategories: [] },
      insights: [
        { level: 'positive', title: 'Strong Savings', detail: 'Great rate' },
        { level: 'warning', title: 'High Spend', detail: 'Watch food' },
        { level: 'info', title: 'Top Category', detail: 'Dining' },
      ],
      goalsSummary: {
        totalGoals: 2,
        activeCount: 1,
        completedCount: 1,
        totalTarget: 2000,
        totalSaved: 1200,
        overallProgress: 60,
      },
    });

    const { unmount } = renderAt('/register');
    await waitFor(() => expect(screen.getByLabelText(/full name/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Alex Rivera' } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@company.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(authService.register).toHaveBeenCalled());
    unmount();
    localStorage.clear();

    const forgotRender = renderAt('/forgot-password');
    await waitFor(() => expect(screen.getByLabelText(/email address/i)).toBeInTheDocument(), {
      timeout: 5000,
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@company.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send reset instructions/i }));
    await waitFor(() => expect(screen.getByText(/tok-xyz/i)).toBeInTheDocument());
    forgotRender.unmount();
    localStorage.clear();

    const resetRender = renderAt('/reset-password?token=tok-xyz');
    await waitFor(() => expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument(), {
      timeout: 5000,
    });
    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: 'Password456!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Password456!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    await waitFor(() => expect(authService.resetPassword).toHaveBeenCalled());
    resetRender.unmount();

    const rUnauth = renderAt('/unauthorized');
    await waitFor(() => expect(screen.getByText('Access Restricted')).toBeInTheDocument());
    rUnauth.unmount();

    renderAt('/unknown-page');
    await waitFor(() => expect(screen.getByText('Page not found')).toBeInTheDocument());
  });

  it('exercises IncomePage CRUD with ConfirmDialog, filters, pagination, and export', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
    globalThis.URL.revokeObjectURL = vi.fn();

    vi.mocked(incomeService.list).mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'i1',
          user: 'u1',
          title: 'Consulting',
          amount: 1500,
          category: 'Salary',
          source: 'Client A',
          date: '2026-12-05T00:00:00.000Z',
          tags: ['consulting', 'tax'],
          isRecurring: true,
          recurringFrequency: 'monthly',
        },
      ],
      total: 15,
      totalAmount: 1500,
      page: 1,
      limit: 10,
      pages: 2,
    });
    vi.mocked(incomeService.create).mockResolvedValue({
      _id: 'i2',
      user: 'u1',
      title: 'Bonus',
      amount: 500,
      category: 'Salary',
      date: '2026-12-10T00:00:00.000Z',
    });
    vi.mocked(incomeService.update).mockResolvedValue({
      _id: 'i1',
      user: 'u1',
      title: 'Consulting Updated',
      amount: 2000,
      category: 'Salary',
      date: '2026-12-05T00:00:00.000Z',
    });
    vi.mocked(incomeService.remove).mockResolvedValue();

    renderAt('/income');
    await waitFor(() => expect(screen.getByText('Consulting')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));

    fireEvent.click(screen.getByRole('button', { name: /add income/i }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bonus' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '500' } });
    fireEvent.click(screen.getAllByRole('button', { name: /add income/i }).slice(-1)[0]);
    await waitFor(() => expect(incomeService.create).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Edit Consulting'));
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(incomeService.update).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Delete Consulting'));
    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => expect(incomeService.remove).toHaveBeenCalledWith('i1'));

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Previous' })).not.toBeDisabled()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await waitFor(() => expect(screen.getByText('Consulting')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Search income'), { target: { value: 'Bonus' } });
    fireEvent.change(screen.getByLabelText('Filter by income category'), {
      target: { value: 'Salary' },
    });
    fireEvent.change(screen.getByLabelText('Filter by month'), { target: { value: '2026-12' } });
    fireEvent.change(screen.getByLabelText('Sort income'), { target: { value: 'highest' } });
  });

  it('exercises ExpensesPage, BudgetsPage, AnalyticsPage, and ProfilePage interactions', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
    globalThis.URL.revokeObjectURL = vi.fn();

    vi.mocked(expenseService.list).mockResolvedValue({
      success: true,
      data: [
        {
          _id: 'e1',
          user: 'u1',
          title: 'Groceries',
          amount: 120,
          category: 'Food & Dining',
          paymentMethod: 'Card',
          date: '2026-12-06T00:00:00.000Z',
          tags: ['groceries', 'essential'],
          isRecurring: true,
          recurringFrequency: 'weekly',
        },
      ],
      total: 15,
      totalAmount: 120,
      page: 1,
      limit: 10,
      pages: 2,
    });
    vi.mocked(expenseService.create).mockResolvedValue({
      expense: {
        _id: 'e2',
        user: 'u1',
        title: 'Coffee',
        amount: 10,
        category: 'Food & Dining',
        paymentMethod: 'Cash',
        date: '2026-12-07T00:00:00.000Z',
      },
      alerts: [
        {
          _id: 'a1',
          title: 'Budget Alert',
          message: '85% used',
          type: 'budget_warning',
          isRead: false,
          createdAt: '2026-12-07T00:00:00.000Z',
        },
      ],
    });
    vi.mocked(expenseService.update).mockResolvedValue({
      expense: {
        _id: 'e1',
        user: 'u1',
        title: 'Groceries',
        amount: 140,
        category: 'Food & Dining',
        paymentMethod: 'Card',
        date: '2026-12-06T00:00:00.000Z',
      },
      alerts: [],
    });
    vi.mocked(expenseService.remove).mockResolvedValue();

    const rExp = renderAt('/expenses');
    await waitFor(() => expect(screen.getByText('Groceries')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));

    fireEvent.click(screen.getByRole('button', { name: /add expense/i }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Coffee' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '10' } });
    fireEvent.click(screen.getAllByRole('button', { name: /add expense/i }).slice(-1)[0]);
    await waitFor(() => expect(expenseService.create).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Edit Groceries'));
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(expenseService.update).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Delete Groceries'));
    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => expect(expenseService.remove).toHaveBeenCalledWith('e1'));

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByText('Groceries')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Search expenses'), { target: { value: 'Coffee' } });
    fireEvent.change(screen.getByLabelText('Filter by expense category'), {
      target: { value: 'Food & Dining' },
    });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-31' } });
    fireEvent.change(screen.getByLabelText('Sort expenses'), { target: { value: 'lowest' } });
    await waitFor(() => expect(expenseService.list).toHaveBeenCalled());
    rExp.unmount();

    // Budgets
    vi.mocked(budgetService.list).mockResolvedValue([
      {
        _id: 'b1',
        name: 'Dining Cap',
        month: '2026-12',
        category: 'Food & Dining',
        limit: 500,
        alertThreshold: 80,
        spent: 420,
        remaining: 80,
        overAmount: 0,
        percentUsed: 84,
        status: 'warning',
      },
    ]);
    vi.mocked(budgetService.create).mockResolvedValue({
      _id: 'b2',
      name: 'Travel Cap',
      month: '2026-12',
      category: 'Travel',
      limit: 300,
      alertThreshold: 80,
      spent: 0,
      remaining: 300,
      overAmount: 0,
      percentUsed: 0,
      status: 'ok',
    });
    vi.mocked(budgetService.update).mockResolvedValue({
      _id: 'b1',
      name: 'Dining Cap',
      month: '2026-12',
      category: 'Food & Dining',
      limit: 700,
      alertThreshold: 80,
      spent: 420,
      remaining: 280,
      overAmount: 0,
      percentUsed: 60,
      status: 'ok',
    });
    vi.mocked(budgetService.remove).mockResolvedValue();

    const rBud = renderAt('/budgets');
    await waitFor(() => expect(screen.getByText('Dining Cap')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /create budget/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /create budget/i }).slice(-1)[0]);
    await waitFor(() => expect(budgetService.create).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Edit Dining Cap'));
    fireEvent.click(screen.getByRole('button', { name: /save budget/i }));
    await waitFor(() => expect(budgetService.update).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Delete Dining Cap'));
    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => expect(budgetService.remove).toHaveBeenCalledWith('b1'));

    fireEvent.change(screen.getByLabelText('Select budget month'), {
      target: { value: '2026-11' },
    });
    await waitFor(() => expect(budgetService.list).toHaveBeenCalledWith('2026-11'));
    rBud.unmount();

    // Analytics
    vi.mocked(analyticsService.getMonthly).mockResolvedValue([
      { month: '2026-12', income: 1500, expenses: 120, savings: 1380 },
    ]);
    vi.mocked(analyticsService.getYearly).mockResolvedValue([
      { year: '2026', income: 18000, expenses: 5000, savings: 13000, savingsRate: 72.2 },
    ]);
    vi.mocked(analyticsService.getCategories).mockResolvedValue({
      expenseCategories: [{ category: 'Food & Dining', total: 120, count: 1, percentage: 100 }],
      incomeCategories: [{ category: 'Salary', total: 1500, count: 1, percentage: 100 }],
    });
    const rAna = renderAt('/analytics');
    await waitFor(() => expect(screen.getByText('Monthly Summary Statement')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /export report/i }));
    fireEvent.change(screen.getByLabelText('Timeframe months'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Category breakdown month'), {
      target: { value: '2026-11' },
    });
    await waitFor(() => expect(analyticsService.getMonthly).toHaveBeenCalledWith(12));
    rAna.unmount();

    // Profile
    vi.mocked(userService.updateProfile).mockResolvedValue({ ...mockUser, name: 'Alex Pro' });
    vi.mocked(userService.changePassword).mockResolvedValue('Password changed successfully');
    vi.mocked(userService.uploadAvatar).mockResolvedValue({
      ...mockUser,
      avatar: '/uploads/a.png',
    });

    renderAt('/profile');
    await waitFor(() =>
      expect(screen.getByText('Profile & Security Settings')).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /save profile/i }));
    await waitFor(() => expect(userService.updateProfile).toHaveBeenCalled());

    const avatarInput = document.getElementById('avatar-upload') as HTMLInputElement;
    fireEvent.change(avatarInput, {
      target: { files: [new File(['img'], 'avatar.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(userService.uploadAvatar).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Current Password'), {
      target: { value: 'Password123!' },
    });
    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'NewPassword123!' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'NewPassword123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /update password/i }));
    await waitFor(() => expect(userService.changePassword).toHaveBeenCalled());

    vi.mocked(userService.deleteAccount).mockResolvedValue();
    fireEvent.click(screen.getByRole('button', { name: /delete account/i }));
    fireEvent.click(screen.getByRole('button', { name: /delete permanently/i }));
    await waitFor(() => expect(userService.deleteAccount).toHaveBeenCalled());
  });

  it('validates form errors, PublicRoute redirect, and empty/exceeded states', async () => {
    const rLog = renderAt('/login');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(screen.getByText('Email is required')).toBeInTheDocument());
    rLog.unmount();

    vi.mocked(authService.register).mockRejectedValueOnce(new Error('Email taken'));
    const rReg = renderAt('/register');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(screen.getByText('Name is required')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(screen.getByText('Email taken')).toBeInTheDocument());
    rReg.unmount();

    vi.mocked(authService.forgotPassword).mockRejectedValueOnce(new Error('Network error'));
    const rFor = renderAt('/forgot-password');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /send reset instructions/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /send reset instructions/i }));
    await waitFor(() => expect(screen.getByText('Email is required')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'a@b.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset instructions/i }));
    await waitFor(() => expect(screen.getByText('Network error')).toBeInTheDocument());
    rFor.unmount();

    vi.mocked(authService.resetPassword).mockRejectedValueOnce(new Error('Invalid token'));
    const rResEmpty = renderAt('/reset-password');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    await waitFor(() => expect(screen.getByText('Reset token is required')).toBeInTheDocument());
    rResEmpty.unmount();

    const rRes = renderAt('/reset-password?token=bad');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument()
    );
    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Password123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /reset password/i }));
    await waitFor(() => expect(screen.getByText('Invalid token')).toBeInTheDocument());
    rRes.unmount();

    // Authenticated PublicRoute redirects /login -> /dashboard
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');
    vi.mocked(analyticsService.getDashboard).mockResolvedValueOnce({
      month: '2026-12',
      summary: {
        totalIncome: 0,
        totalExpenses: 100,
        currentBalance: -100,
        savings: -100,
        savingsRate: 0,
        allTimeIncome: 0,
        allTimeExpenses: 100,
        unreadAlerts: 1,
      },
      budgetProgress: [
        {
          _id: 'b2',
          name: 'Food',
          month: '2026-12',
          category: 'Food & Dining',
          limit: 50,
          alertThreshold: 80,
          spent: 100,
          remaining: 0,
          overAmount: 50,
          percentUsed: 200,
          status: 'exceeded',
        },
      ],
      recentTransactions: [],
      monthlyTrend: [],
      categories: { expenseCategories: [], incomeCategories: [] },
      insights: [
        { level: 'positive', title: 'Strong Savings', detail: 'Great rate' },
        { level: 'warning', title: 'High Spend', detail: 'Watch food' },
        { level: 'info', title: 'Top Category', detail: 'Dining' },
      ],
      goalsSummary: {
        totalGoals: 2,
        activeCount: 1,
        completedCount: 1,
        totalTarget: 2000,
        totalSaved: 1200,
        overallProgress: 60,
      },
    });
    const rDash = renderAt('/login');
    await waitFor(() =>
      expect(screen.getByText(/no transactions recorded yet/i)).toBeInTheDocument()
    );
    rDash.unmount();

    vi.mocked(budgetService.list).mockResolvedValueOnce([]);
    const rBudEmpty = renderAt('/budgets');
    await waitFor(() => expect(screen.getByText(/no budgets for this month/i)).toBeInTheDocument());
    rBudEmpty.unmount();

    vi.mocked(incomeService.list).mockResolvedValueOnce({
      success: true,
      data: [],
      total: 0,
      totalAmount: 0,
      page: 1,
      limit: 10,
      pages: 1,
    });
    const rIncEmpty = renderAt('/income');
    await waitFor(() => expect(screen.getByText(/no income records found/i)).toBeInTheDocument());
    rIncEmpty.unmount();

    vi.mocked(expenseService.list).mockResolvedValueOnce({
      success: true,
      data: [],
      total: 0,
      totalAmount: 0,
      page: 1,
      limit: 10,
      pages: 1,
    });
    const rExpEmpty = renderAt('/expenses');
    await waitFor(() => expect(screen.getByText(/no expenses recorded/i)).toBeInTheDocument());
    rExpEmpty.unmount();

    // ErrorState & Retry on Dashboard
    vi.mocked(analyticsService.getDashboard).mockRejectedValueOnce(new Error('API timeout'));
    const rDashErr = renderAt('/dashboard');
    await waitFor(() => expect(screen.getByText('API timeout')).toBeInTheDocument());
    rDashErr.unmount();
  });

  it('supports Savings Goals lifecycle on GoalsPage and PDF/CSV statements on ReportsPage', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');
    vi.mocked(goalService.list).mockResolvedValue({
      data: [
        {
          _id: 'g1',
          user: 'u1',
          title: 'Emergency Fund',
          targetAmount: 2000,
          currentAmount: 500,
          remainingAmount: 1500,
          completionPercentage: 25,
          targetDate: '2027-06-01T00:00:00.000Z',
          category: 'Reserve',
          status: 'active',
          notes: '6 month reserve',
        },
      ],
      summary: { totalTarget: 2000, totalSaved: 500, completedCount: 0 },
    });
    vi.mocked(goalService.create).mockResolvedValue({
      goal: {
        _id: 'g2',
        user: 'u1',
        title: 'Vacation',
        targetAmount: 1000,
        currentAmount: 0,
        remainingAmount: 1000,
        completionPercentage: 0,
        targetDate: '2027-08-01T00:00:00.000Z',
        category: 'Travel',
        status: 'active',
      },
      alerts: [],
    });
    vi.mocked(goalService.update).mockResolvedValue({
      goal: {
        _id: 'g1',
        user: 'u1',
        title: 'Emergency Fund',
        targetAmount: 2000,
        currentAmount: 500,
        remainingAmount: 1500,
        completionPercentage: 25,
        targetDate: '2027-06-01T00:00:00.000Z',
        category: 'Reserve',
        status: 'active',
      },
      alerts: [],
    });
    vi.mocked(goalService.contribute).mockResolvedValue({
      goal: {
        _id: 'g1',
        user: 'u1',
        title: 'Emergency Fund',
        targetAmount: 2000,
        currentAmount: 1000,
        remainingAmount: 1000,
        completionPercentage: 50,
        targetDate: '2027-06-01T00:00:00.000Z',
        category: 'Reserve',
        status: 'active',
      },
      alerts: [
        {
          _id: 'n-goal',
          title: '50% Milestone',
          message: 'Halfway!',
          type: 'goal_milestone',
          isRead: false,
          createdAt: '2026-12-01',
        },
      ],
    });
    vi.mocked(goalService.remove).mockResolvedValue();

    const rGoals = renderAt('/goals');
    await waitFor(() => expect(screen.getByText('Emergency Fund')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /contribute/i }));
    fireEvent.click(screen.getByRole('button', { name: /add contribution/i }));
    await waitFor(() => expect(goalService.contribute).toHaveBeenCalledWith('g1', 100));

    fireEvent.click(screen.getByRole('button', { name: /new goal/i }));
    fireEvent.change(screen.getByLabelText(/goal title/i), { target: { value: 'Vacation' } });
    fireEvent.click(screen.getByRole('button', { name: /create goal/i }));
    await waitFor(() => expect(goalService.create).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Edit Emergency Fund'));
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(goalService.update).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Delete Emergency Fund'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(goalService.remove).toHaveBeenCalledWith('g1'));

    vi.mocked(goalService.list).mockResolvedValueOnce({
      data: [
        {
          _id: 'g3',
          user: 'u1',
          title: 'Paid Laptop',
          targetAmount: 1500,
          currentAmount: 1500,
          remainingAmount: 0,
          completionPercentage: 100,
          targetDate: '2026-12-01T00:00:00.000Z',
          category: 'Tech',
          status: 'completed',
        },
      ],
      summary: { totalTarget: 1500, totalSaved: 1500, completedCount: 1 },
    });
    fireEvent.change(screen.getByLabelText('Filter goals by status'), {
      target: { value: 'completed' },
    });
    await waitFor(() => expect(screen.getByText('Paid Laptop')).toBeInTheDocument());
    rGoals.unmount();

    // Empty & Error GoalsPage states
    vi.mocked(goalService.list).mockResolvedValueOnce({
      data: [],
      summary: { totalTarget: 0, totalSaved: 0, completedCount: 0 },
    });
    const rGoalsEmpty = renderAt('/goals');
    await waitFor(() => expect(screen.getByText(/no savings goals yet/i)).toBeInTheDocument());
    rGoalsEmpty.unmount();

    // ReportsPage tests
    vi.mocked(reportService.getMonthly).mockResolvedValue({
      month: '2026-12',
      generatedAt: '2026-12-17T00:00:00.000Z',
      userName: 'Alex Rivera',
      summary: {
        totalIncome: 5000,
        totalExpenses: 1500,
        netSavings: 3500,
        savingsRate: 70,
        currentBalance: 12000,
        transactionCount: 1,
      },
      budgets: [
        {
          _id: 'b1',
          name: 'Dining Cap',
          month: '2026-12',
          category: 'Food & Dining',
          limit: 500,
          alertThreshold: 80,
          spent: 400,
          remaining: 100,
          overAmount: 0,
          percentUsed: 80,
          status: 'warning',
        },
      ],
      topCategories: [{ category: 'Food & Dining', total: 1500, count: 1, percentage: 100 }],
      goals: [
        {
          _id: 'g1',
          title: 'Emergency Fund',
          category: 'Reserve',
          targetAmount: 2000,
          currentAmount: 500,
          completionPercentage: 25,
          status: 'active',
          targetDate: '2027-06-01T00:00:00.000Z',
        },
      ],
      transactions: [
        {
          _id: 'tx1',
          title: 'Monthly Salary',
          amount: 5000,
          category: 'Salary',
          date: '2026-12-01',
          type: 'income',
        },
      ],
    });
    vi.mocked(reportService.downloadPdf).mockResolvedValue(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' })
    );
    vi.mocked(reportService.downloadCsv).mockResolvedValue(
      new Blob(['Date,Type\n'], { type: 'text/csv' })
    );
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }

    const rReports = renderAt('/reports');
    await waitFor(() => expect(screen.getByText('Monthly Salary')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
    await waitFor(() => expect(reportService.downloadPdf).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /export csv/i }));
    await waitFor(() => expect(reportService.downloadCsv).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Report month'), { target: { value: '2026-11' } });
    await waitFor(() => expect(reportService.getMonthly).toHaveBeenCalledWith('2026-11'));
    rReports.unmount();

    // CSV import flows on IncomePage and ExpensesPage
    vi.mocked(incomeService.list).mockResolvedValue({
      success: true,
      data: [],
      total: 0,
      totalAmount: 0,
      page: 1,
      limit: 10,
      pages: 1,
    });
    vi.mocked(incomeService.importCsv).mockResolvedValue({ importedCount: 1, skippedCount: 0 });
    const rIncImp = renderAt('/income');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /import csv/i })).toBeInTheDocument()
    );
    fireEvent.change(screen.getByLabelText('Filter by recurring schedule'), {
      target: { value: 'true' },
    });
    fireEvent.click(screen.getByRole('button', { name: /import csv/i }));
    fireEvent.click(screen.getByRole('button', { name: /load sample csv/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /import csv/i }).slice(-1)[0]);
    await waitFor(() => expect(incomeService.importCsv).toHaveBeenCalled());
    rIncImp.unmount();

    vi.mocked(expenseService.list).mockResolvedValue({
      success: true,
      data: [],
      total: 0,
      totalAmount: 0,
      page: 1,
      limit: 10,
      pages: 1,
    });
    vi.mocked(expenseService.importCsv).mockResolvedValue({ importedCount: 1, skippedCount: 0 });
    const rExpImp = renderAt('/expenses');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /import csv/i })).toBeInTheDocument()
    );
    fireEvent.change(screen.getByLabelText('Filter by recurring schedule'), {
      target: { value: 'true' },
    });
    fireEvent.click(screen.getByRole('button', { name: /import csv/i }));
    fireEvent.click(screen.getByRole('button', { name: /load sample csv/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /import csv/i }).slice(-1)[0]);
    await waitFor(() => expect(expenseService.importCsv).toHaveBeenCalled());
    rExpImp.unmount();

    // Empty & Error branches for Goals, Reports & Analytics
    vi.mocked(goalService.list).mockRejectedValueOnce(new Error('Goal load failed'));
    const rGoalsErr = renderAt('/goals');
    await waitFor(() => expect(screen.getByText('Goal load failed')).toBeInTheDocument());
    rGoalsErr.unmount();

    vi.mocked(reportService.getMonthly).mockResolvedValueOnce({
      month: '2026-10',
      generatedAt: '2026-12-17T00:00:00.000Z',
      userName: 'Alex Rivera',
      summary: {
        totalIncome: 0,
        totalExpenses: 200,
        netSavings: -200,
        savingsRate: 0,
        currentBalance: -200,
        transactionCount: 0,
      },
      budgets: [],
      topCategories: [],
      goals: [],
      transactions: [],
    });
    const rRepEmpty = renderAt('/reports');
    await waitFor(() => expect(screen.getByText(/no transactions recorded/i)).toBeInTheDocument());
    rRepEmpty.unmount();

    vi.mocked(reportService.getMonthly).mockRejectedValueOnce(new Error('Report load failed'));
    const rRepErr = renderAt('/reports');
    await waitFor(() => expect(screen.getByText('Report load failed')).toBeInTheDocument());
    rRepErr.unmount();

    vi.mocked(analyticsService.getMonthly).mockResolvedValueOnce([]);
    vi.mocked(analyticsService.getYearly).mockResolvedValueOnce([]);
    vi.mocked(analyticsService.getCategories).mockResolvedValueOnce({
      expenseCategories: [],
      incomeCategories: [],
    });
    vi.mocked(budgetService.list).mockResolvedValueOnce([]);
    const rAnaEmpty = renderAt('/analytics');
    await waitFor(() =>
      expect(screen.getByText(/no spending categories recorded/i)).toBeInTheDocument()
    );
    rAnaEmpty.unmount();
  });
});
