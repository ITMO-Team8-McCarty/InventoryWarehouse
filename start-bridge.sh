#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

case "${1:-local}" in
  local) address=127.0.0.1 ;;
  vps)
    echo 'Режим VPS. Ограничь доступ к TCP 8081 в панели VPS доверенными IP.'
    address=0.0.0.0 ;;
  *) echo 'Запуск: bash start.sh [local|vps]' >&2; exit 1 ;;
esac

warehouse_kubectl() {
  minikube -p warehouse-bridge kubectl -- --context=warehouse-bridge -n default "$@"
}

minikube -p warehouse-bridge start --driver=docker --memory=3072 --cni=bridge --preload=false
if ! warehouse_kubectl wait --for=condition=Ready node --all --timeout=120s; then
  warehouse_kubectl get nodes -o wide
  warehouse_kubectl get pods -A
  warehouse_kubectl describe node warehouse-bridge
  exit 1
fi
(cd frontend && minikube -p warehouse-bridge image build -t warehouse-frontend:local .)
(cd backend && minikube -p warehouse-bridge image build -t warehouse-backend:local .)

warehouse_kubectl get nodes
# На первом запуске создаём общий для БД и Go пароль.
secret=$(warehouse_kubectl get secret warehouse-db --ignore-not-found -o name)
if [[ -z "$secret" ]]; then
  volume=$(warehouse_kubectl get pvc data-postgres-0 --ignore-not-found -o name)
  if [[ -n "$volume" ]]; then
    echo 'Том БД уже есть. Восстанови исходный Secret warehouse-db.' >&2
    exit 1
  fi
  password_file=$(mktemp)
  trap 'rm -f "$password_file"' EXIT
  od -An -N24 -tx1 /dev/urandom | tr -d ' \n' > "$password_file"
  warehouse_kubectl create secret generic warehouse-db --from-file=POSTGRES_PASSWORD="$password_file"
  rm -f "$password_file"
  trap - EXIT
fi

# Ждём PostgreSQL, чтобы Go мог сразу выполнить свои миграции.
warehouse_kubectl apply -f k8s/postgres.yaml
warehouse_kubectl rollout status statefulset/postgres --timeout=300s

# При повторном запуске обновляем Pod приложения с локальными образами.
existing=$(warehouse_kubectl get deployment warehouse --ignore-not-found -o name)
warehouse_kubectl apply -f k8s/app.yaml
if [[ -n "$existing" ]]; then
  warehouse_kubectl rollout restart deployment/warehouse
fi
warehouse_kubectl rollout status deployment/warehouse --timeout=300s
warehouse_kubectl get pods
warehouse_kubectl port-forward --address "$address" deployment/warehouse 8081:8080
