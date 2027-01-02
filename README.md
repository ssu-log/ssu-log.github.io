# sunnie side up

GitHub Pages와 Jekyll로 운영하는 개인 프로젝트 블로그입니다. GitHub Pages는 `main` 브랜치의 루트에서 빌드합니다. 한국어 홈과 소개는 `index.html`, `about.html`에서, 영문판은 `en/`에서 시작합니다. 양쪽 모두 `_layouts/home.html`과 `_layouts/about.html`을 사용합니다.

## 아이템 하나당 글 하나

직접 만든 아이템 하나를 _posts/YYYY-MM-DD-project.md 파일 하나로 기록합니다. 첫 문단은 목록에 보이는 요약입니다. 같은 아이템에 관한 새 내용은 기존 파일에 이어서 적으면 됩니다.

```markdown
---
title: "아이템 이름"
topics: "Python · FastAPI"
---

무엇을 만들었는지 한두 문장으로 소개합니다.

## 만든 이유

## 구현 과정

## 배운 점
```

글을 쓸 때는 GitHub 저장소에서 Add file → Create new file을 선택하세요. Markdown 파일의 변경 사항을 커밋하면 Pages가 다시 빌드됩니다. 공개할 내용만 커밋하세요. 비공개 사이트의 데이터베이스는 연동되지 않습니다.

## 표지 일러스트

Apricot Bay 시안의 태양과 수면 반사광은 `_layouts/home.html`에 SVG로 포함되어 있습니다. 첫 화면은 정지 상태로 시작하고 스크롤 위치에 맞춰 일출이 진행됩니다.

## 영문판

[영문 홈](https://ssu-log.github.io/en/)과 [영문 CKA 목차](https://ssu-log.github.io/en/cka/)는 주소로 바로 열 수 있습니다. `language.js`가 언어 선택을 기억합니다. 홈에서는 열어 둔 글을 유지한 채 언어를 바꾸고, CKA 목차와 개별 글에서는 같은 글의 다른 언어 페이지로 이동합니다.

기존에는 메뉴를 바꾼 뒤에도 기기에서 번역이 끝날 때까지 홈에 한국어가 남았고, CKA 목차와 고유 주소에는 언어 선택이 없었습니다. 이제 Jekyll이 `_translations`의 Markdown으로 영문 페이지를 만들고 홈의 검색, 제목, 요약과 본문도 이 번역을 사용합니다. 번역본이 있는 글은 모델을 실행하지 않습니다. 번역본이 없는 글은 홈에서만 기존 기기 내 자동 번역을 시도합니다. 브라우저나 모델 다운로드 상태에 따라 원문이 보일 수 있습니다.

### 글을 추가하거나 수정할 때

1. 한국어 글의 `permalink`에 맞춰 영어 Markdown도 함께 작성합니다. 예를 들어 `/cka/01-service-port/`의 번역은 [`_translations/cka/01-service-port.md`](_translations/cka/01-service-port.md)입니다. Jekyll이 `/en/cka/01-service-port/`를 생성합니다. 영문 파일은 독립적으로 공개되므로 미공개 글의 번역을 넣지 마세요.
2. CKA 번역의 머리말에 `layout: cka`, `lang: en`, 영문 `title`과 `description`을 넣습니다. 날짜와 회차는 한국어 글에서 가져옵니다. `_includes/cka-episodes.html`이 회차별로 번역을 연결합니다.
3. 본문뿐 아니라 표, 그림 대체 텍스트, 설명용 주석도 번역합니다. 명령어와 실제 출력은 유지하고 다른 글을 참조하는 링크는 `/en/cka/…`로 맞춥니다. 그림과 실습 파일은 원문과 같은 `/assets/cka/…`를 사용합니다.

### 확인 방법

```sh
jekyll build --safe
python3 _scripts/check_english.py _site
```

검사는 빌드된 CKA 목차의 회차와 링크, 영문 본문의 한글 잔존 여부, 코드 블록 수와 명령어를 대조합니다. 번역의 의미와 화면 동작은 별도로 확인합니다. 이번 변경에서는 Chromium의 1440px, 375px, 320px 화면에서 두 글의 검색, 정렬, 본문, 고유 주소, 언어 전환을 확인했고, 브라우저 저장소를 차단한 상태에서도 영문 링크로 두 번째 글을 열 수 있었습니다.

## CKA 실습 노트

새 글은 `_posts/YYYY-MM-DD-cka-주제.md`에 작성한다. [1편](_posts/2026-12-28-cka-service-port.md)처럼 `layout: cka`, `categories: [cka]`, 정수 `episode`, 고유한 `permalink`, 제목과 요약을 지정한다. 글 목록의 카테고리 링크와 [시리즈 목차](https://ssu-log.github.io/cka/)는 공개된 글을 자동으로 반영한다. 목차는 회차 순으로 정렬된다.

본문은 문제 상황과 시스템 다이어그램, 분석 과정, 원인, 해결 방법 순서로 쓴다. 명령 출력은 실습에서 확인한 값과 예시를 구분한다. 마지막에는 처음 실패한 요청으로 재검증하고 유지해야 할 조건도 대조한다. 그림과 재현 파일은 `assets/cka/`에 두고 홈과 고유 주소 양쪽에서 읽히도록 루트 기준 경로를 쓴다.

## 디자인 시스템

[디자인 시스템과 CKA 썸네일 작성법](DESIGN.md)에서 글자 크기, 공통 색상, 새 회차의 그림 연결 규칙과 검증 절차를 관리합니다. Jekyll 빌드 후 `python3 _check_design.py _site`를 실행하세요.

## 초안함

[초안함](https://ssu-log.github.io/drafts.html)은 로그인 안내만 표시합니다. GitHub가 [개인 비공개 저장소](https://github.com/sun912/ssu-drafts)의 접근 권한을 확인합니다. 저장소는 비공개로 유지하고 협업자를 초대하지 않습니다. 블로그는 GitHub 비밀번호나 토큰을 받지 않습니다.

- GitHub 로그인 후 저장소에서 Markdown 파일을 만들거나 편집합니다. **Commit changes**로 저장한 내용만 다른 기기에서 이어 쓸 수 있습니다. 초안 커밋은 블로그에 발행되지 않습니다.
- 예전 초안은 기존 브라우저에서 비공개 README의 내보내기 링크를 사용합니다. 내보낸 Markdown 파일을 비공개 저장소에 직접 업로드하고 커밋합니다. 복구 링크와 백업은 공유하지 않습니다.
- 예전 원본은 해당 브라우저에 암호화 없이 남습니다. 내보내기 링크는 기존 데이터의 암호화나 계정 인증을 대신하지 않습니다. 옮긴 글과 백업을 확인하기 전에는 사이트 데이터를 삭제하지 마세요.
- 공통 헤더 아래에 로그인과 저장소 열기만 표시합니다. 로그인 전 초안 제목, 본문, 개수는 표시하지 않습니다. 제목 링크, 한영 전환, 복구 링크 없는 접근, 복구 후 닫기와 새로고침을 확인합니다.
