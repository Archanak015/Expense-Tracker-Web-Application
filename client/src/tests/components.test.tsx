import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Wallet } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { StatCard } from '../components/common/StatCard';
import { EmptyState } from '../components/common/EmptyState';
import { ToastContainer } from '../components/common/ToastContainer';
import { NotificationBell } from '../components/notifications/NotificationBell';
import {
  CategoryBreakdownPieChart,
  CategoryDoughnutChartJs,
  IncomeExpenseBarChart,
  SavingsTrendLineChart,
} from '../components/analytics/Charts';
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

describe('Common, Charts & Notification UI Components', () => {
  it('renders Button with variants, loading, and click handler', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="danger" size="lg" onClick={onClick}>
        Submit
      </Button>
    );
    fireEvent.click(screen.getByRole('button', { name: /submit/i }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<Button isLoading>Saving</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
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

  it('renders chart empty states and populated charts', () => {
    render(
      <div>
        <CategoryBreakdownPieChart data={[]} />
        <CategoryDoughnutChartJs data={[]} />
        <IncomeExpenseBarChart data={[{ month: '2026-12', income: 100, expenses: 50, savings: 50 }]} />
        <SavingsTrendLineChart data={[{ month: '2026-12', income: 100, expenses: 50, savings: 50 }]} />
      </div>
    );
    expect(screen.getByText(/no category data available/i)).toBeInTheDocument();
    expect(screen.getByText(/no income category data yet/i)).toBeInTheDocument();
  });

  it('renders StatCard, EmptyState, ToastContainer, and NotificationBell interactions', async () => {
    localStorage.setItem('expense_tracker_token', 'jwt');
    vi.mocked(authService.getMe).mockResolvedValue({
      _id: 'u1',
      name: 'Alex',
      email: 'alex@company.com',
      currency: 'USD',
      monthlySavingsGoal: 0,
      notificationsEnabled: true,
    });
    vi.mocked(notificationService.list).mockResolvedValue({
      unreadCount: 1,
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
          isRead: true,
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
            <StatCard title="Total Income" value="$5,000" subtitle="This month" icon={Wallet} tone="emerald" />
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
    expect(screen.getByText('Saved successfully')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Dismiss notification'));

    await waitFor(() => expect(screen.getByLabelText('Open notifications')).toBeInTheDocument());
    fireEvent.click(screen.getByLabelText('Open notifications'));

    await waitFor(() => expect(screen.getByText('Budget Alert')).toBeInTheDocument());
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
});
