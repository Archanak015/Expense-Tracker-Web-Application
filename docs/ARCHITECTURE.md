# Architecture Overview

## High-Level System Architecture

```mermaid
flowchart LR
  User["User Browser (SPA)"] -->|HTTPS| Ingress["NGINX / Vercel Edge"]
  Ingress -->|Static Assets| Client["React + Vite + TypeScript"]
  Ingress -->|/api/* & /uploads/*| Server["Node.js + Express REST API"]
  Server -->|Mongoose ODM| MongoDB[("MongoDB Atlas / Cluster")]
  Prometheus["Prometheus"] -->|Scrape /metrics| Server
  Grafana["Grafana Dashboards"] -->|PromQL| Prometheus
```

## Backend Layered Architecture (MVC + Service Layer)

```
server/
├── routes/        # Express routers + rate limiting + validation binding
├── validators/    # express-validator schemas
├── middleware/    # Auth JWT/cookie check, Helmet, CORS, XSS, Mongo sanitize, Multer, Prometheus
├── controllers/   # HTTP request/response orchestration
├── services/      # Pure domain logic (analytics aggregations, budget alerts, token revocation)
├── models/        # Mongoose schemas + indexes + pre-save hooks
└── config/        # Environment validation, MongoDB pooling, structured JSON logging
```

## Security Defense-in-Depth

1. **Authentication**: JWT signed tokens (`HS256`) delivered both in `HttpOnly`, `SameSite` cookies and Bearer headers, with active `jti` revocation on logout.
2. **Passwords**: `bcryptjs` (12 salt rounds) + SHA-256 hashed 15-minute password reset tokens.
3. **HTTP & Input Hardening**: `helmet`, strict CORS origin allowlist, `express-rate-limit` (with stricter auth rate limiter), `express-mongo-sanitize`, recursive XSS sanitization, and `express-validator`.
4. **Containers & K8s**: Non-root Node.js container (`appuser`), multi-stage Docker builds, Kubernetes Secrets separated from ConfigMaps, and HorizontalPodAutoscaler.

## Database Collections

- **Users**: Identity, hashed password, currency preference, monthly savings goal, avatar URL, reset tokens.
- **Income**: User-scoped inflows with tags and recurring schedules, indexed by `{ user, date }`, `{ user, category }`, and `{ user, tags }`.
- **Expenses**: User-scoped outflows with payment method, tags, and recurring schedules, indexed by `{ user, date }`, `{ user, category }`, and `{ user, tags }`.
- **Budgets**: Monthly spending caps per category or `Overall`, with configurable alert thresholds (`10%-100%`).
- **Goals**: Savings goals tracking `targetAmount`, `currentAmount`, `targetDate`, completion percentage, and notified milestones.
- **Categories**: Default seeded and custom user-created income/expense categories.
- **Notifications**: Budget threshold warnings, exceeded alerts, upcoming recurring payment alerts, low balance warnings, goal milestones, and security alerts.

## Performance, Caching & Reporting

- **In-Memory TTL Analytics Cache** (`server/src/utils/cacheService.js`): Caches dashboard summaries, monthly/yearly comparisons, and category breakdowns per `userId`, invalidating immediately on any income, expense, budget, or goal mutation.
- **PDF & CSV Reporting Engine** (`server/src/utils/pdfReportBuilder.js`, `server/src/utils/csvHelper.js`): Generates formula-injection-safe CSV exports/imports and zero-dependency `%PDF-1.4` monthly financial statements.
