import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertTriangle, CheckCircle2, Edit2, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { budgetService, categoryService } from '../services/financeService';
import { Budget, Category } from '../types';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { formatCurrency, getCurrentMonthKey } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { getApiErrorMessage } from '../services/api';

interface BudgetFormValues {
  name: string;
  month: string;
  category: string;
  limit: number;
  alertThreshold: number;
}

export const BudgetsPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BudgetFormValues>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [budgetList, cats] = await Promise.all([
        budgetService.list(month || undefined),
        categoryService.list('expense'),
      ]);
      setBudgets(budgetList);
      setCategories(cats);
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to load budgets'), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingBudget(null);
    reset({
      name: 'Monthly Budget',
      month: month || getCurrentMonthKey(),
      category: 'Overall',
      limit: 1000,
      alertThreshold: 80,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (b: Budget) => {
    setEditingBudget(b);
    reset({
      name: b.name,
      month: b.month,
      category: b.category,
      limit: b.limit,
      alertThreshold: b.alertThreshold,
    });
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

  const handleDelete = async (id: string) => {
    try {
      await budgetService.remove(id);
      pushToast('Budget deleted', 'info');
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="glass-card h-44 animate-pulse bg-slate-200/50 dark:bg-slate-800/50" />
          ))}
        </div>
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
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass}`}>
                        {b.status === 'exceeded'
                          ? 'Exceeded'
                          : b.status === 'warning'
                            ? 'Near Limit'
                            : 'On Track'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Category: {b.category} &bull; Month: {b.month} &bull; Alert at {b.alertThreshold}%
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
                      onClick={() => handleDelete(b._id)}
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
                        b.overAmount > 0 ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-600'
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="bud-name" className="mb-1 block text-sm font-medium">
              Budget Name
            </label>
            <input
              id="bud-name"
              type="text"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...register('name', { required: 'Budget name is required' })}
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bud-month" className="mb-1 block text-sm font-medium">
                Month
              </label>
              <input
                id="bud-month"
                type="month"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('month', { required: 'Month is required' })}
              />
            </div>

            <div>
              <label htmlFor="bud-category" className="mb-1 block text-sm font-medium">
                Category
              </label>
              <select
                id="bud-category"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('category')}
              >
                <option value="Overall">Overall (All Categories)</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bud-limit" className="mb-1 block text-sm font-medium">
                Spending Limit
              </label>
              <input
                id="bud-limit"
                type="number"
                step="1"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('limit', {
                  required: 'Limit is required',
                  min: { value: 1, message: 'Must be at least 1' },
                })}
              />
              {errors.limit && <p className="mt-1 text-xs text-rose-600">{errors.limit.message}</p>}
            </div>

            <div>
              <label htmlFor="bud-threshold" className="mb-1 block text-sm font-medium">
                Alert Threshold (%)
              </label>
              <input
                id="bud-threshold"
                type="number"
                min="10"
                max="100"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('alertThreshold', {
                  min: { value: 10, message: 'Min 10%' },
                  max: { value: 100, message: 'Max 100%' },
                })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingBudget ? 'Save Budget' : 'Create Budget'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
