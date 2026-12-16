import React from 'react';

export const Loader: React.FC<{ label?: string; fullScreen?: boolean }> = ({
  label = 'Loading...',
  fullScreen = false,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`flex flex-col items-center justify-center gap-3 ${
      fullScreen ? 'min-h-screen bg-slate-50 dark:bg-slate-950' : 'py-12'
    }`}
  >
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
    <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);
