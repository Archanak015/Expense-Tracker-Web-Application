import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { useNotifications } from '../../context/NotificationContext';

const STYLE_MAP = {
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100',
  error:
    'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100',
  warning:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100',
};

const ICON_MAP = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useNotifications();

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const Icon = ICON_MAP[toast.type];
            return (
              <div
                key={toast.id}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${STYLE_MAP[toast.type]}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{toast.title}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};
