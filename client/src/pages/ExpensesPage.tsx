import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CreditCard, Download, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { categoryService, expenseService } from '../services/financeService';
import { Category, Expense } from '../types';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useDebounce } from '../hooks/useDebounce';
import { exportRowsToCsv, formatCurrency, formatDate } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { getApiErrorMessage } from '../services/api';

interface ExpenseFormValues {
  title: string;
  amount: number;
  category: string;
  paymentMethod: Expense['paymentMethod'];
  date: string;
  notes: string;
}

export const ExpensesPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast, refreshNotifications } = useNotifications();
  const currency = user?.currency || 'USD';

  const [items, setItems] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'highest' | 'lowest'>('latest');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Expense | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, cats] = await Promise.all([
        expenseService.list({
          search: debouncedSearch || undefined,
          category: categoryFilter !== 'All' ? categoryFilter : undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sort,
          page,
          limit: 10,
        }),
        categoryService.list('expense'),
      ]);
      setItems(res.data);
      setTotalAmount(res.totalAmount);
      setPages(res.pages);
      setCategories(cats);
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to load expenses'), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, startDate, endDate, sort, page, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    reset({
      title: '',
      amount: 0,
      category: categories[0]?.name || 'Food & Dining',
      paymentMethod: 'Card',
      date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Expense) => {
    setEditingItem(item);
    reset({
      title: item.title,
      amount: item.amount,
      category: item.category,
      paymentMethod: item.paymentMethod,
      date: item.date.slice(0, 10),
      notes: item.notes || '',
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (values: ExpenseFormValues) => {
    try {
      let alertsCount = 0;
      if (editingItem) {
        const res = await expenseService.update(editingItem._id, {
          ...values,
          amount: Number(values.amount),
        });
        alertsCount = res.alerts.length;
        pushToast('Expense updated successfully', 'success');
      } else {
        const res = await expenseService.create({
          ...values,
          amount: Number(values.amount),
        });
        alertsCount = res.alerts.length;
        pushToast('Expense added successfully', 'success');
      }
      if (alertsCount > 0) {
        pushToast('Budget threshold alert triggered! Check notifications.', 'warning');
        await refreshNotifications();
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to save expense'), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await expenseService.remove(id);
      pushToast('Expense deleted', 'info');
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to delete expense'), 'error');
    }
  };

  const handleExport = () => {
    exportRowsToCsv(
      'expenses-report.csv',
      ['Title', 'Category', 'Payment Method', 'Amount', 'Date', 'Notes'],
      items.map((e) => [
        e.title,
        e.category,
        e.paymentMethod,
        e.amount,
        e.date.slice(0, 10),
        e.notes || '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Expense Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Total filtered expenses:{' '}
            <span className="font-semibold text-rose-600">
              {formatCurrency(totalAmount, currency)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleExport} disabled={items.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search expenses..."
            aria-label="Search expenses"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          aria-label="Filter by expense category"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          aria-label="Start date"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          aria-label="End date"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Sort expenses"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="latest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest">Highest Amount</option>
          <option value="lowest">Lowest Amount</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="glass-card h-64 animate-pulse bg-slate-200/50 dark:bg-slate-800/50" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No expenses recorded"
          description="Track your daily spending across categories and keep monthly budgets on target."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add First Expense
            </Button>
          }
        />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {item.title}
                      {item.notes && (
                        <p className="text-xs font-normal text-slate-500">{item.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{item.paymentMethod}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(item.date)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-rose-600">
                      -{formatCurrency(item.amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          aria-label={`Edit ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                Page {page} of {pages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Expense' : 'Add Expense'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="exp-title" className="mb-1 block text-sm font-medium">
              Title
            </label>
            <input
              id="exp-title"
              type="text"
              placeholder="Grocery Market"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...register('title', { required: 'Title is required' })}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-amount" className="mb-1 block text-sm font-medium">
                Amount
              </label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('amount', {
                  required: 'Amount is required',
                  min: { value: 0.01, message: 'Must be greater than 0' },
                })}
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-rose-600">{errors.amount.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="exp-category" className="mb-1 block text-sm font-medium">
                Category
              </label>
              <select
                id="exp-category"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('category', { required: true })}
              >
                {(categories.length ? categories : [{ _id: '1', name: 'Food & Dining' }]).map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-method" className="mb-1 block text-sm font-medium">
                Payment Method
              </label>
              <select
                id="exp-method"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('paymentMethod')}
              >
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Wallet">Wallet</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="exp-date" className="mb-1 block text-sm font-medium">
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('date', { required: 'Date is required' })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-notes" className="mb-1 block text-sm font-medium">
              Notes
            </label>
            <textarea
              id="exp-notes"
              rows={2}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...register('notes')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingItem ? 'Save Changes' : 'Add Expense'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
