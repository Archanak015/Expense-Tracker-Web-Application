# Docker & Containerization Guide

## Overview

The Expense Tracker application uses multi-stage Alpine Docker images, isolated bridge networks (`frontend_net`, `backend_net`, internal `database_net`), least-privilege non-root containers, resource limits, JSON log rotation, and separate Docker Compose stacks for development and hardened production deployments.

---

## Container & Image Architecture

```
                         ┌─────────────────────────────────────┐
                         │      NGINX Gateway (port 80)        │
                         │  - Rate limiting & CSP / HSTS       │
                         │  - /healthz & /api/ reverse proxy   │
                         └──────────┬──────────────┬───────────┘
                                    │              │
                     frontend_net   │              │  backend_net
                                    ▼              ▼
                     ┌──────────────────┐   ┌──────────────────────────┐
                     │ Client (NGINX)   │   │ Backend API (Node 22)    │
                     │ Static SPA +     │   │ Non-root UID 1001,       │
                     │ immutable cache  │   │ read-only rootfs,        │
                     └──────────────────┘   │ /api/health, /metrics    │
                                            └────────────┬─────────────┘
                                                         │
                                            database_net │ (internal: true)
                                                         ▼
                                            ┌──────────────────────────┐
                                            │ MongoDB 7.0 (+ Redis dev)│
                                            │ Persistent volumes       │
                                            └──────────────────────────┘
```

### Multi-Stage Image Structure

| Component | Dockerfile | Stages | Runtime User & Size Strategy |
|---|---|---|---|
| **Backend API** | [docker/backend/Dockerfile](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/docker/backend/Dockerfile) (synced with `server/Dockerfile`) | `base` -> `dev` (nodemon), `deps` (`--omit=dev`), `runner` | Non-root `appuser` (UID `1001`), `dumb-init`, Alpine base, no devDependencies or tests |
| **Frontend SPA** | [docker/frontend/Dockerfile](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/docker/frontend/Dockerfile) (synced with `client/Dockerfile`) | `dev` (Vite HMR), `builder` (`tsc -b && vite build`), `runner` (`nginx:1.27-alpine`) | Serves compiled `/app/dist` static bundle on port `80` with `/healthz` check |
| **NGINX Gateway** | [docker/nginx/Dockerfile](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/docker/nginx/Dockerfile) | Single hardened Alpine stage | Rate-limited API proxy, compression, CSP headers, `/healthz` endpoint |

---

## Prerequisites & Installation

1. Install **Docker Desktop** (Windows/macOS) or **Docker Engine + Compose v2 plugin** (Linux):
   - Verify CLI & Compose:
     ```bash
     docker --version
     docker compose version
     ```
2. Copy the Docker environment template before production runs:
   ```bash
   cp docker/.env.docker.example .env
   ```

---

## Docker CLI Commands (Single Image Builds)

```bash
# Build production Backend image (target: runner)
docker build -f docker/backend/Dockerfile --target runner -t expense-tracker-server:latest ./server

# Build production Frontend image (target: runner)
docker build -f docker/frontend/Dockerfile --target runner --build-arg VITE_API_URL=/api -t expense-tracker-client:latest ./client

# Build NGINX reverse-proxy gateway image
docker build -f docker/nginx/Dockerfile -t expense-tracker-nginx:latest ./nginx

# Inspect image sizes
docker images "expense-tracker*"
```

---

## Docker Compose Workflows

### Development Stack (`docker-compose.dev.yml`)
Includes `mongodb`, `redis`, hot-reloaded `server` (`nodemon`), and `client` (Vite HMR on port `5173`):

```bash
docker compose -f docker-compose.dev.yml up --build
docker compose -f docker-compose.dev.yml logs -f server client
docker compose -f docker-compose.dev.yml down -v
```

### Standard Full-Stack + Observability (`docker-compose.yml`)
Runs `mongodb`, `server` (`5000`), `client` (`3000`), `prometheus` (`9090`), and `grafana` (`3001`):

```bash
docker compose up -d --build
docker compose ps
docker compose down
```

### Production Hardened Stack (`docker-compose.prod.yml`)
Runs behind the hardened `nginx` gateway (`80`) with `read_only: true`, `cap_drop: [ALL]`, internal-only `database_net`, CPU/memory resource caps, and rotating JSON container logs (`max-size: 10m`, `max-file: 5`):

```bash
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml ps
curl -fsS http://localhost:${NGINX_PORT:-80}/healthz
curl -fsS http://localhost:${NGINX_PORT:-80}/api/health
docker compose -f docker-compose.prod.yml down
```

---

## Security & Operational Hardening

- **Non-Root Execution**: Backend runs as `appuser` (`UID 1001`).
- **Read-Only Root Filesystem**: Production containers mount rootfs read-only (`read_only: true`) with explicit `tmpfs` (`/tmp`, `/var/cache/nginx`, `/var/run`) and persistent named volumes (`/app/uploads`, `/app/logs`, `/data/db`).
- **Linux Capabilities & Privilege Escalation**: `cap_drop: [ALL]` and `security_opt: [no-new-privileges:true]` applied across application containers.
- **Network Segmentation**: Database containers attach only to `database_net` (`internal: true`), isolating MongoDB from the external `frontend_net`.

---

## Troubleshooting

- **Daemon Connection Error (`npipe:////./pipe/dockerDesktopLinuxEngine`)**: Start Docker Desktop before running `docker build` or `docker compose up`.
- **Port Conflict on `80`, `5000`, or `5173`**: Stop any conflicting local dev processes or override host bindings in `.env` / Compose port mappings.
- **MongoDB Healthcheck Timeout**: Wait `15–20s` on first boot for MongoDB initialization; check logs with `docker compose logs mongodb`.
- **Rebuild Cleanly Without Stale Cache**:
  ```bash
  docker compose build --no-cache
  ```
