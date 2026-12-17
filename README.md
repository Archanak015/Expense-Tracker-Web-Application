# FinPulse — Enterprise Expense Tracker Web Application

[![CI Pipeline](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions)](.github/workflows/ci.yml)
[![CD Pipeline](https://img.shields.io/badge/CD-Automated%20Rollout-10B981?style=flat-square&logo=githubactions)](.github/workflows/cd.yml)
[![Coverage: 95%+ Gate](https://img.shields.io/badge/Coverage-95%25%2B%20Gate-22C55E?style=flat-square)](#testing-instructions)
[![Security: CodeQL & Trivy](https://img.shields.io/badge/Security-CodeQL%20%26%20Trivy-EF4444?style=flat-square)](.github/workflows/security.yml)
[![Docker Multi-Stage](https://img.shields.io/badge/Docker-Multi--Stage%20GHCR-2496ED?style=flat-square&logo=docker)](.github/workflows/docker.yml)
[![Kubernetes v1.34+](https://img.shields.io/badge/Kubernetes-v1.34%2B-326CE5?style=flat-square&logo=kubernetes)](kubernetes/README.md)
[![Release Automation](https://img.shields.io/badge/Release-SemVer%20Automated-8B5CF6?style=flat-square)](.github/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=flat-square)](LICENSE)
[![Stack: MERN + TypeScript](https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Node.js%20%7C%20MongoDB-0EA5E9?style=flat-square)](#technology-stack)

A production-grade full-stack **Expense Tracker Web Application** engineered with clean architecture, security defense-in-depth, automated testing (>= 90% coverage), multi-stage Docker builds, Kubernetes + HPA manifests, Ansible automation, Prometheus/Grafana observability, and CI/CD pipelines.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Architecture Diagram](#architecture-diagram)
- [Technology Stack](#technology-stack)
- [Folder Structure](#folder-structure)
- [Installation Guide](#installation-guide)
- [Environment Variables](#environment-variables)
- [Docker Setup](#docker-setup)
- [Kubernetes Deployment](#kubernetes-deployment)
- [Ansible Deployment](#ansible-deployment)
- [CI/CD Pipeline](#cicd-pipeline)
- [Testing Instructions](#testing-instructions)
- [API Documentation](#api-documentation)
- [Deployment Guide](#deployment-guide)
- [Screenshots](#screenshots)
- [Future Enhancements](#future-enhancements)
- [Contributors](#contributors)
- [License](#license)

---

## Project Overview

FinPulse enables individuals and professionals to securely manage personal finances by tracking **income**, **expenses**, **monthly budgets**, **savings rate**, and **real-time category analytics**.

### Key Capabilities
- **Authentication & Security**: JWT (`HttpOnly` cookies + Bearer tokens), `bcryptjs` password hashing, token revocation on logout, forgot/reset password flow, Helmet, CORS allowlist, rate limiting, MongoDB NoSQL injection sanitization, XSS protection, and `express-validator`.
- **Financial Dashboard & Insights**: Real-time monthly summary cards (Current Balance, Total Income, Total Expenses, Net Cash Flow, Savings & Rate), budget progress bars, goals snapshot, recent transactions, and rule-based financial insights.
- **Transactions (Income & Expenses)**: Full CRUD, custom tags, recurring schedules (`daily`/`weekly`/`monthly`/`yearly`), search, category/tag/recurring/date/month filtering, sorting, pagination, plus CSV import and export.
- **Smart Budgets & Alert Engine**: Monthly category/overall spending caps with automated threshold notifications (`80%` warning, `100%` exceeded), upcoming recurring payment reminders, low balance warnings, and goal milestone alerts.
- **Savings Goals & Reports**: Track savings goals with target dates, contribution tracking, completion percentage, interactive analytics (monthly, yearly comparison, category breakdown, savings rate), and downloadable monthly PDF & CSV financial statements.
- **User Profile**: Account customization, multi-currency support (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`, `JPY`), password management, and avatar upload.

---

## Architecture Diagram

```mermaid
flowchart TB
  Browser["React 19 + TypeScript + Tailwind SPA"] -->|HTTPS / REST JSON| Edge["NGINX Reverse Proxy / Vercel"]
  Edge -->|/api/* & /uploads/*| API["Node.js + Express REST API"]
  Edge -->|Static Assets| SPA["NGINX Static Bundle"]
  API -->|Mongoose ODM| DB[("MongoDB Atlas / Cluster")]
  Prometheus["Prometheus"] -->|Scrape /metrics| API
  Grafana["Grafana Dashboards"] -->|PromQL| Prometheus
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, TypeScript, Tailwind CSS, Axios, React Router v7, React Hook Form, Recharts, Chart.js (`react-chartjs-2`), Context API, Lucide Icons |
| **Backend** | Node.js, Express.js, Mongoose ODM, JWT, bcryptjs, Helmet, CORS, Morgan, Express Validator, Express Rate Limit, Express Mongo Sanitize, Multer, `prom-client` |
| **Database** | MongoDB Atlas / MongoDB 7.0 (`Users`, `Income`, `Expenses`, `Budgets`, `Goals`, `Categories`, `Notifications`) |
| **Testing** | Jest, Supertest, `mongodb-memory-server`, Vitest, React Testing Library, Playwright |
| **DevOps & Cloud** | Docker, Docker Compose, NGINX, Kubernetes, Minikube, HPA, Ansible, GitHub Actions, Jenkins, Vercel, Render |
| **Monitoring** | Prometheus, Grafana, Structured JSON Logs, `/api/health` & `/metrics` |

---

## Folder Structure

```text
ExpenseTracker-main/
├── client/                  # React + Vite + TypeScript + Tailwind frontend + Vitest + Playwright E2E
├── server/                  # Express.js REST API + Mongoose models + Jest/Supertest suite
├── docker/                  # Docker ignore & container build helpers
├── kubernetes/              # Namespace, ConfigMap, Secrets template, PVCs, Deployments, Services, Ingress, HPA
├── ansible/                 # Inventory, group_vars, playbooks (Docker install, deploy, restart), Jinja2 template
├── nginx/                   # Production NGINX reverse proxy & SPA configuration
├── monitoring/              # Prometheus scrape/alert rules & Grafana provisioned dashboards
├── docs/                    # Architecture, API, Deployment, and Testing guides
├── .github/                 # GitHub Actions CI/CD, Issue & PR templates, Dependabot
├── Jenkinsfile              # Multi-stage Jenkins CI/CD pipeline with coverage & K8s rollout
├── docker-compose.yml       # Full-stack local orchestration (MongoDB, Server, Client, Prometheus, Grafana)
├── vercel.json              # Vercel SPA deployment configuration
├── render.yaml              # Render Blueprint for backend deployment
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
└── LICENSE
```

---

## Installation Guide

```bash
# 1. Clone the repository
git clone https://github.com/your-org/expense-tracker.git
cd expense-tracker

# 2. Install dependencies for server and client
npm run install:all

# 3. Configure environment variables
cp server/.env.example server/.env
cp client/.env.example client/.env

# 4. Start backend and frontend in separate terminals
npm run dev:server
npm run dev:client
```

---

## Environment Variables

See [`.env.example`](.env.example), [`server/.env.example`](server/.env.example), and [`client/.env.example`](client/.env.example):

- `NODE_ENV`: `development` | `production` | `test`
- `PORT`: Backend HTTP port (default `5000`)
- `MONGO_URI`: MongoDB Atlas or local MongoDB connection string
- `JWT_SECRET`: Cryptographically strong secret key for JWT signing
- `JWT_EXPIRES_IN`: Token lifetime (default `7d`)
- `COOKIE_SECURE`: `true` in HTTPS production environments
- `CLIENT_URL`: Allowed frontend origin for CORS
- `VITE_API_URL`: Frontend API base URL (e.g., `http://localhost:5000/api` or `/api`)

---

## Docker Setup

```bash
cp .env.example .env
docker compose up --build -d
```

- Frontend (NGINX): `http://localhost:3000`
- Backend API: `http://localhost:5000/api/health`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (`admin` / `admin123`)

---

## Kubernetes Deployment

```bash
minikube start --cpus=2 --memory=4096
minikube addons enable ingress metrics-server

cp kubernetes/secrets.example.yaml kubernetes/secrets.yaml
# Edit kubernetes/secrets.yaml before applying
kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/secrets.yaml
kubectl apply -k kubernetes/
```

---

## Ansible Deployment

See the full Ansible Infrastructure Automation guide in [ANSIBLE.md](ANSIBLE.md).

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml
ansible-playbook -i inventory/production.ini playbooks/site.yml -e @group_vars/vault.yml --ask-vault-pass
```

---

## CI/CD Pipeline

See the full DevSecOps & GitOps pipeline guide in [CI-CD.md](CI-CD.md).

- **GitHub Actions** ([`.github/workflows/`](.github/workflows/README.md)): Modular `ci.yml`, `cd.yml`, `docker.yml`, `security.yml` (Trivy, Gitleaks, SPDX SBOM, `npm audit`, Dependency Review), `codeql.yml`, `release.yml`, and `dependency-update.yml` + weekly Dependabot updates.
- **Jenkins** ([`Jenkinsfile`](Jenkinsfile)): Parallel install, lint/format/typecheck/audit, Jest & Vitest `>=95%` coverage publishing, multi-stage Docker build + Trivy scan, Kubernetes validation & rollout + automatic `kubectl rollout undo`, Email & Slack notifications.

---

## Testing Instructions

```bash
# Backend unit + Supertest integration tests (>= 90% coverage)
npm run test:server

# Frontend unit + React Testing Library tests (>= 90% coverage)
npm run test:client

# ESLint across both server & client
npm run lint

# Playwright End-to-End tests
npm run test:e2e
```

---

## API Documentation

Full endpoint specifications are available in [docs/API.md](docs/API.md). Key modules:
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`
- **User**: `GET /api/user/profile`, `PUT /api/user/profile`, `PUT /api/user/password`, `POST /api/user/avatar`
- **Income**: `GET /api/income`, `POST /api/income`, `PUT /api/income/:id`, `DELETE /api/income/:id`
- **Expenses**: `GET /api/expenses`, `POST /api/expenses`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id`
- **Budgets**: `GET /api/budget`, `POST /api/budget`, `PUT /api/budget/:id`, `DELETE /api/budget/:id`
- **Analytics**: `GET /api/analytics/monthly`, `GET /api/analytics/categories`, `GET /api/analytics/dashboard`

---

## Deployment Guide

Detailed cloud deployment steps for **Vercel (Frontend)**, **Render (Backend)**, and **MongoDB Atlas (Database)** are documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Screenshots

> Add rendered UI screenshots in `docs/screenshots/` after deployment:
> - Dashboard Overview (`docs/screenshots/dashboard.png`)
> - Income & Expense Ledgers (`docs/screenshots/expenses.png`)
> - Budget Progress & Alerts (`docs/screenshots/budgets.png`)
> - Analytics Charts (`docs/screenshots/analytics.png`)
> - Grafana Monitoring (`docs/screenshots/grafana.png`)

---

## Future Enhancements

- Multi-currency automatic FX conversion via live exchange rate feeds
- Bank statement PDF/OFX import with automated ML category classification
- Scheduled recurring income/expense cron worker and email digest reports
- Role-based shared household/team workspaces

---

## Contributors

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.
