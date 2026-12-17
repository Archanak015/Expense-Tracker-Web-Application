import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { REFRESH_TOKEN_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../constants';
import { recordFrontendError, recordFrontendMetric } from '../utils/telemetry';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequest extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _startedAt?: number;
}

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string | null) => void;
  reject: (err: unknown) => void;
}> = [];

function flushQueue(error: unknown, token: string | null = null) {
  pendingQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  pendingQueue = [];
}

export function clearStoredTokens() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  sessionStorage.clear();
}

apiClient.interceptors.request.use((config) => {
  (config as RetryableRequest)._startedAt = performance.now();
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const startedAt = (response.config as RetryableRequest)?._startedAt;
    if (typeof startedAt === 'number') {
      recordFrontendMetric('api_latency_ms', performance.now() - startedAt, response.config?.url);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequest | undefined;
    if (originalRequest?.url && !originalRequest.url.includes('/telemetry/')) {
      recordFrontendError('api_error', error.message, originalRequest.url);
    }
    const status = error.response?.status;
    const reqUrl = originalRequest?.url || '';

    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/refresh-token');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const storedRefresh = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
      if (!storedRefresh) {
        clearStoredTokens();
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (newToken) => {
              if (newToken && originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              resolve(apiClient(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post<{
          success: boolean;
          data: { token: string; refreshToken: string };
        }>(
          `${API_BASE_URL}/auth/refresh-token`,
          { refreshToken: storedRefresh },
          { withCredentials: true }
        );

        const newToken = data.data.token;
        const newRefresh = data.data.refreshToken;
        localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
        if (newRefresh) {
          localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, newRefresh);
        }

        flushQueue(null, newToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        clearStoredTokens();
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

interface ApiErrorPayload {
  message?: string;
  errors?: Array<{ field?: string; message?: string }>;
}

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const payload = err.response?.data as ApiErrorPayload | undefined;
    const fieldMessages = payload?.errors
      ?.map((e) => e.message)
      .filter((m): m is string => Boolean(m));
    if (fieldMessages && fieldMessages.length > 0) {
      return fieldMessages.join(' ');
    }
    return payload?.message || err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}
