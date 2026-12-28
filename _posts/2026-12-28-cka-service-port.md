---
layout: cka
title: "Pod는 Ready인데 왜 연결이 거부될까?"
categories: [cka]
episode: 1
permalink: /cka/01-service-port/
topics: "Kubernetes · Service · EndpointSlice"
description: "두 Pod는 모두 Ready였다. 같은 Pod IP에서 8080번은 연결을 거부했고, 80번은 Nginx 첫 화면을 돌려줬다. 두 결과를 비교해 Service만 수정한 과정을 기록했다."
---

Nginx Pod 두 개가 모두 Ready인데 `http://web/`에 접속하면 `Connection refused`가 떴다. 처음엔 접근 권한을 의심했다. 같은 Pod IP에 포트만 바꿔 요청해 보니 원인이 보였다.

## 1. 문제 상황

CKA를 준비하며 로컬 kind 클러스터(Kubernetes v1.34.0)에 만든 장애다. `cka-d01` 네임스페이스에서 `client` Pod가 `web` Service를 통해 두 웹 Pod 중 하나에 접속하는 구성이다.

![client Pod가 web Service의 80번 포트로 요청한다. 두 웹 Pod는 Ready이며 Service에서 각 Pod로 전달되는 포트는 아직 확인 전이다.](/assets/cka/01-service.svg)

조건은 하나였다. **클라이언트와 웹 Pod를 그대로 두고 기존 Service만 수정한다.** 서비스 이름과 ClusterIP, 클라이언트가 사용하는 80번 포트도 유지해야 한다.

~~~bash
kubectl -n cka-d01 get pods -o wide
kubectl -n cka-d01 get svc web
~~~

출력에서 이번 진단에 필요한 열만 추렸다. 아래 IP는 이 실습에서 할당된 값이다.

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

## 2. 분석 과정

### 어디까지 성공했을까?

요청에 입력한 이름은 `web`인데 오류에는 `10.96.225.131`이 찍혔다. 위에서 확인한 Service의 ClusterIP와 같다. 적어도 이 요청에서는 이름을 올바른 주소로 해석했다.

처음에 떠올린 HTTP 403은 웹 서버가 요청을 받은 뒤에 돌려주는 응답이다. 이번에는 HTTP 요청을 보내기 전, TCP 연결을 맺는 단계에서 거부됐다. 이 한 줄만으로는 누가 연결을 거부했는지 알 수 없다. 우선 Service가 트래픽을 보낼 대상부터 확인했다.

### Service가 선택한 목적지는 어디일까?

~~~bash
kubectl -n cka-d01 get endpointslice \
  -l kubernetes.io/service-name=web
~~~

~~~text
NAME        ADDRESSTYPE   PORTS   ENDPOINTS
web-kxb66   IPv4          8080    10.244.0.5,10.244.0.7
~~~

[EndpointSlice](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/#does-the-service-have-any-endpointslices)에는 웹 Pod 두 개의 IP가 모두 있었다. 따라서 selector가 어떤 Pod도 선택하지 못했다는 가설은 지울 수 있었다.

눈에 띈 값은 `8080`이었다. Service의 입구는 80번이고, 백엔드로 요청을 보내는 곳은 8080번이다. 두 번호가 달라도 된다. **그렇다면 실제로 이 두 Pod가 8080번에서 요청을 받고 있을까?**

### 같은 Pod에 포트만 바꿔서 요청했다

요청을 보내는 `client`는 그대로 두고 Service를 거치지 않도록 목적지를 Pod IP로 바꿨다. 먼저 EndpointSlice에 적힌 8080번을 시험하고, 이어서 Nginx에서 흔히 사용하는 80번을 시험했다.

~~~bash
# 자신의 실습에서는 앞에서 조회한 웹 Pod IP를 사용한다.
ip=10.244.0.5
kubectl -n cka-d01 exec client -- wget -T 3 -qO- "http://$ip:8080/"
kubectl -n cka-d01 exec client -- wget -T 3 -qO- "http://$ip:80/"
~~~

다른 웹 Pod에서도 같은 순서로 확인했다.

| 목적지 | 8080번 | 80번 |
| --- | --- | --- |
| `10.244.0.5` | 연결 거부 | Nginx 첫 화면 |
| `10.244.0.7` | 연결 거부 | Nginx 첫 화면 |

두 Pod 모두 직접 접속해도 8080번에서 같은 증상이 났다. 반면 같은 IP의 80번은 응답했다. 이제 확인할 것은 Nginx가 읽는 설정이었다.

~~~bash
kubectl -n cka-d01 exec deploy/web -- nginx -T 2>&1 \
  | grep -E 'default.conf|listen '
~~~

~~~nginx
# configuration file /etc/nginx/conf.d/default.conf:
    listen       80;
    listen  [::]:80;
~~~

웹 Pod 한 개에서 읽은 설정도 두 Pod의 응답 결과와 일치했다. 이제 반대쪽 질문이 남았다. **Nginx가 80번에서 듣고 있는데, Kubernetes는 8080이라는 숫자를 어디서 가져왔을까?**

## 3. 원인

Service의 YAML에는 8080이라는 숫자가 없었다. `targetPort` 자리에 `http`라는 이름이 있었다.

~~~yaml
# Service web
spec:
  ports:
    - name: http
      port: 80
      targetPort: http
~~~

그 이름을 웹 Pod의 명세에서 찾아보니 8080이 나왔다.

~~~yaml
# Deployment web의 spec.template.spec 일부
containers:
  - name: nginx
    image: nginx:alpine
    ports:
      - name: http
        containerPort: 8080
~~~

`targetPort: http`에서 `http`는 Pod에 선언한 포트의 이름이다. 이 자리에 쓴 이름은 HTTP의 기본 포트인 80을 뜻하지 않는다. Kubernetes는 [이름이 지정된 포트](https://kubernetes.io/docs/concepts/services-networking/service/#port-definitions)를 참조해 EndpointSlice에 8080을 기록했다. Nginx는 자체 설정의 [listen 지시어](https://nginx.org/en/docs/http/ngx_http_core_module.html#listen)에 따라 80번에서 연결을 기다렸다.

여기서 헷갈렸던 부분이 `containerPort`였다. 이 선언으로 Kubernetes에 포트 정보를 알려 줄 수 있지만, 선언을 바꿔도 Nginx 설정 파일은 달라지지 않는다. 반대로 [포트를 선언하지 않아도](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/) 애플리케이션이 Pod IP에서 수신 중이라면 Service가 숫자로 지정한 포트로 연결할 수 있다.

그런데 왜 Pod는 Ready였을까? 이 실습의 웹 Pod에는 [readinessProbe](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#readiness-probe)가 없었다. `1/1` 표시만으로는 8080번에 HTTP 요청을 보내서 응답까지 확인했는지 알 수 없었다.

## 4. 해결 방법

수정 전과 후에 아래 명령을 실행해 서비스 주소와 Pod가 그대로인지 비교했다.

~~~bash
kubectl -n cka-d01 get svc web
kubectl -n cka-d01 get pods \
  -o 'custom-columns=NAME:.metadata.name,UID:.metadata.uid,RESTARTS:.status.containerStatuses[0].restartCount'
~~~

Service만 고칠 수 있으므로 `targetPort`에 Nginx가 실제로 수신하는 숫자 `80`을 지정했다. 이 Service에는 포트가 하나라서 첫 번째 항목만 수정했다.

~~~bash
kubectl -n cka-d01 patch service web --type=json \
  -p='[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
~~~

~~~text
수정 전   web:80  →  Pod IP:8080  →  연결 거부
수정 후   web:80  →  Pod IP:80    →  Nginx 응답
~~~

### 처음 실패한 요청으로 검증하기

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

EndpointSlice의 IP 두 개는 그대로였고 포트가 80으로 바뀌었다. 같은 클라이언트에서 처음 실패한 주소로 보낸 세 번의 요청이 모두 성공했다. 수정 전후를 비교하니 Service의 이름·ClusterIP·포트와 모든 Pod의 UID·재시작 횟수도 같았다.

실습 조건은 충족했지만 Deployment에는 여전히 `http: 8080`이라는 잘못된 선언이 남아 있다. 운영 환경이라면 다음 배포에서 포트 선언을 80으로 맞추고, 해당 포트로 HTTP 준비 상태를 검사하도록 구성하겠다. 그 뒤에야 Service에서 `http`라는 이름을 다시 안전하게 쓸 수 있다.

이번에 가장 유용했던 질문은 **“지금 Service가 보내는 그 포트에 직접 요청해 봤나?”**였다. 80번에서 Nginx가 뜨는 것만 확인했다면, 정작 Service가 사용하는 8080번에서 어떤 일이 일어나는지는 놓쳤을 것이다.

[실습용 YAML 보기](/assets/cka/01-service.yaml) · 새 연습용 클러스터에서 `cka-d01` 네임스페이스를 만들고 이 파일을 해당 네임스페이스에 적용하면 같은 장애를 재현할 수 있다.
