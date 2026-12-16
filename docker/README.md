# Docker Configuration

This directory contains containerization helpers and `.dockerignore` for the Expense Tracker stack.

- **Server Multi-Stage Dockerfile**: [`../server/Dockerfile`](../server/Dockerfile)
  - Stage 1 (`deps`): Installs production dependencies with `npm ci --omit=dev`
  - Stage 2 (`runner`): Runs as non-root `appuser` (`UID 1001`) on `node:22-alpine` with `/api/health` Docker `HEALTHCHECK`
- **Client Multi-Stage Dockerfile**: [`../client/Dockerfile`](../client/Dockerfile)
  - Stage 1 (`builder`): Compiles TypeScript and bundles Vite SPA assets
  - Stage 2 (`runner`): Serves static bundle via `nginx:1.27-alpine` with `/healthz` `HEALTHCHECK`
- **Full-Stack Compose**: [`../docker-compose.yml`](../docker-compose.yml)
  - Orchestrates `mongodb`, `server`, `client`, `prometheus`, and `grafana`
