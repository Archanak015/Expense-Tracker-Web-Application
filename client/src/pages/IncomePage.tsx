import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Edit2, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { categoryService, incomeService } from '../services/financeService';
import { Category, Income } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { useDebounce } from '../hooks/useDebounce';
import { exportRowsToCsv, formatCurrency, formatDate } from '../utils/formatters';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Loader } from '../components/ui/Loader';
import { DataTable, TableColumn } from '../components/tables/DataTable';
import { IncomeForm, IncomeFormValues } from '../components/forms/IncomeForm';
import { getApiErrorMessage } from '../services/api';

export const IncomePage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useNotifications();
  const currency = user?.currency || 'USD';

  const [items, setItems] = useState<Income[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'highest' | 'lowest'>('latest');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Income | null>(null);
  const [deletingItem, setDeletingItem] = useState<Income | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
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
      setTotal(res.total);
      setTotalAmount(res.totalAmount);
      setPages(res.pages);
      setCategories(cats);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load income records');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, monthFilter, sort, page, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = useCallback((item: Income) => {
    setEditingItem(item);
    setIsModalOpen(true);
  }, []);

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

  const confirmDelete = async () => {
    if (!deletingItem) return;
    try {
      await incomeService.remove(deletingItem._id);
      pushToast('Income deleted', 'info');
      setDeletingItem(null);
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

  const columns: TableColumn<Income>[] = useMemo(
    () => [
      {
        key: 'title',
        header: 'Title',
        render: (item) => (
          <div>
            <span className="font-medium text-slate-900 dark:text-white">{item.title}</span>
            {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
          </div>
        ),
      },
      {
        key: 'category',
        header: 'Category',
        render: (item) => (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            {item.category}
          </span>
        ),
      },
      {
        key: 'source',
        header: 'Source',
        render: (item) => <span className="text-slate-500">{item.source || '-'}</span>,
      },
      {
        key: 'date',
        header: 'Date',
        render: (item) => <span className="text-slate-500">{formatDate(item.date)}</span>,
      },
      {
        key: 'amount',
        header: 'Amount',
        align: 'right',
        render: (item) => (
          <span className="font-semibold text-emerald-600">
            +{formatCurrency(item.amount, currency)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (item) => (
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
              onClick={() => setDeletingItem(item)}
              aria-label={`Delete ${item.title}`}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ),
      },
    ],
    [currency, openEditModal]
  );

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

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <Loader label="Loading income records..." />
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
        <DataTable
          columns={columns}
          data={items}
          rowKey={(item) => item._id}
          page={page}
          pages={pages}
          total={total}
          onPageChange={setPage}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Income' : 'Add Income'}
      >
        <IncomeForm
          initialData={editingItem}
          categories={categories}
          onSubmit={onSubmit}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        title="Delete Income"
        message={`Are you sure you want to delete "${deletingItem?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
};

export default IncomePage;
