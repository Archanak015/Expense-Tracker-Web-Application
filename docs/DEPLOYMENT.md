# Deployment Guide

## 1. Docker & Docker Compose (Full Stack + Monitoring)

```bash
cp .env.example .env
# Edit .env with your JWT_SECRET (or use local MongoDB defaults)
docker compose up --build -d
```

Services started:
- **Frontend (NGINX + React SPA)**: `http://localhost:3000`
- **Backend API**: `http://localhost:5000` (`/api/health`, `/metrics`)
- **MongoDB 7.0**: `mongodb://localhost:27017/expense-tracker`
- **Prometheus**: `http://localhost:9090`
- **Grafana**: `http://localhost:3001` (default `admin` / `admin123`)

---

## 2. Kubernetes / Minikube Deployment

```bash
minikube start --cpus=2 --memory=4096
minikube addons enable ingress metrics-server

kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/configmap.yaml
cp kubernetes/secret.example.yaml kubernetes/secret.yaml
# Edit kubernetes/secret.yaml with real secrets before applying
kubectl apply -f kubernetes/secret.yaml
kubectl apply -f kubernetes/pvc.yaml
kubectl apply -f kubernetes/mongodb.yaml
kubectl apply -f kubernetes/server-deployment.yaml
kubectl apply -f kubernetes/client-deployment.yaml
kubectl apply -f kubernetes/ingress.yaml
kubectl apply -f kubernetes/hpa.yaml

kubectl -n expense-tracker get pods,svc,ingress,hpa
```

---

## 3. Ansible Automated Server Provisioning

```bash
cd ansible
# Update inventory.ini with target host IP and SSH key
ansible-playbook playbooks/install-docker.yml
ansible-playbook playbooks/deploy-app.yml --ask-vault-pass
```

---

## 4. Cloud Deployment (Vercel + Render + MongoDB Atlas)

### Database (MongoDB Atlas)
1. Create an M0/Shared or Dedicated cluster in MongoDB Atlas.
2. Create a database user and configure IP access / TLS connection string.

### Backend (Render)
1. Connect your GitHub repository to Render using the included `render.yaml` Blueprint.
2. Set `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` (your Vercel URL) in Render Environment Variables.
3. Health Check path is `/api/health`.

### Frontend (Vercel)
1. Import the GitHub repository into Vercel (uses root `vercel.json`).
2. Set `VITE_API_URL` to `https://<your-render-service>.onrender.com/api`.
3. Enable Automatic GitHub Deployments on `main`.
