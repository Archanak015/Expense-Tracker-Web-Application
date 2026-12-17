import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { PAYMENT_METHODS, RECURRING_FREQUENCIES } from '../../constants';
import { Category, Expense, RecurringFrequency } from '../../types';
import { positiveAmountValidation, requiredDateValidation } from '../../utils/validators';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

export interface ExpenseFormValues {
  title: string;
  amount: number;
  category: string;
  paymentMethod: Expense['paymentMethod'];
  date: string;
  notes: string;
  tagsText: string;
  recurringFrequency: RecurringFrequency;
  nextRecurringDate: string;
}

interface ExpenseFormProps {
  initialData?: Expense | null;
  categories: Category[];
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  onCancel: () => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  initialData,
  categories,
  onSubmit,
  onCancel,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>();

  useEffect(() => {
    if (initialData) {
      reset({
        title: initialData.title,
        amount: initialData.amount,
        category: initialData.category,
        paymentMethod: initialData.paymentMethod,
        date: initialData.date.slice(0, 10),
        notes: initialData.notes || '',
        tagsText: (initialData.tags || []).join(', '),
        recurringFrequency:
          initialData.recurringFrequency || (initialData.isRecurring ? 'monthly' : 'none'),
        nextRecurringDate: initialData.nextRecurringDate
          ? initialData.nextRecurringDate.slice(0, 10)
          : '',
      });
    } else {
      reset({
        title: '',
        amount: 0,
        category: categories[0]?.name || 'Food & Dining',
        paymentMethod: 'Card',
        date: new Date().toISOString().slice(0, 10),
        notes: '',
        tagsText: '',
        recurringFrequency: 'none',
        nextRecurringDate: '',
      });
    }
  }, [initialData, categories, reset]);

  const categoryOptions = (
    categories.length ? categories : [{ _id: '1', name: 'Food & Dining' }]
  ).map((c) => ({
    value: c.name,
    label: c.name,
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        id="exp-title"
        label="Title"
        placeholder="Grocery Market"
        error={errors.title?.message}
        {...register('title', { required: 'Title is required' })}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="exp-amount"
          label="Amount"
          type="number"
          step="0.01"
          error={errors.amount?.message}
          {...register('amount', positiveAmountValidation)}
        />

        <Select
          id="exp-category"
          label="Category"
          options={categoryOptions}
          {...register('category', { required: 'Category is required' })}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select
          id="exp-method"
          label="Payment Method"
          options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))}
          {...register('paymentMethod')}
        />

        <Input
          id="exp-date"
          label="Date"
          type="date"
          error={errors.date?.message}
          {...register('date', requiredDateValidation)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          id="exp-tags"
          label="Tags (comma-separated)"
          placeholder="essential, subscription"
          {...register('tagsText')}
        />

        <Select
          id="exp-recurring"
          label="Recurring"
          options={RECURRING_FREQUENCIES}
          {...register('recurringFrequency')}
        />

        <Input
          id="exp-next-date"
          label="Next Due Date"
          type="date"
          {...register('nextRecurringDate')}
        />
      </div>

      <div>
        <label
          htmlFor="exp-notes"
          className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Notes
        </label>
        <textarea
          id="exp-notes"
          rows={2}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          {...register('notes')}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {initialData ? 'Save Changes' : 'Add Expense'}
        </Button>
      </div>
    </form>
  );
};
