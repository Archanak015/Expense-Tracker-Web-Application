# REST API Documentation

Base URL: `http://localhost:5000/api` (or `https://your-api-domain.onrender.com/api`)

All protected routes require either:
- `Authorization: Bearer <token>` header, OR
- `token` HttpOnly cookie set on login/register.

---

## Health & Observability

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service health, DB connection state, and uptime |
| `GET` | `/metrics` | Public | Prometheus scrape endpoint (`http_requests_total`, `http_request_duration_seconds`, Node runtime metrics) |

---

## Authentication (`/api/auth`)

| Method | Endpoint | Auth | Body / Params |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password, currency? }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` |
| `POST` | `/api/auth/logout` | Optional | Revokes active JWT `jti` and clears cookie |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` |
| `POST` | `/api/auth/reset-password` | Public | `{ token, password }` (or `/:token`) |
| `GET` | `/api/auth/me` | Protected | Returns authenticated user profile |

---

## User Profile (`/api/user`)

| Method | Endpoint | Auth | Body / Params |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/user/profile` | Protected | Fetch profile details |
| `PUT` | `/api/user/profile` | Protected | `{ name?, phone?, occupation?, currency?, monthlySavingsGoal?, notificationsEnabled? }` |
| `PUT` | `/api/user/password` | Protected | `{ currentPassword, newPassword }` |
| `POST` | `/api/user/avatar` | Protected | `multipart/form-data` field `avatar` (PNG/JPG/WEBP/GIF, max 2MB) |

---

## Income (`/api/income`)

| Method | Endpoint | Auth | Query / Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/income` | Protected | `?search=&category=&month=YYYY-MM&startDate=&endDate=&sort=latest\|oldest\|highest\|lowest&page=1&limit=10` |
| `POST` | `/api/income` | Protected | `{ title, amount, category, source?, date?, notes?, isRecurring? }` |
| `PUT` | `/api/income/:id` | Protected | Partial/full income fields |
| `DELETE` | `/api/income/:id` | Protected | Deletes income record owned by user |

---

## Expenses (`/api/expenses`)

| Method | Endpoint | Auth | Query / Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/expenses` | Protected | `?search=&category=&month=YYYY-MM&startDate=&endDate=&sort=latest\|oldest\|highest\|lowest&page=1&limit=10` |
| `POST` | `/api/expenses` | Protected | `{ title, amount, category, paymentMethod?, date?, notes?, isRecurring? }` — evaluates budget alerts |
| `PUT` | `/api/expenses/:id` | Protected | Partial/full expense fields — re-evaluates budget alerts |
| `DELETE` | `/api/expenses/:id` | Protected | Deletes expense record owned by user |

---

## Budgets (`/api/budget`)

| Method | Endpoint | Auth | Query / Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/budget` | Protected | `?month=YYYY-MM` — returns computed `spent`, `remaining`, `percentUsed`, `status` |
| `POST` | `/api/budget` | Protected | `{ name?, month, category?, limit, alertThreshold? }` |
| `PUT` | `/api/budget/:id` | Protected | `{ name?, month?, category?, limit?, alertThreshold? }` |
| `DELETE` | `/api/budget/:id` | Protected | Deletes budget |

---

## Analytics (`/api/analytics`)

| Method | Endpoint | Auth | Query |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/dashboard` | Protected | `?month=YYYY-MM` — summary metrics, budget progress, recent transactions, financial insights, goals snapshot |
| `GET` | `/api/analytics/monthly` | Protected | `?months=6` — monthly income, expenses, and net savings series |
| `GET` | `/api/analytics/yearly` | Protected | `?years=3` — multi-year income, expense, savings, and savings rate comparison |
| `GET` | `/api/analytics/categories` | Protected | `?month=YYYY-MM` — expense and income breakdown by category |

---

## CSV Import & Export

- `GET /api/income/export`, `POST /api/income/import` (`{ csv }`)
- `GET /api/expenses/export`, `POST /api/expenses/import` (`{ csv }`)

---

## Savings Goals (`/api/goals`)

| Method | Endpoint | Auth | Query / Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/goals` | Protected | `?status=active\|completed\|paused` |
| `POST` | `/api/goals` | Protected | `{ title, targetAmount, currentAmount?, targetDate, category?, notes? }` |
| `PUT` | `/api/goals/:id` | Protected | Partial goal update |
| `POST` | `/api/goals/:id/contribute` | Protected | `{ amount }` — updates progress & generates 50%/75%/100% milestone alerts |
| `DELETE` | `/api/goals/:id` | Protected | Deletes savings goal |

---

## Monthly Reports (`/api/reports`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/monthly?month=YYYY-MM` | Protected | Monthly JSON financial summary, budget status, top categories, goals, transactions |
| `GET` | `/api/reports/monthly/pdf?month=YYYY-MM` | Protected | Printable PDF financial statement (`application/pdf`) |
| `GET` | `/api/reports/monthly/csv?month=YYYY-MM` | Protected | Monthly transactions CSV export (`text/csv`) |

---

## Categories & Notifications

- `GET /api/categories?type=income|expense`, `POST /api/categories`, `DELETE /api/categories/:id`
- `GET /api/notifications?unread=true`, `POST /api/notifications/check-alerts`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`
