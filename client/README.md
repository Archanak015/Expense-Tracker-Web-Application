# FinPulse Frontend (React + Vite + TypeScript)

Modern, accessible, and responsive SPA for the Expense Tracker Web Application.

## Architecture

```text
client/src/
├── components/
│   ├── charts/      # Recharts visualizations (Income vs Expense, Cash Flow, Pie, Budget Usage)
│   ├── common/      # ProtectedRoute, PublicRoute, ErrorBoundary, ToastContainer
│   ├── forms/       # React Hook Form forms (IncomeForm, ExpenseForm, BudgetForm)
│   ├── layout/      # Sidebar, Navbar, Breadcrumbs, Footer, MobileNav, NotificationBell
│   ├── tables/      # Reusable DataTable & Pagination
│   └── ui/          # Button, Card, Modal, ConfirmDialog, Input, Select, Loader, EmptyState, ErrorState, StatCard
├── constants/       # Currencies, payment methods, chart palette, storage keys
├── context/         # AuthContext, UserContext, FinanceContext, NotificationContext, ThemeContext
├── hooks/           # useAuth, useUser, useFinance, useDebounce
├── layouts/         # AuthLayout, DashboardLayout
├── pages/           # Lazy-loaded pages (Dashboard, Income, Expenses, Budgets, Analytics, Profile, Auth, 404, 403)
├── routes/          # Code-split route configuration with React.lazy + Suspense
├── services/        # Axios client with automatic refresh token interceptor & modular API services
├── styles/          # Tailwind CSS entry
├── tests/           # Vitest + React Testing Library suites (>= 90% coverage)
└── utils/           # Currency/date/CSV formatters & form validation rules
```

## Scripts

```bash
npm install
npm run dev          # Start Vite dev server on :5173
npm run build        # TypeScript check + production Vite build
npm run lint         # ESLint check
npm test             # Vitest + React Testing Library with >= 90% coverage
npm run test:e2e     # Playwright end-to-end suite
```
