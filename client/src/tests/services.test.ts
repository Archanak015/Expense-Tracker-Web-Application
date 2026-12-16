import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, getApiErrorMessage } from '../services/api';
import { authService } from '../services/authService';
import {
  analyticsService,
  budgetService,
  categoryService,
  expenseService,
  incomeService,
  notificationService,
  userService,
} from '../services/financeService';

describe('API & Service Layer Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('extracts error messages cleanly via getApiErrorMessage', () => {
    const axiosErr = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'Validation failed on amount' },
      }
    );
    expect(getApiErrorMessage(axiosErr)).toBe('Validation failed on amount');
    expect(getApiErrorMessage(new Error('Boom'))).toBe('Boom');
    expect(getApiErrorMessage('unknown', 'Fallback msg')).toBe('Fallback msg');
  });

  it('runs request and response interceptors cleanly', async () => {
    localStorage.setItem('expense_tracker_token', 'tok-abc');
    const reqHandler = (
      apiClient.interceptors.request as unknown as {
        handlers: { fulfilled: (c: { headers: Record<string, string> }) => { headers: Record<string, string> } }[];
      }
    ).handlers[0].fulfilled;
    const cfg = reqHandler({ headers: {} });
    expect(cfg.headers.Authorization).toBe('Bearer tok-abc');

    const resHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: { fulfilled: (r: unknown) => unknown; rejected: (e: unknown) => Promise<never> }[];
      }
    ).handlers[0];
    expect(resHandlers.fulfilled({ data: 'ok' })).toEqual({ data: 'ok' });
    await expect(resHandlers.rejected({ response: { status: 401 } })).rejects.toBeDefined();
    expect(localStorage.getItem('expense_tracker_token')).toBeNull();
  });

  it('calls authService endpoints', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { success: true, message: 'ok', data: { token: 't', user: { _id: '1' }, resetToken: 'r' } },
    });
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, message: 'ok', data: { user: { _id: '1' } } },
    });

    await authService.register({ name: 'A', email: 'a@b.com', password: 'Password1!' });
    await authService.login({ email: 'a@b.com', password: 'Password1!' });
    await authService.logout();
    await authService.forgotPassword('a@b.com');
    await authService.resetPassword({ token: 'r', password: 'Password2!' });
    const me = await authService.getMe();

    expect(postSpy).toHaveBeenCalledTimes(5);
    expect(getSpy).toHaveBeenCalledWith('/auth/me');
    expect(me._id).toBe('1');
  });

  it('calls user, income, expense, budget, category, notification, and analytics services', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, message: 'ok', data: { user: { _id: '1' } }, unreadCount: 0 },
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { success: true, message: 'ok', data: { _id: '1', user: { _id: '1' } }, alerts: [] },
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { success: true, message: 'Updated', data: { _id: '1', user: { _id: '1' } }, alerts: [] },
    });
    const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ data: { success: true } });

    await userService.getProfile();
    await userService.updateProfile({ name: 'B' });
    await userService.changePassword({ currentPassword: 'a', newPassword: 'b' });
    await userService.uploadAvatar(new File(['x'], 'a.png', { type: 'image/png' }));

    await incomeService.list({ search: 's' });
    await incomeService.create({ title: 'Pay', amount: 100, category: 'Salary', date: '2026-01-01' });
    await incomeService.update('1', { amount: 200 });
    await incomeService.remove('1');

    await expenseService.list({ category: 'Food' });
    await expenseService.create({
      title: 'Lunch',
      amount: 20,
      category: 'Food',
      paymentMethod: 'Card',
      date: '2026-01-01',
    });
    await expenseService.update('1', { amount: 25 });
    await expenseService.remove('1');

    await budgetService.list('2026-01');
    await budgetService.create({ month: '2026-01', category: 'Overall', limit: 500 });
    await budgetService.update('1', { limit: 600 });
    await budgetService.remove('1');

    await categoryService.list('expense');
    await categoryService.create({ name: 'Pets', type: 'expense' });
    await categoryService.remove('1');

    await notificationService.list();
    await notificationService.markRead('1');
    await notificationService.markAllRead();
    await notificationService.remove('1');

    await analyticsService.getDashboard('2026-01');
    await analyticsService.getMonthly(6);
    await analyticsService.getCategories('2026-01');

    expect(getSpy).toHaveBeenCalled();
    expect(postSpy).toHaveBeenCalled();
    expect(putSpy).toHaveBeenCalled();
    expect(delSpy).toHaveBeenCalled();
  });
});
