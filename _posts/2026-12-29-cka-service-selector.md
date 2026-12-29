---
layout: cka
title: "Pod IP로는 되는데 Service로는 왜 안 될까?"
categories: [cka]
episode: 2
permalink: /cka/02-service-selector/
topics: "Kubernetes · Service · Selector · EndpointSlice"
description: "v2 Pod 두 개는 직접 호출하면 응답했지만 api Service의 연결 대상은 비어 있었다. Pod 레이블과 Service의 selector를 대조하고, 롤백용 v1을 제외한 채 연결을 복구했다."
---

`http://api/health`는 연결을 거부했다. 같은 클라이언트에서 v2 Pod 두 개를 IP로 직접 호출하면 둘 다 응답했다. [1편](/cka/01-service-port/)을 떠올리며 이번에도 `targetPort`부터 의심했다.

## 1. 문제 상황

API를 v2로 전환한 직후부터 요청이 실패한다. **기존 Service만 수정해 두 v2 Pod로 요청을 보내야 한다.** 롤백용 v1 Pod는 살려 두되 트래픽을 보내면 안 된다.

![cka-d02 네임스페이스에서 client가 api Service의 80번 포트로 보낸 요청은 거부됐다. v2 두 개와 v1 한 개는 모두 Ready다. 점선은 Service가 어떤 Pod를 선택하는지 아직 모른다는 뜻이다.](/assets/cka/02-selector.svg)

대화로 풀었던 문제를 별도의 kind 클러스터(Kubernetes v1.34.0)에 재현했다. 아래는 그때의 실제 출력에서 필요한 부분을 추린 것이다. Pod 이름과 IP는 실습 환경마다 달라진다.

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://api/health
~~~

~~~text
wget: can't connect to remote host (10.96.67.198): Connection refused
~~~

오류에 `api`의 ClusterIP가 찍혔다. 이름을 IP로 바꾸는 단계는 통과했다. 주소를 `http://10.96.67.198/health`로 직접 지정해도 같은 오류가 났다.

## 2. 분석 과정

### 같은 클라이언트에서 Pod로 직접 보내기

먼저 v2 Pod의 IP를 찾았다. v1도 Ready라서 IP 옆에 버전을 함께 표시했다.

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

같은 `client`에서 같은 `/health`를 요청했다. 이번에는 Service를 거치지 않고 각 Pod의 8080번 포트로 보냈다.

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://10.244.0.7:8080/health
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://10.244.0.8:8080/health
~~~

~~~text
v2 api-v2-749c556547-4hzdg
v2 api-v2-749c556547-vlzk2
~~~

두 응답에 서로 다른 Pod 이름이 찍혔다. 이제 Service가 이 두 주소와 포트를 실제로 사용하고 있는지 확인할 차례다.

### 8080번으로 보내도록 설정했을까?

`targetPort`를 생략하면 [Service의 기본 동작](https://kubernetes.io/docs/concepts/services-networking/service/)에 따라 `port`와 같은 값이 쓰인다. 여기서는 80번이 될 테니 앱이 응답한 8080번과 다르다. 실제 설정을 조회했다.

~~~bash
kubectl -n cka-d02 get svc api \
  -o 'custom-columns=PORT:.spec.ports[0].port,TARGET:.spec.ports[0].targetPort'
~~~

~~~text
PORT   TARGET
80     8080
~~~

이미 8080번이었다. 그렇다면 **그 포트로 보낼 Pod가 하나라도 등록돼 있을까?**

### EndpointSlice에 어떤 IP가 있을까?

[EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)에는 Service에 연결된 백엔드 주소와 포트, 준비 상태 등이 기록된다. 요청이 지나가는 중간 서버는 아니다. 하나의 Service에 여러 개가 생길 수 있어서 Service 이름 레이블로 전부 조회했다.

~~~bash
kubectl -n cka-d02 get endpointslices -l kubernetes.io/service-name=api
~~~

~~~text
NAME        ADDRESSTYPE   PORTS     ENDPOINTS   AGE
api-t9pgs   IPv4          <unset>   <unset>     31s
~~~

모의 출력에서는 `<none>`, 이번 실습에서는 `<unset>`으로 보였다. 눈여겨볼 열은 `ENDPOINTS`다. 기대했던 두 IP가 모두 빠져 있다. `PORTS`도 비어 있지만 앞서 확인한 Service의 `targetPort`는 8080으로 설정돼 있다.

1편에서는 목적지 IP가 있었고 포트가 틀렸다. 이번에는 목적지 목록부터 비어 있다. 그래서 [Service 진단 문서](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)의 순서대로 Service가 Pod를 고르는 조건을 확인했다.

## 3. 원인

~~~bash
kubectl -n cka-d02 get svc api -o jsonpath='{.spec.selector}{"\n"}'
~~~

~~~json
{"app":"api","version":"2"}
~~~

Service가 찾는 값은 `2`였고, 두 Pod에 붙은 값은 `v2`였다. 차이는 글자 `v` 하나였다. [레이블 선택 조건](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/)은 모두 일치해야 하므로 `app=api`만 맞는 Pod는 선택되지 않았다.

그렇다면 `version` 조건을 지우면 어떨까? Service를 바꾸기 전에 `kubectl get pods -l`로 세 가지 조건을 시험했다.

~~~bash
kubectl -n cka-d02 get pods -l 'app=api,version=2' -o name
kubectl -n cka-d02 get pods -l 'app=api' -o name
kubectl -n cka-d02 get pods -l 'app=api,version=v2' -o name
~~~

| 선택 조건 | 일치한 Pod |
| --- | --- |
| `app=api,version=2` | 0개 |
| `app=api` | 3개 · v1 한 개와 v2 두 개 |
| `app=api,version=v2` | 2개 · v2 두 개만 |

`version`을 지워도 접속은 살아날 수 있다. 다만 롤백용 v1까지 요청을 받을 수 있다. **응답이 한 번 돌아왔다고 해서 버전 전환까지 성공한 건 아니다.**

## 4. 해결 방법

`app=api`는 유지하고 Service의 `spec.selector.version` 값만 `v2`로 바꿨다.

~~~bash
kubectl -n cka-d02 patch svc api --type=merge \
  -p '{"spec":{"selector":{"version":"v2"}}}'
~~~

### 두 주소와 포트를 함께 확인하기

~~~bash
kubectl -n cka-d02 get endpointslices -l kubernetes.io/service-name=api
~~~

~~~text
NAME        ADDRESSTYPE   PORTS   ENDPOINTS             AGE
api-t9pgs   IPv4          8080    10.244.0.7,10.244.0.8   33s
~~~

클라이언트가 접속하는 곳은 여전히 `api:80`이다. EndpointSlice의 `8080`은 **Pod가 요청을 받는 포트**다. 두 열을 합쳐 읽으면 `10.244.0.7:8080`과 `10.244.0.8:8080`이다. 직접 호출에 성공한 두 목적지와 일치하고 v1의 `10.244.0.5`는 없다.

### 처음 실패한 요청을 다시 보내기

~~~bash
kubectl -n cka-d02 exec client -- wget -T 3 -qO- http://api/health
~~~

~~~text
v2 api-v2-749c556547-4hzdg
~~~

다른 v2 Pod도 Service를 통해 응답하는지 확인하려고 새 요청을 20번 보내고 응답 본문별로 횟수를 셌다.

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

이번에는 우연히 열 번씩 응답했다. 균등하게 나뉘는 것은 보장되지 않는다. 두 v2 Pod가 모두 응답한 건 요청 결과로, v1이 대상에서 빠진 건 EndpointSlice의 전체 주소 목록으로 확인했다. 변경 전후 Pod의 UID와 재시작 횟수, Service의 ClusterIP도 그대로였다.

다음에 같은 오류를 만나면 EndpointSlice에서 두 가지를 차례로 볼 생각이다. **원하는 Pod IP가 있는가? 있다면 그 옆의 포트에서 앱이 실제로 응답하는가?**

### 직접 재현하기

[실습용 YAML](/assets/cka/02-selector.yaml)을 `02-selector.yaml`로 저장한 뒤 일회용 연습 클러스터에서 실행한다. 준비가 끝나면 1번의 요청부터 시작한다. 직접 호출할 때는 위 예시의 IP를 자기 환경의 Pod IP로 바꾼다.

~~~bash
kubectl create namespace cka-d02
kubectl -n cka-d02 apply -f 02-selector.yaml
kubectl -n cka-d02 rollout status deploy/api-v1
kubectl -n cka-d02 rollout status deploy/api-v2
kubectl -n cka-d02 wait --for=condition=Ready pod/client --timeout=120s
~~~
