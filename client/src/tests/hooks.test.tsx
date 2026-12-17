import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { FinanceProvider } from '../context/FinanceContext';
import { UserProvider } from '../context/UserContext';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { useFinance } from '../hooks/useFinance';
import { useUser } from '../hooks/useUser';
import { authService } from '../services/authService';
import { analyticsService, categoryService, userService } from '../services/financeService';

vi.mock('../services/authService');
vi.mock('../services/financeService');

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>
    <UserProvider>
      <FinanceProvider>{children}</FinanceProvider>
    </UserProvider>
  </AuthProvider>
);

describe('Hooks & Context Providers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('useDebounce delays updates until timer expires', async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ val }) => useDebounce(val, 200), {
      initialProps: { val: 'initial' },
    });
    expect(result.current).toBe('initial');

    rerender({ val: 'updated' });
    expect(result.current).toBe('initial');

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toBe('updated');
    vi.useRealTimers();
  });

  it('throws helpful error when hooks are used outside providers', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used within an AuthProvider'
    );
    expect(() => renderHook(() => useUser())).toThrow('useUser must be used within a UserProvider');
    expect(() => renderHook(() => useFinance())).toThrow(
      'useFinance must be used within a FinanceProvider'
    );
  });

  it('exercises useUser and useFinance contexts including refresh, profile, and account delete', async () => {
    localStorage.setItem('expense_tracker_token', 'tok');
    const mockUser = {
      _id: 'u1',
      name: 'Alex',
      email: 'alex@test.com',
      currency: 'USD' as const,
      monthlySavingsGoal: 500,
      notificationsEnabled: true,
    };
    vi.mocked(authService.getMe).mockResolvedValue(mockUser);
    vi.mocked(authService.logout).mockResolvedValue();
    vi.mocked(userService.getProfile).mockResolvedValue(mockUser);
    vi.mocked(userService.deleteAccount).mockResolvedValue();
    vi.mocked(analyticsService.getDashboard).mockResolvedValue({
      month: '2026-12',
      summary: {
        totalIncome: 1000,
        totalExpenses: 200,
        currentBalance: 800,
        savings: 800,
        savingsRate: 80,
        allTimeIncome: 1000,
        allTimeExpenses: 200,
        unreadAlerts: 0,
      },
      budgetProgress: [],
      recentTransactions: [],
      monthlyTrend: [],
      categories: { expenseCategories: [], incomeCategories: [] },
    });
    vi.mocked(categoryService.list).mockResolvedValue([]);

    function Harness() {
      const { fetchProfile, deleteAccount } = useUser();
      const { dashboard, refreshFinance, setActiveMonth } = useFinance();
      return (
        <div>
          <span>{dashboard ? `Balance:${dashboard.summary.currentBalance}` : 'Empty'}</span>
          <button type="button" onClick={() => fetchProfile()}>
            FetchProfile
          </button>
          <button type="button" onClick={() => refreshFinance('2026-11')}>
            RefreshFinance
          </button>
          <button type="button" onClick={() => setActiveMonth('2026-11')}>
            SetMonth
          </button>
          <button type="button" onClick={() => deleteAccount()}>
            DeleteAcc
          </button>
        </div>
      );
    }

    render(<Harness />, { wrapper });
    fireEvent.click(screen.getByText('FetchProfile'));
    fireEvent.click(screen.getByText('SetMonth'));
    fireEvent.click(screen.getByText('RefreshFinance'));

    await waitFor(() => expect(screen.getByText('Balance:800')).toBeInTheDocument());
    fireEvent.click(screen.getByText('DeleteAcc'));
    await waitFor(() => expect(userService.deleteAccount).toHaveBeenCalled());
  });
});
