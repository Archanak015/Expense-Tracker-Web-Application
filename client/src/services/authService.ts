import { apiClient } from './api';
import { AuthResponse, User } from '../types';

export const authService = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    currency?: string;
  }): Promise<{
    token: string;
    refreshToken?: string;
    user: User;
  }> {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data.data;
  },

  async login(payload: { email: string; password: string }): Promise<{
    token: string;
    refreshToken?: string;
    user: User;
  }> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data.data;
  },

  async refreshToken(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    const { data } = await apiClient.post<{
      success: boolean;
      data: { token: string; refreshToken: string };
    }>('/auth/refresh-token', { refreshToken });
    return data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async forgotPassword(
    email: string
  ): Promise<{ success: boolean; message: string; resetToken?: string }> {
    const { data } = await apiClient.post<{
      success: boolean;
      message: string;
      data?: { resetToken?: string };
    }>('/auth/forgot-password', { email });
    return {
      success: data.success,
      message: data.message,
      resetToken: data.data?.resetToken,
    };
  },

  async resetPassword(payload: { token: string; password: string }): Promise<{
    token: string;
    refreshToken?: string;
    user: User;
  }> {
    const { data } = await apiClient.post<AuthResponse>('/auth/reset-password', payload);
    return data.data;
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<{ success: boolean; data: { user: User } }>('/auth/me');
    return data.data.user;
  },
};
