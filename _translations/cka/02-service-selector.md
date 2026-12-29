---
layout: cka
lang: en
title: "Why Can I Reach the Pods by IP but Not Through the Service?"
description: "Both v2 Pods responded to direct requests, but the Service had no endpoints. I compared its selector with the Pod labels and restored traffic to v2 while keeping v1 available for rollback."
---

When I tried to reach `http://api/health`, I got `Connection refused`. Yet both v2 Pods responded when I called them directly by IP from the same client. After [Part 1](/en/cka/01-service-port/), my first suspect was `targetPort` again.

## 1. The problem

Requests started failing as soon as the API switched to v2. **I had to get traffic to both v2 Pods by changing only the existing Service.** The v1 Pod had to stay up for a possible rollback without receiving any traffic.

![In the cka-d02 namespace, the client’s connection to port 80 on the api Service was refused. Both v2 Pods and the v1 Pod are Ready. The dashed lines indicate that I haven’t checked which Pods the Service selects yet.](/assets/cka/02-selector.svg)

I first talked through this scenario as a practice question, then reproduced it on a separate kind cluster running Kubernetes v1.34.0. The excerpts below come from that run. Pod names and IP addresses will vary.

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://api/health
~~~

~~~text
wget: can't connect to remote host (10.96.67.198): Connection refused
~~~

The error showed the ClusterIP of `api`, so name resolution had worked. Using the IP directly in `http://10.96.67.198/health` gave me the same error.

## 2. Tracking down the failure

### Calling the Pods directly from the same client

First I looked up the IPs of the v2 Pods. The v1 Pod was also Ready, so I included the version next to each IP.

~~~bash
kubectl -n cka-d02 get pods -o wide -L app,version
~~~

~~~text
NAME                      READY   IP           APP      VERSION
api-v1-667b8948b9-9r8gn   1/1     10.244.0.5   api      v1
api-v2-749c556547-4hzdg   1/1     10.244.0.7   api      v2
api-v2-749c556547-vlzk2   1/1     10.244.0.8   api      v2
client                    1/1     10.244.0.6   client
~~~

I requested the same `/health` path from the same `client` Pod. This time I bypassed the Service and sent the requests directly to port 8080 on each v2 Pod.

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://10.244.0.7:8080/health
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://10.244.0.8:8080/health
~~~

~~~text
v2 api-v2-749c556547-4hzdg
v2 api-v2-749c556547-vlzk2
~~~

The two responses showed different Pod names. Next I needed to check whether the Service actually used those two addresses and that port.

### Was the Service configured to forward to port 8080?

If you omit `targetPort`, the [Service](https://kubernetes.io/docs/concepts/services-networking/service/) uses the value of `port` by default. Here that would mean port 80, while the app had answered on 8080. I checked the live configuration.

~~~bash
kubectl -n cka-d02 get svc api \
  -o 'custom-columns=PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort'
~~~

~~~text
PORT   TARGET
80     8080
~~~

It was already set to 8080. **Did the Service have any Pods to send traffic to on that port?**

### Which IPs were in the EndpointSlice?

An [EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) records backend addresses, ports, and readiness information for a Service. Traffic never flows through the EndpointSlice itself. A Service can have several slices, so I used the Service name label to list them all.

~~~bash
kubectl -n cka-d02 get endpointslices -l kubernetes.io/service-name=api
~~~

~~~text
NAME        ADDRESSTYPE   PORTS     ENDPOINTS   AGE
api-t9pgs   IPv4          <unset>   <unset>     31s
~~~

The sample output in the original exercise showed `<none>`. In my cluster I saw `<unset>`. The column that mattered was `ENDPOINTS`. Both IPs I expected were missing. The `PORTS` column was empty too, even though I’d just confirmed that the Service had `targetPort` set to 8080.

In Part 1, I had the right IPs and the wrong port. This time the entire list of destinations was empty. Following the [Kubernetes Service troubleshooting guide](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/), I checked how the Service selected its Pods.

## 3. The cause

~~~bash
kubectl -n cka-d02 get svc api -o jsonpath='{.spec.selector}{"\n"}'
~~~

~~~json
{"app":"api","version":"2"}
~~~

The Service was looking for `2`. Both Pods carried the label value `v2`. A single letter, `v`, made the difference. A Pod has to meet every [label selector requirement](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/), so the Service skipped both Pods even though they matched `app=api`.

What if I dropped the `version` requirement? Before changing the Service, I tried three selectors with `kubectl get pods -l`.

~~~bash
kubectl -n cka-d02 get pods -l 'app=api,version=2' -o name
kubectl -n cka-d02 get pods -l 'app=api' -o name
kubectl -n cka-d02 get pods -l 'app=api,version=v2' -o name
~~~

| Selector | Matching Pods |
| --- | --- |
| `app=api,version=2` | None |
| `app=api` | Three (one v1 and both v2 Pods) |
| `app=api,version=v2` | Two (only the v2 Pods) |

Dropping `version` could restore connectivity, but it would also let traffic reach the v1 Pod I’d kept for rollback. **One successful response wouldn’t tell me whether the switch to v2 had worked.**

## 4. The fix

I kept `app=api` and changed only `spec.selector.version` on the Service to `v2`.

~~~bash
kubectl -n cka-d02 patch svc api --type=merge \
  -p '{"spec":{"selector":{"version":"v2"}}}'
~~~

### Checking both addresses and the port

~~~bash
kubectl -n cka-d02 get endpointslices -l kubernetes.io/service-name=api
~~~

~~~text
NAME        ADDRESSTYPE   PORTS   ENDPOINTS             AGE
api-t9pgs   IPv4          8080    10.244.0.7,10.244.0.8   33s
~~~

The client still connects to `api:80`. The `8080` in the EndpointSlice is **the port where the Pods receive requests**. Reading the two columns together gave me `10.244.0.7:8080` and `10.244.0.8:8080`. Those were the two destinations I’d reached directly. The v1 address, `10.244.0.5`, was absent.

### Retrying the original request

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://api/health
~~~

~~~text
v2 api-v2-749c556547-4hzdg
~~~

To check whether the other v2 Pod could also respond through the Service, I sent 20 fresh requests and counted how often each response body appeared.

~~~bash
kubectl -n cka-d02 exec client -- sh -ec '
  for i in $(seq 1 20); do
    wget -T 3 -qO- http://api/health
  done
' | sort | uniq -c
~~~

~~~text
10 v2 api-v2-749c556547-4hzdg
10 v2 api-v2-749c556547-vlzk2
~~~

Each Pod happened to answer ten times. An even split isn’t guaranteed. The responses confirmed that both v2 Pods handled traffic. The complete list of addresses in the EndpointSlice confirmed that v1 was excluded. The Pod UIDs and restart counts stayed the same, as did the Service’s ClusterIP.

Next time I see this error, I’ll check the EndpointSlice with two questions in mind. **Are the Pod IPs I expect listed there? If so, does the app actually respond on the port listed alongside them?**

### Reproducing the failure

Save the [lab YAML](/assets/cka/02-selector.yaml) as `02-selector.yaml` and run the commands below in a disposable practice cluster. Once everything is ready, start with the request in section 1. For direct requests, substitute your own Pod IPs for the ones in my example.

~~~bash
kubectl create namespace cka-d02
kubectl -n cka-d02 apply -f 02-selector.yaml
kubectl -n cka-d02 rollout status deploy/api-v1
kubectl -n cka-d02 rollout status deploy/api-v2
kubectl -n cka-d02 wait --for=condition=Ready pod/client --timeout=120s
~~~
