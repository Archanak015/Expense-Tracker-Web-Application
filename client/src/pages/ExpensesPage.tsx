import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CreditCard, Download, Edit2, Plus, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { categoryService, expenseService } from '../services/financeService';
import { Category, Expense } from '../types';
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
import { ExpenseForm, ExpenseFormValues } from '../components/forms/ExpenseForm';
import { CsvImportModal } from '../components/forms/CsvImportModal';
import { getApiErrorMessage } from '../services/api';

export const ExpensesPage: React.FC = () => {
  const { user } = useAuth();
  const { pushToast, refreshNotifications } = useNotifications();
  const currency = user?.currency || 'USD';

  const [items, setItems] = useState<Expense[]>([]);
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
  const [recurringFilter, setRecurringFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'highest' | 'lowest'>('latest');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Expense | null>(null);
  const [deletingItem, setDeletingItem] = useState<Expense | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, cats] = await Promise.all([
        expenseService.list({
          search: debouncedSearch || undefined,
          category: categoryFilter !== 'All' ? categoryFilter : undefined,
          isRecurring: recurringFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sort,
          page,
          limit: 10,
        }),
        categoryService.list('expense'),
      ]);
      setItems(res.data);
      setTotal(res.total);
      setTotalAmount(res.totalAmount);
      setPages(res.pages);
      setCategories(cats);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load expenses');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, recurringFilter, startDate, endDate, sort, page, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = useCallback((item: Expense) => {
    setEditingItem(item);
    setIsModalOpen(true);
  }, []);

  const onSubmit = async (values: ExpenseFormValues) => {
    try {
      let alertsCount = 0;
      const payload = {
        title: values.title,
        amount: Number(values.amount),
        category: values.category,
        paymentMethod: values.paymentMethod,
        date: values.date,
        notes: values.notes,
        tags: (values.tagsText || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isRecurring: values.recurringFrequency !== 'none',
        recurringFrequency: values.recurringFrequency,
        nextRecurringDate: values.nextRecurringDate || null,
      };
      if (editingItem) {
        const res = await expenseService.update(editingItem._id, payload);
        alertsCount = res.alerts.length;
        pushToast('Expense updated successfully', 'success');
      } else {
        const res = await expenseService.create(payload);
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

  const confirmDelete = async () => {
    if (!deletingItem) return;
    try {
      await expenseService.remove(deletingItem._id);
      pushToast('Expense deleted', 'info');
      setDeletingItem(null);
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

  const handleImportCsv = async (csvText: string) => {
    try {
      const res = await expenseService.importCsv(csvText);
      pushToast(`Imported ${res.importedCount} expense record(s)`, 'success');
      await refreshNotifications();
      await loadData();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to import CSV'), 'error');
      throw err;
    }
  };

  const columns: TableColumn<Expense>[] = useMemo(
    () => [
      {
        key: 'title',
        header: 'Title',
        render: (item) => (
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-900 dark:text-white">{item.title}</span>
              {item.isRecurring && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  <RefreshCw className="h-2.5 w-2.5" />
                  {item.recurringFrequency || 'monthly'}
                </span>
              )}
            </div>
            {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
            {item.tags && item.tags.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ),
      },
      {
        key: 'category',
        header: 'Category',
        render: (item) => (
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {item.category}
          </span>
        ),
      },
      {
        key: 'paymentMethod',
        header: 'Method',
        render: (item) => <span className="text-slate-500">{item.paymentMethod}</span>,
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
          <span className="font-semibold text-rose-600">
            -{formatCurrency(item.amount, currency)}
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
          <Button variant="secondary" onClick={() => setIsImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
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
      <div className="glass-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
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

        <select
          value={recurringFilter}
          onChange={(e) => {
            setPage(1);
            setRecurringFilter(e.target.value);
          }}
          aria-label="Filter by recurring schedule"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Schedules</option>
          <option value="true">Recurring Only</option>
          <option value="false">One-time Only</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <Loader label="Loading expenses..." />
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
        title={editingItem ? 'Edit Expense' : 'Add Expense'}
      >
        <ExpenseForm
          initialData={editingItem}
          categories={categories}
          onSubmit={onSubmit}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        title="Delete Expense"
        message={`Are you sure you want to delete "${deletingItem?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingItem(null)}
      />

      <CsvImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Import Expenses from CSV"
        sampleCsv={
          'Title,Amount,Category,Payment Method,Date,Tags,Recurring,Notes\nCloud Hosting,29,Utilities & Bills,Card,2026-12-05,infra;saas,monthly,Monthly droplet'
        }
        onImport={handleImportCsv}
      />
    </div>
  );
};

export default ExpensesPage;
