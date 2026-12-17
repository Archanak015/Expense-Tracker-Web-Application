# MongoDB & Database Architecture Guide

## Overview

The Expense Tracker data layer uses **MongoDB Atlas** and **Mongoose ODM** with connection pooling, automatic retry/failover, ACID multi-document transactions (on Atlas/Replica Sets with graceful standalone fallback), indexed collections, and aggregation pipelines for real-time financial analytics.

---

## Entity-Relationship Diagram

```
User (1) ──────< (N) Category
  │                   ├──< Income (categoryRef)
  │                   ├──< Expense (categoryRef)
  │                   └──< Budget (categoryRef)
  ├──────< (N) Income (tags, recurringFrequency, nextRecurringDate)
  ├──────< (N) Expense (tags, recurringFrequency, nextRecurringDate)
  ├──────< (N) Budget
  ├──────< (N) Goal (targetAmount, currentAmount, milestonesNotified)
  └──────< (N) Notification (budget_warning, budget_exceeded, recurring_due, low_balance, goal_milestone)
```

---

## Collections & Schema Highlights

| Collection | Primary Relationships | Key Fields |
|---|---|---|
| `users` | Root entity | `firstName`, `lastName`, `name`, `email`, `password` (bcrypt 12), `role`, `avatar`, `refreshTokenHash`, `resetPasswordToken`, `resetPasswordExpire`, `isActive`, `isEmailVerified`, `lastLoginAt` |
| `income` | `user` -> `User`, `categoryRef` -> `Category` | `title`, `description`, `amount` (>0), `category`, `source`, `date`, `notes`, `isRecurring` |
| `expenses` | `user` -> `User`, `categoryRef` -> `Category` | `title`, `description`, `amount` (>0), `category`, `paymentMethod`, `date`, `notes`, `isRecurring` |
| `budgets` | `user` -> `User`, `categoryRef` -> `Category` | `name`, `month` (`YYYY-MM`), `startDate`, `endDate`, `category`, `limit`, `remainingBudget`, `usagePercentage`, `alertThreshold` |
| `goals` | `user` -> `User` | `title`, `targetAmount`, `currentAmount`, `targetDate`, `category`, `status`, `notes`, `milestonesNotified` |
| `categories` | `user` -> `User` | `name`, `type` (`income` / `expense`), `icon`, `color` (hex), `isDefault` |
| `notifications` | `user` -> `User` | `title`, `message`, `type`, `isRead`, `readAt`, `metadata` |

---

## Indexing Strategy

- **Unique Indexes**
  - `users`: `{ email: 1 }`
  - `categories`: `{ user: 1, type: 1, name: 1 }`
  - `budgets`: `{ user: 1, month: 1, category: 1 }`
- **Compound Query Indexes**
  - `income`: `{ user: 1, date: -1 }`, `{ user: 1, category: 1, date: -1 }`, `{ user: 1, amount: -1 }`
  - `expenses`: `{ user: 1, date: -1 }`, `{ user: 1, category: 1, date: -1 }`, `{ user: 1, amount: -1 }`, `{ user: 1, paymentMethod: 1, date: -1 }`
  - `budgets`: `{ user: 1, startDate: 1, endDate: 1 }`
  - `notifications`: `{ user: 1, createdAt: -1 }`, `{ user: 1, isRead: 1, createdAt: -1 }`, `{ user: 1, type: 1, isRead: 1 }`
- **Weighted Text Search Indexes**
  - `income` & `expenses`: `{ title: 'text', description: 'text', notes: 'text', category: 'text' }`

Synchronize indexes explicitly via:

```bash
npm --prefix server run db:indexes
```

---

## Environment Variables & Connection Pool Tuning

Configure in `server/.env`:

```env
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/expense-tracker?retryWrites=true&w=majority
MONGO_DB_NAME=expense-tracker
MONGO_MIN_POOL_SIZE=2
MONGO_MAX_POOL_SIZE=10
MONGO_SERVER_SELECTION_TIMEOUT_MS=5000
MONGO_SOCKET_TIMEOUT_MS=45000
MONGO_CONNECT_TIMEOUT_MS=10000
MONGO_MAX_RETRIES=3
MONGO_RETRY_DELAY_MS=1500
```

Connection resilience:
- `retryWrites: true` and `retryReads: true` enabled by default.
- Exponential retry loop (`connectDB`) during startup + automatic Mongoose `reconnected`/`disconnected`/`error` telemetry logging.

---

## Transactions & Data Integrity

`runInTransaction()` in [db.js](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/server/src/config/db.js) wraps multi-collection operations in ACID transactions on MongoDB Atlas / replica sets (e.g. `registerUserWithDefaults`, `createExpenseWithBudgetSync`, `deleteUserAccountCascade`), rolling back cleanly on failure and falling back gracefully on standalone development nodes.

---

## Seed Scripts

```bash
# Idempotent demo seed (Users, Categories, Income, Expenses, Budgets, Notifications)
npm --prefix server run db:seed

# Wipe & re-seed cleanly
npm --prefix server run db:seed:fresh
```

---

## Backup, Restore & Disaster Recovery Strategy

### 1. MongoDB Atlas Cloud Backups (Production)
- **Continuous Cloud Backup (M10+)**: Enable oplog-based **Point-in-Time Recovery (PITR)** with 24–72 hour granular rollback window.
- **Snapshot Retention Policy**:
  - Hourly snapshots retained for 24 hours
  - Daily snapshots retained for 7 days
  - Weekly snapshots retained for 4 weeks
  - Monthly snapshots retained for 12 months
- **Multi-Region Replica Set Failover**: Deploy 3-node replica set with automatic primary election (`w: "majority"`, `serverSelectionTimeoutMS: 5000`).

### 2. Logical Portable JSON Snapshots (CI / Staging)

```bash
# Export all collections into timestamped JSON snapshots under server/backups/
npm --prefix server run db:backup

# Restore from a snapshot directory (--drop optional)
npm --prefix server run db:restore -- ./backups/<timestamp> --drop
```

### 3. Binary Archive Backup (`mongodump` / `mongorestore`)

```bash
mongodump --uri="$MONGO_URI" --archive=expense-tracker-$(date +%F).gz --gzip
mongorestore --uri="$MONGO_URI" --archive=expense-tracker-2026-12-16.gz --gzip --drop
```
