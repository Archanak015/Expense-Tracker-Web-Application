import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit2, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { budgetService, categoryService } from '../services/financeService';
import { Budget, Category } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, getCurrentMonthKey } from '../utils/formatters';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Loader } from '../components/ui/Loader';
import { BudgetForm, BudgetFormValues } from '../components/forms/BudgetForm';
import { getApiErrorMessage } from '../services/api';

export const BudgetsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [budgetList, cats] = await Promise.all([
        budgetService.list(month || undefined),
        categoryService.list('expense'),
      ]);
      setBudgets(budgetList);
      setCategories(cats);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load budgets');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [month, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setIsModalOpen(true);
  };

  const openEditModal = (b: Budget) => {
    setEditingBudget(b);
    setIsModalOpen(true);
  };

  const onSubmit = async (values: BudgetFormValues) => {
    try {
      if (editingBudget) {
        await budgetService.update(editingBudget._id, {
          ...values,
          limit: Number(values.limit),
          alertThreshold: Number(values.alertThreshold),
        });
        pushToast('Budget updated', 'success');
      } else {
        await budgetService.create({
          ...values,
          limit: Number(values.limit),
          alertThreshold: Number(values.alertThreshold),
        });
        pushToast('Budget created', 'success');
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to save budget'), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deletingBudget) return;
    try {
      await budgetService.remove(deletingBudget._id);
      pushToast('Budget deleted', 'info');
      setDeletingBudget(null);
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to delete budget'), 'error');
    }
  };

  const alertBudgets = budgets.filter((b) => b.status !== 'ok');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Budgets &amp; Alerts
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Set category or overall spending limits with automated threshold notifications.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Select budget month"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Create Budget
          </Button>
        </div>
      </div>

      {alertBudgets.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm">
            <p className="font-semibold">
              {alertBudgets.length} budget{alertBudgets.length > 1 ? 's' : ''} require attention
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              {alertBudgets.map((b) => `${b.category} (${b.percentUsed}%)`).join(', ')}
            </p>
          </div>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <Loader label="Loading budgets..." />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No budgets for this month"
          description="Create a monthly budget to monitor spending progress and receive automatic threshold alerts."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create Monthly Budget
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgets.map((b) => {
            const barClass =
              b.status === 'exceeded'
                ? 'bg-rose-600'
                : b.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';

            const badgeClass =
              b.status === 'exceeded'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : b.status === 'warning'
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';

            return (
              <div key={b._id} className="glass-card p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {b.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}
                      >
                        {b.status === 'exceeded'
                          ? 'Exceeded'
                          : b.status === 'warning'
                            ? 'Near Limit'
                            : 'On Track'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Category: {b.category} &bull; Month: {b.month} &bull; Alert at{' '}
                      {b.alertThreshold}%
                    </p>
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      aria-label={`Edit ${b.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(b)}
                      aria-label={`Delete ${b.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      Spent: <strong>{formatCurrency(b.spent, currency)}</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Limit: <strong>{formatCurrency(b.limit, currency)}</strong>
                    </span>
                  </div>

                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barClass}`}
                      style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
                      {b.status === 'ok' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      {b.percentUsed}% used
                    </span>
                    <span
                      className={
                        b.overAmount > 0
                          ? 'font-semibold text-rose-600'
                          : 'font-semibold text-emerald-600'
                      }
                    >
                      {b.overAmount > 0
                        ? `Over by ${formatCurrency(b.overAmount, currency)}`
                        : `Remaining: ${formatCurrency(b.remaining, currency)}`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingBudget ? 'Edit Budget' : 'Create Monthly Budget'}
      >
        <BudgetForm
          initialData={editingBudget}
          defaultMonth={month}
          categories={categories}
          onSubmit={onSubmit}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingBudget)}
        title="Delete Budget"
        message={`Are you sure you want to delete "${deletingBudget?.name}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
};

export default BudgetsPage;
