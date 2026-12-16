import React, { createContext, useCallback, useContext, useState } from 'react';
import { userService } from '../services/financeService';
import { User } from '../types';
import { useAuth } from './AuthContext';

export interface UserContextValue {
  profile: User | null;
  loading: boolean;
  error: string;
  fetchProfile: () => Promise<User | null>;
  updateProfile: (payload: Partial<User>) => Promise<User>;
  changePassword: (payload: { currentPassword: string; newPassword: string }) => Promise<string>;
  uploadAvatar: (file: File) => Promise<User>;
  deleteAccount: () => Promise<void>;
}

export const UserContext = createContext<UserContextValue | undefined>(undefined);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, setUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const profile = await userService.getProfile();
      setUser(profile);
      return profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch profile';
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  const updateProfile = useCallback(
    async (payload: Partial<User>) => {
      setLoading(true);
      setError('');
      try {
        const updated = await userService.updateProfile(payload);
        setUser(updated);
        return updated;
      } finally {
        setLoading(false);
      }
    },
    [setUser]
  );

  const changePassword = useCallback(
    async (payload: { currentPassword: string; newPassword: string }) => {
      setLoading(true);
      setError('');
      try {
        return await userService.changePassword(payload);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      setLoading(true);
      setError('');
      try {
        const updated = await userService.uploadAvatar(file);
        setUser(updated);
        return updated;
      } finally {
        setLoading(false);
      }
    },
    [setUser]
  );

  const deleteAccount = useCallback(async () => {
    setLoading(true);
    try {
      await userService.deleteAccount();
      await logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  return (
    <UserContext.Provider
      value={{
        profile: user,
        loading,
        error,
        fetchProfile,
        updateProfile,
        changePassword,
        uploadAvatar,
        deleteAccount,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return ctx;
}
