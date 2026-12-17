# Enterprise CI/CD Pipeline Guide (`CI-CD.md`)

End-to-end Continuous Integration, DevSecOps Security Scanning, Container Automation, Kubernetes Deployment, Release Automation, and Jenkins Pipeline documentation for **FinPulse Expense Tracker**.

---

## Pipeline Workflow Diagram

```mermaid
flowchart LR
  PR["Push / Pull Request"] --> Lint["ESLint + Prettier + tsc"]
  Lint --> Tests["Jest (>=95%) + Vitest (>=95%)"]
  Lint --> Sec["CodeQL + Trivy + Gitleaks + npm audit"]
  Tests --> Build["Vite Production Build + Docker Buildx"]
  Build --> K8sVal["kubectl kustomize & --dry-run=client"]
  K8sVal --> E2E["Playwright Full-Stack E2E"]
  E2E --> Gate["CI Quality Gate"]
  Gate -->|Merge to main| Push["Push GHCR / Docker Hub (latest + SHA)"]
  Push --> Deploy["K8s Rolling Deploy + Render / Vercel"]
  Deploy -->|Health Check Fails| Rollback["kubectl rollout undo (Auto Rollback)"]
  Deploy -->|Pass| Notify["GitHub Checks + Slack + Discord + Email"]
```

---

## GitHub Actions Workflows

| Workflow | Trigger | Key Responsibilities |
| :--- | :--- | :--- |
| [ci.yml](.github/workflows/ci.yml) | Push & PR (`main`, `develop`) | Node 22 + npm cache, ESLint, Prettier (`format:check`), `tsc --noEmit`, Jest (`>=95%` stmts/lines/funcs), Vitest (`>=95%` stmts/lines), Vite build, Docker builds, `kubectl apply --dry-run=client`, Playwright E2E, Quality Gate |
| [cd.yml](.github/workflows/cd.yml) | Push (`main`), `workflow_dispatch` | Multi-stage GHCR & Docker Hub push (`latest`, commit SHA), Kubernetes diff & apply, rollout verification with automatic `kubectl rollout undo`, Render/Vercel hooks, smoke tests, Slack/Discord alerts |
| [docker.yml](.github/workflows/docker.yml) | Container/code path changes | Parallel Buildx matrix for `server`, `client`, and `nginx` with GHA layer caching and OCI metadata labels |
| [security.yml](.github/workflows/security.yml) | Push, PR, Weekly Cron | Production `npm audit`, license compliance CSVs, Trivy FS/secret/misconfig SARIF upload, SPDX SBOM export, Gitleaks secret scanning, PR Dependency Review |
| [codeql.yml](.github/workflows/codeql.yml) | Push, PR, Weekly Cron | GitHub CodeQL SAST semantic analysis (`javascript-typescript` & `actions`) |
| [release.yml](.github/workflows/release.yml) | Tag `v*.*.*`, manual dispatch | Release archive packaging (`.tar.gz` + `SHA256SUMS.txt`), automated GitHub Release + changelog, semver Docker tags |
| [dependency-update.yml](.github/workflows/dependency-update.yml) | Weekly Cron, manual dispatch | Weekly outdated package report paired with [.github/dependabot.yml](.github/dependabot.yml) |

---

## Quality Gates

Every Pull Request to `main` enforces:
1. **Zero ESLint errors** across `server/` and `client/`.
2. **Prettier style compliance** (`npm --prefix server run format:check`, `npm --prefix client run format:check`).
3. **Zero TypeScript compilation or Vite build errors** (`tsc --noEmit` & `vite build`).
4. **All automated tests passing with Coverage >= 95%**:
   - Backend Jest (`server/jest.config.js`): `lines >= 95`, `statements >= 95`, `functions >= 95`, `branches >= 80`.
   - Frontend Vitest (`client/vite.config.ts`): `lines >= 95`, `statements >= 95`, `functions >= 90`, `branches >= 80`.
5. **Docker Build & Kubernetes Validation**: All 3 multi-stage Dockerfiles build cleanly and `kubectl apply --dry-run=client -k kubernetes/` exits `0`.

---

## Required Repository Secrets

| Secret / Variable | Used By | Description |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | `cd.yml`, `docker.yml`, `release.yml`, `security.yml` | Built-in token for GHCR image publishing, SARIF upload & Releases |
| `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` | `cd.yml`, `docker.yml` | Optional secondary push to Docker Hub |
| `KUBE_CONFIG_DATA` | `cd.yml` | Base64-encoded kubeconfig for EKS / GKE / AKS / cluster deployment |
| `PRODUCTION_HEALTH_URL` | `cd.yml` | Base URL for live `/api/health` post-deploy smoke verification |
| `RENDER_DEPLOY_HOOK_URL` | `cd.yml` | Optional Render backend webhook |
| `VERCEL_DEPLOY_HOOK_URL` | `cd.yml` | Optional Vercel frontend webhook |
| `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` | `cd.yml`, `Jenkinsfile` | Deployment status alerts |

---

## Deployment & Rollback Process

### Automated Kubernetes Deployment (`cd.yml` & `Jenkinsfile`)
1. `kubectl apply -f kubernetes/priorityclass.yaml`
2. `kubectl diff -k kubernetes/` previews cluster delta
3. `kubectl apply -k kubernetes/` reconciles ConfigMaps, RBAC, Services, HPAs, Deployments & Ingress
4. `kubectl -n expense-tracker set image` updates container tags to immutable `${{ github.sha }}`
5. `kubectl -n expense-tracker rollout status` waits up to `180s` for healthy pods

### Automatic & Manual Rollback
- If either `expense-server` or `expense-client` fails readiness/rollout checks in `cd.yml` or `Jenkinsfile`, both pipelines automatically execute `kubectl -n expense-tracker rollout undo`.
- Manual Kubernetes rollback:
  ```bash
  kubectl -n expense-tracker rollout undo deployment/expense-server
  kubectl -n expense-tracker rollout undo deployment/expense-client
  ```
- Manual VM/Docker Compose rollback via Ansible: See [ANSIBLE.md](ANSIBLE.md).
