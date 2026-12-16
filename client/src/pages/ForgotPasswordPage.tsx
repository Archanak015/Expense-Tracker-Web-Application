import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { authService } from '../services/authService';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/common/Button';

export const ForgotPasswordPage: React.FC = () => {
  const [statusMessage, setStatusMessage] = useState('');
  const [devResetToken, setDevResetToken] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>();

  const onSubmit = async ({ email }: { email: string }) => {
    setServerError('');
    setStatusMessage('');
    setDevResetToken('');
    try {
      const res = await authService.forgotPassword(email);
      setStatusMessage(res.message);
      if (res.resetToken) {
        setDevResetToken(res.resetToken);
      }
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email address to generate a password reset token."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {serverError}
          </div>
        )}
        {statusMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            <p>{statusMessage}</p>
            {devResetToken && (
              <div className="mt-2 rounded bg-white/80 p-2 text-xs text-slate-800">
                <p className="font-semibold">Reset Token (Dev Preview):</p>
                <code className="break-all">{devResetToken}</code>
                <div className="mt-1">
                  <Link
                    to={`/reset-password?token=${devResetToken}`}
                    className="font-semibold text-indigo-600 underline"
                  >
                    Proceed to Reset Password
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            placeholder="alex@company.com"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            {...register('email', {
              required: 'Email is required',
              pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
            })}
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <Button type="submit" isLoading={isSubmitting} className="w-full">
          Send Reset Instructions
        </Button>

        <p className="text-center text-sm text-slate-500">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};
