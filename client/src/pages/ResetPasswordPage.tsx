import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { authService } from '../services/authService';
import { useNotifications } from '../context/NotificationContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/common/Button';

interface ResetFormValues {
  token: string;
  password: string;
  confirmPassword: string;
}

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useNotifications();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    defaultValues: { token: searchParams.get('token') || '' },
  });

  const passwordVal = watch('password');

  const onSubmit = async (values: ResetFormValues) => {
    setServerError('');
    try {
      await authService.resetPassword({ token: values.token, password: values.password });
      pushToast('Password reset successful! Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Choose a strong new password.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="reset-token" className="mb-1.5 block text-sm font-medium">
            Reset Token
          </label>
          <input
            id="reset-token"
            type="text"
            placeholder="Paste reset token"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            {...register('token', { required: 'Reset token is required' })}
          />
          {errors.token && <p className="mt-1 text-xs text-rose-600">{errors.token.message}</p>}
        </div>

        <div>
          <label htmlFor="reset-password" className="mb-1.5 block text-sm font-medium">
            New Password
          </label>
          <input
            id="reset-password"
            type="password"
            placeholder="Minimum 8 characters"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            {...register('password', {
              required: 'New password is required',
              minLength: { value: 8, message: 'Must be at least 8 characters' },
            })}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="reset-confirm" className="mb-1.5 block text-sm font-medium">
            Confirm Password
          </label>
          <input
            id="reset-confirm"
            type="password"
            placeholder="Re-enter password"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            {...register('confirmPassword', {
              required: 'Please confirm your password',
              validate: (v) => v === passwordVal || 'Passwords do not match',
            })}
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
          )}
        </div>

        <Button type="submit" isLoading={isSubmitting} className="w-full">
          Reset Password
        </Button>

        <p className="text-center text-sm text-slate-500">
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
            Return to Sign In
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};
