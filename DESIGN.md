---
published: false
---

# sunnie side up 디자인 시스템

[토스테크](https://toss.tech/)의 홈과 카테고리, 글 상세 화면을 기준으로 구성했다. 블로그 이름은 sunnie side up이다. 홈은 최신순, CKA 목차는 회차순이다. 두 페이지의 제목과 요약은 같은 Markdown에서 가져온다.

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
- 홈 상단은 [파란 일러스트](assets/covers/network.avif)를 사용한다. CSS의 `.cover-회차`로 위치를 정한다. 바로 아래 첫 글과 추천 글이 같아도 그림이 연달아 반복되지 않는다. [글 표지](_includes/cover.html), 홈 목록, 검색 결과, CKA 목차와 실습 다이어그램 확대에는 해당 회차의 3D 썸네일을 사용한다.
- 홈에는 652px 목록과 300px [실습 순서·자료](_includes/reading-order.html)를 72px 간격으로 둔다. 1024px 이하에서는 한 열로 전환한다. 목록 썸네일은 228×128px이며 모바일에서는 제목 위로 올라간다. CKA 목차는 54px 간격으로 목록 옆에 [주제 필터](assets/cka/topics.js)를 두고 한 열에서는 목록 아래에 둔다.
- CKA 제목이나 요약을 누르면 고유 주소로 이동한다. **펼쳐 읽기**를 누르면 목록에 본문이 열리고 **본문 접기**는 원래 버튼에 초점을 돌려준다. 독립된 레이아웃이 없는 일반 프로젝트는 제목을 눌러도 펼쳐진다.
- 돋보기 또는 `/` 키로 [전체 화면 검색](assets/search.js)을 연다. 제목, 요약, 본문과 기술명을 찾을 수 있다. 태그를 누르면 `#CoreDNS`처럼 태그가 정확히 일치하는 글을 찾는다. 정렬을 바꿔도 검색어와 펼친 글은 유지된다. 홈 아래 [실습 다이어그램](_includes/lab-gallery.html)은 확대 후 좌우 키나 스와이프로 이동하고 Esc로 닫는다.
- [본문 스타일](assets/cka/series.css)은 펼친 글과 고유 주소가 공유한다. 고유 주소는 최대 너비 700px, 표지 비율 7:4, 제목 48px, 본문 17px, 줄 높이 1.6이다. 휴대폰은 좌우 여백 16px, 제목 32px를 사용한다. 350px 이하에서는 제목을 28px로 줄인다. 표 첫 열의 IP와 레이블 조건은 한 줄로 유지하고, 넓은 표와 코드 블록 안에서 가로로 스크롤한다.
- [목차 스크립트](assets/cka/contents.js)는 고유 주소에서 ID가 있는 두 번째 수준 제목을 읽는다. 1160px 이상에서는 본문 오른쪽에 현재 절을 표시하고 작은 화면에서는 글쓴이와 날짜 아래에 목차를 접어 둔다.

## CKA 환경 다이어그램

1. 문제를 재현한 시점의 client, Service, Pod 또는 DNS를 확인한다. 성공과 실패가 갈리는 지점 한 곳만 강조한다. 해결 후 구성과 섞지 않는다.
2. 주소가 `/cka/04-example/`이면 [1편](assets/cka/preview-01-service-port.svg)처럼 `assets/cka/preview-04-example.svg`를 만든다. 파일 머리말의 `layout: cka-preview`와 `description`을 확인한다. 설명은 빌드된 SVG의 `title`이 된다. 한국어와 영어 모두 [공통 템플릿](_includes/cka-preview.html)이 고유 주소에서 같은 파일을 찾는다. Jekyll이 레이아웃을 적용한 SVG는 `site.pages`에 속하므로 여기를 먼저 조회하고, 일반 SVG도 찾도록 `site.static_files`를 이어서 확인한다.
3. [공통 SVG 레이아웃](_layouts/cka-preview.svg)은 투명한 WebP 한 장에 들어 있는 입체 아이콘 네 개를 위치별로 잘라 쓴다. [원본 데이터](_includes/cka-nodes.webp.b64)는 빌드 시 SVG 안에 포함되어 확대할 때 추가 요청이 없다. 아이콘은 왼쪽 위부터 노란 터미널(`#client`), 청록 분기 노드(`#svc`), 민트색 큐브(`#pod`), 돋보기 달린 지구본(`#dns`) 순서다. `<use xlink:href="#pod" x="401" y="74"/>`처럼 중심 좌표로 배치한다.
4. 480×288 좌표 안에서 글자와 연결선을 SVG로 그린다. 포트와 버전, 리소스 이름 등 글자는 16px 이상으로 두고 16:9 썸네일에서는 위아래가 조금씩 잘리는 점을 고려한다. 네임스페이스를 점선으로 표시하고, 정상 흐름은 청록색 실선과 화살표로, 실패는 주황색 점선과 × 표시, 실제 오류명으로 구분한다. [3편](assets/cka/preview-03-service-dns.svg)은 IP와 DNS 요청이 갈리는 예다.
5. 목록의 링크 안에서는 그림 옆에 글 제목이 있어 빈 alt를 사용한다. 본문에는 상세한 한영 대체 텍스트나 인터랙티브 설명을 유지한다. 본문 실습은 독립된 그림을 사용한다. 1·2편은 확인 전인 연결에 물음표를 붙이고 IP와 Ready 상태를 유지한다. 3편의 DNS 조회는 성공, 실패, 조회 생략을 구분하고 한영 양쪽에서 단계 이동을 검사한다.

## 변경 확인

- Jekyll 빌드 후 `python3 _scripts/check_english.py _site`와 `python3 _check_design.py _site`를 실행한다. 두 번째 검사는 한영 목록과 각 글의 표지 순서, SVG 크기와 제목, 내장 WebP와 아이콘 참조, 공통 CSS 누락을 검사한다. 추천 글과 글 목록의 첫 주소 일치 여부, 표지, 검색과 정렬 요소, 공통 글꼴과 스크립트, 페이지별 블로그 제목과 일출 마크도 확인한다.
- 320, 390, 560, 768, 769, 1024, 1025, 1160, 1280, 1440px에서 한국어와 영어의 메뉴, 제목 줄바꿈, 목록 순서와 그림을 대조한다. 글 열기와 접기, 확대 후 좌우 이동, 언어 전환, 이미지 없는 일반 글도 확인한다.
- 배포 후 [홈](https://ssu-log.github.io/#archive), [목차](https://ssu-log.github.io/cka/), [영문 목차](https://ssu-log.github.io/en/cka/), [About](https://ssu-log.github.io/about.html), [영문 About](https://ssu-log.github.io/en/about.html), [초안함](https://ssu-log.github.io/drafts.html)에서 제목 위치와 언어별 이동 경로를 대조한다.

## 초안함

[초안함](https://ssu-log.github.io/drafts.html)은 로그인 안내만 표시합니다. GitHub가 [개인 비공개 저장소](https://github.com/sun912/ssu-drafts)의 접근 권한을 확인합니다. 저장소는 비공개로 유지하고 협업자를 초대하지 않습니다. 블로그는 GitHub 비밀번호나 토큰을 받지 않습니다.

- GitHub 로그인 후 저장소에서 Markdown 파일을 만들거나 편집합니다. **Commit changes**로 저장한 내용만 다른 기기에서 이어 쓸 수 있습니다. 초안 커밋은 블로그에 발행되지 않습니다.
- 예전 초안은 기존 브라우저에서 비공개 README의 내보내기 링크를 사용합니다. 내보낸 Markdown 파일을 비공개 저장소에 직접 업로드하고 커밋합니다. 복구 링크와 백업은 공유하지 않습니다.
- 예전 원본은 해당 브라우저에 암호화 없이 남습니다. 내보내기 링크는 기존 데이터의 암호화나 계정 인증을 대신하지 않습니다. 옮긴 글과 백업을 확인하기 전에는 사이트 데이터를 삭제하지 마세요.
- 공통 헤더 아래에 로그인과 저장소 열기만 표시합니다. 로그인 전 초안 제목, 본문, 개수는 표시하지 않습니다. 제목 링크, 한영 전환, 복구 링크 없는 접근, 복구 후 닫기와 새로고침을 확인합니다.
