---
layout: cka
categories: [cka]
episode: 3
permalink: /cka/03-service-dns/
topics: "Kubernetes · Service · DNS · CoreDNS"
title: "Service IP로는 되는데 이름으로는 왜 안 될까?"
description: "같은 Pod에서 IP로는 200 OK, 이름으로는 bad address가 나왔다. CoreDNS에 찍힌 질의를 따라가 보니, 복구된 요청도 첫 조회는 NXDOMAIN이었다."
---

`http://api/health`가 실패하자 [2편](/cka/02-service-selector/)처럼 EndpointSlice부터 확인하려 했다. 그런데 이번에는 이미 Service의 IP로 `api-ok`를 받은 상태였다. 그 차이를 놓쳤다.

## 1. 문제 상황

클라이언트 Pod를 `d03-front`로 옮긴 뒤부터 기존 URL이 동작하지 않는다. `api` Service는 여전히 `d03-back`에 있다. **요청 URL만 바꿔서 이름으로 접속을 복구해야 한다.** Pod와 Service, DNS 설정은 그대로 두고 IP도 하드코딩할 수 없다.

아래 그림에서 **IP 요청**과 **이름 요청**을 번갈아 눌러 보자. **복구 후**를 선택하고 **다음 조회**를 누르면 두 번째 질의에서 결과가 바뀐다.

<iframe title="같은 client에서 IP, 짧은 이름, 복구한 주소로 보낸 요청의 경로와 DNS 응답 비교" src="/assets/cka/03-dns.html?lang=ko" style="display:block;width:100%;max-width:600px;height:550px;border:0;margin:1.25rem auto 0;border-radius:16px"></iframe>

[다이어그램만 크게 보기](/assets/cka/03-dns.html?lang=ko)

대화로 풀었던 상황을 별도 kind 클러스터(Kubernetes v1.34.0, BusyBox 1.36.1)에서 재현했다. 그림과 본문은 재현할 때의 값이다. 처음 문제에 나온 `10.96.12.40` 대신 여기서는 `10.96.112.70`이 할당됐다.

## 2. 분석 과정

### 성공한 IP가 누구의 IP인지 확인했다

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

같은 `client`에서 경로는 `/health`로 고정하고 호스트만 바꿨다. 첫 번째 주소는 Service의 ClusterIP다.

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

2편에서 성공한 건 **Pod IP** 직접 호출이었다. 그 테스트는 Service를 건너뛰었다. 이번에는 **Service IP**의 80번 포트로 보낸 요청이 Pod의 8080번 포트까지 가서 응답을 받았다. 이 결과만으로 selector의 정확한 값이나 모든 백엔드의 상태를 알 수는 없다. 그래도 이 요청에서 전달 경로가 동작했다는 증거는 충분하다.

### DNS가 전부 실패한다는 가설부터 검증했다

~~~bash
kubectl -n d03-front exec client -- nslookup kubernetes.default.svc.cluster.local.
~~~

~~~text
Server:  10.96.0.10
Address: 10.96.0.10:53

Name:    kubernetes.default.svc.cluster.local
Address: 10.96.0.1
~~~

처음 풀이에서는 이 이름 뒤에 `/health`를 붙이려고 했다. 출력을 다시 보니 서로 역할이 다른 IP가 세 개였다.

| 주소 | 역할 |
| --- | --- |
| `10.96.0.10:53` | 질의를 받은 DNS 서버 |
| `10.96.0.1` | 대조용으로 조회한 `default`의 `kubernetes` Service |
| `10.96.112.70` | 요청을 보낼 `d03-back`의 `api` Service |

`Address: 10.96.0.1`은 [대조 조회](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)가 성공한 증거다. 이 Pod에서 모든 클러스터 DNS 조회가 실패한다는 가설은 기각할 수 있다. 이제 `api`를 어떤 이름으로 조회했는지 확인할 차례다.

## 3. 원인

~~~bash
kubectl -n d03-front exec client -- cat /etc/resolv.conf
~~~

~~~text
search d03-front.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
~~~

처음에는 `d03-front.svc.cluster.local`을 첫 조회명으로 적었다. 이 값은 `search` 목록의 **첫 번째 접미사**다. 앞에 요청한 이름 `api`를 붙이면 첫 조회명 `api.d03-front.svc.cluster.local.`이 된다.

재현 환경에서는 실습 시작 전에 CoreDNS 질의 로그를 켜 두었다. 실패한 `wget` 요청의 IPv4 주소 질의(A)에서 이름과 응답 코드만 순서대로 추렸다.

~~~text
api.d03-front.svc.cluster.local.  NXDOMAIN
api.svc.cluster.local.            NXDOMAIN
api.cluster.local.                NXDOMAIN
api.                              NXDOMAIN
~~~

`NXDOMAIN`은 질의한 이름이 존재하지 않는다는 응답이다. DNS 서버가 응답하지 않아 시간이 초과된 경우와 구분할 수 있다. 네 줄 어디에도 `d03-back`이 없다. **짧은 이름 `api`를 사용하자 클라이언트가 속한 `d03-front`에서 Service를 찾았다.** 다른 네임스페이스를 차례로 탐색하지는 않는다.

## 4. 해결 방법

요청 주소를 `http://api/health`에서 **`http://api.d03-back/health`**로 바꿨다. [Service DNS 이름](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)에서 `api`는 Service 이름이고 `d03-back`은 그 Service가 있는 네임스페이스다. 이 클러스터에서는 `http://api.d03-back.svc.cluster.local/health`도 동작했다.

### 복구 후에도 첫 질의는 실패했다

~~~text
api.d03-back.d03-front.svc.cluster.local.  NXDOMAIN
api.d03-back.svc.cluster.local.            NOERROR
~~~

`api.d03-back`에는 점이 하나뿐이라 `ndots:5`인 이 환경에서는 검색 목록을 먼저 사용했다. 첫 번째 접미사를 붙인 이름은 없었지만 두 번째 접미사 `svc.cluster.local`을 붙이자 원하는 이름이 됐다. **로그 첫 줄만 보고 여전히 장애가 있다고 판단했으면 복구를 놓칠 뻔했다.**

### 같은 client에서 주소와 응답을 모두 확인했다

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

`nslookup`에는 마지막 점까지 써서 정확한 이름을 확인했다. [BusyBox wget](https://raw.githubusercontent.com/mirror/busybox/1_36_1/networking/wget.c)의 `-S`로 상태 코드를, `-O-`로 본문을 확인했다. `O`는 숫자 0과 헷갈리기 쉬운 영문 대문자다.

조회된 IP가 `api`의 ClusterIP와 일치했고 `200 OK`와 `api-ok`가 함께 돌아왔다. 변경 전후 두 Pod와 Service의 UID도 그대로였다. 원래의 `http://api/health`는 여전히 실패했다. **바뀐 건 클라이언트가 지정한 목적지 하나였다.**

### 직접 재현하기

[준비 스크립트](/assets/cka/03-setup.sh)를 `03-setup.sh`로 저장한 뒤 클러스터 DNS가 동작하는 일회용 연습 환경에서 실행한다. 두 네임스페이스와 두 Pod, Service를 만들고 준비 상태를 기다린다. 그런 다음 2절의 명령부터 실행한다. IP는 환경마다 다르다. 스크립트는 CoreDNS 설정을 바꾸지 않으므로 질의 로그 없이도 연결을 비교할 수 있다.

~~~bash
sh 03-setup.sh
~~~
