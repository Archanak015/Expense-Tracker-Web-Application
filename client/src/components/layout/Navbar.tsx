import React from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { User } from '../../types';
import { NotificationBell } from './NotificationBell';

interface NavbarProps {
  user: User | null;
  theme: 'light' | 'dark';
  onOpenSidebar: () => void;
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  theme,
  onOpenSidebar,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="hidden text-sm font-medium text-slate-500 dark:text-slate-400 sm:inline">
          Welcome back, <strong className="text-slate-900 dark:text-white">{user?.name}</strong>
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle dark mode"
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <NotificationBell />
      </div>
    </header>
  );
};
