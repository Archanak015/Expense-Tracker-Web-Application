# Kubernetes Manifests Directory

Production-ready Kubernetes v1.30+ manifests isolated in the `expense-tracker` namespace:

- **Foundation**: [`namespace.yaml`](namespace.yaml), [`configmap.yaml`](configmap.yaml), [`secrets.example.yaml`](secrets.example.yaml), [`rbac.yaml`](rbac.yaml), [`priorityclass.yaml`](priorityclass.yaml)
- **Storage**: [`storage/pv.yaml`](storage/pv.yaml), [`storage/pvc.yaml`](storage/pvc.yaml)
- **Workloads & Services**:
  - [`mongodb/`](mongodb/deployment.yaml) (`deployment.yaml`, `service.yaml`)
  - [`backend/`](backend/deployment.yaml) (`deployment.yaml`, `service.yaml`, `hpa.yaml`)
  - [`frontend/`](frontend/deployment.yaml) (`deployment.yaml`, `service.yaml`, `hpa.yaml`)
  - [`nginx/`](nginx/deployment.yaml) (`deployment.yaml`, `service.yaml`)
- **Edge, Resilience & Policy**: [`ingress/ingress.yaml`](ingress/ingress.yaml), [`network-policy.yaml`](network-policy.yaml), [`pod-disruption-budget.yaml`](pod-disruption-budget.yaml), [`kustomization.yaml`](kustomization.yaml)

See [`../KUBERNETES.md`](../KUBERNETES.md) for deployment, scaling, rollback, and cloud provider instructions (Minikube, Docker Desktop, EKS, GKE, AKS).
