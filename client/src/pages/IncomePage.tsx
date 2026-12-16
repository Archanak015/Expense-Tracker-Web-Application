import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Download, Edit2, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { categoryService, incomeService } from '../services/financeService';
import { Category, Income } from '../types';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useDebounce } from '../hooks/useDebounce';
import { exportRowsToCsv, formatCurrency, formatDate } from '../utils/formatters';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { getApiErrorMessage } from '../services/api';

interface IncomeFormValues {
  title: string;
  amount: number;
  category: string;
  source: string;
  date: string;
  notes: string;
}

export const IncomePage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [items, setItems] = useState<Income[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'highest' | 'lowest'>('latest');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Income | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IncomeFormValues>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, cats] = await Promise.all([
        incomeService.list({
          search: debouncedSearch || undefined,
          category: categoryFilter !== 'All' ? categoryFilter : undefined,
          month: monthFilter || undefined,
          sort,
          page,
          limit: 10,
        }),
        categoryService.list('income'),
      ]);
      setItems(res.data);
      setTotalAmount(res.totalAmount);
      setPages(res.pages);
      setCategories(cats);
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to load income records'), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, monthFilter, sort, page, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    reset({
      title: '',
      amount: 0,
      category: categories[0]?.name || 'Salary',
      source: '',
      date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: Income) => {
    setEditingItem(item);
    reset({
      title: item.title,
      amount: item.amount,
      category: item.category,
      source: item.source || '',
      date: item.date.slice(0, 10),
      notes: item.notes || '',
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (values: IncomeFormValues) => {
    try {
      if (editingItem) {
        await incomeService.update(editingItem._id, {
          ...values,
          amount: Number(values.amount),
        });
        pushToast('Income updated successfully', 'success');
      } else {
        await incomeService.create({
          ...values,
          amount: Number(values.amount),
        });
        pushToast('Income added successfully', 'success');
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to save income'), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await incomeService.remove(id);
      pushToast('Income deleted', 'info');
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to delete income'), 'error');
    }
  };

  const handleExport = () => {
    exportRowsToCsv(
      'income-report.csv',
      ['Title', 'Category', 'Source', 'Amount', 'Date', 'Notes'],
      items.map((i) => [i.title, i.category, i.source || '', i.amount, i.date.slice(0, 10), i.notes || ''])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Income Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Total filtered income:{' '}
            <span className="font-semibold text-emerald-600">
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
            Add Income
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search income..."
            aria-label="Search income"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          aria-label="Filter by income category"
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
          type="month"
          value={monthFilter}
          onChange={(e) => {
            setPage(1);
            setMonthFilter(e.target.value);
          }}
          aria-label="Filter by month"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Sort income"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="latest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest">Highest Amount</option>
          <option value="lowest">Lowest Amount</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="glass-card h-64 animate-pulse bg-slate-200/50 dark:bg-slate-800/50" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No income records found"
          description="Record your salary, freelance payouts, or investments to calculate your real-time balance."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add First Income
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
                  <th className="px-4 py-3">Source</th>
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
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{item.source || '-'}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(item.date)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">
                      +{formatCurrency(item.amount, currency)}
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
        title={editingItem ? 'Edit Income' : 'Add Income'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="inc-title" className="mb-1 block text-sm font-medium">
              Title
            </label>
            <input
              id="inc-title"
              type="text"
              placeholder="Monthly Salary"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...register('title', { required: 'Title is required' })}
            />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inc-amount" className="mb-1 block text-sm font-medium">
                Amount
              </label>
              <input
                id="inc-amount"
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
              <label htmlFor="inc-category" className="mb-1 block text-sm font-medium">
                Category
              </label>
              <select
                id="inc-category"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('category', { required: true })}
              >
                {(categories.length ? categories : [{ _id: '1', name: 'Salary' }]).map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inc-source" className="mb-1 block text-sm font-medium">
                Source / Employer
              </label>
              <input
                id="inc-source"
                type="text"
                placeholder="Acme Corp"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('source')}
              />
            </div>

            <div>
              <label htmlFor="inc-date" className="mb-1 block text-sm font-medium">
                Date
              </label>
              <input
                id="inc-date"
                type="date"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...register('date', { required: 'Date is required' })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="inc-notes" className="mb-1 block text-sm font-medium">
              Notes
            </label>
            <textarea
              id="inc-notes"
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
              {editingItem ? 'Save Changes' : 'Add Income'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
