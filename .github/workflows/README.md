# GitHub Actions Workflows Reference

| Workflow | File | Triggers | Purpose |
| :--- | :--- | :--- | :--- |
| **Continuous Integration** | `ci.yml` | Push & PR (`main`, `develop`) | ESLint, Prettier check, TypeScript typecheck, Jest & Vitest (`>=95%` coverage), Docker build, `kubectl dry-run`, Playwright E2E |
| **Continuous Deployment** | `cd.yml` | Push (`main`), manual dispatch | Build & push GHCR / Docker Hub images, Kubernetes diff/apply/rollout verification + auto-rollback, smoke tests, Slack/Discord alerts |
| **Docker Buildx Matrix** | `docker.yml` | Path changes (`docker/**`, `server/**`, `client/**`, `nginx/**`) | Multi-stage OCI builds (`backend`, `frontend`, `nginx`) with `type=gha` layer caching |
| **DevSecOps Security** | `security.yml` | Push, PR, weekly cron | `npm audit`, license compliance CSV, Trivy FS/secret/misconfig SARIF upload, SPDX SBOM, Gitleaks, PR Dependency Review |
| **CodeQL SAST** | `codeql.yml` | Push, PR, weekly cron | Static semantic code security scanning (`javascript-typescript` & `actions`) |
| **Release Automation** | `release.yml` | Tags `v*.*.*`, manual dispatch | Build release `.tar.gz` bundles + `SHA256SUMS.txt`, generate changelog, publish GitHub Release & semver Docker tags |
| **Dependency Hygiene** | `dependency-update.yml` | Weekly cron, manual dispatch | Weekly outdated package report complementing `.github/dependabot.yml` |
