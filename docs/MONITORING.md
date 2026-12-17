# Monitoring & Observability Architecture (`docs/MONITORING.md`)

Complete observability guide covering **Prometheus metrics & exporters**, **Grafana auto-provisioned dashboards**, **Winston + Daily Rotate structured logging**, **Loki + Promtail log aggregation**, **OpenTelemetry + Jaeger distributed tracing**, **Alertmanager routing**, and **Kubernetes / Docker monitoring**.

---

## Architecture Overview

```mermaid
flowchart LR
  Client["React SPA (Telemetry Beacon)"] -->|/api/telemetry/frontend| API["Express API + OTel + Prom-Client + Winston"]
  NGINX["NGINX Edge (/nginx_status)"] --> NGINXExp["NGINX Exporter :9113"]
  Mongo["MongoDB :27017"] --> MongoExp["MongoDB Exporter :9216"]
  Host["Host Linux / Containers"] --> NodeExp["Node Exporter :9100"]
  Host --> CAdvisor["cAdvisor :8081"]
  K8s["K8s Cluster"] --> KSM["kube-state-metrics :8080 & metrics-server"]

  API -->|/metrics| Prom["Prometheus :9090"]
  NGINXExp --> Prom
  MongoExp --> Prom
  NodeExp --> Prom
  CAdvisor --> Prom
  KSM --> Prom

  Prom -->|Alert Rules| AM["Alertmanager :9093"]
  API -->|OTLP HTTP :4318| Jaeger["Jaeger UI :16686"]
  API -->|Daily Rotate JSON Logs| Promtail["Promtail :9080"]
  Promtail --> Loki["Loki :3100"]

  Prom --> Grafana["Grafana :3001"]
  Loki --> Grafana
  Jaeger --> Grafana
```

---

## Health Probes & Endpoints

| Endpoint | Purpose | Checks Included |
| :--- | :--- | :--- |
| `GET /health` & `GET /api/health` | Full diagnostics | MongoDB state/pool, Redis connectivity (when `REDIS_URL` configured), RSS/heap/system memory, CPU cores/loadAvg, disk usage (`%` free), uptime |
| `GET /ready` & `GET /api/ready` | Kubernetes Readiness Probe | Returns `200` when MongoDB `readyState === 1`, otherwise `503` |
| `GET /live` & `GET /api/live` | Kubernetes Liveness Probe | Lightweight Node event-loop alive signal (`200`) |
| `GET /metrics` | Prometheus Scrape | HTTP requests/duration/errors, auth counters, DB query & slow-query latency, cache hit/miss, active users gauge, transactions, Web Vitals, Node.js GC/CPU/memory |
| `POST /api/telemetry/frontend` | Frontend Telemetry Beacon | Page load time, API client latency, component render duration, JS runtime errors |

---

## Prometheus Configuration, Recording Rules & Alertmanager

- **Prometheus config**: [monitoring/prometheus.yml](../monitoring/prometheus.yml) scrapes `prometheus`, `expense-tracker-api`, `node-exporter`, `mongodb-exporter`, `nginx-exporter`, `cadvisor`, `alertmanager`, `kube-state-metrics`, and annotated `kubernetes-pods`.
- **Recording rules**: [monitoring/recording-rules.yml](../monitoring/recording-rules.yml) precomputes `expense_tracker:http_requests:rate5m`, `expense_tracker:http_error_ratio:5m`, `expense_tracker:api_latency_p95:5m`, `expense_tracker:db_query_p95:5m`, `expense_tracker:cache_hit_ratio:5m`, `expense_tracker:node_cpu_utilization:avg5m`, and `expense_tracker:node_memory_utilization`.
- **Alert rules**: [monitoring/alert-rules.yml](../monitoring/alert-rules.yml) configures:
  - `ServerDown`, `MongoDBDown`, `HighErrorRate`, `HighResponseTime`, `HighCPU`, `HighMemory`, `DiskFull`, `PodCrashLoop`, `HighRestartCount`.
- **Alertmanager**: [monitoring/alertmanager.yml](../monitoring/alertmanager.yml) routes critical & warning alerts with `ServerDown` inhibition rules.

---

## Auto-Provisioned Grafana Dashboards

Grafana automatically loads datasources ([datasource.yml](../monitoring/grafana/provisioning/datasources/datasource.yml) for Prometheus, Loki, and Jaeger) and dashboards ([dashboard.yml](../monitoring/grafana/provisioning/dashboards/dashboard.yml)):

| Dashboard JSON | Focus Areas |
| :--- | :--- |
| `expense-tracker-overview.json` | Core runtime overview, RPS, p95 latency, RSS memory |
| `backend-api-dashboard.json` | Route RPS, p95/p99 latency, 5xx ratio, cache hit ratio, GC/event-loop lag, active alerts, Loki error logs |
| `frontend-telemetry-dashboard.json` | Page load latency, client API latency, component render durations, frontend errors, active sessions |
| `mongodb-database-dashboard.json` | `mongodb_up`, query rate by collection, query p95 latency, slow query counter (`>100ms`), connections |
| `infrastructure-docker-k8s-dashboard.json` | Node Exporter CPU/memory, cAdvisor container CPU/memory/I/O, Kubernetes pods & restarts |
| `nginx-reverse-proxy-dashboard.json` | NGINX active connections, req/s, reading/writing/waiting states |
| `business-financial-kpis-dashboard.json` | Active users, auth success/failure metrics, income/expense transaction volume, security audit logs |

---

## Structured Logging, Loki & Promtail

- **Backend Logger**: [server/src/config/logger.js](../server/src/config/logger.js) uses `winston` + `winston-daily-rotate-file` outputting JSON with `traceId` to Console and rotating daily logs under `server/logs/`:
  - `application-%DATE%.log` (requests, DB, performance, app events)
  - `error-%DATE%.log` (errors)
  - `audit-%DATE%.log` (auth & RBAC audit events)
- **Log Aggregation**: [loki-config.yml](../monitoring/loki/loki-config.yml) & [promtail-config.yml](../monitoring/promtail/promtail-config.yml) tail Backend daily logs, Docker JSON container logs, Kubernetes `/var/log/pods/`, and NGINX logs.

---

## Distributed Tracing (OpenTelemetry + Jaeger)

- [server/src/config/tracing.js](../server/src/config/tracing.js) configures `NodeTracerProvider` exporting OTLP HTTP spans (`OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318/v1/traces`) to **Jaeger** (`http://localhost:16686`).
- Every HTTP request gets an `X-Trace-Id` response header and propagated `traceId` inside Winston JSON logs.

---

## Kubernetes & Docker Monitoring Setup

- **Docker Compose**: Run `docker compose up -d` to start MongoDB, API, Client, NGINX edge, Node Exporter (`9100`), MongoDB Exporter (`9216`), NGINX Exporter (`9113`), cAdvisor (`8081`), Prometheus (`9090`), Alertmanager (`9093`), Loki (`3100`), Promtail, Jaeger (`16686`), and Grafana (`3001`).
- **Kubernetes**: [node-exporter.yaml](../kubernetes/monitoring/node-exporter.yaml), [kube-state-metrics.yaml](../kubernetes/monitoring/kube-state-metrics.yaml), and [metrics-server.yaml](../kubernetes/monitoring/metrics-server.yaml) are included cleanly in `kubernetes/kustomization.yaml`.

---

## Troubleshooting

1. **Prometheus target shows `DOWN`**: Confirm container is on `backend_net`, `/metrics` responds with HTTP `200`, and `/nginx_status` permits private CIDR access.
2. **Grafana panels empty**: Verify datasource UIDs match (`prometheus`, `loki`, `jaeger`) and trigger `/api/health` + login/expense requests to populate initial counters.
3. **No traces in Jaeger UI**: Ensure `OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318/v1/traces` is set and port `4318` is reachable.
