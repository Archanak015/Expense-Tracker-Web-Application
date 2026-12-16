import React from 'react';

export const Footer: React.FC = () => (
  <footer className="border-t border-slate-200 bg-white/70 px-6 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
    <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
      <span>FinPulse Enterprise Expense Tracker &bull; React + TypeScript + Express + MongoDB</span>
      <span>Secure JWT Session &bull; Real-time Analytics</span>
    </div>
  </footer>
);
