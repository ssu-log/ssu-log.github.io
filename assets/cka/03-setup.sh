#!/usr/bin/env sh
# Use a fresh, disposable Kubernetes lab only. Requires cluster DNS.
(
  set -eu
  kubectl create namespace d03-front
  kubectl create namespace d03-back
  kubectl -n d03-front run client --image=busybox:1.36.1 --restart=Never --command -- sleep 7200
  kubectl -n d03-back run api --image=busybox:1.36.1 --restart=Never --command -- sh -ec '
    mkdir -p /www
    echo api-ok > /www/health
    exec httpd -f -p 8080 -h /www'
  kubectl -n d03-back expose pod api --port=80 --target-port=8080
  kubectl -n d03-back wait --for=condition=Ready pod/api --timeout=120s
  kubectl -n d03-front wait --for=condition=Ready pod/client --timeout=120s
)
