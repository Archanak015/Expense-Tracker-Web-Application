import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTE_TITLES } from '../../constants';

export const Breadcrumbs: React.FC = () => {
  const { pathname } = useLocation();
  const label = ROUTE_TITLES[pathname];

  if (!label) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
    >
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400"
      >
        <Home className="h-3.5 w-3.5" />
        Home
      </Link>
      <ChevronRight className="h-3.5 w-3.5" />
      <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
    </nav>
  );
};
