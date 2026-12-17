import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCheck,
  Info,
  RefreshCw,
  Target,
  Trash2,
} from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate } from '../../utils/formatters';

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    checkFinancialAlerts,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:w-96">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifications ({unreadCount})
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => checkFinancialAlerts()}
                title="Scan recurring payments & low balance"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Scan
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllAsRead()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                You are all caught up. No alerts right now.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item._id}
                  className={`rounded-xl border p-3 transition ${
                    item.isRead
                      ? 'border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30'
                      : 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      {item.type.startsWith('budget') || item.type === 'low_balance' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      ) : item.type === 'recurring_due' ? (
                        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                      ) : item.type === 'goal_milestone' ? (
                        <Target className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatDate(item.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item._id)}
                          title="Mark as read"
                          className="rounded p-1 text-xs text-indigo-600 hover:bg-indigo-100 dark:text-indigo-400 dark:hover:bg-indigo-950"
                        >
                          Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteNotification(item._id)}
                        aria-label="Delete notification"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
