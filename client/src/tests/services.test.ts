import axios, { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REFRESH_TOKEN_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../constants';
import { apiClient, getApiErrorMessage } from '../services/api';
import { authService } from '../services/authService';
import {
  analyticsService,
  budgetService,
  categoryService,
  expenseService,
  goalService,
  incomeService,
  notificationService,
  reportService,
  userService,
} from '../services/financeService';

describe('API & Service Layer Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('extracts error messages cleanly via getApiErrorMessage', () => {
    const axiosErr = new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { message: 'Validation failed on amount' },
    });
    expect(getApiErrorMessage(axiosErr)).toBe('Validation failed on amount');

    const fieldErr = new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        message: 'Validation failed',
        errors: [
          { field: 'password', message: 'Include uppercase, lowercase, number, and symbol' },
        ],
      },
    });
    expect(getApiErrorMessage(fieldErr)).toBe('Include uppercase, lowercase, number, and symbol');
    expect(getApiErrorMessage(new Error('Boom'))).toBe('Boom');
    expect(getApiErrorMessage('unknown', 'Fallback msg')).toBe('Fallback msg');
  });

  it('runs request and response interceptors including auto-logout when no refresh token exists', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'tok-abc');
    const reqHandler = (
      apiClient.interceptors.request as unknown as {
        handlers: {
          fulfilled: (c: { method?: string; headers: Record<string, string> }) => {
            headers: Record<string, string>;
          };
        }[];
      }
    ).handlers[0].fulfilled;
    const cfg = reqHandler({ method: 'post', headers: {} });
    expect(cfg.headers.Authorization).toBe('Bearer tok-abc');

    const resHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: {
          fulfilled: (r: unknown) => unknown;
          rejected: (e: unknown) => Promise<never>;
        }[];
      }
    ).handlers[0];
    expect(resHandlers.fulfilled({ data: 'ok' })).toEqual({ data: 'ok' });

    await expect(
      resHandlers.rejected({
        response: { status: 401 },
        config: { url: '/users/profile', headers: {} },
      })
    ).rejects.toBeDefined();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('refreshes access token automatically on 401 when refreshToken is stored', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'old-tok');
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, 'ref-tok');

    vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: { success: true, data: { token: 'new-tok', refreshToken: 'new-ref' } },
    });

    const resHandlers = (
      apiClient.interceptors.response as unknown as {
        handlers: { rejected: (e: unknown) => Promise<unknown> }[];
      }
    ).handlers[0];

    // Mock adapter on apiClient so retry resolves without network
    apiClient.defaults.adapter = async () => ({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { headers: new AxiosHeaders() },
    });

    const retried = await resHandlers.rejected({
      response: { status: 401 },
      config: { url: '/income', headers: new AxiosHeaders() },
    });

    expect((retried as { status: number }).status).toBe(200);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('new-tok');
    expect(localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY)).toBe('new-ref');

    // Concurrent 401 requests queue cleanly behind single refresh call
    let resolveRefresh!: (v: unknown) => void;
    vi.spyOn(axios, 'post').mockImplementationOnce(
      () =>
        new Promise((res) => {
          resolveRefresh = res;
        })
    );
    const first401 = resHandlers.rejected({
      response: { status: 401 },
      config: { url: '/income', headers: new AxiosHeaders() },
    });
    const queued401 = resHandlers.rejected({
      response: { status: 401 },
      config: { url: '/budgets', headers: new AxiosHeaders() },
    });
    resolveRefresh({
      data: { success: true, data: { token: 'queued-tok', refreshToken: 'queued-ref' } },
    });
    const [r1, r2] = (await Promise.all([first401, queued401])) as Array<{ status: number }>;
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);

    // Refresh failure triggers token clearing and auth:logout
    vi.spyOn(axios, 'post').mockRejectedValueOnce(new Error('Refresh expired'));
    const logoutSpy = vi.fn();
    window.addEventListener('auth:logout', logoutSpy);
    await expect(
      resHandlers.rejected({
        response: { status: 401 },
        config: { url: '/expenses', headers: new AxiosHeaders() },
      })
    ).rejects.toBeDefined();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(logoutSpy).toHaveBeenCalled();
    window.removeEventListener('auth:logout', logoutSpy);
  });

  it('calls authService endpoints', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        message: 'ok',
        data: { token: 't', refreshToken: 'r', user: { _id: '1' }, resetToken: 'r' },
      },
    });
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { success: true, message: 'ok', data: { user: { _id: '1' } } },
    });

    await authService.register({ name: 'A', email: 'a@b.com', password: 'Password1!' });
    await authService.login({ email: 'a@b.com', password: 'Password1!' });
    await authService.refreshToken('r');
    await authService.logout();
    await authService.forgotPassword('a@b.com');
    await authService.resetPassword({ token: 'r', password: 'Password2!' });
    const me = await authService.getMe();

    expect(postSpy).toHaveBeenCalledTimes(6);
    expect(getSpy).toHaveBeenCalledWith('/auth/me');
    expect(me._id).toBe('1');
  });

  it('calls user, income, expense, budget, category, notification, and analytics services', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        message: 'ok',
        data: { user: { _id: '1' }, series: [], totals: {} },
        unreadCount: 0,
      },
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { success: true, message: 'ok', data: { _id: '1', user: { _id: '1' } }, alerts: [] },
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: {
        success: true,
        message: 'Updated',
        data: { _id: '1', user: { _id: '1' } },
        alerts: [],
      },
    });
    const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ data: { success: true } });

    await userService.getProfile();
    await userService.updateProfile({ name: 'B' });
    await userService.changePassword({ currentPassword: 'a', newPassword: 'b' });
    await userService.uploadAvatar(new File(['x'], 'a.png', { type: 'image/png' }));
    await userService.deleteAccount();

    await incomeService.list({ search: 's' });
    await incomeService.create({
      title: 'Pay',
      amount: 100,
      category: 'Salary',
      date: '2026-01-01',
    });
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
    await categoryService.update('1', { name: 'Pets 2' });
    await categoryService.remove('1');

    await notificationService.list();
    await notificationService.checkAlerts();
    await notificationService.markRead('1');
    await notificationService.markAllRead();
    await notificationService.remove('1');

    await incomeService.importCsv('Title,Amount\nSide,50');
    await incomeService.exportCsv({ month: '2026-01' });
    await expenseService.importCsv('Title,Amount\nCoffee,5');
    await expenseService.exportCsv({ month: '2026-01' });

    await goalService.list('active');
    await goalService.create({ title: 'Car', targetAmount: 2000, targetDate: '2027-01-01' });
    await goalService.update('1', { targetAmount: 2500 });
    await goalService.contribute('1', 250);
    await goalService.remove('1');

    await reportService.getMonthly('2026-01');
    await reportService.downloadPdf('2026-01');
    await reportService.downloadCsv('2026-01');

    await analyticsService.getDashboard('2026-01');
    await analyticsService.getMonthly(6);
    await analyticsService.getYearly(3);
    await analyticsService.getCategories('2026-01');
    await analyticsService.getIncomeVsExpense(6);

    expect(getSpy).toHaveBeenCalled();
    expect(postSpy).toHaveBeenCalled();
    expect(putSpy).toHaveBeenCalled();
    expect(delSpy).toHaveBeenCalled();
  });
});
