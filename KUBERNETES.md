# Kubernetes Production Orchestration Guide

## Architecture Overview

All workloads deploy into the isolated `expense-tracker` namespace with strict pod security contexts, least-privilege `ServiceAccount` + RBAC policies, zero-trust `NetworkPolicy` segmentation, persistent storage claims, `HorizontalPodAutoscaler` (`autoscaling/v2`), `PodDisruptionBudget` policies, `PriorityClass` scheduling tiers, and zero-downtime `RollingUpdate` deployments.

```
                         ┌─────────────────────────────────────┐
   HTTPS / TLS Client ──>│  NGINX Ingress Controller           │
                         │  (expensetracker.example.com)       │
                         └──────┬──────────────────────┬───────┘
                                │ /                    │ /api , /uploads
                                ▼                      ▼
                     ┌──────────────────┐   ┌──────────────────────────┐
                     │ Frontend Service │   │ Backend Service          │
                     │ client-service   │   │ server-service           │
                     │ replicas: 2..6   │   │ replicas: 2..10          │
                     │ Priority: std    │   │ Priority: critical       │
                     └──────────────────┘   │ Prometheus /metrics      │
                                            └────────────┬─────────────┘
                                                         │ NetworkPolicy: TCP 27017 ONLY
                                                         ▼
                                            ┌──────────────────────────┐
                                            │ MongoDB Service          │
                                            │ mongodb-service          │
                                            │ PVC: mongodb-pvc (5Gi)   │
                                            └──────────────────────────┘
```

---

## Manifest Inventory

- [kubernetes/namespace.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/namespace.yaml) — Namespace isolation & Pod Security Admission labels (`baseline` enforce / `restricted` warn)
- [kubernetes/priorityclass.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/priorityclass.yaml) — Scheduling priority (`expense-tracker-critical`, `expense-tracker-standard`)
- [kubernetes/rbac.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/rbac.yaml) — Non-token-mounting ServiceAccounts + least-privilege ConfigMap reader Role/RoleBinding
- [kubernetes/configmap.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/configmap.yaml) — Runtime environment variables & feature flags
- [kubernetes/secrets.example.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/secrets.example.yaml) — Secret template (copy to gitignored `kubernetes/secrets.yaml`)
- [kubernetes/storage/pv.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/storage/pv.yaml) & [pvc.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/storage/pvc.yaml) — Persistent storage for MongoDB, uploads, logs, and backups
- [kubernetes/mongodb/](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/mongodb/deployment.yaml), [kubernetes/backend/](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/backend/deployment.yaml), [kubernetes/frontend/](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/frontend/deployment.yaml), [kubernetes/nginx/](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/nginx/deployment.yaml)
- [kubernetes/ingress/ingress.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/ingress/ingress.yaml) — Host & path routing with TLS (`cert-manager`)
- [kubernetes/network-policy.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/network-policy.yaml) — Micro-segmented pod traffic control
- [kubernetes/pod-disruption-budget.yaml](file:///c:/Users/rs_ch/Downloads/Projects/cc/ExpenseTracker-main/kubernetes/pod-disruption-budget.yaml) — High-availability `minAvailable: 1` guarantees

---

## Deployment Steps

### 1. Validate Before Applying

```bash
kubectl apply --dry-run=server -k kubernetes/
kubectl diff -k kubernetes/
kubectl explain deployment.spec.strategy.rollingUpdate
```

### 2. Provision Secrets & Deploy Stack

```bash
kubectl apply -f kubernetes/namespace.yaml
cp kubernetes/secrets.example.yaml kubernetes/secrets.yaml
# Edit kubernetes/secrets.yaml with base64 / stringData production secrets
kubectl apply -f kubernetes/secrets.yaml

# Apply all cluster resources via Kustomize
kubectl apply -k kubernetes/
```

### 3. Verify Rollouts & Health

```bash
kubectl -n expense-tracker get all,pvc,ingress,networkpolicy,pdb,hpa
kubectl -n expense-tracker rollout status deployment/mongodb --timeout=120s
kubectl -n expense-tracker rollout status deployment/expense-server --timeout=120s
kubectl -n expense-tracker rollout status deployment/expense-client --timeout=120s
kubectl -n expense-tracker rollout status deployment/nginx-gateway --timeout=120s
```

### 4. Local Inspection & Port Forwarding

```bash
kubectl -n expense-tracker logs -l app=expense-server --tail=50
kubectl -n expense-tracker port-forward svc/nginx-gateway-service 8080:80
curl -fsS http://127.0.0.1:8080/healthz
curl -fsS http://127.0.0.1:8080/api/health
```

---

## Scaling, Rolling Updates & Rollbacks

```bash
# Manual scaling (when testing alongside HPA)
kubectl -n expense-tracker scale deployment/expense-server --replicas=4

# Trigger zero-downtime rolling update
kubectl -n expense-tracker set image deployment/expense-server server=ghcr.io/your-org/expense-tracker-server:v1.2.0
kubectl -n expense-tracker rollout status deployment/expense-server

# Rollback to previous revision if needed
kubectl -n expense-tracker rollout history deployment/expense-server
kubectl -n expense-tracker rollout undo deployment/expense-server
```

---

## Disaster Recovery & Backups

```bash
# Create an on-demand logical backup inside the MongoDB pod backup volume
kubectl -n expense-tracker exec deploy/mongodb -- \
  mongodump --archive=/backups/expense-tracker-$(date +%F).gz --gzip

# Restore from persisted archive
kubectl -n expense-tracker exec deploy/mongodb -- \
  mongorestore --archive=/backups/expense-tracker-2026-12-16.gz --gzip --drop
```

---

## Cloud Provider Compatibility Notes

- **Minikube**: Run `minikube addons enable ingress metrics-server` cleanly before applying.
- **Docker Desktop Kubernetes**: Default `hostpath` provisioner binds all `ReadWriteOnce` PVCs out-of-the-box.
- **Amazon EKS / Google GKE / Azure AKS**: Use managed `gp3` (EKS), `standard-rwo` (GKE), or `managed-csi` (AKS) StorageClasses for `mongodb-pvc`; for `replicas >= 2` across multiple AZ nodes, set `server-uploads-pvc` & `server-logs-pvc` to `ReadWriteMany` (EFS / Filestore / Azure Files) or offload uploads to object storage (S3/GCS).
