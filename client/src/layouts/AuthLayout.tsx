import React from 'react';
import { TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-12 text-white lg:flex">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <TrendingUp className="h-6 w-6 text-emerald-300" />
          </div>
          <span className="text-xl font-bold tracking-tight">FinPulse</span>
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Enterprise-grade personal finance &amp; budget intelligence.
          </h1>
          <p className="text-base text-indigo-100/90">
            Track income, categorize expenses, monitor monthly budget thresholds, and visualize
            real-time cashflow trends in one secure platform.
          </p>
          <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-sm">
            <div>
              <p className="text-2xl font-bold">256-bit</p>
              <p className="text-indigo-200">JWT &amp; Bcrypt Security</p>
            </div>
            <div>
              <p className="text-2xl font-bold">Real-time</p>
              <p className="text-indigo-200">Budget Alerts</p>
            </div>
            <div>
              <p className="text-2xl font-bold">99.9%</p>
              <p className="text-indigo-200">Cloud Ready</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-indigo-200/75">
          FinPulse Expense Tracker &bull; Built with React, TypeScript, Node.js &amp; MongoDB
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center lg:text-left">
            <div className="mb-4 inline-flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <TrendingUp className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold text-slate-900 dark:text-white">FinPulse</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>

          <div className="glass-card p-6 sm:p-8">{children}</div>
        </div>
      </div>
    </div>
  );
};
