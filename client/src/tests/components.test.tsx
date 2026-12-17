import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Wallet } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { TOKEN_STORAGE_KEY } from '../constants';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { Loader } from '../components/ui/Loader';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { StatCard } from '../components/ui/StatCard';
import { DataTable } from '../components/tables/DataTable';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { ProtectedRoute } from '../components/common/ProtectedRoute';
import { ToastContainer } from '../components/common/ToastContainer';
import { NotificationBell } from '../components/layout/NotificationBell';
import { CsvImportModal } from '../components/forms/CsvImportModal';
import {
  BudgetUsageChart,
  CashFlowTrendChart,
  CategoryPieChart,
  IncomeVsExpenseChart,
  MonthlyExpensesBarChart,
  MonthlyIncomeBarChart,
  SavingsTrendLineChart,
  YearlyComparisonChart,
  createTooltipFormatter,
} from '../components/charts/FinanceCharts';
import { AuthProvider } from '../context/AuthContext';
import { NotificationProvider, useNotifications } from '../context/NotificationContext';
import { authService } from '../services/authService';
import { notificationService } from '../services/financeService';
import { App } from '../App';

vi.mock('../services/authService');
vi.mock('../services/financeService');

function ToastTriggerHelper() {
  const { pushToast } = useNotifications();
  return (
    <button type="button" onClick={() => pushToast('Saved successfully', 'success')}>
      Trigger Toast
    </button>
  );
}

function CrashComponent(): never {
  throw new Error('Test crash');
}

describe('UI, Table, Chart, ErrorBoundary & Notification Components', () => {
  it('renders UI primitives: Button, Card, Input, Select, Loader, ErrorState, ConfirmDialog, DataTable', () => {
    const onClick = vi.fn();
    const onRetry = vi.fn();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <div>
        <Card title="Sample Card" subtitle="Card Subtitle" action={<span>Right</span>}>
          <Input label="Email" name="email" error="Invalid email" />
          <Select
            label="Currency"
            name="currency"
            options={[{ value: 'USD', label: 'USD' }]}
            error="Required"
          />
          <Button variant="danger" size="lg" onClick={onClick}>
            Submit
          </Button>
          <Loader label="Fetching..." />
          <ErrorState message="Server down" onRetry={onRetry} />
        </Card>
        <DataTable
          columns={[
            { key: 'name', header: 'Name', render: (r: { id: string; name: string }) => r.name },
          ]}
          data={[{ id: '1', name: 'Row A' }]}
          rowKey={(r) => r.id}
          page={1}
          pages={2}
          total={12}
          onPageChange={onClick}
        />
        <ConfirmDialog
          isOpen={true}
          title="Delete Item"
          message="Are you sure?"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </div>
    );

    expect(screen.getByText('Sample Card')).toBeInTheDocument();
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
    expect(screen.getByText('Fetching...')).toBeInTheDocument();
    expect(screen.getByText('Row A')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /^confirm$/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('renders Modal when open and closes on close button or Escape', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen={false} onClose={onClose} title="Hidden Modal">
        <p>Body</p>
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal isOpen={true} onClose={onClose} title="Add Item">
        <p>Modal Content</p>
      </Modal>
    );
    expect(screen.getByRole('dialog', { name: 'Add Item' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Close modal'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders all Recharts visualizations and empty states', () => {
    const pts = [{ month: '2026-12', income: 1000, expenses: 400, savings: 600 }];
    render(
      <div>
        <CategoryPieChart data={[]} />
        <BudgetUsageChart budgets={[]} />
        <IncomeVsExpenseChart data={pts} />
        <MonthlyIncomeBarChart data={pts} />
        <MonthlyExpensesBarChart data={pts} />
        <CashFlowTrendChart data={pts} />
        <SavingsTrendLineChart data={pts} />
        <BudgetUsageChart
          budgets={[
            {
              _id: 'b1',
              name: 'Food',
              month: '2026-12',
              category: 'Food',
              limit: 500,
              alertThreshold: 80,
              spent: 200,
              remaining: 300,
              overAmount: 0,
              percentUsed: 40,
              status: 'ok',
            },
          ]}
        />
      </div>
    );
    expect(screen.getByText(/no category data available/i)).toBeInTheDocument();
    expect(screen.getByText(/no budgets configured/i)).toBeInTheDocument();
    expect(createTooltipFormatter('USD')(1250)).toContain('1,250');
  });

  it('catches errors via ErrorBoundary', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <CrashComponent />
      </ErrorBoundary>
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Test crash')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('renders StatCard, EmptyState, ToastContainer, and NotificationBell interactions', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      _id: 'u1',
      name: 'Alex',
      email: 'alex@company.com',
      currency: 'USD',
      monthlySavingsGoal: 0,
      notificationsEnabled: true,
    });
    vi.mocked(notificationService.list).mockResolvedValue({
      unreadCount: 2,
      data: [
        {
          _id: 'n1',
          title: 'Budget Alert',
          message: 'Dining reached 85%',
          type: 'budget_warning',
          isRead: false,
          createdAt: '2026-12-05T00:00:00.000Z',
        },
        {
          _id: 'n2',
          title: 'Welcome',
          message: 'Account verified',
          type: 'info',
          isRead: false,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });
    vi.mocked(notificationService.markRead).mockResolvedValue();
    vi.mocked(notificationService.markAllRead).mockResolvedValue();
    vi.mocked(notificationService.remove).mockResolvedValue();

    render(
      <MemoryRouter>
        <AuthProvider>
          <NotificationProvider>
            <StatCard
              title="Total Income"
              value="$5,000"
              subtitle="This month"
              icon={Wallet}
              tone="emerald"
            />
            <EmptyState
              icon={Wallet}
              title="No Records"
              description="Add your first record"
              action={<Button>Add</Button>}
            />
            <ToastTriggerHelper />
            <ToastContainer />
            <NotificationBell />
          </NotificationProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /trigger toast/i }));
    expect(screen.getAllByText('Saved successfully').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByLabelText('Dismiss notification'));

    await waitFor(() => expect(screen.getByLabelText('Open notifications')).toBeInTheDocument());
    fireEvent.click(screen.getByLabelText('Open notifications'));

    await waitFor(() => expect(screen.getByText('Budget Alert')).toBeInTheDocument());
    fireEvent.click(screen.getAllByTitle('Mark as read')[0]);
    await waitFor(() => expect(notificationService.markRead).toHaveBeenCalledWith('n1'));
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    await waitFor(() => expect(notificationService.markAllRead).toHaveBeenCalled());

    const deleteButtons = screen.getAllByLabelText('Delete notification');
    fireEvent.click(deleteButtons[0]);
    await waitFor(() => expect(notificationService.remove).toHaveBeenCalledWith('n1'));
  });

  it('renders App root shell redirecting unauthenticated visitors to login', async () => {
    localStorage.clear();
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
  });

  it('redirects non-privileged roles on RBAC-restricted ProtectedRoute', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      _id: 'u1',
      name: 'Alex',
      email: 'alex@company.com',
      role: 'user',
      currency: 'USD',
      monthlySavingsGoal: 0,
      notificationsEnabled: true,
    });

    const { Route, Routes } = await import('react-router-dom');
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <div>Admin Console</div>
                </ProtectedRoute>
              }
            />
            <Route path="/unauthorized" element={<div>403 Denied</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('403 Denied')).toBeInTheDocument());
  });

  it('renders YearlyComparisonChart, CsvImportModal, and extended NotificationBell alert types', async () => {
    const onImport = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    vi.mocked(notificationService.checkAlerts).mockResolvedValue({ unreadCount: 1, data: [] });
    vi.mocked(notificationService.list).mockResolvedValue({
      unreadCount: 3,
      data: [
        {
          _id: 'a1',
          title: 'Recurring Rent',
          message: 'Due soon',
          type: 'recurring_due',
          isRead: false,
          createdAt: '2026-12-01',
        },
        {
          _id: 'a2',
          title: 'Goal 50%',
          message: 'Milestone hit',
          type: 'goal_milestone',
          isRead: false,
          createdAt: '2026-12-01',
        },
        {
          _id: 'a3',
          title: 'Low Balance',
          message: 'Low funds',
          type: 'low_balance',
          isRead: true,
          createdAt: '2026-12-01',
        },
      ],
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <NotificationProvider>
            <YearlyComparisonChart
              data={[
                { year: '2025', income: 50000, expenses: 30000, savings: 20000, savingsRate: 40 },
              ]}
            />
            <YearlyComparisonChart data={[]} />
            <CsvImportModal
              isOpen={true}
              onClose={onClose}
              title="Import CSV"
              sampleCsv="Title,Amount\nCoffee,5"
              onImport={onImport}
            />
            <NotificationBell />
          </NotificationProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /load sample csv/i }));
    fireEvent.click(screen.getByRole('button', { name: /import csv/i }));
    await waitFor(() => expect(onImport).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('Open notifications'));
    await waitFor(() => expect(screen.getByRole('button', { name: /scan/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /scan/i }));
    await waitFor(() => expect(notificationService.checkAlerts).toHaveBeenCalled());
  });
});
