import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export const UnauthorizedPage: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
    <div className="mb-4 rounded-full bg-amber-100 p-4 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
      <ShieldAlert className="h-8 w-8" />
    </div>
    <p className="text-sm font-semibold uppercase tracking-widest text-amber-600">
      403 Unauthorized
    </p>
    <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">Access Restricted</h1>
    <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
      You do not have permission to view this resource. Please sign in with an authorized account.
    </p>
    <Link
      to="/login"
      className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
    >
      Go to Sign In
    </Link>
  </div>
);

export default UnauthorizedPage;
