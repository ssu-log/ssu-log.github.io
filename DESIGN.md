---
published: false
---

# sunnie side up 디자인 시스템

[토스테크](https://toss.tech/)의 홈과 카테고리, 글 상세 화면을 기준으로 구성했다. 블로그 이름은 sunnie side up이다. 홈은 최신순, CKA 목차는 회차순이다. 두 페이지의 제목과 요약은 같은 Markdown에서 가져온다.

[화면별 표지 기준](#표지와-썸네일) · [3D 그림 예시](#cka-환경-다이어그램) · [새 회차 만들기](#새-회차-만들기) · [변경 확인](#변경-확인) · [UI 시나리오](UI_SCENARIOS.md)

## 글자와 간격

[design.css](design.css)가 공통 색, 글꼴, 간격, 목록과 메뉴를 관리한다. [공통 스타일](_includes/site-style.html)에서 [Pretendard 1.3.9](https://github.com/orioncactus/pretendard) Regular, Medium, SemiBold, Bold를 불러온다. 공식 배포본의 [WOFF2 서브셋](assets/fonts/font.css)과 [라이선스](assets/fonts/OFL.txt)를 함께 둔다. 서브셋에 없는 글자는 기기의 시스템 글꼴로 표시한다.

| 역할 | CSS 변수 | 루트 글꼴 16px 기준 |
| --- | --- | --- |
| 블로그 이름 | `--brand-size` | 21px, 370px 이하 18px |
| 헤더 메뉴 | `--list-nav` | 15px, 링크 높이 최소 40px |
| 전체 아티클 제목 | `--list-heading` | 32px, 1024px 이하 24px |
| 목록의 글 제목 | `--list-title` | 20px, 모바일 19px |
| 요약 | `--list-copy` | 17px, 모바일 15px, 줄 높이 1.6 |
| 분류와 글쓴이 | `--list-meta` | 13px |
| 목록에서 글 사이 간격 | `--list-space` | 64px, 모바일 42px |
| 홈 너비 | `--column`, `--gutter` | 최대 1024px, 기본 좌우 여백 60px, 태블릿 40px, 모바일 24px |

배경은 흰색, 제목은 #191f28, 본문은 #333d4b, 요약은 #6b7684다. 검색창 테두리에 #3182f6을 쓰고 흰 글자를 올리는 버튼에는 대비를 높인 #2470e6을 쓴다. 실습 그림의 상태 색상은 기술 설명에 맞춰 유지한다.

## 공통 헤더와 블로그 이름

홈, CKA 목차와 본문, 소개는 [공통 헤더](_includes/site-header.html)를 쓴다. 이 헤더와 초안함은 [_includes/wordmark.html](_includes/wordmark.html)을 한 번씩 불러온다. 이름을 누르면 한국어는 `/`, 영어는 `/en/`으로 이동한다. 두 언어 모두 초안함 주소는 `/drafts.html`이다.

헤더는 높이 60px로 상단에 고정한다. 768px 이하에서는 검색과 메뉴 버튼을 남기고 언어 전환과 GitHub 링크를 메뉴로 옮긴다. 메뉴를 열면 첫 링크로, Esc로 닫으면 메뉴 버튼으로 초점이 이동한다.

## 목록과 읽기 화면

- [추천 글](_includes/featured.html)은 최신 글 세 편을 화살표 버튼, 키보드 방향키, 스와이프로 넘긴다. 데스크톱은 왼쪽 제목 36px, 오른쪽 표지 520×280px이다. 1024px 이하에서는 제목 24px, 표지 너비 332px를 쓴다. 모바일은 16:9 표지 아래에 20px 제목을 놓는다. 사용자가 모션 줄이기를 켜면 전환 효과를 생략한다.
- 홈에는 652px 목록과 300px [실습 순서·자료](_includes/reading-order.html)를 72px 간격으로 둔다. 1024px 이하에서는 한 열로 전환한다. CKA 목차는 54px 간격으로 목록 옆에 [주제 필터](assets/cka/topics.js)를 두고 한 열에서는 목록 아래에 둔다.
- CKA 제목이나 요약을 누르면 고유 주소로 이동한다. **펼쳐 읽기**를 누르면 목록에 본문이 열리고 **본문 접기**는 원래 버튼에 초점을 돌려준다. 독립된 레이아웃이 없는 일반 프로젝트는 제목을 눌러도 펼쳐진다.
- 돋보기 또는 `/` 키로 [전체 화면 검색](assets/search.js)을 연다. 제목, 요약, 본문과 기술명을 찾을 수 있다. 태그를 누르면 `#CoreDNS`처럼 태그가 정확히 일치하는 글을 찾는다. 정렬을 바꿔도 검색어와 펼친 글은 유지된다.
- [본문 스타일](assets/cka/series.css)은 펼친 글과 고유 주소가 공유한다. 고유 주소는 최대 너비 700px, 표지 비율 7:4, 제목 48px, 본문 17px, 줄 높이 1.6이다. 휴대폰은 좌우 여백 16px, 제목 32px를 사용한다. 350px 이하에서는 제목을 28px로 줄인다. 표 첫 열의 IP와 레이블 조건은 한 줄로 유지하고, 넓은 표와 코드 블록 안에서 가로로 스크롤한다.
- [목차 스크립트](assets/cka/contents.js)는 고유 주소에서 ID가 있는 두 번째 수준 제목을 읽는다. 1160px 이상에서는 본문 오른쪽에 현재 절을 표시하고 작은 화면에서는 글쓴이와 날짜 아래에 목차를 접어 둔다.

## 표지와 썸네일

홈 추천 영역에서는 글의 주제를 큰 파란 일러스트로 보여 준다. 바로 아래 글 목록에서는 요청이 어디서 실패했는지 3D 도식으로 보여 준다. 같은 글이 두 곳에 나와도 각각 다른 정보를 얻을 수 있다.

| 위치 | 그림과 구성 요소 | 표시 기준 |
| --- | --- | --- |
| 홈 추천 | [추천 글](_includes/featured.html)의 `.cover-feature`와 [파란 일러스트](assets/covers/network.avif) | 데스크톱 520×280px, 모서리 16px. 태블릿과 모바일은 16:9 |
| 홈 목록과 CKA 목차 | [글 표지](_includes/cover.html)와 [목차](_includes/cka-episodes.html)가 같은 회차의 SVG를 사용 | 데스크톱 228×128px. 모바일은 제목 위에 가로폭을 채운 16:9 |
| 검색 결과 | [검색 스크립트](assets/search.js)가 목록의 표지를 복사 | 너비 164px. 화면 폭 640px 이하에서는 행 너비의 28% |
| 글 상세 | [본문 레이아웃](_layouts/cka.html)이 같은 SVG를 제목 위에 표시 | 최대 700×400px, 7:4. 첫 화면에 있어 즉시 로드 |
| 실습 다이어그램 | [홈 하단 갤러리](_includes/lab-gallery.html)와 확대 창이 회차순으로 같은 SVG를 사용 | 원본 비율 5:3. 화살표 키와 스와이프로 이동하고 Esc로 닫기 |

[design.css](design.css)의 `--thumb-width`와 `--thumb-height`는 두 목록의 썸네일 크기를 함께 바꾼다. 기본 비율은 `--cover-ratio`(16:9), 그림 모서리는 `--cover-radius`(12px), 옆 자료 상자와 갤러리 카드 모서리는 `--panel-radius`(24px)로 관리한다. 추천 그림과 글 상세의 별도 비율은 위 표를 따른다.

- 추천 일러스트는 `.cover-feature.cover-회차`의 배경 위치로 고른다. 3편은 지구본, 2편은 분기 장치, 1편과 별도 지정이 없는 글은 터미널을 사용한다. 새 회차를 추가할 때 아래 3D 도식과 별개로 추천 그림이 주제에 맞는지 확인한다.
- 마우스를 올리면 추천 일러스트는 1.045배, 홈 목록과 검색의 3D 도식은 1.018배로 확대된다. 모션 줄이기 설정에서는 이 효과를 생략한다. 목록을 누르면 글이 열리고, 그림만 확대하려면 [실습 다이어그램](https://ssu-log.github.io/#diagrams)에서 선택한다.

## CKA 환경 다이어그램

**한 회차에 3D 썸네일 한 장을 만들고 한국어와 영어에서 함께 쓴다.** 본문 실습은 관찰 순서가 중요하다. 썸네일에는 장애를 요약하고, 본문 첫 그림에는 당시 확인하지 않은 값에 물음표를 남긴다. 예를 들어 1편 썸네일에는 `:8080`을 표시하고, [본문 첫 그림](assets/cka/01-service.svg)에는 확인 전인 포트를 숨긴다.

| [1편 · 포트 불일치](assets/cka/preview-01-service-port.svg) | [2편 · 선택 조건 불일치](assets/cka/preview-02-service-selector.svg) | [3편 · DNS 조회 실패](assets/cka/preview-03-service-dns.svg) |
| --- | --- | --- |
| ![Service가 8080으로 보내지만 두 Pod는 80에서 수신한다](https://ssu-log.github.io/assets/cka/preview-01-service-port.svg) | ![선택 조건 version=2가 v2 및 v1 레이블과 일치하지 않는다](https://ssu-log.github.io/assets/cka/preview-02-service-selector.svg) | ![IP 요청은 200 OK이고 짧은 이름 조회는 NXDOMAIN이다](https://ssu-log.github.io/assets/cka/preview-03-service-dns.svg) |
| 포트와 거부된 경로를 비교한다. | Pod 수와 버전별 분포를 유지한다. | 두 네임스페이스와 요청 경로를 분리한다. |

### 공통 요소

[공통 SVG 레이아웃](_layouts/cka-preview.svg)이 크림색에서 민트색으로 이어지는 배경, 16px 점 격자, 아이콘과 그림자를 제공한다. [투명 WebP 데이터](_includes/cka-nodes.webp.b64)는 빌드할 때 SVG에 포함된다. 회차별 파일에는 실제 리소스의 위치, 연결선, 글자만 적는다.

| SVG 요소 | 의미 | 사용법 |
| --- | --- | --- |
| `#client`, `#svc` | 요청을 보내는 노란 터미널, 트래픽을 분기하는 청록색 Service | `<use>`의 `x`, `y`가 아이콘 중심이다. |
| `#pod`, `#dns` | 민트색 큐브, 돋보기가 달린 지구본 | Pod는 실제 개수만큼 배치한다. DNS가 관여할 때 지구본을 쓴다. |
| `.boundary`, `.ns` | 네임스페이스 경계와 이름 | 둥근 점선 사각형과 16px 고정폭 글자로 묶는다. |
| `.route`, `.ok` | 진행 방향과 성공 결과 | 청록색 실선 화살표와 확인된 응답을 사용한다. |
| `.fault`, `#fail`, `.err` | 실패 경로, 실패 지점, 오류 문구 | 주황색 점선에 ×를 얹고 실제 오류명이나 관찰한 상태를 쓴다. |

**입체감은 아이콘에만 준다.** 새 아이콘이 필요하면 기존 아이콘의 둥근 모서리, 왼쪽 위 조명, 부드러운 바닥 그림자에 맞춘다. 포트 번호, 버전, 오류 메시지는 SVG의 `<text>`로 두고 경로는 `<path>`로 그린다. 기본 글자는 20px이다. 480×288 원본을 목록에 맞추면 위아래가 각각 약 9px 잘리므로, 중요한 글자와 × 표시는 위아래에 20px 정도 여유를 둔다.

### 새 회차 만들기

1. 한국어 고유 주소의 마지막 경로를 쓴다. 예를 들어 `/cka/04-example/`과 `/en/cka/04-example/`은 모두 `assets/cka/preview-04-example.svg`를 사용한다.
2. 아래 예시에서 설명, 네임스페이스, 리소스 개수, 포트와 실패 지점을 실제 실습에 맞춘다. 설명은 완성된 SVG의 `<title>`이 된다. 영어로 짧게 요약하고 글 본문에 한영 설명을 각각 제공한다.
3. [공통 템플릿](_includes/cka-preview.html)이 주소로 그림을 찾는다. `layout: cka-preview`가 있는 파일은 Jekyll이 페이지로 처리하므로 `site.pages`에서 먼저 찾고, 정적 파일은 `site.static_files`에서 찾는다. 빌드한 `_site/assets/cka/preview-04-example.svg`를 열어 배치와 글자를 확인한다.

아래는 한 Pod로 가는 요청이 거부된 경우의 작성 예시다.

```svg
---
layout: cka-preview
description: The web Service forwards requests to port 8080 while the Pod listens on port 80.
---
<rect class="boundary" x="15" y="24" width="450" height="240" rx="22"/>
<text class="ns" x="77" y="51">example</text>
<use xlink:href="#client" x="72" y="132"/>
<text x="72" y="201">client</text>
<path class="route" d="M123 132H175"/>
<text x="149" y="114">:80</text>
<use xlink:href="#svc" x="230" y="132"/>
<text x="230" y="201">web svc</text>
<path class="fault" d="M284 132H359"/>
<use xlink:href="#fail" x="322" y="132"/>
<text class="err" x="322" y="103">:8080</text>
<use xlink:href="#pod" x="402" y="132"/>
<text x="402" y="201">Pod :80</text>
<text class="err" x="240" y="243">Connection refused</text>
```

글 제목이 붙은 링크 안의 그림은 빈 `alt`를 사용한다. 갤러리 버튼에는 해당 언어의 글 제목과 확대 동작을 안내한다. 본문에는 리소스와 연결 상태를 설명하는 대체 텍스트 또는 조작 방법을 제공한다.

## 변경 확인

[README의 빌드 및 검사 명령](README.md#확인-방법)을 실행한다. 화면 동작의 시작 조건과 기대 결과는 [UI 시나리오](UI_SCENARIOS.md)에서 관리한다. 그림이 바뀌면 [목록과 확대 보기](UI_SCENARIOS.md#다이어그램)를, 실습이 바뀌면 [회차 선택과 문제 재현](UI_SCENARIOS.md#cka-실습)을 함께 확인한다.

- **자동 검사**에서 한영 홈의 최신순 목록과 회차순 갤러리, 목차, 글 표지를 대조한다. 3D 아이콘이 실제로 배치됐는지, SVG 참조가 유효한지, 실패 경로가 있는 그림에 ×(`#fail`)와 내용이 있는 오류 표기(`.err`)가 함께 있는지 확인한다. 공통 CSS와 글꼴, 스크립트, 화면별 블로그 이름과 일출 마크도 확인한다.
- **내용 검토**에서는 명령 출력과 그림의 포트, 레이블, Pod 개수, 성공과 실패 경로를 대조한다. 복구 후 상태가 문제 그림에 섞이지 않게 한다. 3편은 IP 요청, 짧은 이름 조회, 복구 후 재조회까지 두 언어에서 직접 조작한다.
- 320, 390, 560, 768, 769, 1024, 1025, 1160, 1280, 1440px에서 한국어와 영어의 메뉴, 제목 줄바꿈, 목록 순서와 그림을 대조한다. 글 열기와 접기, 확대 후 좌우 이동, 언어 전환, 이미지 없는 일반 글도 확인한다.
- 배포 후 [홈](https://ssu-log.github.io/#archive), [목차](https://ssu-log.github.io/cka/), [영문 목차](https://ssu-log.github.io/en/cka/), [About](https://ssu-log.github.io/about.html), [영문 About](https://ssu-log.github.io/en/about.html), [초안함](https://ssu-log.github.io/drafts.html)에서 제목 위치와 언어별 이동 경로를 대조한다.

## 초안함

[초안함](https://ssu-log.github.io/drafts.html)은 로그인 안내만 표시합니다. GitHub가 [개인 비공개 저장소](https://github.com/sun912/ssu-drafts)의 접근 권한을 확인합니다. 저장소는 비공개로 유지하고 협업자를 초대하지 않습니다. 블로그는 GitHub 비밀번호나 토큰을 받지 않습니다.

- GitHub 로그인 후 저장소에서 Markdown 파일을 만들거나 편집합니다. **Commit changes**로 저장한 내용만 다른 기기에서 이어 쓸 수 있습니다. 초안 커밋은 블로그에 발행되지 않습니다.
- 예전 초안은 기존 브라우저에서 비공개 README의 내보내기 링크를 사용합니다. 내보낸 Markdown 파일을 비공개 저장소에 직접 업로드하고 커밋합니다. 복구 링크와 백업은 공유하지 않습니다.
- 예전 원본은 해당 브라우저에 암호화 없이 남습니다. 내보내기 링크는 기존 데이터의 암호화나 계정 인증을 대신하지 않습니다. 옮긴 글과 백업을 확인하기 전에는 사이트 데이터를 삭제하지 마세요.
- 공통 헤더 아래에 로그인과 저장소 열기만 표시합니다. 로그인 전 초안 제목, 본문, 개수는 표시하지 않습니다. 제목 링크, 한영 전환, 복구 링크 없는 접근, 복구 후 닫기와 새로고침을 확인합니다.
