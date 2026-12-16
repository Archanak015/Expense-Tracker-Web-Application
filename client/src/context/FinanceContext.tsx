import React, { createContext, useCallback, useContext, useState } from 'react';
import { analyticsService, categoryService } from '../services/financeService';
import { Category, DashboardData } from '../types';
import { getCurrentMonthKey } from '../utils/formatters';

export interface FinanceContextValue {
  dashboard: DashboardData | null;
  categories: Category[];
  activeMonth: string;
  loading: boolean;
  error: string;
  setActiveMonth: (month: string) => void;
  refreshFinance: (monthOverride?: string) => Promise<void>;
}

export const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeMonth, setActiveMonth] = useState<string>(getCurrentMonthKey());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refreshFinance = useCallback(
    async (monthOverride?: string) => {
      const targetMonth = monthOverride ?? activeMonth;
      setLoading(true);
      setError('');
      try {
        const [dashData, catData] = await Promise.all([
          analyticsService.getDashboard(targetMonth),
          categoryService.list(),
        ]);
        setDashboard(dashData);
        setCategories(catData);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load financial summary';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [activeMonth]
  );

  return (
    <FinanceContext.Provider
      value={{
        dashboard,
        categories,
        activeMonth,
        loading,
        error,
        setActiveMonth,
        refreshFinance,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
