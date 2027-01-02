---
layout: cka
lang: en
title: "Why Does the Service IP Work When Its Name Fails?"
description: "The same Pod got 200 OK by IP and a bad address error by name. I traced both paths in CoreDNS and found that even the successful request began with NXDOMAIN."
---

When `http://api/health` failed, I was ready to inspect the EndpointSlice again, just as I had in [Part 2](/en/cka/02-service-selector/). I had overlooked one clue. This time, the Service IP had already returned `api-ok`.

## 1. The problem

After the client Pod moved to `d03-front`, its usual URL stopped working. The `api` Service was still in `d03-back`. **I could change only the request URL.** The client had to reach the Service by name, with no changes to Pods, Services, or DNS settings and no hard-coded IP.

Switch between **By IP** and **By name** to see where each request went. Choose **After fix**, then **Next query** to see how the second response changes.

<iframe title="Compare the IP, short name and corrected URL from the same client, including each DNS response" src="/assets/cka/03-dns.html?lang=en" style="display:block;width:100%;max-width:600px;height:550px;border:0;margin:1.25rem auto 0;border-radius:16px"></iframe>

[Open the interactive diagram on its own](/assets/cka/03-dns.html?lang=en)

I recreated this exercise in an isolated kind cluster running Kubernetes v1.34.0 and BusyBox 1.36.1. The diagram and excerpts below use the addresses from that run. The Service got `10.96.112.70` in place of the original exercise’s `10.96.12.40`.

## 2. Tracing the failure

### Whose IP worked?

~~~bash
kubectl -n d03-back get svc api
kubectl -n d03-back get endpointslices -l kubernetes.io/service-name=api
~~~

~~~text
NAME   TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
api    ClusterIP   10.96.112.70   <none>        80/TCP    18s

NAME        ADDRESSTYPE   PORTS   ENDPOINTS    AGE
api-ns8g2   IPv4          8080    10.244.0.8   18s
~~~

From the same `client` Pod, I kept `/health` constant and changed only the host. The first address is the Service’s ClusterIP.

~~~bash
ip=$(kubectl -n d03-back get svc api -o jsonpath='{.spec.clusterIP}')
kubectl -n d03-front exec client -- wget -T 5 -t 1 -qO- "http://$ip/health"
kubectl -n d03-front exec client -- wget -T 5 -t 1 -qO- http://api/health
~~~

~~~text
api-ok
wget: bad address 'api'
command terminated with exit code 1
~~~

In Part 2, the successful request went straight to a **Pod IP**, bypassing the Service. Here the request to port 80 on the **Service IP** reached the backend on port 8080 and got a response. That tells me this path worked for this request. It says little about the exact selector or the health of every backend.

### Could the client resolve any cluster name?

~~~bash
kubectl -n d03-front exec client -- nslookup kubernetes.default.svc.cluster.local.
~~~

~~~text
Server:  10.96.0.10
Address: 10.96.0.10:53

Name:    kubernetes.default.svc.cluster.local
Address: 10.96.0.1
~~~

My first idea was to append `/health` to the name I had just looked up. Reading the output more carefully, I found three addresses with three different jobs.

| Address | Role |
| --- | --- |
| `10.96.0.10:53` | DNS server that received the query |
| `10.96.0.1` | `kubernetes` Service in `default`, used as a control |
| `10.96.112.70` | `api` Service in `d03-back`, the intended destination |

The answer `Address: 10.96.0.1` means [the control lookup](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/) worked. This rules out a complete failure of cluster DNS lookups from this Pod. I still needed to find out what the client had actually queried for `api`.

## 3. Root cause

~~~bash
kubectl -n d03-front exec client -- cat /etc/resolv.conf
~~~

~~~text
search d03-front.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
~~~

I initially wrote down `d03-front.svc.cluster.local` as the first query. That string is the first **suffix** in the search list. The resolver prepends `api` to form the first query, `api.d03-front.svc.cluster.local.`.

I enabled CoreDNS query logging in the disposable cluster before starting the exercise. Here are the names and response codes for the failed `wget` request’s IPv4 address queries (A records), in order.

~~~text
api.d03-front.svc.cluster.local.  NXDOMAIN
api.svc.cluster.local.            NXDOMAIN
api.cluster.local.                NXDOMAIN
api.                              NXDOMAIN
~~~

`NXDOMAIN` is a reply saying the queried name does not exist. A timeout would mean no reply arrived in time. None of the four names contains `d03-back`. **The short name `api` led the resolver to look in the client’s own namespace, `d03-front`.** It does not walk through the other namespaces.

## 4. The fix

I changed `http://api/health` to **`http://api.d03-back/health`**. In the [Service DNS name](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/), `api` identifies the Service and `d03-back` its namespace. I also tested `http://api.d03-back.svc.cluster.local/health` successfully in this cluster.

### Even the working URL started with a failed lookup

~~~text
api.d03-back.d03-front.svc.cluster.local.  NXDOMAIN
api.d03-back.svc.cluster.local.            NOERROR
~~~

With one dot in `api.d03-back` and `ndots:5` in this Pod, the resolver tried the search list first. The first suffix produced a name that did not exist. The second, `svc.cluster.local`, produced the intended name. **If I had stopped at the first log entry, I would have missed the recovery.**

### Checking the address and the response from the same client

~~~bash
kubectl -n d03-front exec client -- nslookup api.d03-back.svc.cluster.local.
kubectl -n d03-front exec client -- wget -S -O- http://api.d03-back/health
~~~

~~~text
Name:    api.d03-back.svc.cluster.local
Address: 10.96.112.70

Connecting to api.d03-back (10.96.112.70:80)
  HTTP/1.1 200 OK
api-ok
~~~

I used a trailing dot with `nslookup` to query the exact name. In [BusyBox wget](https://raw.githubusercontent.com/mirror/busybox/1_36_1/networking/wget.c), `-S` shows the response headers and `-O-` sends the body to standard output. That is an uppercase letter O, easy to mistake for a zero.

The answer matched the ClusterIP of `api`. I got both `200 OK` and `api-ok`. Both Pods and the Service kept their original UIDs. The old URL, `http://api/health`, still failed. **Only the destination in the client’s request had changed.**

### Reproducing the failure

Save the [setup script](/assets/cka/03-setup.sh) as `03-setup.sh` and run it in a fresh, disposable cluster with working DNS. It creates two namespaces, two Pods and one Service, then waits for the Pods to become ready. Start with the commands in Section 2. IPs will vary. The script leaves CoreDNS unchanged, and you can compare the requests without enabling query logs.

~~~bash
sh 03-setup.sh
~~~
