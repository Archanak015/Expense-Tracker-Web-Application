import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Edit2, Plus, Target, Trash2, TrendingUp } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { goalService } from '../services/financeService';
import { Goal } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Loader } from '../components/ui/Loader';
import { getApiErrorMessage } from '../services/api';

interface GoalFormValues {
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
  notes: string;
}

export const GoalsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast, refreshNotifications } = useNotifications();
  const currency = user?.currency || 'USD';

  const [goals, setGoals] = useState<Goal[]>([]);
  const [summary, setSummary] = useState({ totalTarget: 0, totalSaved: 0, completedCount: 0 });
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'paused'>(
    'all'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null);
  const [contributingGoal, setContributingGoal] = useState<Goal | null>(null);
  const [contributionAmount, setContributionAmount] = useState('100');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>();

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await goalService.list(statusFilter);
      setGoals(res.data);
      setSummary(res.summary);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load savings goals');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, pushToast]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const openCreateModal = () => {
    setEditingGoal(null);
    reset({
      title: '',
      targetAmount: 5000,
      currentAmount: 0,
      targetDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      category: 'Emergency Fund',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    reset({
      title: goal.title,
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      targetDate: goal.targetDate.slice(0, 10),
      category: goal.category,
      notes: goal.notes || '',
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (values: GoalFormValues) => {
    try {
      const payload = {
        ...values,
        targetAmount: Number(values.targetAmount),
        currentAmount: Number(values.currentAmount || 0),
      };
      const res = editingGoal
        ? await goalService.update(editingGoal._id, payload)
        : await goalService.create(payload);

      pushToast(editingGoal ? 'Goal updated' : 'Savings goal created', 'success');
      if (res.alerts.length > 0) {
        pushToast('Goal milestone reached! Check notifications.', 'info');
        await refreshNotifications();
      }
      setIsModalOpen(false);
      await loadGoals();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to save goal'), 'error');
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const numeric = Number(contributionAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      pushToast('Enter a valid positive amount', 'error');
      return;
    }
    try {
      const res = await goalService.contribute(contributingGoal._id, numeric);
      pushToast(
        `Added ${formatCurrency(numeric, currency)} to ${contributingGoal.title}`,
        'success'
      );
      if (res.alerts.length > 0) {
        await refreshNotifications();
      }
      setContributingGoal(null);
      await loadGoals();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to record contribution'), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deletingGoal) return;
    try {
      await goalService.remove(deletingGoal._id);
      pushToast('Savings goal deleted', 'info');
      setDeletingGoal(null);
      await loadGoals();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to delete goal'), 'error');
    }
  };

  const overallPercent =
    summary.totalTarget > 0
      ? Math.min(100, Number(((summary.totalSaved / summary.totalTarget) * 100).toFixed(1)))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Savings Goals
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track milestones, target dates, and contributions toward long-term financial objectives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            aria-label="Filter goals by status"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="paused">Paused</option>
          </select>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Goal
          </Button>
        </div>
      </div>

      {/* Aggregate Goals Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card title="Total Saved Across Goals">
          <p className="text-2xl font-bold text-emerald-600">
            {formatCurrency(summary.totalSaved, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Target: {formatCurrency(summary.totalTarget, currency)}
          </p>
        </Card>
        <Card title="Overall Completion">
          <p className="text-2xl font-bold text-indigo-600">{overallPercent}%</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${overallPercent}%` }}
            />
          </div>
        </Card>
        <Card title="Completed Milestones">
          <p className="text-2xl font-bold text-slate-900 dark:text-white">
            {summary.completedCount} / {goals.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Automated alerts trigger at 50%, 75%, and 100%
          </p>
        </Card>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadGoals} />
      ) : loading ? (
        <Loader label="Loading savings goals..." />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Set a target amount and date for your emergency fund, vacation, or investment portfolio."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create First Goal
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <div key={goal._id} className="glass-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {goal.category}
                    </span>
                    <h2 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                      {goal.title}
                    </h2>
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingGoal(goal)}
                      aria-label={`Delete ${goal.title}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(goal.currentAmount, currency)}
                    </span>
                    <span className="text-slate-500">
                      of {formatCurrency(goal.targetAmount, currency)}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        goal.status === 'completed' ? 'bg-emerald-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${Math.min(100, goal.completionPercentage)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
                      {goal.completionPercentage}% funded
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDate(goal.targetDate)}
                    </span>
                  </div>
                </div>

                {goal.notes && (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{goal.notes}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                {goal.status === 'completed' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Goal Achieved
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">
                    Remaining: {formatCurrency(goal.remainingAmount, currency)}
                  </span>
                )}

                {goal.status !== 'completed' && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setContributionAmount('100');
                      setContributingGoal(goal);
                    }}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Contribute
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            id="goal-title"
            label="Goal Title"
            placeholder="Emergency Fund"
            error={errors.title?.message}
            {...register('title', { required: 'Title is required' })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="goal-target"
              label="Target Amount"
              type="number"
              step="0.01"
              error={errors.targetAmount?.message}
              {...register('targetAmount', { required: 'Target amount is required', min: 1 })}
            />
            <Input
              id="goal-current"
              label="Initial Saved"
              type="number"
              step="0.01"
              {...register('currentAmount', { min: 0 })}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              id="goal-date"
              label="Target Date"
              type="date"
              error={errors.targetDate?.message}
              {...register('targetDate', { required: 'Target date is required' })}
            />
            <Input
              id="goal-category"
              label="Category"
              placeholder="Emergency Fund"
              {...register('category')}
            />
          </div>
          <Input
            id="goal-notes"
            label="Notes"
            placeholder="Optional milestone plan"
            {...register('notes')}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(contributingGoal)}
        onClose={() => setContributingGoal(null)}
        title={`Contribute to ${contributingGoal?.title || ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <Input
            id="contrib-amount"
            label="Contribution Amount"
            type="number"
            step="0.01"
            value={contributionAmount}
            onChange={(e) => setContributionAmount(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setContributingGoal(null)}>
              Cancel
            </Button>
            <Button type="submit">Add Contribution</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingGoal)}
        title="Delete Savings Goal"
        message={`Are you sure you want to delete "${deletingGoal?.title}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingGoal(null)}
      />
    </div>
  );
};

export default GoalsPage;
