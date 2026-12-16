import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Camera, KeyRound, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { userService } from '../services/financeService';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/common/Button';
import { CurrencyCode } from '../types';

interface ProfileFormValues {
  name: string;
  phone: string;
  occupation: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  notificationsEnabled: boolean;
}

interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const ProfilePage: React.FC = () => {
  const { user, setUser } = useAuth();
  const { pushToast } = useNotifications();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const profileForm = useForm<ProfileFormValues>({
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
      occupation: user?.occupation || '',
      currency: user?.currency || 'USD',
      monthlySavingsGoal: user?.monthlySavingsGoal || 0,
      notificationsEnabled: user?.notificationsEnabled ?? true,
    },
  });

  const passwordForm = useForm<PasswordFormValues>();
  const newPwdVal = passwordForm.watch('newPassword');

  const onUpdateProfile = async (values: ProfileFormValues) => {
    try {
      const updated = await userService.updateProfile({
        ...values,
        monthlySavingsGoal: Number(values.monthlySavingsGoal) || 0,
      });
      setUser(updated);
      pushToast('Profile updated successfully', 'success');
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to update profile'), 'error');
    }
  };

  const onChangePassword = async (values: PasswordFormValues) => {
    try {
      const msg = await userService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      pushToast(msg, 'success');
      passwordForm.reset();
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Failed to change password'), 'error');
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const updated = await userService.uploadAvatar(file);
      setUser(updated);
      pushToast('Avatar uploaded successfully', 'success');
    } catch (err) {
      pushToast(getApiErrorMessage(err, 'Avatar upload failed'), 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Profile &amp; Security Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your personal details, currency preferences, avatar, and password.
        </p>
      </div>

      {/* Avatar Header */}
      <div className="glass-card flex flex-col items-center gap-5 p-6 sm:flex-row">
        <div className="relative">
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="h-20 w-20 rounded-full border-2 border-indigo-500 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-600 text-2xl font-bold text-white">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
          )}
          <label
            htmlFor="avatar-upload"
            className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-indigo-600 shadow-md ring-1 ring-slate-200 hover:bg-indigo-50 dark:bg-slate-800 dark:ring-slate-700"
            title="Upload avatar"
          >
            <Camera className="h-4 w-4" />
            <input
              id="avatar-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
            />
          </label>
        </div>

        <div className="text-center sm:text-left">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{user?.name}</h2>
          <p className="text-sm text-slate-500">{user?.email}</p>
          <p className="mt-1 text-xs text-slate-400">
            {uploadingAvatar
              ? 'Uploading avatar...'
              : 'Click the camera icon to upload a PNG, JPG, or WEBP avatar (max 2MB).'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Form */}
        <form
          onSubmit={profileForm.handleSubmit(onUpdateProfile)}
          className="glass-card space-y-4 p-6"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <UserCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Account Details
            </h2>
          </div>

          <div>
            <label htmlFor="prof-name" className="mb-1 block text-sm font-medium">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...profileForm.register('name', {
                required: 'Name is required',
                minLength: { value: 2, message: 'Min 2 characters' },
              })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-phone" className="mb-1 block text-sm font-medium">
                Phone
              </label>
              <input
                id="prof-phone"
                type="text"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...profileForm.register('phone')}
              />
            </div>

            <div>
              <label htmlFor="prof-occupation" className="mb-1 block text-sm font-medium">
                Occupation
              </label>
              <input
                id="prof-occupation"
                type="text"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...profileForm.register('occupation')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-currency" className="mb-1 block text-sm font-medium">
                Currency
              </label>
              <select
                id="prof-currency"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...profileForm.register('currency')}
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="CAD">CAD ($)</option>
                <option value="AUD">AUD ($)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-goal" className="mb-1 block text-sm font-medium">
                Monthly Savings Goal
              </label>
              <input
                id="prof-goal"
                type="number"
                min="0"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                {...profileForm.register('monthlySavingsGoal')}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              {...profileForm.register('notificationsEnabled')}
            />
            Enable budget threshold notifications
          </label>

          <Button type="submit" isLoading={profileForm.formState.isSubmitting}>
            Save Profile
          </Button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={passwordForm.handleSubmit(onChangePassword)}
          className="glass-card space-y-4 p-6"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Change Password
            </h2>
          </div>

          <div>
            <label htmlFor="cur-pwd" className="mb-1 block text-sm font-medium">
              Current Password
            </label>
            <input
              id="cur-pwd"
              type="password"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...passwordForm.register('currentPassword', {
                required: 'Current password is required',
              })}
            />
            {passwordForm.formState.errors.currentPassword && (
              <p className="mt-1 text-xs text-rose-600">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="new-pwd" className="mb-1 block text-sm font-medium">
              New Password
            </label>
            <input
              id="new-pwd"
              type="password"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...passwordForm.register('newPassword', {
                required: 'New password is required',
                minLength: { value: 8, message: 'Must be at least 8 characters' },
              })}
            />
            {passwordForm.formState.errors.newPassword && (
              <p className="mt-1 text-xs text-rose-600">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="confirm-new-pwd" className="mb-1 block text-sm font-medium">
              Confirm New Password
            </label>
            <input
              id="confirm-new-pwd"
              type="password"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              {...passwordForm.register('confirmPassword', {
                required: 'Please confirm your new password',
                validate: (val) => val === newPwdVal || 'Passwords do not match',
              })}
            />
            {passwordForm.formState.errors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" isLoading={passwordForm.formState.isSubmitting}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
};
