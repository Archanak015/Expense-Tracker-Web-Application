import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Budget, Category } from '../../types';
import { getCurrentMonthKey } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

export interface BudgetFormValues {
  name: string;
  month: string;
  category: string;
  limit: number;
  alertThreshold: number;
}

interface BudgetFormProps {
  initialData?: Budget | null;
  defaultMonth: string;
  categories: Category[];
  onSubmit: (values: BudgetFormValues) => Promise<void>;
  onCancel: () => void;
}

export const BudgetForm: React.FC<BudgetFormProps> = ({
  initialData,
  defaultMonth,
  categories,
  onSubmit,
  onCancel,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BudgetFormValues>();

  useEffect(() => {
    if (initialData) {
      reset({
        name: initialData.name,
        month: initialData.month,
        category: initialData.category,
        limit: initialData.limit,
        alertThreshold: initialData.alertThreshold,
      });
    } else {
      reset({
        name: 'Monthly Budget',
        month: defaultMonth || getCurrentMonthKey(),
        category: 'Overall',
        limit: 1000,
        alertThreshold: 80,
      });
    }
  }, [initialData, defaultMonth, reset]);

  const categoryOptions = [
    { value: 'Overall', label: 'Overall (All Categories)' },
    ...categories.map((c) => ({ value: c.name, label: c.name })),
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        id="bud-name"
        label="Budget Name"
        error={errors.name?.message}
        {...register('name', { required: 'Budget name is required' })}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="bud-month"
          label="Month"
          type="month"
          error={errors.month?.message}
          {...register('month', { required: 'Month is required' })}
        />

        <Select
          id="bud-category"
          label="Category"
          options={categoryOptions}
          {...register('category')}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="bud-limit"
          label="Spending Limit"
          type="number"
          step="1"
          error={errors.limit?.message}
          {...register('limit', {
            required: 'Limit is required',
            min: { value: 1, message: 'Must be at least 1' },
          })}
        />

        <Input
          id="bud-threshold"
          label="Alert Threshold (%)"
          type="number"
          min="10"
          max="100"
          error={errors.alertThreshold?.message}
          {...register('alertThreshold', {
            min: { value: 10, message: 'Min 10%' },
            max: { value: 100, message: 'Max 100%' },
          })}
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {initialData ? 'Save Budget' : 'Create Budget'}
        </Button>
      </div>
    </form>
  );
};
