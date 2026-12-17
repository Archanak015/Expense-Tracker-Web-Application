import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { RECURRING_FREQUENCIES } from '../../constants';
import { Category, Income, RecurringFrequency } from '../../types';
import { positiveAmountValidation, requiredDateValidation } from '../../utils/validators';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

export interface IncomeFormValues {
  title: string;
  amount: number;
  category: string;
  source: string;
  date: string;
  notes: string;
  tagsText: string;
  recurringFrequency: RecurringFrequency;
  nextRecurringDate: string;
}

interface IncomeFormProps {
  initialData?: Income | null;
  categories: Category[];
  onSubmit: (values: IncomeFormValues) => Promise<void>;
  onCancel: () => void;
}

export const IncomeForm: React.FC<IncomeFormProps> = ({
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
  } = useForm<IncomeFormValues>();

  useEffect(() => {
    if (initialData) {
      reset({
        title: initialData.title,
        amount: initialData.amount,
        category: initialData.category,
        source: initialData.source || '',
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
        category: categories[0]?.name || 'Salary',
        source: '',
        date: new Date().toISOString().slice(0, 10),
        notes: '',
        tagsText: '',
        recurringFrequency: 'none',
        nextRecurringDate: '',
      });
    }
  }, [initialData, categories, reset]);

  const categoryOptions = (categories.length ? categories : [{ _id: '1', name: 'Salary' }]).map(
    (c) => ({
      value: c.name,
      label: c.name,
    })
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        id="inc-title"
        label="Title"
        placeholder="Monthly Salary"
        error={errors.title?.message}
        {...register('title', { required: 'Title is required' })}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="inc-amount"
          label="Amount"
          type="number"
          step="0.01"
          error={errors.amount?.message}
          {...register('amount', positiveAmountValidation)}
        />

        <Select
          id="inc-category"
          label="Category"
          options={categoryOptions}
          {...register('category', { required: 'Category is required' })}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="inc-source"
          label="Source / Employer"
          placeholder="Acme Corp"
          {...register('source')}
        />

        <Input
          id="inc-date"
          label="Date"
          type="date"
          error={errors.date?.message}
          {...register('date', requiredDateValidation)}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          id="inc-tags"
          label="Tags (comma-separated)"
          placeholder="payroll, primary"
          {...register('tagsText')}
        />

        <Select
          id="inc-recurring"
          label="Recurring"
          options={RECURRING_FREQUENCIES}
          {...register('recurringFrequency')}
        />

        <Input
          id="inc-next-date"
          label="Next Expected Date"
          type="date"
          {...register('nextRecurringDate')}
        />
      </div>

      <div>
        <label
          htmlFor="inc-notes"
          className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Notes
        </label>
        <textarea
          id="inc-notes"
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
          {initialData ? 'Save Changes' : 'Add Income'}
        </Button>
      </div>
    </form>
  );
};
