# Expense Tracker Backend (Core API)

Production-grade REST API built with **Node.js**, **Express.js**, and **MongoDB / Mongoose**.

## Folder Structure

```text
server/
├── src/
│   ├── config/        # Environment validation, MongoDB pooling, structured logger
│   ├── constants/     # Domain enums, HTTP status codes, default categories
│   ├── controllers/   # HTTP handlers for auth, users, income, expenses, budgets, categories, notifications, analytics
│   ├── docs/          # OpenAPI 3.0.3 Swagger specification
│   ├── helpers/       # Standardized API response envelope & UTC date helpers
│   ├── middleware/    # JWT auth/ownership, validation, security, logging, Prometheus metrics, Multer, 404 & error handlers
│   ├── models/        # Mongoose schemas (User, Income, Expense, Budget, Category, Notification)
│   ├── routes/        # Modular Express routers
│   ├── services/      # Token management, budget alerts, analytics aggregations
│   ├── tests/         # Jest unit & Supertest integration suites
│   ├── utils/         # ApiError, asyncHandler, queryBuilder, category seeding
│   ├── validators/    # Express-validator request schemas
│   ├── app.js         # Express application
│   └── server.js      # Bootstrap & graceful shutdown
├── scripts/           # Local in-memory MongoDB runner (`npm run dev:local`)
├── .env.example
├── jest.config.js
└── package.json
```

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev          # Uses MONGO_URI from .env
# OR
npm run dev:local    # Zero-config local MongoDB via mongodb-memory-server
```

## Interactive Swagger Documentation

- Swagger UI: `http://localhost:5000/api-docs` (or `/api/docs`)
- OpenAPI JSON: `http://localhost:5000/api-docs.json`

## Testing & Linting

```bash
npm run lint         # ESLint check
npm test             # Jest + Supertest suite with >= 90% coverage enforcement
```
