# Ansible Infrastructure Automation Guide (`ANSIBLE.md`)

Enterprise Infrastructure as Code (IaC) guide for provisioning, hardening, deploying, monitoring, backing up, and recovering the **Expense Tracker Web Application** on **Ubuntu 24.04 LTS** using **Ansible 2.18+**, **Docker Engine 28+**, and **Kubernetes v1.34+**.

---

## Architecture & Directory Layout

```text
ansible/
├── ansible.cfg                # Smart gathering, SSH pipelining, role/plugin paths
├── requirements.yml           # Ansible Galaxy collections (docker, kubernetes, posix, general)
├── .ansible-lint              # Production lint profile
├── .yamllint                  # Strict 2-space YAML formatting rules
├── inventory/
│   ├── production.ini         # Production load balancers, app, DB, K8s & monitoring nodes
│   ├── staging.ini            # Staging environment nodes
│   └── development.ini        # Local Ubuntu/Minikube workstation inventory
├── group_vars/
│   ├── all.yml                # Global ports, sysctl tuning, runtime versions, UFW rules
│   ├── production.yml         # Production domains, replica counts, TLS & backup schedule
│   ├── staging.yml            # Staging environment overrides
│   └── vault.example.yml      # Ansible Vault secret variable template
├── host_vars/                 # Host-specific overrides (prod-app-01, prod-db-01, dev-local-01)
├── roles/                     # 12 modular idempotent roles
├── playbooks/                 # 8 lifecycle & DR playbooks + legacy entrypoints
├── templates/                 # Application environment template (env.j2)
├── files/                     # Static configuration artifacts
├── handlers/                  # Shared global handlers
├── library/                   # Custom Python module: healthcheck_probe.py
└── filter_plugins/            # Custom Jinja2 filters: finance_filters.py
```

---

## Roles Overview

| Role | Responsibilities |
| :--- | :--- |
| `common` | Hostname, UTC timezone, APT package baseline, SSH hardening (`PermitRootLogin no`, `PasswordAuthentication no`), `/swapfile`, `sysctl` kernel tuning |
| `users` | `appops` group, least-privilege `deploy` user, SSH authorized keys, validated scoped `/etc/sudoers.d/` |
| `firewall` | UFW default `deny` incoming / `allow` outgoing, permits ports `22`, `80`, `443`, blocks public `5000` & `27017` |
| `docker` | Docker Engine, CLI, Buildx & Compose v2 plugin setup, JSON log rotation, `overlay2`, group permissions |
| `kubernetes` | Official `v1.34` APT repo, `kubectl`, `helm`, optional `minikube` (dev), `~/.kube` permissions |
| `mongodb` | MongoDB 8.0 install, wiredTiger sizing, `security.authorization: enabled`, single-node replica set `rs0`, idempotent DB user creation, `mongodump` backup helper |
| `backend` | Records `.previous_release`, syncs Git repo, renders `0600` `.env` (`no_log`), builds/runs Docker or applies K8s manifests, waits on `/api/health` |
| `frontend` | Deploys React + Vite NGINX container or K8s Frontend/Ingress resources and checks HTTP `200` |
| `nginx` | Hardened reverse proxy with gzip, security headers (`X-Frame-Options`, `nosniff`, `HSTS`), rate limiting, asset caching, SPA fallback |
| `ssl` | Installs `certbot` + `python3-certbot-nginx`, provisions Let's Encrypt certs, configures automated cron renewal + NGINX reload hook |
| `monitoring` | Deploys **Prometheus** (`9090`), **Grafana** (`3000`), **Node Exporter** (`9100`), **Alertmanager** (`9093`), and **Loki** (`3100`) |
| `backup` | Schedules daily cron backups (`/usr/local/bin/backup-platform.sh`) and installs restore automation (`/usr/local/bin/restore-platform.sh`) |

---

## Secrets Management (Ansible Vault)

Create an encrypted `group_vars/vault.yml` from `group_vars/vault.example.yml`:

```bash
cp ansible/group_vars/vault.example.yml ansible/group_vars/vault.yml
ansible-vault encrypt ansible/group_vars/vault.yml
```

Never commit unencrypted credentials to source control.

---

## Operational Playbooks

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml

# 1. Full site provisioning + deployment + monitoring
ansible-playbook -i inventory/production.ini playbooks/site.yml -e @group_vars/vault.yml --ask-vault-pass

# 2. Bootstrap host baseline only
ansible-playbook -i inventory/staging.ini playbooks/bootstrap.yml

# 3. Zero-downtime rolling application update (serial: 1 + pre-update backup)
ansible-playbook -i inventory/production.ini playbooks/update.yml -e @group_vars/vault.yml --ask-vault-pass

# 4. Rollback to previous release marker or explicit ref
ansible-playbook -i inventory/production.ini playbooks/rollback.yml -e "rollback_ref=v1.2.0"

# 5. Observability stack only
ansible-playbook -i inventory/production.ini playbooks/monitoring.yml -e @group_vars/vault.yml --ask-vault-pass

# 6. On-demand backup & verification
ansible-playbook -i inventory/production.ini playbooks/backup.yml -e @group_vars/vault.yml --ask-vault-pass

# 7. Disaster Recovery (provision base + restore latest MongoDB snapshot + redeploy)
ansible-playbook -i inventory/production.ini playbooks/disaster-recovery.yml -e @group_vars/vault.yml --ask-vault-pass
```

---

## Validation, Dry Run & Linting

Run syntax checks, YAML lint, Ansible lint, and check-mode dry runs prior to applying changes in production:

```bash
cd ansible
yamllint .
ansible-lint
ansible-playbook -i inventory/production.ini playbooks/site.yml --syntax-check
ansible-playbook -i inventory/staging.ini playbooks/deploy.yml --check --diff -e @group_vars/vault.example.yml
```
