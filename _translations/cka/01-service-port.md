---
layout: cka
lang: en
title: "Both Pods Are Ready. Why Is the Connection Refused?"
description: "On the same Pod IP, port 8080 refused the connection while port 80 returned the Nginx welcome page. That difference showed me how to fix the problem by changing only the Service."
---

Both Nginx Pods were Ready, but a request to `http://web/` failed with `Connection refused`. I suspected a permissions issue until I tried the same Pod IP on two different ports.

## 1. The problem

I set up this failure on a local kind cluster running Kubernetes v1.34.0 while studying for the CKA exam. In the `cka-d01` namespace, a Pod called `client` uses the `web` Service to reach one of two web Pods.

![The client Pod sends a request to port 80 on the web Service. Both web Pods are Ready. I have yet to check which port the Service forwards requests to.](/assets/cka/01-service.svg)

The lab had one constraint. **I could change only the existing Service. The client and web Pods had to stay as they were.** The Service had to keep its name and ClusterIP, and clients still had to connect on port 80.

~~~bash
kubectl -n cka-d01 get pods -o wide
kubectl -n cka-d01 get svc web
~~~

I kept just the columns I needed for troubleshooting. These are the IP addresses my cluster assigned during the lab.

~~~text
NAME                   READY   STATUS    IP
client                 1/1     Running   10.244.0.6
web-5776bbdf9d-7qff7   1/1     Running   10.244.0.7
web-5776bbdf9d-zjf64   1/1     Running   10.244.0.5

NAME   TYPE        CLUSTER-IP      PORT(S)
web    ClusterIP   10.96.225.131   80/TCP
~~~

~~~bash
kubectl -n cka-d01 exec client -- wget -T 3 -qO- http://web/
~~~

~~~text
wget: can't connect to remote host (10.96.225.131): Connection refused
~~~

## 2. Tracking down the failure

### How far did the request get?

I’d entered `web`, but the error showed `10.96.225.131`. That was the ClusterIP I’d just looked up. At least for this request, the name had resolved to the right address.

I’d initially suspected an HTTP 403. A web server can only return that response once it has received a request. Here, the TCP connection failed before the client could send an HTTP request. The error alone couldn’t tell me which component had refused the connection, so I checked where the Service was sending traffic.

### Which backends did the Service select?

~~~bash
kubectl -n cka-d01 get endpointslice \
  -l kubernetes.io/service-name=web
~~~

~~~text
NAME        ADDRESSTYPE   PORTS   ENDPOINTS
web-kxb66   IPv4          8080    10.244.0.5,10.244.0.7
~~~

The [EndpointSlice](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices) listed the IPs of both web Pods. That ruled out a selector that matched no Pods.

What caught my eye was `8080`. Clients connected to the Service on port 80, and the Service forwarded requests to port 8080. Those ports can differ. **Were the two Pods actually listening on port 8080?**

### Same Pod, different ports

I kept using the same `client` Pod and bypassed the Service by sending requests directly to a Pod IP. I tried port 8080 from the EndpointSlice first, then port 80, a common choice for Nginx.

~~~bash
# Use the IP of a web Pod from your own cluster.
ip=10.244.0.5
kubectl -n cka-d01 exec client -- wget -T 3 -qO- "http://$ip:8080/"
kubectl -n cka-d01 exec client -- wget -T 3 -qO- "http://$ip:80/"
~~~

I repeated the test on the other web Pod.

| Destination | Port 8080 | Port 80 |
| --- | --- | --- |
| `10.244.0.5` | Connection refused | Nginx welcome page |
| `10.244.0.7` | Connection refused | Nginx welcome page |

Both Pods refused direct connections on port 8080. On those same IPs, both responded on port 80. Next I checked the configuration Nginx was using.

~~~bash
kubectl -n cka-d01 exec deploy/web -- nginx -T 2>&1 \
  | grep -E 'default.conf|listen '
~~~

~~~nginx
# configuration file /etc/nginx/conf.d/default.conf:
    listen       80;
    listen  [::]:80;
~~~

The configuration I read from one web Pod matched the behavior I’d seen on both. That left one question. **If Nginx was listening on port 80, where did Kubernetes get 8080?**

## 3. The cause

I couldn’t find 8080 anywhere in the Service YAML. The value of `targetPort` was a name, `http`.

~~~yaml
# Service web
spec:
  ports:
    - name: http
      port: 80
      targetPort: http
~~~

I looked up that name in the web Pod spec and found 8080.

~~~yaml
# Excerpt from spec.template.spec in the web Deployment
containers:
  - name: nginx
    image: nginx:alpine
    ports:
      - name: http
        containerPort: 8080
~~~

In `targetPort: http`, `http` refers to a port name declared on the Pod. The name has no built-in association with HTTP’s default port of 80. Kubernetes looked up the [named port](https://kubernetes.io/docs/concepts/services-networking/service/#port-definitions) and recorded 8080 in the EndpointSlice. Nginx followed the [listen directive](https://nginx.org/en/docs/http/ngx_http_core_module.html#listen) in its own configuration and waited for connections on port 80.

The part that tripped me up was `containerPort`. It tells Kubernetes about a port, but changing that declaration leaves the Nginx configuration untouched. A Service can even target a port by number [without a port declaration](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/) as long as the application is listening on that port at the Pod IP.

So why were the Pods Ready? The web Pods in this lab had no [readinessProbe](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#readiness-probe). Seeing `1/1` alone told me nothing about whether anyone had sent an HTTP request to port 8080 and received a response.

## 4. The fix

I ran these commands before and after the change to check that the Service address and the Pods stayed the same.

~~~bash
kubectl -n cka-d01 get svc web
kubectl -n cka-d01 get pods \
  -o 'custom-columns=NAME:.metadata.name,UID:.metadata.uid,RESTARTS:.status.containerStatuses[0].restartCount'
~~~

Since I could only change the Service, I set `targetPort` to the number `80`, the port Nginx actually listened on. The Service had a single port, so I only needed to patch the first entry.

~~~bash
kubectl -n cka-d01 patch service web --type=json \
  -p='[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
~~~

~~~text
Before   web:80  →  Pod IP:8080  →  Connection refused
After    web:80  →  Pod IP:80    →  Nginx response
~~~

### Retrying the original request

~~~bash
kubectl -n cka-d01 get endpointslice \
  -l kubernetes.io/service-name=web

for i in 1 2 3; do
  kubectl -n cka-d01 exec client -- wget -T 3 -qO- http://web/ \
    | grep -m1 '<title>'
done
~~~

~~~text
NAME        ADDRESSTYPE   PORTS   ENDPOINTS
web-kxb66   IPv4          80      10.244.0.7,10.244.0.5

<title>Welcome to nginx!</title>
<title>Welcome to nginx!</title>
<title>Welcome to nginx!</title>
~~~

The EndpointSlice still listed the same two IPs, and the port had changed to 80. From the same client, I sent three requests to the address that had failed. All three succeeded. The Service name, ClusterIP, and port were unchanged, as were the UID and restart count of every Pod.

That met the lab requirements, but the Deployment still had an incorrect port declaration, `http: 8080`. In production, I’d correct the declaration to port 80 in the next rollout and add an HTTP readiness probe on that port. Then I could safely use the name `http` in the Service again.

The most useful question I asked myself was **“Have I tried connecting directly to the exact port the Service uses?”** If I’d stopped after seeing Nginx respond on port 80, I would have missed what was happening on port 8080.

[View the lab YAML](/assets/cka/01-service.yaml). To reproduce the failure, create the `cka-d01` namespace in a fresh practice cluster and apply the file in that namespace.
