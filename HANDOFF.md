# Xconda허브 · 개발자 핸드오프 문서

> **이 문서는 저장소를 처음 인수받는 개발자를 위한 단일 진입점입니다.**
> 여기만 읽으면 "무엇을 만드는 서비스인지 → 어떻게 돌아가는지 → 어디를 고치면 되는지 → 사고가 났을 때 무엇을 해야 하는지"까지 판단할 수 있도록 작성했습니다.

| 항목 | 값 |
|---|---|
| 문서 작성일 | 2026-10-10 |
| 대상 | Xconda허브(`XCONDA_info`)를 이어받는 프런트엔드/풀스택 개발자 |
| 저장소 | https://github.com/hanahchafilmaker/XCONDA_info |
| 운영 사이트 | https://hub.xconda.ai/ — Pages 커스텀 도메인 **등록 완료**(2026-10-12) · ⚠️ **DNS 연결 대기 중**. 등록 이후 저장소 주소 https://hanahchafilmaker.github.io/XCONDA_info/ 도 hub.xconda.ai 로 넘어가므로, DNS 가 연결되기 전에는 두 주소 모두 열리지 않습니다 → 「10.3 배포」 |
| 기본 브랜치 | `main` |
| 관련 문서 | [`README.md`](./README.md) (저장소 첫 화면 · 10초 요약), [`NOTION_SETUP.md`](./NOTION_SETUP.md) (노션 연동 · 콘텐츠 운영자용), [`admin-guide.html`](./admin-guide.html), [`user-guide.html`](./user-guide.html) (사용자용 가이드 페이지) |
| 읽는 데 걸리는 시간 | 전체 30~40분 / 실무 투입은 「2. 30분 온보딩」까지만 읽고 시작 가능 |

---

## 목차

1. [10초 요약](#1-10초-요약)
2. [30분 온보딩](#2-30분-온보딩)
3. [서비스 개요](#3-서비스-개요)
4. [기술 스택과 버전 정책](#4-기술-스택과-버전-정책)
5. [저장소 구조](#5-저장소-구조)
6. [아키텍처와 데이터 흐름](#6-아키텍처와-데이터-흐름)
7. [핵심 모듈 맵](#7-핵심-모듈-맵)
8. [데이터 모델](#8-데이터-모델)
9. [Notion 동기화 파이프라인](#9-notion-동기화-파이프라인)
10. [빌드 · 배포](#10-빌드--배포)
11. [환경 변수와 설정값](#11-환경-변수와-설정값)
12. [테스트 전략](#12-테스트-전략)
13. [개발 워크플로와 코드 컨벤션](#13-개발-워크플로와-코드-컨벤션)
14. [자주 하는 작업 레시피](#14-자주-하는-작업-레시피)
15. [알려진 이슈와 함정](#15-알려진-이슈와-함정)
16. [트러블슈팅 플레이북](#16-트러블슈팅-플레이북)
17. [운영 런북](#17-운영-런북)
18. [인수인계 체크리스트](#18-인수인계-체크리스트)
19. [백로그 · 개선 제안](#19-백로그--개선-제안)
20. [용어집](#20-용어집)
21. [부록 · 명령어 치트시트](#21-부록--명령어-치트시트)

---

## 1. 10초 요약

- **정적 단일 HTML 사이트**입니다. React + Vite + Tailwind로 개발하고, 빌드 결과를 **하나의 `index.html`로 합쳐 저장소에 커밋**하며, GitHub Pages가 그 파일을 그대로 서빙합니다. (서버·DB·백엔드 없음)
- **콘텐츠는 Notion이 원본**입니다. Notion 데이터베이스에 글을 쓰고 `Published`를 체크하면, GitHub Actions가 **서버에서 Notion을 읽어 `notion-content.json` 스냅샷으로 커밋**하고, 사이트는 같은 출처의 그 JSON만 읽습니다.
- 따라서 이 저장소에는 **커밋된 산출물 2개**가 있습니다 → `index.html`(빌드 결과), `notion-content.json`(동기화 결과). **직접 수정 금지.**
- 운영자가 할 일은 거의 없습니다. "노션에 쓰면 사이트에 뜬다"가 이 프로젝트의 핵심 계약입니다.

---

## 2. 30분 온보딩

### 2.1 준비물

| 항목 | 버전 / 값 | 비고 |
|---|---|---|
| Node.js | **22.x (22.18 이상 권장)** | 22.18 미만이면 `scripts/smoke-sections.mjs`가 조용히 SKIP됩니다(실패 아님). 워크플로는 Node 22 고정 |
| npm | 10.x 이상 (저장소는 npm 10.9.8 기준) | `npm ci`만 사용 (`npm install`로 lockfile 갱신 금지) |
| Git | 최신 | — |
| 계정 권한 | GitHub 저장소 write, Notion 워크스페이스(편집 권한) | Actions 재실행 · 노션 속성 편집에 필요 |

### 2.2 첫 실행

```bash
git clone https://github.com/hanahchafilmaker/XCONDA_info.git
cd XCONDA_info
npm ci

npm run dev        # http://localhost:5173/dev.html 이 자동으로 열립니다
npm run test:unit  # 0.5초 — 분류 · 필드 · 섹션 배정 규칙
npm run test:smoke # 약 35초 — 실제 번들을 jsdom에서 실행하는 런타임 스모크 (언어 전환 리로드 회귀 포함)
npm run build      # dist/dev.html 생성 → postbuild 가 루트 index.html 로 복사
```

> ⚠️ **`npm run dev` 후 브라우저에 `/` (루트)가 열리면 `dev.html`로 직접 이동하세요.**
> 루트 `index.html`은 *빌드 결과물*이라 소스를 고쳐도 반영되지 않습니다. 개발 진입점은 항상 `dev.html`입니다.

### 2.3 온보딩 체크리스트

- [ ] `npm ci` 성공, `npm run dev`로 `dev.html`이 뜬다
- [ ] 저장소 Actions 의 「Notion 동기화」 마지막 실행이 성공이다 (푸터 배지는 2026-12-31 에 화면에서 뺐습니다)
- [ ] `npm run test:unit` · `npm run test:smoke` 둘 다 `PASS`
- [ ] `npm run build` 후 `git status`가 **깨끗하다**(빌드 재현성 확인 — 더러우면 산출물 불일치, 원인 파악 필요)
- [ ] 노션 [XCONDA_NEWs](https://silicon-mascara-c7d.notion.site/XCONDA_NEWs-3e72ebc017ad8024a3f5ef8fb9f8c6dd) 페이지를 열람할 수 있다
- [ ] Actions → **Notion 동기화** → `Run workflow`를 직접 실행해 본다 (약 15초)
- [ ] Actions → 가장 최근 **Notion 동기화** 실행 → **Summary** 탭의 "글 → 섹션" 표를 읽어 본다

---

## 3. 서비스 개요

**Xconda허브**는 AI 영상 제작 스튜디오 [Xconda](https://www.xconda.ai)의 **공지 · 뉴스 · 툴 사용법 · 블로그 · Q&A를 한 페이지에 모아 보여주는 허브**입니다.

- **사용자**: 공지 확인, 툴별 사용법(스토리보드·카메라·편집 등 19개 툴) 조회, 검색, 한/영 전환
- **운영자**: 노션 데이터베이스에 글 작성 → 사이트 자동 반영 (개발자 개입 0)
- **섹션 순서**(고정): 공지사항 → 뉴스(타 SNS 정보) → 툴 사용법 → 블로그 → Q&A

### 3.1 두 가지 콘텐츠 원천

| 원천 | 설명 | 코드 위치 |
|---|---|---|
| **Notion(동적)** | 공지 · 뉴스 · 블로그 · Q&A · (툴 가이드 대체 가능) | `scripts/notion-snapshot.mjs` → `notion-content.json` → `src/notionPublic.ts` |
| **정적 코드(하드코딩)** | 19개 툴 카드 + 툴별 상세 매뉴얼 + 샘플 콘텐츠(Notion 미연동 시 폴백) | `src/content/tools.ts`, `toolGuides.ts`, `toolVideos.ts`, `sample.ts` |

> 툴 카드는 기본적으로 정적 데이터입니다. 단, Notion에 `Type=가이드`이고 `Tool` 값이 툴 이름과 **정확히 일치**하는 글이 있으면, 그 툴 카드를 열었을 때 **노션 글이 정적 가이드를 대체**합니다(`ContentContext.openTool`).

### 3.2 주요 기능

| 기능 | 키 / 진입점 | 구현 |
|---|---|---|
| 전체 검색 | `Cmd/Ctrl + K` 또는 `/` | `src/components/SearchOverlay.tsx` |
| 상세 모달 | 카드 클릭 | `src/components/ArticleModal.tsx` |
| 글 주소 · 딥링크 | `/post/{slug}/` · `/qna/{slug}/` · `/guide/{slug}/` · `/notice/{slug}/` (공유 버튼이 이 주소를 복사). 예전 `#post=<페이지ID>` 링크는 주소가 있는 글이면 새 주소로 자동 이동 | `ContentContext` · `src/content/seo.js` |
| 검색·공유 미리보기 | 글마다 `<title>`·설명·canonical·OG·트위터 태그가 **빌드된 HTML 에 미리 들어감**(JS 없이도 읽힘). 홈은 사이트 기본값 | `scripts/build-seo.mjs` · `src/seo.ts` |
| 언어 전환 (EN/KO/JA/ZH) | 내비 4-토글 — **영어가 첫 번째, 한국어가 두 번째**(2026-11-15 대표 결정). EN·KO은 정제 사전, EN/JA/ZH는 Google 번역 위젯(`googtrans` 쿠키 + 리로드). 위젯은 EN/JA/ZH에서만 로드, 직접 고른 언어가 항상 최우선 | `src/i18n/` · `src/components/Nav.tsx` · `src/content/seo.js` › `SITE_LANGS` |
| 수동 동기화 | 푸터 배지의 🔄 | `src/components/common.tsx` `SyncButton` |

---

## 4. 기술 스택과 버전 정책

| 계층 | 선택 | 버전 | 비고 |
|---|---|---|---|
| UI | React | 19.2.6 | 함수 컴포넌트 · 훅만 사용 |
| 빌드 | Vite | 7.3.2 | 진입점 `dev.html` |
| 번들 | `vite-plugin-singlefile` | 2.3.0 | **JS/CSS를 HTML 한 장에 인라인** (Pages는 정적 1파일만 서빙) |
| 스타일 | Tailwind CSS v4 | 4.1.17 | `@tailwindcss/vite`, CSS-first 설정(토큰은 `src/index.css`의 `@theme`) |
| 언어 | TypeScript | 5.9.3 | `strict`, `noUnusedLocals`, `noUnusedParameters` |
| 아이콘 | lucide-react | ^1.47.0 | + 자체 아이콘은 `src/components/volt.tsx` |
| 테스트 | `node --test` + jsdom | 내장 / ^30.1.1 | 외부 테스트 프레임워크 **없음** |
| 배포 | GitHub Pages (브랜치 배포) | — | `main` 브랜치 루트(`/`) |
| 폰트 | Pretendard · Geist Mono · Instrument Serif | CDN | `dev.html`의 `<link>` |

**버전 정책**
- 의존성 버전은 **exact pin**(캐럿 거의 없음)입니다. 업데이트는 `npm ci` 재현성이 깨지지 않도록 PR로 분리해 진행하세요.
- Node는 워크플로(`setup-node` v22)와 로컬을 맞추세요.

---

## 5. 저장소 구조

```
XCONDA_info/
├── index.html                  ⚠️ 빌드 산출물 (커밋됨 · Pages가 서빙) — 직접 수정 금지
├── post/ notice/ qna/ guide/   ⚠️ 글별 정적 페이지 (`{slug}/index.html`, 커밋됨) — 직접 수정 금지
├── sitemap.xml  robots.txt     ⚠️ 검색 엔진용 (커밋됨) — 직접 수정 금지
├── CNAME                       ⚠️ Pages 커스텀 도메인(`hub.xconda.ai`) — 삭제·수정 금지 (지우면 도메인 연결이 풀림)
├── notion-content.json         ⚠️ 동기화 산출물 (커밋됨 · 사이트가 읽는 스냅샷) — 직접 수정 금지
├── dev.html                    ✅ 개발/빌드 진입점 (이 파일을 수정)
├── package.json  vite.config.ts  tsconfig.json
│
├── src/
│   ├── main.tsx                React 루트 (StrictMode + LanguageProvider)
│   ├── App.tsx                 섹션 배치 · 전역 키보드 단축키
│   ├── index.css               디자인 토큰(@theme) · 전역 스타일 · 애니메이션
│   ├── notion.ts               Notion 어댑터 진입점: 엔드포인트 결정 · 속성→Entry 변환 · 캐시
│   ├── notionPublic.ts         공개(게시된) Notion 페이지 어댑터 — 스냅샷 우선, 공개 프록시 보조
│   ├── notionSnapshot.ts       정적 스냅샷(notion-content.json) 리더 · TTL · 낡음 판정
│   ├── components/             UI (화면 단위 + 공통 프리미티브)
│   ├── content/                데이터 모델 · 분류/필드 규칙 · 정적 콘텐츠
│   ├── i18n/                   한/영 사전 + Google 번역 위젯 연동(4언어) · 콘텐츠 로컬라이즈
│   └── utils/cn.ts             clsx + tailwind-merge
│
├── scripts/                    Node 실행 스크립트 (동기화 · 테스트 · 글별 SEO 페이지 생성 `build-seo.mjs`)
├── notion-worker/worker.js     (선택) Cloudflare Worker 프록시 — 비공개 Notion DB용
├── hub-redirect-worker/        (미배포 · 앞단 미정) Cloudflare Worker — `hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 301
├── .github/workflows/          notion-sync.yml · build-site.yml
├── assets/img/                 로고 · 툴 커버 이미지
└── admin-guide.html  user-guide.html   운영자/사용자용 정적 가이드 페이지
```

### 5.1 커밋된 산출물 vs 소스 (가장 흔한 실수)

| 파일 | 성격 | 누가 만드나 | 수정 방법 |
|---|---|---|---|
| `index.html` | 빌드 결과 (단일 파일 번들, 약 500 KB) + 홈 `<head>` | `npm run build` → `postbuild` (`build-seo.mjs`) | `src/**` · `dev.html` 수정 후 빌드, 또는 main 푸시(자동 워크플로) |
| `post/ notice/ qna/ guide/`, `sitemap.xml`, `robots.txt` | 글별 정적 페이지 · 검색 엔진 파일 | `scripts/build-seo.mjs` (`postbuild` · 동기화 워크플로) | 노션 글을 고치고 동기화. 직접 수정 금지 |
| `notion-content.json` | 동기화 스냅샷 (약 180 KB) | `scripts/notion-snapshot.mjs` (Actions) | 노션에서 글 수정 후 동기화 실행 |
| `CNAME` | Pages 커스텀 도메인 설정값 (`hub.xconda.ai` 한 줄) | GitHub (Settings → Pages 에서 도메인을 저장하면 자동 커밋) | Settings → Pages 에서만 변경. 두 워크플로는 이 파일을 건드리지 않음 |
| `dev.html` | 소스 진입점 | 개발자 | 직접 수정 |
| `src/**` | 소스 | 개발자 | 직접 수정 |

---

## 6. 아키텍처와 데이터 흐름

### 6.1 전체 흐름

```
[운영자]  Notion DB에 글 작성 + Published 체크
             │
             │  (트리거: push / cron / workflow_dispatch / 외부 스케줄러)
             ▼
[GitHub Actions · notion-sync.yml]
   npm run test:unit  ── 실패 시 중단 (엉뚱한 섹션 배정 방지)
   node scripts/notion-snapshot.mjs --out notion-content.json
      · 서버에서 www.notion.so/api/v3 호출 (CORS 없음, 3회 재시도)
      · 행(row) + 본문(record map)을 슬림화해 저장
      · 내용이 같으면 쓰지 않음(하트비트 기본 OFF — `--heartbeat-min 0`) → 빈 커밋·재배포 0회
      · Summary 탭에 "글→섹션" 분류표 + 확인 필요 항목 기록
             │
             ▼  (변경 있을 때만 커밋)
[notion-content.json  @ main]
             │
             ▼  GitHub Pages 자동 배포
[브라우저 · index.html]
   1) 스냅샷 우선:  같은 출처의 notion-content.json (항상 성공, CORS 무관)
   2) 보조:         공개 프록시 notion-api.splitbee.io (수동 동기화 시 먼저 시도, 8초 타임아웃)
      └ 변환: src/notionPublic.ts → src/notion.ts(mapPage/mapBlocks) → Entry[]
             │
             ▼
   ContentProvider(React Context) → 섹션별 분류/정렬 → 화면 렌더
```

### 6.2 런타임 갱신 주기 (`src/content/ContentContext.tsx`)

| 이벤트 | 동작 |
|---|---|
| 최초 로드 | `localStorage: xconda:notion-cache:v1` 캐시 허용 |
| 3분 폴링 (`POLL_MS`) | 탭이 보이는 상태일 때만 `refresh(force=true)` |
| 탭 복귀(`visibilitychange`) | 마지막 동기화가 30초 이상 지났으면 재동기화 |
| 🔄 수동 동기화 | 스냅샷·브라우저 캐시 무효화 + 공개 프록시를 **먼저** 시도 → 실패 시 스냅샷 폴백 |

> **"지금 동기화"는 서버를 깨우지 않습니다.** 이미 만들어진 스냅샷을 다시 읽을 뿐입니다. 노션의 새 글을 올리려면 **서버에서 스냅샷이 새로 생성**되어야 합니다(→ Actions 실행 또는 외부 스케줄러).

### 6.3 엔드포인트 결정 우선순위 (`src/notion.ts` `resolveEndpoint`)

1. URL 파라미터 `?notion=<노션 URL|32자리 ID|Worker URL>` — 브라우저에 저장됨. `?notion=off` 로 해제(샘플 모드)
2. 환경 변수 `VITE_NOTION_ENDPOINT`
3. 기본값 `public:3e72ebc017ad8024a3f5ef8fb9f8c6dd` (XCONDA_NEWs 공개 페이지)

과거에 쓰던 Splitbee/구 Worker 주소는 `STALE_ENDPOINTS`에 등록되어 **자동으로 무시되고 기본값으로 승격**됩니다. 브라우저에 남은 옛 설정 때문에 장애가 재발하는 것을 막기 위한 장치입니다.

---

## 7. 핵심 모듈 맵

| 파일 | 책임 | 손댈 때 주의 |
|---|---|---|
| `src/content/seo.js` (+`.d.ts`) | **글별 SEO 규칙의 유일한 원천.** Slug 검증·주소 경로(`/post/` 등), 발행 가능 판정(`SEO 준비됨`·Slug), 제목·설명·이미지 대체 순서, `sitemap.xml`·`robots.txt` 생성, 사이트 기본값 `SITE_META` | 빌드(`build-seo.mjs`)와 브라우저(`seo.ts`)가 같은 규칙을 씁니다. 바꾸면 `npm run test:unit`(`seo.test.mjs`) 필수 |
| `src/content/body.js` (+`.d.ts`) | 노션 블록 → HTML(정적 글 본문과 앱 본문 공용). 제목 1 은 글 제목으로 쓰이므로 `h2`로 내림 · 이미지 `alt` = 캡션 → 글 제목 | 정적 페이지 본문이 앱 본문과 어긋나지 않게 여기만 고칩니다 |
| `src/seo.ts` | 브라우저에서 글을 열거나 닫을 때 `<head>` 메타를 갱신, 공유 주소 계산(`shareUrlFor`) | 정적 페이지와 같은 값이어야 합니다 |
| `scripts/build-seo.mjs` | 글별 정적 페이지 · 홈 `<head>` · `sitemap.xml` · `robots.txt` 생성. 발행 조건을 못 채운 글은 건너뛰고 이유를 Actions Summary 에 남김 | `--snapshot`·`--root`·`--template` 옵션, 환경변수 `SITE_URL` |
| `src/content/classify.js` (+`.d.ts`) | **`Type` 값 → 섹션(notice/news/guide/blog/faq) 판정의 유일한 원천.** 동의어 표, 채널(X·YouTube 등) 판별, `Published` 판정 | 사이트와 동기화 스크립트가 **같은 규칙**을 씁니다. 여기만 고치면 양쪽에 반영됩니다. 수정 후 `npm run test:unit` 필수 |
| `src/content/fields.js` (+`.d.ts`) | 노션 속성 별칭(`Cover`/`커버`), 썸네일 파생(페이지 커버 → 본문 첫 이미지), 작성자, 노션 이미지 프록시 서명 | 위와 동일 |
| `src/notion.ts` | 엔드포인트 결정, 속성→`Entry` 변환(`mapPage`), Notion 블록→`Block[]`(`mapBlocks`), 로컬 캐시, 날짜/시간 포맷 | Worker(비공개) 경로와 공개 경로를 모두 처리 |
| `src/notionPublic.ts` | 공개 페이지 어댑터. **스냅샷 우선 → 공개 프록시 보조**, 구 record-map 디코딩, 스냅샷 `__type` 우선 적용 | 여기가 "노션엔 뉴스인데 사이트엔 공지"가 갈리는 지점. `scripts/smoke-sections.mjs`가 실제 코드로 검증 |
| `src/notionSnapshot.ts` | 스냅샷 fetch/TTL(60초)/낡음 판정(7일)/페이지 본문 조회 | 스냅샷은 이제 **콘텐츠가 바뀔 때만** 갱신되므로 "오래된 스냅샷"은 정상. 동기화 생존은 `src/syncHealth.ts` 가 담당 |
| `src/syncHealth.ts` · `src/content/syncHealth.js` | 배지용 동기화 생존 신호 — 공개 저장소 Actions 실행 상태(익명, 60회/시간). 실패하면 조용히 null → 스냅샷 시각으로 폴백 | 사이트가 외부 API(api.github.com)를 읽는 유일한 곳. CSP 없음, CORS 허용 |
| `src/content/ContentContext.tsx` | 데이터 소유. 동기화·폴링·섹션 분류·정렬·모달 상태·딥링크 | 정렬 규칙은 여기(공지는 `pinned` 우선, 가이드·FAQ는 `order`, 나머지는 날짜 내림차순) |
| `src/i18n/dict.ts` (224키) | UI 문구 한/영 사전 + `META`(4언어 title/메타) + 비 React 유틸용 전역 언어 변수 | 키는 `ko`/`en` **항상 동시 추가** |
| `src/i18n/google.ts` | Google 번역 위젯 연동 — `Target`(ko/en/ja/zh-CN), `googtrans` 쿠키 설정/해독, 위젯 로더 `loadTranslateWidget`(EN/JA/ZH만) | 위젯 UI는 숨김. 쿠키는 언어 결정의 **결과물**(입력 아님) |
| `src/i18n/index.tsx` | 언어 결정의 **유일한 원천** `detectInitialTarget`(직접 고른 언어 → 브라우저 선호 목록 `navigator.languages` 순서, 저장소 차단 시에만 쿠키) · `bootstrapLanguage`(첫 렌더 전 쿠키·`<html lang>`·위젯 정렬, `main.tsx`가 호출) · `LanguageProvider`/`setTarget`(저장+쿠키+리로드) · ko/en 정제 사전 | `lang`=사전 언어, `target`=목표 언어. `dev.html`에 언어 관련 인라인 스크립트를 두지 말 것 |
| `src/i18n/content.ts` | `localizeEntry` / `localizeTool` — 노션 EN 보조 필드를 현재 언어에 반영 | — |
| `src/content/tools.ts` (19개 툴) | 툴 카드 메타데이터 + `TOOLS` / `toolToEntry` | 툴 이미지는 `assets/img/tools`(상대경로) 또는 스튜디오 랜딩 URL |
| `src/content/toolGuides.ts` (1,499줄) | 툴 상세 매뉴얼 본문(`Block[]`) — `flexboard`, `turn`, `image`, `upscale`, `video`, `expression` | 제품 매뉴얼 원문. 내용 수정은 제품팀 확인 후 |
| `src/content/sample.ts` / `sample.en.ts` | Notion 미연동(샘플 모드)일 때 보여줄 23개 예시 글 | `?notion=off`로 확인 가능 |
| `src/components/volt.tsx` | 디자인 시스템 프리미티브(Logo, SectionHeader, Reveal, Tabs, Pill, FilterChip, VoltButton, GhostButton, Modal, 아이콘) | 새 UI는 여기의 컴포넌트 조합으로 만듭니다 |
| `src/components/common.tsx` | 콘텐츠 공용 컴포넌트(`CategoryBadge`, `TypeLabel`, `Byline`, `NewBadge`, `SyncButton`, `SyncStatus`, `SmartImage`, `RichText`, `Blocks`) | `SyncStatus`가 동기화 배지(2026-12-31 부터 화면에 쓰지 않음) |
| `scripts/notion-snapshot.mjs` | 스냅샷 생성기 + Actions Summary 리포트 + 변경 판정(`shouldWriteSnapshot`) + 본문 재사용/요동 방지 | Notion 비공개 API(`www.notion.so/api/v3`) 사용 → 노션 변경 시 깨질 수 있는 **유일한 취약 지점** |

### 7.1 SEO · GEO 출력물 (2026-10-25 정비)

검색엔진·AI 크롤러가 **자바스크립트 없이** 읽는 것들이 정해져 있습니다. 손대기 전에 이 표를 보세요.

| 출력물 | 만드는 곳 | 규칙 |
|---|---|---|
| 홈 `index.html` | `build-seo.mjs` › `homeDigestHtml` | `<div id="root">` 안에 95개 글 목록(공지·뉴스·가이드·블로그·Q&A)을 정적으로 넣습니다. 앱이 뜨면 React 가 지우고 화면을 그립니다 — **`#root` 를 빈 껍데기로 되돌리지 마세요** |
| 섹션 목록 `/post/` · `/notice/` · `/qna/` · `/guide/` | `build-seo.mjs` › `sectionPageHtml` + `SECTION_PAGES`(`seo.js`) | 홈 → 목록 → 글 크롤 경로. 앱은 같은 주소로 들어오면 해당 섹션으로 스크롤합니다(`App.tsx`) |
| JSON-LD | `seo.js` › `siteJsonLd` / `appJsonLd` / `listJsonLd` / `articleJsonLd` / `howToJsonLd` | 회사(Organization)와 제품(Brand · SoftwareApplication)을 분리. **가격 Offer 는 허브에 넣지 않습니다** — 가격이 적힌 www 페이지 몫입니다. `/post/`(NewsArticle·BlogPosting)·`/notice/`(Article) 글 명찰은 `headline`·`description`·`datePublished`·`dateModified`(수정일이 작성일과 다를 때만)·`author`·`publisher`(→ 조직 `@id`)·`mainEntityOfPage` 를 담습니다. **2026-12-11 — Q&A `FAQPage` 명찰에도 `datePublished`·`dateModified`·`isPartOf`(WebSite)·`image` 를 넣었습니다**(그전에는 질문·답변만 있어 AI 가 답변의 기준일을 알 수 없었습니다. 날짜 규칙은 Article 과 같습니다) |
| `dateModified` · `article:modified_time` · 사이트맵 `lastmod` | `seo.js` › `modifiedDateOf` | 노션 `수정일` → 동기화가 기록한 `__modified`(last_edited_time) 순. **작성일과 같으면 넣지 않습니다** |
| `hreflang` | `build-seo.mjs` · `src/seo.ts` · `seo.js` › `hreflangAlternates` | 모든 페이지 `ko` + `x-default` 자기 참조. `x-default` 는 **대표 언어 스위치** `seo.js` › `PRIMARY_LANG`(현재 `"ko"`)을 따르고, 그 언어의 번역이 없는 글은 계속 한국어 원문을 가리킵니다 |
| 크롤러 언어 고정 | `src/i18n/index.tsx` › `isCrawlerUA` | 봇 UA 에는 **항상 한국어 원문** + 번역 위젯 미로드. 사람은 예전처럼 자동 감지, `?lang=en` 으로 고정 가능 |
| 공용 번들 `assets/app.js` · `assets/app.css` | `build-seo.mjs` › `externalizeAssets` | 글마다 500KB 를 복사하던 인라인 번들을 **한 벌**로 분리(2026-10-25 A2). 홈 592→68KB·글 553→30KB. 산출물은 `build-site.yml` 이 `assets` 로 커밋합니다 |
| 공유 이미지(OG) 로컬 사본 `assets/img/og/posts/` | `scripts/localize-og-images.mjs` + `manifest.json` | 노션 프록시(`www.notion.so/image/...`)는 만료 위험. 동기화(`notion-sync.yml`)가 이미지를 내려받아 우리 도메인 주소를 씁니다. 우선순위: **로컬 사본 → OG 이미지 속성 → Cover → 기본 이미지**(2026-10-25 A3). 손으로 받으려면 `npm run og:localize` |
| 뉴스 원문 미리보기 `assets/img/og/link/` | `scripts/link-preview.mjs` + `manifest.json` (URL → 파일) | 뉴스 행의 `Link`(원문 기사)에서 og:image 를 내려받아 행의 `__linkImage`(루트 상대 경로)에 적습니다. 이미지가 없는 뉴스만 받고, 목록 썸네일 · SEO 공유 메타(`coverRaw` 가 절대 주소로 변환) · 상세 커버로 씁니다. 주소 키 manifest 로 재다운로드 없이 멱등. **실패해도 빌드는 계속**(실패 행은 채널 아이콘 타일). 동기화(`notion-sync.yml`)가 `localize-og-images` 다음에 실행하며, `snapshotContentKey` 는 이 필드를 내용 지문에서 제외해 빈 커밋을 만들지 않습니다. 이미지를 못 받은 행은 `__linkImage` 가 남지 않으므로 스냅샷이 되돌아가지 않습니다 |
| 언어별 공유 카드 `assets/img/og/lang/` | `scripts/og/build-og-cards.mjs` + `manifest.json` (`npm run og:cards`) | 커버가 없는 글 · 언어 홈(`/en/` …) · 언어 목록(`/ja/qna/`)은 모두 같은 기본 카드를 써서 공유 미리보기에 **언어도 제목도 없었습니다**. 이 스크립트가 그 언어의 제목·요약으로 1200×630 카드를 그려(상단 `Xconda HUB · Q&A`, 하단 `hub.xconda.ai/ja/…` + 언어 이름) PNG 로 저장하고 manifest 를 갱신합니다. 빌드 우선순위: **언어별 카드 → 글 커버 → 기본 카드**(2026-10-26 ①-5). 카드는 커밋되는 산출물이라 CI 에 Pillow·폰트가 필요 없습니다 |
| 관련 글 (`aria-label="관련 글"`) | `seo.js` › `relatedArticles` | 노션 `Category`(+6) · `Tool`(+4) · `Tags`(+4) · 제목 2-gram(+1, 최대 4) 점수로 최대 4건. Q&A 는 같은 Q&A 를 뒤로 미룹니다. 후보가 없으면 같은 섹션 최신 글로 채워 **막다른 문서를 만들지 않습니다**(2026-10-25 A5) |
| 현재 가이드 `assets/guides/current/` (96문서 + 65영상) | `scripts/import-current-guides.mjs` · `scripts/refresh-current-guides.mjs` · `src/content/currentGuides.js` | **2026-11-30 — 색인 대상으로 전환.** 2026-11-18 PR #150 이 넣은 `noindex, follow` 를 되돌렸습니다(그때는 "기존 색인 가이드가 있으니 검수 전까지 방문용" 이었지만, 11-30 현재판이 올라와 그 판단의 전제가 사라졌고 검색 색인 점검 보고서도 "의도 아님" 으로 지적). 이제 문서마다 **자기 참조 canonical + hreflang ko · en · ja · zh-Hans · x-default(ko) + description(표지 부제/본문 첫 문단) + 공유 카드 + Article·HowTo JSON-LD** 가 있고, 사이트맵에 101개(96문서 + 언어별 색인 4 + 루트 색인), `llms.txt` 툴 사용법 섹션에 한국어 문서 24개가 빠짐없이 들어갑니다(2026-12-11 상한 제거). **주소는 언어 접두사 없는 허브 자산 경로**(`https://hub.xconda.ai/assets/guides/current/<lang>/<slug>.html`)입니다 — `/en/assets/...` 는 저장소에 없고, `www.xconda.ai/hub/assets/*` 프록시도 아직 앱 셸을 돌려줍니다. 프록시가 열리면 `currentGuideUrl()` 한 곳만 고치면 됩니다. `manuals/` 는 **날짜별 보관본**이라 계속 `noindex, follow` 입니다(점검 보고서에서 "의도" 판정) |
| `llms.txt` | `seo.js` › `llmsTxt` | AI 도우미용 요약 + 섹션/글 전체 링크(절대 주소, 요약 160자). 사이트맵과 같은 목록에서 만들어 서로 어긋나지 않습니다(2026-10-25 A6). 번역 언어가 있으면 `<언어> hub` 항목(`/en/`·`/ja/`·`/zh/`)이 자동으로 붙습니다. **2026-11-26 — 머리말에 `기준일:` · `출처:` (사이트맵 주소)를 적고, "확인할 수 없는 값은 0 이 아니라 확인 불가" 규칙을 본문에 넣었습니다**(데이터 신뢰 규칙). **2026-12-11 — 섹션별 상한(20건)을 없애 사이트맵의 모든 글·가이드를 싣고(`… 외 N건은 sitemap.xml 참고` 줄 제거), 링크 목록 앞에 `## 요금 · 크레딧 · 환불 핵심 기준` 섹션을 넣었습니다** — 구독 플랜 + 1회 결제 크레딧 팩 병행, 결제 후 7일 이내 미사용분 환불, 크레딧 유효기간, 요금 페이지·Seedance 크레딧 단가표·환불정책 링크. 문장은 저장소 Q&A(`qna/credit-expiry-and-refund-policy` · `how-to-request-refund` · `credit-packs-and-price` · `subscription-*`)와 PR #262 에서 확인한 내용만 쓰고 **핵심 기준 문장에는 금액 숫자를 넣지 않았습니다**(요금 페이지가 기준) |
| `robots.txt` | `seo.js` › `robotsTxt` · `AI_CRAWLERS` | **2026-11-26 — AI 크롤러를 이름으로 명시.** 검색용은 **허용**(`OAI-SearchBot`·`ChatGPT-User`·`Claude-SearchBot`·`Claude-User`·`PerplexityBot`·`Perplexity-User` → `Allow: /`), 학습용은 **차단**(`GPTBot`·`ClaudeBot`·`Google-Extended`·`Applebot-Extended`·`CCBot`·`Amazonbot`·`meta-externalagent` → `Disallow: /`, **학습 이용 불허 — 대표 결정**). 검색용과 학습용을 겸하는 크롤러(`Googlebot` 등)는 검색 노출 때문에 막지 않습니다. 이름은 그룹마다 한 번만 나오게 하고, `User-agent: *` 는 계속 허용(학습 크롤러는 위에서 이름으로 막힘) + `/reports/` 색인 차단 + 사이트맵·llms.txt 위치. `www` 빌드(`scripts/www/build-feature-pages.mjs`)는 같은 `robotsTxt()` 를 그대로 씁니다(사이트맵 줄만 www 주소). ⚠️ robots.txt 는 **요청 신호**일 뿐 기술적 차단이 아닙니다 |
| `404.html` | `build-seo.mjs` › `stripAppRefs` · `langAliasScript` | GitHub Pages 가 **없는 모든 주소**에 돌려주는 문서. **앱 번들(`assets/app.js`)을 넣지 않습니다** — 2026-11-26 이전에는 앱이 실행되어 없는 주소(`/.well-known/mcp.json` · `/openapi.json` · `/agent.json`)에도 **홈 화면**이 그려졌고, 에이전트가 그 응답을 홈으로 오해했습니다. 지금은 정적 안내문만 있고, "이 응답은 404 · 본문은 HTML · MCP/OpenAPI/agent.json 없음"을 한국어·영어로 밝힙니다. **2026-12-02 — 맨 앞에 언어 접두사 별칭 이동 스크립트**(`src/content/seo.js` › `langAliasTarget`): `/ko/…` · `/kr/…` → `/…`, `/hub/ko/`·`/hub/kr/` → `hub.xconda.ai/…`, `/hub/en/…` → `/hub/…`, `/hub/ja/`·`/hub/zh/` → `hub.xconda.ai/ja/…`·`/zh/…`. 사람만 보내고 상태 404 + noindex 는 그대로라 별칭이 색인되지 않습니다 |
| www 기능 페이지 산출물 | `scripts/www/build-feature-pages.mjs` (`npm run www:build`) | `www/feature-pages.json` → `www/dist/` 정적 HTML(20×2언어 + 목록 2). canonical·hreflang·JSON-LD·내부 링크를 스스로 검사합니다. 산출물은 커밋하지 않습니다(`www/dist/` 는 .gitignore). **2026-11-26 — `llms.txt` 를 www용 짧은 안내문으로 새로 넣고**(도구 3종 설명 + 허브 가이드 링크 + 기준일, 가격 숫자는 넣지 않고 요금 페이지로 연결), `robots.txt` 는 허브와 **같은 AI 크롤러 이름 목록**에 사이트맵 줄을 **www 주소**로 적습니다(전에는 허브 사이트맵을 가리켰습니다). **2026-12-03 — 에이전트 경로 결정(2026-11-28) 반영:** 무로그인 읽기 전용 MCP를 만들기로 했고(서비스·요금 조회 · 샘플 갤러리 · 프롬프트 추천, 각 일일 한도), 로그인 없는 생성·제작 체험은 열지 않기로 했습니다. 11-26 보고서의 "MCP·openapi·agent.json 일부러 만들지 않음"과 "무로그인 체험 해당 없음" 두 항목은 이 결정에 맞춰 고쳤습니다 — 결정 요약 · 12-03 확인 사실 · 확인 필요 항목: `reports/ai-crawlers-and-agent-paths-20261126.md` (비공개 보관) §4·§5. `llms.txt` 는 기준일 `2026-12-03` · 구독과 크레딧 팩 문구 · 계정 안내(로그인 수단, 웰컴 크레딧 중단, 자동화 접근은 약관 1.6) · "계획됨" MCP 한 줄을 반영했고, 가격 숫자는 계속 넣지 않았습니다(테스트의 기준일 검사도 `2026-12-03` 으로 갱신) |
| 번역 본문(`blocks`) | `build-seo.mjs` › `localizedBlockProblems` · `mergeLocalizedBlocks` · `bodyImagesOf` | `content/i18n/<언어>.json` 의 `entries[키].blocks` 에 **p · h2 · h3 · ul · ol · quote · table · callout · code · todo 10종**을 씁니다(번역가가 다루는 최소 형식). 본문 이미지는 번역하지 않고 **한국어 원문 위치**(앞에 있던 글 블록 수)에 자동으로 들어갑니다. 형식이 틀리면 그 글의 본문만 빼고 빌드 경고를 남깁니다 |
| 언어별 주소 `/en/` · `/ja/` · `/zh/` | `build-seo.mjs` › `localizedPages` + `content/i18n/<언어>.json` | **번역 사전에 항목이 있는 글만** 정적 페이지를 만듭니다(검수 전 초안 포함, 없으면 한국어만). 번역 페이지에는 앱 번들을 넣지 않고(`staticOnlyTemplate`) ko ↔ 번역을 hreflang 으로 서로 연결합니다. 2026-10-25 기준 Q&A 73건 × 3언어였고, **2026-11-18 현재는 Q&A 84건 × 3언어**입니다(언어별 홈+목록+84). 번역은 모두 `review: "AI 1차 번역(초안)"` 상태라 원어민 검수가 남아 있습니다. 새 번역은 json 에 추가하고 `npm run build` — 언어 파일만 늘리면 페이지·사이트맵·hreflang 이 함께 늘어납니다 |
| `assets/i18n-paths.json` | `build-seo.mjs` › `localizedPages` | 앱의 언어 전환기가 "이 경로에 번역 주소가 있나" 확인하는 목록. 있으면 `/en/…` 으로 이동, 없으면 기존 Google 번역 위젯으로 폴백(`src/i18n/index.tsx` › `localizedHrefFor`) |
| `user-guide.html` · `admin-guide.html` | 정적 HTML (저장소 루트) | `user-guide.html` = 공개 가이드 → canonical + 사이트맵(`EXTRA_INDEX_PAGES`). `admin-guide.html` = 내부 운영 매뉴얼 → `noindex, nofollow`, 사이트맵 제외(2026-10-25 A4). 분리해 둔 `admin-guide-fields.html` · `admin-guide-simple.html` · `admin-guide-sns.html` 도 같은 정책(2026-11-10 — 이 셋에 `noindex` 가 빠져 있었음. `seo.test.mjs` 가 네 파일을 모두 검사) |

⚠️ 함께 지킬 것
- 사이트맵 네임스페이스는 **`http://www.sitemaps.org/schemas/sitemap/0.9`**(복수형)입니다. `seo.test.mjs` 가 고정합니다.
- `dateModified` 는 **다음 Notion 동기화부터** 실제 수정일이 채워집니다(이전 스냅샷에는 `last_edited_time` 이 없음).
- 언어별 URL 은 **Q&A 84건 + 블로그·뉴스·공지 본문 번역분**(ko/en/ja/zh)에 있습니다. 본문 번역은 `content/i18n/<언어>.json` 의 `entries` 에 `blocks` 를 넣으면 `/en/…` 주소가 새로 만들어집니다(2026-10-26 ①-1).
- **번역 Q&A 는 언어별로 다르게 사이트맵에 넣습니다**(2026-11-17 정책 변경). `build-seo.mjs` › `SITEMAP_SKIP_LOCALIZED_SECTIONS` 는 **언어 → 빼는 섹션 배열**입니다(현재 `{ en: [], ja: ["qna"], zh: ["qna"] }`). 적힌 섹션은 **페이지는 그대로 만들되 사이트맵에만 넣지 않습니다.**
  - **영어 Q&A 84개는 포함합니다.** 영어 허브가 `www.xconda.ai/hub/` 로 옮겨져 영어가 제품 사이트의 주 언어가 됐고, 당시 73개를 실측해 보니 영어 Q&A는 평균 **151단어**(최소 106단어, 100단어 미만 0건)로 얇지 않으며 `FAQPage`·hreflang 9개·언어 전환·관련 글이 모두 갖춰져 있었습니다. 2026-10-26 정책의 근거였던 "얇은 페이지" 전제가 더 이상 사실이 아니었습니다. → `en/sitemap.xml` 22 → **96개**(= 홈·목록 4 + 글 18 + Q&A 74).
  - **일본어·중국어 Q&A 84개씩은 계속 뺍니다.** 검수 상태가 `review` 표기 기준 **0%**(전체 초안, 2026-10-25 AI 1차 번역)라 품질 확인 전 대량 색인은 피합니다(`npm run i18n:progress`). 넣으려면 그 언어 배열을 비우면 됩니다.
  - 한국어 Q&A 원문은 언어와 무관하게 계속 포함합니다. `seo.test.mjs` 가 세 언어의 판정을 모두 고정합니다.
  - ⚠️ 2026-11-10 의 "발견됨 - 색인 생성 안 됨 324건"은 **이 변경 전 수치**입니다. 영어 Q&A(당시 73개)를 넣은 뒤 Search Console 에서 2~4주 관찰하고, 색인율이 낮으면 `en: ["qna"]` 로 되돌리면 됩니다(한 줄, 데이터 손실 없음).
- **한국어 글 → 번역본 링크**(2026-11-10). `<head>` 의 hreflang 은 크롤러의 **발견 경로가 아니고** 앱의 언어 토글은 JS 로만 동작합니다. 그래서 `articleBodyHtml` 이 `languages` 를 받아 글 상단에 `<a hreflang="en|ja|zh">` 링크를 싣습니다(현재 18개 글). Q&A 에는 달지 않습니다 — 위 사이트맵 정책과 같은 이유(얇은 번역 페이지로 크롤 예산이 몰리는 것 방지).
- **원문이 사라진 번역 페이지는 빌드가 정리합니다**(2026-11-10). 노션에서 글을 내리면 한국어 폴더(`post/` 등)는 통째로 다시 만들어지지만 `en/`·`ja/`·`zh/` 는 이번 빌드에 없는 파일이 그대로 남아, 사라진 한국어 주소를 hreflang·canonical 로 가리켰습니다(Search Console 색인 오류의 원인). 이제 `writeSite`(`build-seo.mjs` › `staleLocalizedPages`)가 그런 페이지를 **같은 언어 목록으로 보내는 `noindex` 안내 페이지**로 바꿉니다 — 이미 색인된 주소가 곧바로 404 가 되지 않게, `REDIRECTS` 와 같은 방식입니다. 빌드 로그에 `낡은 번역 페이지 N개 → 목록으로 리디렉션` 으로 나옵니다. 같은 언어의 목록·홈이 없으면 한국어 홈으로 보냅니다.
- www 기능 페이지 원고는 `npm run www:check`(형식·길이·허브 링크) 로 검사합니다. `build-site.yml` 이 main 빌드 때 `www:check` + `www:build` 를 함께 돌립니다.
- 산출물(`www/dist/`, 커밋 안 함)은 **`www-artifact.yml` 이 아티팩트(`www-dist`, 30일)** 로 올립니다 — 배포할 파일을 잃지 않게. 받는 곳: Actions → www 기능 페이지 산출물 → Artifacts.
- **`dev.html` 은 noindex**: 이 파일은 개발 진입점이면서 저장소 루트에 커밋되어 **`/dev.html` 로도 열립니다**. 검색에 개발 껍데기가 노출되지 않도록 `<!-- DEV-ONLY:START --> … <!-- DEV-ONLY:END -->` 안에 `noindex` 를 두고, 빌드(`applyHead`)가 **그 블록을 지웁니다**. 지우지 않으면 배포되는 `index.html` 이 noindex 를 물려받아 **홈페이지가 검색에서 빠집니다** — `seo.test.mjs` 가 회귀를 막습니다(2026-10-26).
- **언어 목록 순서 = 영어 먼저, 한국어 두 번째**(2026-11-15 대표 결정). 화면 순서는 `src/content/seo.js` › `SITE_LANGS` 배열 순서 하나로 정해집니다(정적 페이지 `nav.seo-langs` · 앱 토글 `Nav.tsx` › `LANG_ITEMS`). 배열 순서를 바꾸면 **hreflang·canonical·주소 접두사는 그대로**이고 목록 표시 순서만 바뀝니다 — `seo.test.mjs` › 「언어 목록은 영어가 먼저」가 고정합니다. 회귀 방지는 `smoke.mjs`(`["EN","KO","JA","ZH"]`).
- **대표 언어(기본 언어)는 아직 한국어입니다**(`seo.js` › `PRIMARY_LANG = "ko"`). 허브 글은 계속 한국어로 먼저 쓰기 때문입니다. 내년 정식버전에서 영어 원문을 먼저 올리기 시작하면 `PRIMARY_LANG` 을 `"en"` 으로 **한 줄** 바꾸고 빌드하면 됩니다 — 영어 번역이 없는 글은 자동으로 계속 한국어를 `x-default` 로 쓰므로 미리 켜 두어도 색인이 흔들리지 않습니다. 배경·체크리스트: `reports/language-policy-20261115.md`
- **검수 진행률**: `npm run i18n:progress` — `content/i18n/<언어>.json` 의 `review` 표기를 세어 **현재 스냅샷 원문 수 × 3언어** 중 검수 완료/초안/번역 없음을 보여 주고, `reports/i18n-progress-<날짜>.md` 에 언어별 표 + 「기계 점검이 문제를 찾은 항목」(검수 우선순위)을 남깁니다. 완료로 인정하는 표기는 **`YYYY-MM-DD 검수 완료(검수자)`** 하나뿐이고, 항목별 표시가 없으면 파일 맨 위 `review`(현재는 초안)를 따릅니다. 원어민 검수가 끝난 항목부터 `entries[키].review` 를 바꾸고 이 명령을 다시 돌리면 진행률이 올라갑니다(2026-10-26 ①-4).
- **검수 진행률은 CI 요약에도 나옵니다**: `build-site.yml` 의 「번역 검수 진행률 요약」 단계가 `npm run i18n:progress -- --summary >> "$GITHUB_STEP_SUMMARY"` 를 실행합니다(정보용 · `continue-on-error`). 노션 동기화로 **새 글이 들어왔는데 번역이 없으면** 실행 요약에 `번역이 없는 원문 N건` 과 주소·한국어 제목이 뜹니다 — `reports/i18n-progress-*.md` 에도 같은 표가 남습니다. `--summary` 는 파일을 쓰지 않습니다.
- **Q&A 개별 글 공유 카드는 기본으로 만들지 않습니다**: 219편 × 4언어 = **876장(약 25~30MB)** 이라 저장소·전송 비용이 이득보다 큽니다(목록 카드가 언어별로 이미 있음). 필요하면 `npm run og:cards -- --include-qna` 로 켜고, 늘어난 용량을 감수할지 먼저 판단하세요.
- **번역 품질 점검**: `npm run i18n:qc` — 연락처·주소 불일치(오류), 숫자 누락·통화 표기·미번역 영어·제목 중복·길이 비율·브랜드 표기(경고)를 봅니다. `-- --write` 로 `reports/i18n-qc-<날짜>.md` 갱신. 의도된 차이는 `content/i18n/qc-allow.json` 에 근거와 함께 적습니다.
- **워크플로 설정 회귀 방지**: `scripts/workflows.test.mjs` 가 (1) PR 자동 생성 금지 (2) notion-sync 는 main 전용 (3) `www/**`·`content/i18n/**` 트리거 (4) `en/ja/zh` 커밋 대상 포함을 검사합니다.
- **Cloudflare `Workers Builds: xconda-info-news`** 는 main 이 아닌 브랜치에서 실패합니다(main 에서는 `skipped`). Cloudflare 대시보드 → Workers & Pages → `xconda-info-news` → Settings → Build → **Branch control 을 `main` 으로 제한**하거나 빌드에 필요한 환경변수를 넣어야 사라집니다. 저장소 코드로는 고칠 수 없습니다.
- **`notion-sync.yml` 은 `main` 에서만 돕니다**(`arena/**` 제거, 2026-10-25 A1). 생성 산출물만 바뀐 커밋(`paths-ignore`)으로는 다시 돌지 않습니다 — 이 둘이 없으면 봇 커밋과 PR 이 계속 충돌합니다.
- 노션 커버·OG 이미지는 동기화 때 `assets/img/og/posts/` 로 복사됩니다. 네트워크 실패는 경고만 남기고 빌드를 막지 않지만, 그때는 그 글만 노션 주소를 그대로 씁니다.
- **언어별 공유 카드**는 `npm run og:cards` 로만 만듭니다(빌드 경로 아님). 다시 만들려면 `python3 -m pip install Pillow` 가 필요하고, CJK 폰트는 처음 한 번 npm(`@expo-google-fonts/noto-sans-*`)에서 `node_modules/.cache/og-fonts/` 로 받습니다(저장소에 넣지 않음). 폰트가 없으면 스크립트는 조용히 건너뛰고 **커밋된 카드를 그대로** 씁니다 — 그래서 새 글·번역을 넣은 뒤에는 카드도 한 번 돌려 주세요. Q&A 개별 글은 카드를 만들지 않습니다(219편 × 4언어 — 목록 카드로 대신).
- **번역은 기계번역을 넣지 않습니다.** `content/i18n/<언어>.json` 의 `entries` 키는 `qna/contact-inquiry` 처럼 `주소/슬러그` 이고, 원문 글이 없으면 빌드가 경고하고 그 주소를 만들지 않습니다. 블로그·가이드는 본문 번역이 없어 아직 번역 주소가 없습니다(노션 `Title EN`/본문 번역이 생기면 같은 방식으로 확장).
- **번역 검수 절차(2026-10-25 현재 3개 언어 모두 초안)**: `en`·`ja`·`zh` 각 84건은 AI 1차 번역이며 `review` 필드에 그 사실이 적혀 있습니다. 원어민이 검수한 항목부터 `review` 를 `YYYY-MM-DD 검수 완료(검수자)` 로 바꿔 주세요. 검수 중 발견한 수정은 `entries` 의 `title`/`summary` 를 직접 고치면 되고, `npm run test:unit` 이 **키 1:1·빈 번역·한글 잔존(20% 초과)·Q&A 누락·제목 끝 "답변"** 을 자동으로 잡습니다.
- 언어를 더 늘리려면 `content/i18n/<코드>.json` 만 추가하면 됩니다(`seo.js` 의 `SITE_LANGS` 에 코드가 있어야 함). 페이지·사이트맵·hreflang·`llms.txt` 항목·`assets/i18n-paths.json` 이 같은 빌드에서 함께 만들어집니다.
- **본문 번역은 `blocks` 로 넣습니다** — Q&A 는 `summary` 가 곧 답변이지만 블로그·가이드·공지는 본문이 있어야 번역 주소를 만들 가치가 있습니다. 형식: `{"type":"p","text":"…"}`, `{"type":"h2"|"h3","text":"…"}`, `{"type":"ul"|"ol","items":["…"]}`, `{"type":"quote","text":"…"}`, `{"type":"callout","icon":"📌","text":"…"}`, `{"type":"table","rows":[["칸","칸"],…]}`, `{"type":"code","text":"…"}`, `{"type":"todo","items":["…"]}`, `{"type":"callout","icon":"📌","text":"…"}`. 강조는 `**굵게**`, 줄바꿈은 그대로(렌더 시 `<br>`). 빈 문단·빈 인용은 넣지 않습니다. 이미지·영상·첨부 블록은 넣지 마세요(2단 배치는 펼친 뒤 원문 위치를 따라 자동 삽입). 이모지·링크·해시태그만 있는 블록(빈 인용, `🔗 xconda.ai`, 이미지 전용 콜아웃)은 번역하지 않고 뺍니다 — 빌드가 `needsTranslation()` 으로 같은 기준으로 세어 **블록 수가 원문과 다르면 경고**합니다. Q&A 의 「게시용 출처」 블록은 `/tmp/w/qna_sources.py` 로 정책명만 바꿔 채웁니다. `npm run i18n:qc` 가 형식 오류·한글 잔존(20% 이상)을 잡습니다.
- 번역 페이지에는 **앱 번들이 들어가지 않습니다**. 넣으면 React 가 정적 번역문을 지우고 한국어 화면을 그려서 `/en/` 주소에 한국어가 뜹니다.

---

## 8. 데이터 모델

### 8.1 `Entry` (`src/content/types.ts`) — 화면에 표시되는 글 한 건

```ts
type EntryType = "notice" | "news" | "guide" | "blog" | "faq";

type Entry = {
  id: string;            // 노션 페이지 ID (예전 딥링크 #post=ID 는 slug 가 있으면 /post/{slug}/ 로 이동)
  slug?: string;         // 노션 Slug → 글 주소. 영문 소문자·숫자·하이픈만 유효. 없으면 주소·정적 페이지 없음
  seoTitle?: string;     // 노션 SEO 제목 (없으면 Title)
  seoDescription?: string; // 노션 SEO 설명 (없으면 Summary 120자)
  ogImage?: string;      // 노션 OG 이미지 (없으면 Cover → 사이트 기본 이미지)
  type: EntryType;       // 섹션
  title: string;
  summary: string;       // FAQ는 답변
  category: string;      // 비어 있으면 공지='공지', 뉴스=링크 채널명
  date: string;          // ISO (정렬 기준)
  tags: string[];
  cover?: string;        // Cover 속성 → 페이지 커버 → 본문 첫 이미지
  coverFallback?: string;// 노션 첨부 이미지용 보조 주소
  author?: string;       // 노션 Author(작성자)
  url?: string;          // Link(링크) — "스튜디오에서 열기" / 원본 SNS
  pinned?: boolean; important?: boolean;
  version?: string;      // 뉴스(릴리스)
  tool?: string;         // 가이드가 대체할 툴 이름
  order?: number;        // 가이드 · FAQ 정렬
  changes?: { kind: "New" | "Improved" | "Fixed"; text: string }[];
  blocks?: Block[];      // 정적 콘텐츠 본문
  remote?: boolean;      // true면 본문을 노션에서 지연 로딩
  translations?: { ko?: EntryTranslation; en?: EntryTranslation };
};
```

### 8.2 `Block` — 본문 블록 (노션 블록을 그대로 축약)

`p` · `h2` · `h3` · `ul` · `ol` · `todo` · `quote` · `callout` · `code` · `img` · `video` · `link` · `toggle` · `divider`
→ 렌더링은 `src/components/common.tsx`의 `Blocks` / `RichText`.

### 8.3 `Tool` — 툴 카드

`slug`, `name`, `group`(핵심 스튜디오 / 스토리보드 / 카메라·앵글 / 이미지 편집 / 생성·보정), `tagline`, `desc`, `href`, `image`, `badge`, `steps[]`, `tips[]`, `translations`.
**19개**: turn · flexboard · blocking-board · directors-cut · art-director-pro · scene-snap · youtube-ref · drct-seq · spin-angle · arw-view · auto-angle · cloth-swap · expression · face-swap · background-blend · cine-grade · image · video · upscale

### 8.4 스냅샷 포맷 (`notion-content.json`)

```jsonc
{
  "generatedAt": "2026-10-10T02:05:22.026Z",   // 배지의 "n분 전" · 낡음 판정 기준
  "source": {
    "pageId": "3e72ebc0-17ad-8024-a3f5-ef8fb9f8c6dd",
    "collectionViewId": "3b54d2ea-0d5e-4ab5-b33c-ff12de807517",
    "collectionId": "284d44e9-a4eb-4c55-99b5-35815748bad0"
  },
  "rows": [ { "id": "...", "Title": "...", "Type": "Q&A", "Published": true,
              "Date": "2026-10-02", "Summary": "...", "Author": "...",
              "__type": "faq" /* 스냅샷이 확정한 섹션 */ } ],
  "pages": { "<pageId>": { "<blockId>": { /* 슬림화된 노션 블록 */ } } }
}
```

- `rows[*].__type`은 **스냅샷이 미리 계산한 섹션**으로, 브라우저 추론보다 우선합니다(분류 규칙이 바뀌어도 노션-사이트가 어긋나지 않도록).
- `rows[*].__linkImage`(선택)는 동기화가 뉴스 `Link` 원문에서 받아 둔 og:image 의 **루트 상대 경로**입니다(`scripts/link-preview.mjs`). 내용 지문(`snapshotContentKey`)에서 제외되므로 스냅샷 변경 감지·빈 커밋 방지에 영향을 없습니다.
- **직접 수정 금지.** 수동으로 고치면 다음 동기화 때 덮어써집니다.

### 8.5 노션 속성 스키마 (요약 · 전체는 `NOTION_SETUP.md`)

| 속성 | 유형 | 필수 | 설명 |
|---|---|---|---|
| `Title` / `제목` | 제목 | ✅ | FAQ는 질문 |
| `Type` / `유형` | 선택 | ✅ | `공지` `뉴스` `가이드` `블로그` `FAQ` (+ 동의어 다수, `classify.js`) |
| `Published` / `공개` | 체크박스 | ✅ | 미체크 = 초안(사이트 제외) |
| `Date` / `날짜` | 날짜 | ✅ | 정렬 기준 |
| `Summary` / `요약` | 텍스트 | 권장 | FAQ는 답변 |
| `Author` / `작성자` | 텍스트(권장) | 권장 | 블로그 카드·모달에 `✎ 이름` |
| `Category` / `카테고리` | 선택 | 권장 | 비우면 공지=`공지`, 뉴스=링크 채널명 자동 |
| `Pinned` / `Important` | 체크박스 | | 상단 고정 · 히어로 배너 / 빨간 점 |
| `Version` · `Changes` | 텍스트 | | 뉴스(릴리스 노트). `[New] …` `[Improved] …` `[Fixed] …` |
| `Tool` / `툴` | 선택 | | 값이 툴 이름과 같으면 해당 툴 가이드를 이 글로 대체 |
| `Order` | 숫자 | | 가이드 · FAQ 정렬 |
| `Cover` · `Link` · `Tags` | 파일/URL/다중선택 | | — |
| `Title EN` · `Summary EN` · `Category EN` · `Author EN` · `Changes EN` | 텍스트 | | EN 모드 표기 |

---

## 9. Notion 동기화 파이프라인

### 9.1 워크플로: `.github/workflows/notion-sync.yml`

| 항목 | 값 |
|---|---|
| 트리거 | `schedule`(cron `7,17,27,37,47,57 * * * *`), `workflow_dispatch`, `repository_dispatch(notion-sync|sync)`, `push`(main · `arena/**`) |
| 동시성 | `group: notion-sync-${{ github.ref }}`, `cancel-in-progress: true` |
| 권한 | `contents: write` |
| 순서 | `npm run test:unit` → 스냅샷 생성 → 아티팩트 업로드(보관 1일) → 글별 페이지 재생성 → 변경 시에만 커밋 |
| 커밋 대상 | `notion-content.json`, `index.html`(홈 `<head>`), `sitemap.xml`, `robots.txt`, `post/ notice/ qna/ guide/` |
| 게시 방식 | origin 최신 상태로 되돌린 뒤 **같은 스냅샷으로 다시 생성**하고 커밋. 푸시가 거절되면 최대 3회 재시도. 앱 번들은 origin 의 것을 그대로 씀 |
| 실행 시간 | 약 13~19초 (정적 페이지 생성 포함) |

### 9.2 반영 속도 (중요)

| 트리거 구성 | 실제 반영 시간 |
|---|---|
| GitHub 기본 `schedule`만 | **수 시간** (2026-09 실측: 간격 2.2~8.3시간, 중앙값 3.8시간) |
| **외부 스케줄러 → `workflow_dispatch`** (권장) | **약 10~12분** (호출 주기 + 실행 15초 + Pages 1~2분) |
| `Run workflow` 수동 실행 | 약 2분 |
| 저장소 push / PR 병합 | 약 2분 (자동) |

> GitHub의 `schedule`은 **최선 노력(best effort)** 트리거입니다. 부하가 큰 시간대에는 지연·누락됩니다.
> **현재 이 저장소는 `workflow_dispatch`가 5분 간격으로 꾸준히 호출되고 있습니다**(최근 실행 이력 확인). 이 호출을 만드는 외부 스케줄러 계정/토큰은 반드시 인수인계 대상입니다 → [18. 인수인계 체크리스트](#18-인수인계-체크리스트).

### 9.3 빈 커밋 방지 3중 장치

1. **내용 지문 비교** (`stableStringify` → `snapshotContentKey`): `source` · `rows` · `pages`가 같으면 파일을 쓰지 않습니다.
2. ~~**하트비트** (`HEARTBEAT_MS = 60분`)~~ — **2026-11-10 폐지(기본 OFF)**: 내용이 같아도 1시간마다 1.5MB 스냅샷을 다시 커밋해 **하루 24회 사이트 전체 재배포**가 일어났습니다. 이제 워크플로가 `--heartbeat-min 0` 으로 돌고, 배지는 스냅샷 시각 대신 **Actions 실행 상태**(`src/syncHealth.ts`)를 씁니다. 수동 하트비트가 필요하면 `--heartbeat-min 60`.
3. **커밋 전 `git status` 확인**: 변경 없으면 커밋 생략 → GitHub Pages 빌드(시간당 10회 soft limit)를 소모하지 않습니다.

### 9.4 낡음(stale) 판정과 폴백

| 상수 | 값 | 위치 |
|---|---|---|
| 스냅샷 캐시 TTL | 60초 | `notionSnapshot.ts` |
| `SNAPSHOT_STALE_MS` | 6시간 | `notionSnapshot.ts` — 넘으면 공개 프록시를 먼저 시도 |
| `SYNC_DELAY_MS` | 90분 | `common.tsx` — 넘으면 배지가 노란 점 `Notion 동기화 지연` |
| 공개 프록시 타임아웃 | 8초 | `notionPublic.ts` `LIVE_TIMEOUT_MS` |
| Worker 엣지 캐시 | 60초 | `notion-worker/worker.js` |

### 9.5 Actions Summary 리포트 (운영자가 가장 먼저 볼 화면)

`scripts/notion-snapshot.mjs`가 Summary 탭에 남깁니다.

- **"글 → 섹션" 표**: 제목 · 노션 `Type` · 확정 섹션 · 판정 근거
- **⚠️ 확인 필요**: `Type`이 비었거나 처음 보는 값 / SNS 링크가 있는데 공지사항인 글 / `Published` 미체크로 제외된 글 / 표가 2개 이상 / 직전 스냅샷이 1시간 이상 경과
- **갱신 여부**: `갱신 (내용 변경)` / `유지 (변경 없음)` / `갱신 (하트비트 갱신)`
- 실패 시: 원인 + 확인 순서 4단계

---

## 10. 빌드 · 배포

### 10.1 두 개의 워크플로

| 워크플로 | 트리거 | 하는 일 |
|---|---|---|
| **사이트 빌드 (index.html 갱신)** | `main` push 중 `src/**`, `dev.html`, `package*.json`, `vite.config.ts`, `tsconfig.json`, `scripts/build-seo.mjs` 변경 + 수동 | `npm ci` → `test:unit` → `npm run build` → origin 최신 상태에 **새 번들 + 최신 스냅샷으로 생성한 페이지**를 얹어 변경 시에만 커밋/푸시 (최대 3회 재시도) |
| **Notion 동기화** | 위 표 참조 | `test:unit` → 스냅샷 생성 → `notion-content.json` 변경 시에만 커밋/푸시 |

둘 다 **변경이 없으면 커밋하지 않습니다.** 푸시가 거절되면(두 워크플로가 경주한 경우) `origin` 최신 상태로 되돌아가 **같은 순서로 다시 생성**한 뒤 다시 푸시합니다. 예전처럼 `git pull --rebase` 로 충돌을 푸는 방식이 아닙니다 — 생성 결과는 항상 최신 스냅샷과 번들에서 다시 만들어지므로 옛 내용이 되살아나지 않습니다.

### 10.2 로컬 빌드

```bash
npm run build
# vite build (진입점: dev.html, 플러그인: react + tailwind + singlefile)
# → dist/dev.html (~519 KB)
# → postbuild: dist/dev.html 을 루트 index.html 로 복사 → build-seo.mjs 가 글별 페이지·sitemap·robots 생성
#   (로컬에서는 notion-content.json 기준 · 발행 조건을 못 채운 글은 콘솔 경고로 표시)
```

- **`postbuild`가 루트 `index.html`을 덮어씁니다.** 빌드 후 `git status`에서 `index.html`이 더럽게 나오면 = 소스와 커밋된 산출물이 어긋난 상태입니다. 의도한 변경이라면 그대로 커밋, 아니라면 원인 확인.
- 빌드는 **재현적**입니다(동일 소스 → 동일 `index.html`, 로컬 검증 완료).

### 10.3 배포

- GitHub Pages: **브랜치 배포** (`main` 루트 `/`), 빌드 타입 `legacy`. 기본 주소 `https://hanahchafilmaker.github.io/XCONDA_info/` — 커스텀 도메인을 등록했으므로 이 주소는 `https://hub.xconda.ai/` 로 **자동 리디렉션**됩니다
- **커스텀 도메인 `hub.xconda.ai` 진행 상황** (2026-10-12 기준)

  | 단계 | 상태 | 내용 |
  |---|---|---|
  | ① Pages 에 도메인 등록 | ✅ 완료 (2026-10-12) | 저장소 Settings → Pages → Custom domain = `hub.xconda.ai`. GitHub 가 루트 `CNAME` 파일을 커밋함(`Create CNAME`). 브랜치 배포에서는 **이 파일이 곧 설정값**이라 지우면 도메인이 풀립니다 |
  | ② DNS 레코드 | ⏳ 요청 중 | `xconda.ai` DNS(AWS Route 53)에 **CNAME** 레코드 — 이름 `hub`, 값 `hanahchafilmaker.github.io` (저장소 이름 없이). 2026-10-12 조회 시 `hub.xconda.ai` 는 레코드 없음(NXDOMAIN) |
  | ③ HTTPS | ⏳ ② 이후 | DNS 가 연결되면 GitHub 가 인증서를 자동 발급(보통 1시간 이내) → 저장소 Settings → Pages 에서 **Enforce HTTPS** 체크 |
  | ④ 도메인 인증 (권장) | ☐ | **계정** Settings → Pages → **Add a domain** → `hub.xconda.ai` 입력 → 안내된 TXT 레코드(`_github-pages-challenge-hanahchafilmaker.hub`)를 Route 53 에 추가 → Verify. 다른 GitHub 계정이 이 도메인을 가로채는 것(서브도메인 탈취)을 막습니다 |

  > ⚠️ ①을 마친 순간부터 `github.io` 주소도 `hub.xconda.ai` 로 넘어가므로 **②가 끝날 때까지 사이트가 열리지 않습니다.** DNS 담당자에게 ②(가능하면 ④의 TXT 도 함께)를 서둘러 요청하세요. 레코드를 추가하면 대개 15분 안에 열립니다('레코드 없음' 응답의 캐시 시간이 900초).
  >
  > DNS 가 며칠 걸린다면 저장소 Settings → Pages 에서 도메인을 잠시 **Remove** 해 `github.io` 주소를 살릴 수 있습니다. 다만 도메인을 뺀 상태에서 DNS 레코드가 먼저 생기면 탈취 위험이 있으므로, ④를 먼저 해 두거나 DNS 반영 즉시 도메인을 다시 저장하세요.
- 글 주소 예: `https://hub.xconda.ai/post/flexboard-storyboard/` — Pages 가 `post/{slug}/index.html` 을 그대로 서빙합니다. canonical·sitemap 은 기본값 `https://hub.xconda.ai/` 기준으로 생성됩니다 (다른 주소를 쓸 때만 아래 11.1 의 `SITE_URL`)
- 저장소 커밋 → Pages가 자동 배포 (통상 1~2분)
- `dist/`, `dist-test/`는 `.gitignore` 처리

---

## 11. 환경 변수와 설정값

### 11.1 GitHub 저장소 Variables (Settings → Secrets and variables → Actions → Variables)

| 이름 | 현재 값 | 용도 |
|---|---|---|
| `NOTION_PAGE_ID` | `3e72ebc0…c6dd` (XCONDA_NEWs) | 스냅샷 대상 공개 페이지 (메인 표) |
| `NOTION_DATABASE_ID` | `3b54d2ea…7517` | 페이지 안 표(데이터베이스)가 여러 개일 때 지정 |
| `NOTION_FAQ_PAGE_ID` | `15d20857…40a2` (XCONDA 허브 Q&A) | 허브 Q&A **데이터베이스 페이지** ID (규칙: `src/content/hubQna.js`) |
| `NOTION_FAQ_DATABASE_ID` | `2d3c8b52…eab9` | 허브 Q&A 공개 페이지의 **컬렉션 뷰 ID**(`?v=…`) — 비공개 스냅샷 API가 표를 고를 때 씀 |
| `NOTION_FAQ_DATA_SOURCE_ID` | `d04aa2a0…21e6` | Notion API 2025-09 **데이터 소스 ID** — 커넥터·공식 API와 `content/notion-qna-81-91.json` 기준. 뷰 ID와 다름 |
| `SITE_URL` (선택) | 미설정 → 기본값 `https://hub.xconda.ai/` | 허브 정식 주소(끝 `/` 포함). canonical · og:url · sitemap 에 쓰임. 도메인이 기본값과 같은 `hub.xconda.ai` 로 확정·등록됐으므로 **등록하지 않아도 됨** — 주소를 바꿀 때만 등록 (`build-site` · `notion-sync` 두 워크플로가 읽음) |

> ⚠️ Q&A ID 3종은 서로 다른 객체입니다. `2d3c…`(뷰)를 커넥터 `data_source_id` 자리에 넣거나 `d04aa…`(데이터 소스)를 `NOTION_FAQ_DATABASE_ID`(뷰) 자리에 넣으면 조회가 실패합니다. 코드 기본값은 `scripts/notion-snapshot.mjs`, 커넥터용 정확한 값은 `content/notion-qna-81-91.json` 에 있습니다.

> **Secrets는 없습니다.** Notion 토큰을 쓰는 방식(Worker)을 쓰지 않으므로 저장소에 비밀을 둘 필요가 없습니다.

**2026-11-18 Q&A No 81–91** — 워크스페이스·블로킹보드·크레딧·Seedance 2.5 Draft 정책 문항 11건의 read-only 커넥터 스냅샷을 `content/notion-qna-81-91.json` 에 보관합니다. 재생성 순서는 `node scripts/apply-notion-qna-connector.mjs` → `node scripts/apply-qna-translations.mjs` → `node scripts/apply-qna-qc-allow.mjs` → `npm run build` / `node scripts/build-seo.mjs` 입니다. 첫 스크립트는 저장소의 `loadHubQna()` 발행·본문 분리 규칙을 그대로 사용하고, 두 번째는 en/ja/zh 각 106항목으로 맞추되 새 항목에 검수 완료 표기를 넣지 않습니다. 짧은 한국어 답변에서 불가피한 `length-long` 경고만 `qc-allow.json` 에 근거와 함께 허용합니다. **14일은 Draft 초안을 1080p로 전환할 수 있는 기간이고, 초안은 결과물로 남으며 완성 영상은 기한 없이 저장된다**는 승인 정책을 번역에서도 바꾸지 마세요.

### 11.2 로컬 `.env` (`.gitignore` 처리됨)

| 이름 | 용도 |
|---|---|
| `VITE_NOTION_ENDPOINT` | 기본 연동 대상 override (Worker URL 또는 노션 페이지 URL/ID). **빌드 타임**에 주입되므로 변경 후 재빌드 필요 |

### 11.3 Cloudflare Worker (선택 · 방법 B)

`NOTION_TOKEN`, `NOTION_DB_ID`, `ALLOW_ORIGIN` — 모두 **wrangler secret / Dashboard 변수**(저장소 밖).

### 11.4 브라우저 저장소 키

| 키 | 값 |
|---|---|
| `xconda-lang` | `ko` \| `en` \| `ja` \| `zh-CN` — 사용자가 토글로 **직접 고른** 언어만 저장(자동 감지 결과는 저장 안 함). 언어 결정에서 최우선 |
| `googtrans` (쿠키, Google) | `/ko/en` \| `/ko/ja` \| `/ko/zh-CN` (ko는 삭제) — Google 번역 위젯이 읽는 상태. 앱이 매 로드마다 목표 언어에 맞춰 다시 씀(입력으로는 저장소 차단 시에만 사용) |
| `xconda:notion-endpoint` | `?notion=` 으로 지정한 엔드포인트 |
| `xconda:notion-cache:v1` | 마지막으로 받은 글 목록(오프라인/첫 페인트용) |

### 11.5 하드코딩 상수 (바꿀 때 코드 수정 필요)

| 값 | 위치 |
|---|---|
| `DEFAULT_ENDPOINT = "public:3e72…c6dd"` | `src/notion.ts` |
| `DEFAULT_PAGE_ID` / `DEFAULT_DATABASE_ID` | `scripts/notion-snapshot.mjs` |
| `DEFAULT_SITE_URL` (`https://hub.xconda.ai/`) · `SITE_META` (사이트 기본 제목·설명·OG 이미지) | `src/content/seo.js` · 기본 공유 이미지 `assets/img/og/xconda-hub-1200x630.png` |
| `STUDIO_URL = "https://www.xconda.ai"` | `src/content/tools.ts` |
| `PRIMARY_LANG = "ko"` (대표 언어 · `x-default`) — 영어 원문 발행을 시작하면 `"en"` 으로 | `src/content/seo.js` |
| `NOTION_NEWS_URL` | `src/content/channels.tsx` |
| 문의 메일 `SUPPORT_EMAIL_GLOBAL = "product@cubeberry.ai"`(글로벌·미국 제품) · `SUPPORT_EMAIL_US = "info@cubeberry.ai"`(결제·계약) · `SUPPORT_EMAIL_KR = "cubeberry@cuberry.kr"`(한국) — 화면 언어가 시장을 고름(`supportEmailFor(lang)`). 정적 페이지 하단 문구·구조화 데이터와 **같은 주소**여야 함(2026-11-27 도메인·메일 분리, 아래 11.6) | `src/components/Qna.tsx`, `src/content/seo.js`, `content/i18n/{en,ja,zh}.json` `ui.note` |
| 언어별 공식 SNS 계정 · 링크 | `src/content/socialAccounts.js` (뉴스·푸터·JSON-LD 공용), 아이콘은 `src/content/channels.tsx` |

### 11.6 문의 메일 · 도메인 정책 (2026-11-27 대표 승인)

Slack `#all-cuberry-mhw`(2026-11-26~27)에서 **이진서 대표가 도메인·메일 분리를 승인**하고, 권태윤 님이 메일함을 셋업했습니다(제품용 `product@` 신설, 결제·계약용 `info@` 는 기존 것).

| 시장 | 도메인 | 문의 | 쓰는 곳 |
|---|---|---|---|
| 한국 | `cuberry.kr` | `cubeberry@cuberry.kr` | 한국어 화면의 Q&A 섹션·푸터·JSON-LD contactPoint |
| 글로벌·미국 | `cubeberry.ai` | 제품 `product@cubeberry.ai` | 영어·일본어·중국어 화면의 Q&A 섹션·푸터·JSON-LD contactPoint, `content/i18n/{en,ja,zh}.json` `ui.note`, 문의 안내 글(`qna/contact-inquiry`) |
| 글로벌·미국 | `cubeberry.ai` | 결제·계약 `info@cubeberry.ai` | 같은 하단 문구·문의 안내 글, JSON-LD 미국 법인(공인 리셀러) 노드 |

- **구현은 한 곳**: `src/content/seo.js` › `supportEmailFor(lang)` — `ko`(기본값)면 `SUPPORT_EMAIL_KR`, 그 밖의 언어면 `SUPPORT_EMAIL_GLOBAL`. `src/components/Qna.tsx` 가 같은 규칙을 갖고 있고 푸터(`Closing.tsx`)·챗봇 폴백(`ChatBot.tsx`)이 이 함수를 씁니다. 문구 계약은 `scripts/seo.test.mjs`(「문의 메일은 시장(도메인)을 따른다」)와 `scripts/smoke.mjs`(한국어·영어 화면 각각)가 고정합니다.
- **한국 도메인은 `cuberry.kr`** 입니다 — 태윤 님이 정정한 사실이고, 비슷한 다른 표기는 오타입니다. `scripts/seo.test.mjs`(「한국 도메인 표기는 cuberry.kr 뿐이다」)가 `src/`·`content/i18n/` 에 그런 표기가 들어오면 실패합니다.
- **한국어 원문은 노션에 있습니다.** 한국어 문의 안내 글(노션 Q&A 행)은 여전히 `cubeberry@cuberry.kr` + `info@cubeberry.ai` 를 적습니다. 한국어 독자에게 `product@` 까지 안내하려면 **노션 행을 고쳐야** 합니다(저장소의 `notion-content.json` 은 동기화 산출물이라 직접 고치지 않습니다).
- **개별 Q&A 답변 문구**는 번역 원칙(원문 연락처 보존 · `npm run i18n:qc` 오류 0)에 따라 계속 한국 고객센터 주소(`cubeberry@cuberry.kr`)를 안내합니다. 고객센터는 모든 고객을 한 곳에서 받고, 글로벌 제품 문의 창구는 사이트 하단 문구·Q&A 섹션 링크·구조화 데이터·문의 안내 글이 맡습니다.

---

## 12. 테스트 전략

프레임워크 없이 **Node 내장 test runner + jsdom**만 씁니다.

| 명령 | 내용 | 소요 |
|---|---|---|
| `npm run test:unit` | `node --test` (notion-snapshot / classify / fields / seo) **+** `scripts/smoke-sections.mjs` | ~3초 |
| `npm run test:smoke` | `vite build --config scripts/vite.smoke.config.ts` (IIFE 번들 → `dist-test/`) → `smoke.mjs` + `smoke-html-guides.mjs` + `smoke-sync.mjs` + `smoke-lang.mjs` + `smoke-seo.mjs` + `smoke-social.mjs` | ~40초 |

**둘 다 CI 에서 돕니다**(2026-10-25). `build-site.yml` 이 `test:unit` → `test:smoke` → `www:check`·`www:build` → 빌드 → 게시 순으로 실행하므로, 스모크가 실패하면 **게시(배포) 단계가 실행되지 않습니다**. `scripts/docs.test.mjs` 가 "스모크가 게시 단계보다 앞에 있는지"까지 검사합니다.

### 12.1 각 테스트가 지키는 것

| 파일 | 검증 |
|---|---|
| `scripts/classify.test.mjs` | `Type` 동의어 → 섹션 판정, SNS 링크 채널 인식, `Published` 미체크 제외 |
| `scripts/fields.test.mjs` | 썸네일 우선순위(Cover → 페이지 커버 → 본문 첫 이미지), 노션 이미지 프록시·폴백 주소, `Author`/`Author EN` |
| `scripts/notion-snapshot.test.mjs` | 하트비트 판정(`shouldWriteSnapshot`), 안정 직렬화(`stableStringify`) |
| `scripts/smoke-sections.mjs` | **실제 `src/notionPublic.ts`를 import**해 노션 행을 흘려보내고 섹션 배정을 확인. Node 22.18+ 의 TypeScript 타입 제거 기능 사용(미지원 버전은 SKIP) |
| `scripts/smoke.mjs` | 실제 번들을 jsdom에서 마운트 → 모든 섹션 렌더 + 콘솔 에러 0 + 검색 동작 + 문의 메일(Q&A·푸터)이 한국어 화면 `cubeberry@cuberry.kr` · 영어 화면 `product@cubeberry.ai` |
| `scripts/smoke-sync.mjs` | 노션 프록시가 죽거나 동기화가 실패해도 글이 나오는지, 뺀 동기화 문구와 버튼이 다시 나타나지 않는지 |
| `scripts/seo.test.mjs` | 슬러그 검증·경로 규칙, 발행 조건(`SEO 준비됨`·Slug), 제목·설명·이미지 대체 순서, 본문 HTML(H1 → h2, 이미지 alt), `sitemap.xml` 은 발행 글만, `robots.txt` 가 sitemap 을 가리킴, 생성 결과 멱등성, `$` 기호가 든 제목 안전 치환 |
| `scripts/smoke-seo.mjs` | **실제 번들**을 jsdom 에서 실행: `/post/{slug}/` 직접 열기 → 글 제목·설명·canonical·og:type, 닫으면 홈 주소·홈 제목, 공유 버튼 → 글 주소 복사, 주소 조건 미달 글은 열리지 않음, 예전 `#post=ID` 는 이동 요청 (jsdom 은 실제 이동을 하지 않아 목적지 주소는 `seo.test.mjs` 가 확인) |
| `scripts/smoke-lang.mjs` | **언어 전환 "리로드 이후" 회귀**: 실제 `dev.html` + 번들을 쿠키·localStorage를 이어 붙여 재로드. 영어·일본어·중국어 브라우저에서 KO를 고르면 리로드 후에도 KO, KO에선 위젯 미로드, 지워지지 않는 상위 도메인 쿠키가 있어도 KO 유지, 위젯 콜백 옵션(EN 자동 감지 / JA·ZH `pageLanguage: ko`), 크롬 UI 언어와 웹 선호 목록이 어긋나는 경우(UI ja + 선호 [ko,ja] → KO) |
| `scripts/smoke-html-guides.mjs` | 툴사용법 카드 25개와 첫걸음 글이 네 언어로 모두 열리는지 — 제목·단계·이전 글/다음 글·펼치기/접기·글 주소·공유 링크·화면 데이터 주소(`/hub/*` 프록시 포함) |
| `scripts/smoke-social.mjs` | 실제 번들을 4개 언어로 마운트해 SNS 링크 구성이 `socialAccounts.js` 와 같은지 |
| `scripts/script-imports.test.mjs` | **운영 스크립트의 import 회귀** — `scripts/*.mjs` 가 `src/content/*` 에서 가져오는 이름이 실제로 export 되어 있는지 실제 모듈을 불러 확인(2026-11-30 `guideDescription` 이동 사고) |

### 12.2 새 규칙을 추가했다면

`src/content/classify.js` 또는 `fields.js`를 고쳤다면 **반드시 해당 `.test.mjs`에 케이스를 추가**하세요.
동기화 워크플로가 `test:unit`을 먼저 돌리므로, 테스트가 곧 **배포 안전장치**입니다.

---

## 13. 개발 워크플로와 코드 컨벤션

### 13.1 브랜치 · 커밋

- 작업 브랜치 → PR → `main` 병합(squash). 병합되면 워크플로가 자동으로 `index.html`을 갱신합니다.
- 커밋 메시지는 `feat:`, `fix:`, `chore:`, `build:`, `design:`, `docs:` 접두어를 사용하고 있습니다.
- **산출물 커밋에는 `[skip ci]`** 를 붙입니다(`chore: Notion 콘텐츠 동기화 [skip ci]`).

### 13.2 코드 규칙

- **TypeScript strict**. `noUnusedLocals` / `noUnusedParameters` 켜져 있음 → 미사용 변수는 빌드 실패.
- 컴포넌트는 **함수 + 훅**, 파일당 기본 export 1개(`export default function X`).
- 경로 별칭 `@/*` → `src/*` 사용 가능.
- 클래스명 조합은 `cn()` (`clsx` + `tailwind-merge`).
- **분류·필드 규칙은 `.js` 구현 + `.d.ts` 선언** 쌍으로 관리합니다. 이유: 브라우저(TS)와 Node 스크립트(JS)가 **같은 구현**을 import 해야 하기 때문입니다. 규칙을 TS 파일로 옮기면 이 공유가 깨집니다.
- UI 문구는 **하드코딩하지 말고** `src/i18n/dict.ts`에 `ko`/`en` 동시 추가 후 `t("key")`.
- **언어 전환은 `LanguageProvider.setTarget` 경유** — `googtrans` 쿠키 갱신 + 리로드가 정석. Google 위젯 상태를 컴포넌트에서 직접 건드리지 말 것(위젯 UI는 숨김).
- **목표 언어 결정은 `src/i18n/index.tsx`의 `detectInitialTarget` 한 곳뿐** — 우선순위는 `?lang=` · 언어가 붙은 주소 → 직접 고른 언어 → 접속 국가(KR 한국어 · JP 일본어 · CN 중국어 · 그 밖은 영어, 2026-12-31) → 브라우저 언어(국가를 모를 때). 영어 글 주소(`/hub/post/…` 등)는 국가와 상관없이 영어. `dev.html` 등에 언어를 정하는 인라인 스크립트를 다시 만들지 마세요. 2026-10에 `<head>` 스크립트와 앱이 서로 다른 규칙을 써서 "영어 브라우저에서 KO를 눌러도 영어로 돌아가는" 장애가 있었습니다(`scripts/smoke-lang.mjs`가 회귀 방지).
- **브랜드/제품명**(Xconda, 툴 이름 등)은 번역 대상에서 제외하기 위해 `<span className="notranslate">`로 감쌈. 신규 브랜드 텍스트도 동일 처리.
- 디자인 토큰은 `src/index.css`의 `@theme`에 추가하고 Tailwind 클래스로 사용(`bg-ink-950`, `text-volt-400` …).
- 새 컴포넌트는 `volt.tsx`(프리미티브)와 `common.tsx`(콘텐츠 공용) 중 맞는 쪽에 넣고, 없을 때만 새 파일.

### 13.3 Tailwind 주의사항

`src/index.css` 첫 줄:

```css
@import "tailwindcss" source("../src");
```

**스캔 범위는 `src/` 로 제한**합니다(2026-10-26 ①-6 에서 미사용 프로토타입 `redesign-xconda-website-ui/` 를 삭제했지만, 이 줄은 그대로 두세요). 범위를 넓히면 저장소 루트의 정적 가이드 HTML(`user-guide.html`) 등에 쓰인 클래스까지 CSS 에 섞여 커집니다.

---

## 14. 자주 하는 작업 레시피

| 작업 | 고치는 곳 |
|---|---|
| **UI 문구 추가/수정** | `src/i18n/dict.ts` (ko·en 동시) → `t("키")` 사용 |
| **툴사용법 글 고치기·추가** | `src/content/stepGuides.data.json`(한국어)과 `stepGuides.{en,ja,zh}.json`(번역) + `assets/guides/steps/packs`·`thumbs`. 자세한 내용은 `HUB-REDESIGN-QA.md` 맨 아래 |
| **새 툴 카드 추가** | `src/content/tools.ts`(`BASE_TOOLS`) + `src/content/tools.en.ts`(`TOOL_EN`), 커버 이미지는 `assets/img/tools/`(상대경로) |
| **툴 상세 매뉴얼 추가** | `src/content/toolGuides.ts` (`TOOL_GUIDES[slug] = { ko: Block[], en: Block[] }`) |
| **툴 공식 영상·현재 HTML 연결** | `src/content/driveGuides.json` 카탈로그와 `src/content/toolVideos.ts`·`htmlGuides.ts` → `src/content/siteAssets.ts` 의 같은 출처 경로. Drive 링크를 만들지 않음 |
| **현재 가이드 자산 재생성** | 원본 다운로드 후 `node scripts/import-current-guides.mjs <raw-dir> assets/guides/current`; 원본 폴더는 커밋하지 않음. 이 스크립트가 head 까지 만듭니다(canonical · hreflang · description · JSON-LD — `src/content/currentGuides.js`) |
| **현재 가이드 색인·노출 점검** | `node scripts/refresh-current-guides.mjs --check`(head 규칙) + `npm run test:unit`. 개발 요청(프록시 `/hub/assets/*`, Worker `pass:assets`, GSC 재수집)은 `reports/current-guides-indexing-20261130.md` (비공개 보관) |
| **현재 가이드 head 만 다시 쓰기(원본 없이)** | `node scripts/refresh-current-guides.mjs` — 이미 커밋된 96개 + 색인 5개의 head 만 문자열 치환으로 갱신합니다(본문·CSP·이미지는 그대로, 멱등). `--check` 는 쓰지 않고 "갱신 필요" 만 보고합니다(테스트가 이걸로 회귀를 막습니다). 2026-11-30 처럼 Drive 원본이 없을 때 쓰세요 |
| **Q&A No 81–91 스냅샷·번역 재생성** | `node scripts/apply-notion-qna-connector.mjs` → `node scripts/apply-qna-translations.mjs` → `node scripts/apply-qna-qc-allow.mjs` → `npm run build` |
| **툴 사용법 섹션에 노션 글 반영** | 노션에 `Type=가이드`, `Tool` = 툴 이름(`tools.ts`의 `name`과 대소문자 무시 비교) 으로 글 작성 |
| **섹션 추가** | ① `src/content/types.ts` `EntryType` ② `classify.js`(`TYPE_ALIASES`·`SECTION_LABELS`) ③ `ContentContext`(그룹·정렬) ④ `App.tsx`(배치) ⑤ `Nav.tsx` `LINKS` ⑥ `SearchOverlay.tsx` `Kind` ⑦ `dict.ts`(`nav.*`, `section.*`) ⑧ 테스트 |
| **노션 속성 추가** | ① `src/content/fields.js`(별칭 키) 또는 `classify.js`(분류 관련) ② `src/notion.ts` `mapPage` ③ `scripts/notion-snapshot.mjs`(행 추출 · 요약) ④ `src/content/types.ts` `Entry` ⑤ 테스트 + `NOTION_SETUP.md` 표 갱신 |
| **분류 규칙 변경** | `src/content/classify.js` **한 곳만** → `npm run test:unit` (사이트·스크립트 동시 반영) |
| **영어 허브를 `www.xconda.ai/hub/` 로 옮기기(켜기/끄기)** | `src/content/seo.js` `LOCALE_BASE_URLS.en` 한 줄 → `npm run build`. **제품 사이트 프록시가 먼저** 열려 있어야 함(`npm run proxy:check` 로 확인). **2026-11-17 켬** (`"https://www.xconda.ai/hub/"`). 되돌리려면 `""` 로 바꿔 다시 빌드·배포(스위치를 끄면 영어 주소는 즉시 `hub.xconda.ai/en/` 로 돌아감). 조건·순서: `reports/en-hub-subdirectory-handoff-20261114.md` |
| **영어 예전 주소(`hub.xconda.ai/en/*`)를 서버 301 로** | `hub-redirect-worker/`(Cloudflare Worker). **코드만 준비됨 · 지금 구성에서는 배포 불가**(2026-11-23) — `xconda.ai` DNS 가 Route 53 이라 Cloudflare 라우트를 걸 수 없음. **2026-11-26 — B안(Cloudflare 이전)으로 확정.** DNS·존 작업 요청서(레코드 보존 표 · 확인 명령 · 롤백 · 슬랙 문안): `reports/cloudflare-migration-request-to-taeyun-20261126.md` (비공개 보관). **DNS 전수 조사 완료(2026-11-26)** — Route 53 내보내기 + 네임서버 실측 대조, 23레코드 빠진 것 0: `reports/dns/xconda-ai-dns-inventory-20261126.md` (비공개 보관) (레코드별 Cloudflare 입력 방식 · `media`/`ml`/SendGrid 위험 · 후이즈 NS 위임 절차). **2026-11-30 — 존 이전 완료**(존 생성 · 전 레코드 회색 구름 입력 · 후이즈 NS 교체, 태윤 님 12:10 회신). Worker 는 배포 가능(`WORKER_DEPLOYABLE = true`)하지만 `hub` 가 회색 구름인 동안은 요청 0건 — 관찰 점검은 hub 주황 + SSL `Full` 전환 **후에만** 가능. 남은 순서·답변 문안: `reports/dns/migration-status-20261130.md` (비공개 보관). 아래는 도메인이 Cloudflare 에 있을 때의 절차: `wrangler.toml` 의 `MODE` 를 `observe` 로 배포 → `npm run redirect:check` 가 "켜도 안전합니다" → `on`. 제품 사이트 프록시가 `x-hub-origin-key` 헤더를 보내야 함(없이 켜면 `/hub/` 무한 반복). 끄기: `MODE = "off"` 배포. 영어 허브 스위치를 끌 때는 **Worker 를 먼저** 끕니다. 순서: `reports/en-hub-subdirectory-handoff-20261114.md` 5-2 |
| **`xconda.ai` DNS 현황 보기·이전 대조** | 기준선: `reports/dns/xconda-ai-dns-inventory-20261126.md` (비공개 보관) (Route 53 내보내기 사본 `reports/dns/route53-export-20261126.json`). `media`·`ml`·`em3890` 포함 전 레코드를 먼저 **회색 구름(DNS only)** 으로 옮기며(`ml` 은 이전 전부터 503 상태), 이전 전후 비교는 인벤토리 §3 의 PowerShell 블록으로 `dns-before.txt`/`dns-after.txt` → `Compare-Object` (`NS`·`SOA` 교체 및 `media`·`ml` 의 Alias→`CNAME` 표기만 다르면 성공). `dig` 없는 PC 는 `Resolve-DnsName -Server 8.8.8.8` |
| **허브에 리다이렉트·WAF·캐시 규칙이 걸렸는지 확인** | `npm run hub:headers` (`scripts/check-hub-headers.mjs`). 홈·`/ja/`·`/zh/`·목록·영어 예전 주소(`/en/qna/<글>/`)·`robots.txt`·`llms.txt`·`sitemap.xml`·`notion-content.json`·`assets/*`·IndexNow key 파일을 **리다이렉트 없이 200** 으로 받는지, `x-robots-tag: noindex`·`set-cookie`(로그인 미들웨어)가 없는지, `assets/*` 의 `content-type` 이 HTML 이 아닌지, 캐시 TTL 이 HTML 10분·자산 1시간 이내인지 봅니다. `--json` 으로 티켓·슬랙 첨부용 출력. **Cloudflare 대시보드의 규칙 목록(Bulk Redirects·WAF)은 API 토큰 없이는 볼 수 없어, 이 점검은 응답으로 드러나는 것만 봅니다.** 연결이 끊기는 환경(샌드박스·사내망)에서는 "네트워크 차단"으로 따로 알려 줍니다(서버 규칙 문제와 구분) |
| **로고(마크·파비콘) 교체** | 화면 로고는 **대표가 준 워드마크 이미지를 그대로** 씁니다 — `src/components/volt.tsx` 의 `<Logo>` 가 `assets/img/logo/xconda-wordmark-ink.png`(268×64)를 `<img>` 로 띄웁니다. 원본 `xconda-wordmark-official.png` 은 투명 배경의 **흰색**이라 흰 헤더에서 "conda" 가 사라지므로, 같은 원본에서 글자 획만 잉크색(#0B0B0B)으로 바꾼 사본을 화면용으로 둡니다(마크 옐로·글자 모양·비율은 원본과 동일). 두 파일 모두 `en/assets/img/logo/` 사본도 같이 갱신하고, `scripts/ui/branding.spec.ts` 의 SHA-256·크기 검사를 새 파일로 바꿉니다. 파비콘·OG·구조화 데이터는 계속 SVG 마크(`xconda-mark.svg`, `xconda-favicon.svg`, `xconda-logo-512.png`)를 씁니다 — 전 페이지 인라인 파비콘은 커밋된 HTML 671개에 박혀 있어 파비콘을 바꾸면 HTML 도 일괄 치환해야 합니다. **2026-11-24**: 예전 CSS 토큰(`--color-volt-400: #806000`, 올리브) 대신 대표 제공 원본을 직접 쓰도록 교체 |
| **Q&A 챗봇(오른쪽 아래 "질문하기") 답이 엉뚱할 때** | `src/content/chatSearch.js` 의 `SAME_WORDS`(같은 뜻 표기) · `EXPAND`(질문에 덧붙일 말) · `HINTS`(글 Slug 별 검색 힌트)를 고치고 `scripts/chatSearch.test.mjs` 에 질문 예시 추가 → `npm run test:unit`. 화면은 `src/components/ChatBot.tsx`, 문구는 `dict.ts` 의 `chat.*`. AI·API 키 없이 사이트가 읽은 Q&A·공지·툴 사용법 글의 요약을 그대로 보여 주므로, 노션 글을 고치면 답변도 함께 바뀝니다 |
| **Q&A 챗봇 AI 요약 켜기/끄기** | `qna-bot-worker/`(Cloudflare Workers AI · 키 불필요) 를 `npx wrangler deploy` 로 배포 → 나온 주소를 `src/content/qnaAi.ts` 의 `QNA_AI_ENDPOINT` 에 적어 main 에 합침. 끄기: `""` 로 되돌림. 한도 초과·오류면 챗봇은 자동으로 검색 답변만 보여 줌. 상세: `qna-bot-worker/README.md` §0 |
| **디자인 토큰/색 변경** | `src/index.css` `@theme` |
| **디버그: 노션 없이 보기** | `?notion=off` (샘플 모드) |
| **디버그: 다른 노션 페이지로 보기** | `?notion=<페이지 URL 또는 32자리 ID>` |
| **스냅샷만 강제 재생성** | `node scripts/notion-snapshot.mjs --out notion-content.json --force` (`--heartbeat-min <분>` 으로 하트비트 조절) |

---

## 15. 알려진 이슈와 함정

| # | 이슈 | 상태 / 대응 |
|---|---|---|
| 1 | **GitHub `schedule`이 정시 실행을 보장하지 않음** (실측 2~8시간 간격) | 외부 스케줄러 → `workflow_dispatch` 5~10분 호출로 우회 중. 스케줄러/토큰 만료 시 수 시간 지연으로 **되돌아감** |
| 2 | **무료 공개 프록시 `notion-api.splitbee.io`의 `/table` 경로가 500** | 서버 스냅샷 방식으로 전환 완료. 프록시는 보조 수단(8초 타임아웃)으로만 사용 |
| 3 | ~~**Google Drive 영상의 CSP 차단** (`frame-ancestors`) — 서버에서 우회 불가~~ | **2026-11-18 해결 · 2026-11-30 1080p 재갱신**: 현재판 HTML 96개·활성 MP4 65편을 `assets/guides/current/` 로 sanitize해 같은 출처에서 제공합니다(`20_Turn_Video` KO/EN 1080p 신규, 22개 주제 1080p 교체 — `17_Turn`은 11-29 선반영, `23_01~23_10` 기존 720p 유지). 앱·모달은 `<iframe>`/`<video>`로 페이지 안에서 열고, Drive `/view`·`/preview` 링크는 쓰지 않습니다 |
| 4 | `scripts/notion-snapshot.mjs`가 **Notion 비공개 API**(`www.notion.so/api/v3`)에 의존 | 공식 지원 API가 아님 → 노션이 바꾸면 동기화가 깨질 수 있는 **단일 취약점**. 증상: 스냅샷 실패, Summary에 HTTP 오류 |
| 5 | 표(데이터베이스)를 **2개까지만** 읽음 (메인 표 + 허브 Q&A 표) | 그 밖의 표는 무시됨 → `NOTION_DATABASE_ID` · `NOTION_FAQ_DATABASE_ID`(뷰) · `NOTION_FAQ_DATA_SOURCE_ID`(데이터 소스)로 지정하거나 표를 합치기 |
| 6 | 노션에 직접 업로드한 이미지의 서명 URL은 약 1시간 후 만료 | 만료되지 않는 notion.so 프록시 주소로 변환(`fields.js` `signNotionImage`) + `coverFallback`. 장기 노출 커버는 외부 URL 권장 |
| 7 | ~~`redesign-xconda-website-ui/` 미사용 프로토타입~~ | **2026-10-26 ①-6 에서 삭제** — `src/` 가 같은 화면의 정본이라 중복. 필요하면 `git log --all -- redesign-xconda-website-ui` 로 되살립니다 |
| 8 | **현재 가이드(`assets/guides/current/`) head 는 손으로 고치지 말 것** — canonical·hreflang·description·JSON-LD 가 101개 파일에 박혀 있어 손 편집은 곧 서로 어긋남 | `node scripts/refresh-current-guides.mjs` 로 다시 씁니다(멱등). 규칙은 `src/content/currentGuides.js` 한 곳. 테스트(`scripts/html-guides.test.mjs` 11개)와 `--check` 가 회귀를 막습니다. **2026-11-30 부터 색인 대상** — `manuals/`(날짜별 보관본)는 계속 noindex 입니다 |
| 9 | 저장소 첫 화면(`README.md`)은 요약만 | 상세는 본 문서(`HANDOFF.md`), 운영은 `NOTION_SETUP.md`. README 의 링크·명령은 `scripts/docs.test.mjs` 가 실제 파일·`package.json` 과 대조합니다 |
| 10 | `src/i18n/dict.ts`가 모듈 전역 `_current` 언어를 둠 | 비 React 유틸(날짜 포맷)이 언어를 참조하기 위한 의도된 설계. SSR 없음 |
| 11 | 루트 `index.html`(약 507 KB)이 저장소에 커밋됨 | 의도된 설계(Pages 브랜치 배포). 히스토리가 커지면 Pages Actions 배포로 전환 검토 |
| 12 | **언어 전환 시 페이지 리로드** (Google 번역 위젯 제약) | 위젯은 쿠키를 리로드 시점에 읽어 적용. EN/JA/ZH 전환은 재로딩됨(단일 파일이라 빠름). 리로드 없이는 동적 재번역이 불안정해서 의도적으로 유지 |
| 13 | **EN 모드 노션 본문은 기계번역** (정제 영문이 아님) | 노션에 `Title EN`/`Summary EN`/`Author EN`을 채우면 정제 영문 우선 표시(`localizeEntry`), 미충족 분만 Google 번역. 본문(`Block[]`)은 노션 EN 필드가 없어 항상 기계번역 |
| 14 | **브라우저 자체 번역**(크롬 "한국어 항상 번역" 등)이 KO 화면을 다시 영어로 바꿀 수 있음 | 사용자가 KO를 **직접** 고른 경우 + 브라우저 선호 목록에 한국어가 있어 KO로 감지된 경우에 `<html translate="no">` + `<meta name="google" content="notranslate">`로 잠금(`applyDocumentLanguage`). 지원하지 않는 언어라 KO 원문으로 떨어진 경우만 크롬 번역 제안을 막지 않음 — 의도된 동작 |
| 15 | **글 주소·미리보기 반영 지연** — 노션을 고쳐도 `/post/{slug}/` 페이지·sitemap·공유 미리보기는 **동기화 워크플로가 돌아야** 바뀜. 카카오·X·Google 은 미리보기를 캐시함 | 반영 시간은 9.2 와 같습니다. 캐시는 카카오 공유 디버거 · X 카드 검증기 · Google Search Console **URL 검사 → 색인 생성 요청**으로 갱신. Slug 를 바꾸면 옛 주소는 404 가 되므로 **Slug 는 발행 후 바꾸지 않기** |
| 16 | **노션 공개 API 의 레이트리밋(`HTTP 429` · Cloudflare `Error 1015`)** — 2026-11-08 05:13Z~11-10 00:53Z, 44시간 동안 동기화가 **매 실행 실패**해 그 사이 쓴 글이 사이트에 올라가지 않았음. 5분 주기 동기화가 실행마다 글 40여 건 + Q&A 70여 건의 **본문을 매번 새로** 요청해 노션 쪽 제한에 걸린 것 | **본문 재사용**으로 해결 — 행의 `__modified`(노션 `last_edited_time`)가 그대로면 이전 스냅샷 본문을 그대로 씀(`reusableBody` · `loadHubQna` 의 `previous` 캐시). 요청 수 100+/회 → 평시 5~6/회. 429 는 `Retry-After` 를 존중해 길게 재시도. **수정 시각을 모르면 재사용하지 않음**(안전한 쪽) |
| 17 | **실패한 동기화가 초록불로 보였음** — `continue-on-error` 때문에 스냅샷이 실패해도 워크플로 결론은 `success` | 이제 마지막 스텝이 실행을 **실패로 되돌리고**(`::error::` + exit 1), 실패 로그 마지막 20줄을 실행 요약에 남김. 저장소 `Actions` 목록에서 빨간불이면 실제로 반영이 멈춘 상태 |
| 18 | **내용이 그대로여도 사이트 전체가 다시 배포되던 문제** — ①1시간 하트비트(1.5MB 스냅샷 재커밋, 하루 24회) ②Q&A 답변이 일부만 읽혀 비었다가 되돌아오는 **요동 커밋**(표본 30쌍 중 8쌍, 바뀐 속성 43건 중 42건이 `Summary`) | ①하트비트 폐지 — **콘텐츠가 바뀔 때만** 커밋·배포, 생존 신호는 Actions 상태로 ②읽기 실패/빈 본문이면 **이전 스냅샷 본문·답변을 그대로 유지**(`previousBodyOf` · `previousQnaRow`, `report.kept`) ③본문 재사용(#120)으로 요청 100+/회 → 평시 5~6/회 |
| 19 | **jsdom 은 미디어 재생을 구현하지 않음** — `video.play()` 가 `undefined` 를 돌려주는데 `play().catch(...)` 로 받으면 `TypeError` 가 React 루트까지 올라가 앱이 마운트되지 않고, 스모크는 `#top h1` 단언에서 멈춤(2026-11-30 main 사이트 빌드 4회 연속 실패의 원인) | 배지는 반환값이 Promise 일 때만 `.catch` 를 붙입니다(`src/components/volt.tsx`). 스모크 하네스 6개는 `HTMLMediaElement.prototype.play/pause/load` 폴리필을 각자 둡니다 — **하나를 새로 만들 때 빠뜨리면 그 하네스만 죽습니다**. `scripts/html-guides.test.mjs` 테스트 #11 이 폴리필 6개와 배지 방어를 동시에 검사합니다. jsdom 기본 UA 는 크롤러로 판정되므로 하네스는 Chrome UA 를 고정해야 합니다(`isCrawlerUA`) |

---

## 16. 트러블슈팅 플레이북

| 증상 | 가장 흔한 원인 | 조치 |
|---|---|---|
| 노션에 썼는데 사이트에 안 나옴 | ① `Published` 미체크 ② 스냅샷이 아직 안 만들어짐 ③ 다른 표에 작성 | Actions → 최근 **Notion 동기화** → **Summary** 확인 → `Run workflow` |
| 배지가 `Notion 동기화 지연`(노란 점) | 마지막 스냅샷이 90분 이상 경과 (스케줄러 중단 또는 cron 지연) | `Run workflow`로 즉시 반영 + 외부 스케줄러 상태/토큰 만료 확인 |
| 🔄 "지금 동기화"를 눌러도 새 글이 안 옴 | 정상 동작입니다. 🔄는 **만들어진 스냅샷을 다시 읽을 뿐** | 서버 동기화(Actions) 실행 필요 |
| 사이트가 샘플 콘텐츠로 보임 | 연동 실패(스냅샷 없음 + 프록시 장애) 또는 `?notion=off` 상태 | `?notion=off` 해제, `notion-content.json` 존재 확인, Actions 로그 |
| 글이 엉뚱한 섹션에 들어감 | 노션 `Type` 값이 그대로 반영된 것(자동 이동 안 함) | 노션에서 `Type`을 `공지·뉴스·가이드·블로그·FAQ`로 지정. 규칙 자체를 바꾸려면 `classify.js` |
| 썸네일이 안 나옴 | `Cover` · 페이지 커버 · 본문 이미지 모두 없음 | Summary의 `썸네일` 열 / `⚠️ 확인 필요` 확인 → `Cover`에 외부 이미지 URL |
| 작성자가 안 보임 | `Author` 속성 누락 또는 사람(Person) 속성에 계정 참조만 있음 | **텍스트** 속성의 `Author`(또는 `작성자`) 사용 |
| 소스를 고쳤는데 사이트가 그대로 | `index.html` 갱신 안 됨 | main에 push했는지, **사이트 빌드** 워크플로가 성공했는지 확인. 로컬은 `npm run build` |
| 스냅샷 생성 실패(Summary에 HTTP 오류) | ① `HTTP 429`/`Error 1015` = **노션 레이트리밋**(가장 흔함) ② 노션 비공개 API 변경 ③ 페이지 미게시 / 표 없음 | ① 15분 뒤 `Run workflow` — 반복되면 실행 주기를 10분 이상으로 ② Summary의 확인 순서 1~4 ③ #4 취약점 점검 |
| Actions 실행이 **빨간불**인데 사이트는 멀쩡함 | 스냅샷 생성만 실패 → 사이트는 직전 정상 스냅샷 유지 | 정상 동작입니다. 빨간불은 "그 이후 노션 변경이 반영되지 않았다"는 뜻 — 원인 해결 후 `Run workflow` |
| Actions가 커밋을 안 만듦 | **정상** — 내용이 같으면 커밋하지 않음 | 요약의 `유지 (변경 없음)` 확인. 강제 갱신은 `--force` |
| `npm run build` 후 `index.html`이 더러워짐 | 커밋된 산출물이 소스와 달랐음 | 의도된 변경이면 커밋, 아니면 이전 산출물이 어떤 소스에서 만들어졌는지 확인 |
| 노션에 글을 올렸는데 `/post/…/` 주소가 404 · 목록에만 보임 | 발행 조건 미충족: `Slug` 가 비었거나 영문 소문자·숫자·하이픈이 아님, 또는 `SEO 준비됨` 이 체크되지 않음 | 동기화 워크플로 **Summary** 의 "주소 없음" 사유 확인 → 노션에서 Slug·`SEO 준비됨` 입력 → 동기화 실행 |
| 카카오·X 공유 미리보기가 옛 제목·이미지 | 플랫폼 캐시 | 「15. 알려진 이슈」 14번의 공유 디버거에서 재수집. 그래도 같으면 해당 페이지의 `<meta property="og:…">` 확인 |
| 사이트맵에 내린 글이 아직 있음 | 동기화 전 | 노션에서 `Published` 해제 → 동기화 실행 → `sitemap.xml` 에서 빠졌는지 확인 |
| 글 주소 · 도메인이 다름 | 실제 접속 주소가 `SITE_URL` 기본값(`https://hub.xconda.ai/`)과 다름 | 저장소 Variables 에 `SITE_URL` 등록 후 **사이트 빌드** 수동 실행 → canonical·sitemap 이 새 주소로 바뀌는지 확인 |
| 사이트가 안 열림 — "서버를 찾을 수 없음" (`github.io` 주소도 `hub.xconda.ai` 로 넘어간 뒤 실패) | `hub.xconda.ai` DNS 레코드가 없거나 잘못됨 (Pages 커스텀 도메인은 등록돼 있음) | Route 53 에 CNAME `hub` → `hanahchafilmaker.github.io` 가 있는지 확인(`dig +short CNAME hub.xconda.ai`). 저장소 Settings → Pages 의 DNS check 가 성공인지 확인 — 「10.3 배포」 |
| 브라우저에 "안전하지 않음" · Settings → Pages 의 **Enforce HTTPS** 가 비활성 | DNS 연결 직후라 인증서 발급 전 | 보통 1시간 이내 자동 발급 후 체크. 1시간이 넘도록 그대로면 커스텀 도메인을 Remove → 다시 Save 해 재발급 |
| 사이트가 다시 `github.io` 주소로 열림 · Settings → Pages 의 도메인 칸이 비어 있음 | 루트 `CNAME` 파일이 지워지거나 바뀜 | Settings → Pages 에서 `hub.xconda.ai` 다시 저장 (또는 `CNAME` 파일을 `hub.xconda.ai` 한 줄로 복구) |
| 현재 가이드 문서·영상이 안 열림 | 같은 출처 자산 경로 또는 sanitize 산출물 누락 | `assets/guides/current/manifest.json` 과 `src/content/siteAssets.ts` 의 경로를 확인하고 `node scripts/import-current-guides.mjs <downloaded-raw-dir> assets/guides/current` 로 재생성. 외부 Drive 링크는 더 이상 사용하지 않음 |
| KO를 눌렀는데 리로드 후 영어(또는 일·중)로 돌아감 | 2026-10-11 이전 빌드의 버그(브라우저 언어가 en/ja/zh면 `<head>` 스크립트가 `googtrans` 쿠키를 다시 쓰고 앱이 쿠키를 저장값보다 먼저 믿음) — 수정 완료 | 배포된 `index.html`이 최신인지 확인(옛 파일엔 `translate_a/element.js` `<script>` 태그가 HTML에 직접 있음). 개발자도구에서 `localStorage['xconda-lang']`(직접 고른 언어)·`googtrans` 쿠키 확인. 회귀 확인은 `npm run test:smoke`(`smoke-lang.mjs`) |
| 한국(구글/크롬) 계정인데 일본어로 열림 | 웹사이트는 구글 계정 언어를 읽을 수 없음 — 사이트가 보는 건 직접 고른 언어(`xconda-lang`)와 브라우저 선호 목록뿐. 예전 코드는 `navigator.language`(UI 언어) 하나만 봐서 UI ja + 선호 ko 인 경우를 놓쳤고, KO 감지 시에도 직접 고르기 전엔 크롬 자체 번역 잠금이 안 걸려 내장 번역이 일본어로 바꿀 수 있었음 (수정 완료) | 크롬 `chrome://settings/languages`에서 한국어 최우선인지 + 상단 토글이 KO인지 확인. 그래도 일본어면 KO 한 번 클릭(직접 선택으로 저장·잠금). 회귀 확인은 `smoke-lang.mjs` 케이스 8 |
| `www.xconda.ai/hub/` 로 들어갔는데 **제품 사이트 첫 화면**(`/?lang=en`)이 뜸 | 영어 홈·목록에 허브 앱 이동 스크립트(`data-hub-entry`)가 남아 있음 = `LOCALE_BASE_URLS.en` 스위치가 꺼진 빌드 | `src/content/seo.js` 의 스위치가 `"https://www.xconda.ai/hub/"` 인지 확인 → `npm run build` → 배포. 확인: `npm run proxy:check` 의 "허브 앱 이동 없음" |
| `www.xconda.ai/hub/` 가 "리디렉션 횟수가 너무 많습니다" 로 안 열림 | 예전 주소 301 Worker 가 제품 사이트 프록시의 요청까지 301 함(프록시가 `x-hub-origin-key` 를 안 보내거나 값이 `ORIGIN_KEY` 와 다름) | **즉시** `hub-redirect-worker/wrangler.toml` 의 `MODE = "off"` 로 `npx wrangler deploy`(또는 Cloudflare 대시보드에서 Worker 라우트 삭제). 그 뒤 `observe` 로 올려 `npm run redirect:check` 로 원인 확인 |
| `www.xconda.ai/hub/manuals/…` 가 404 | 매뉴얼 폴더는 프록시(`/hub/*`)에 포함되지 않음 (GitHub Pages 쪽 라우트는 언어 폴더만 넘김) | 정상입니다. 앱의 "전체 화면 가이드" 링크는 원본 주소(`hub.xconda.ai/manuals/…`)로 엽니다. 새 링크를 만들 때도 `HUB_MANUALS_BASE_URL`(`src/content/seo.js`)을 쓰세요 |
| `www.xconda.ai/hub/sitemap.xml` 이 404 · `hub.xconda.ai/en/sitemap.xml` 도 404 | 영어 사이트맵은 스위치를 켠 빌드에서만 생김(`en/sitemap.xml`) | 스위치를 켜고 빌드·배포했는지 확인. 배포 후 `https://www.xconda.ai/hub/sitemap.xml` 이 열리면 Search Console(`xconda.ai` 속성)에 제출 |
| **언어별 주소가 404** — `hub.xconda.ai/ko/` · `/kr/` · `www.xconda.ai/hub/ja/` · `/hub/zh/` · `/hub/ko/` (2026-12-02 제기) | 이 주소들은 폴더가 없습니다. 허브는 **한국어가 접두사 없는 루트**(`SITE_LANGS` ko `prefix: ""`)이고, 영어 허브 프록시(`/hub/*`)는 `hub.xconda.ai/en/*` 만 넘깁니다. `kr` 은 나라 코드라 어느 사이트에도 없습니다(제품 사이트 한국어는 `/ko/`). 브라우저 주소창이 언어 토글로 안 바뀌는 것은 설계(`src/i18n/index.tsx` › `setTarget`) — 정리문: `reports/hub-language-url-prefix-question-20261202.md` (비공개 보관) | 2026-12-02 부터 `404.html` 의 `data-hub-alias` 스크립트가 **사람을 실제 주소로 보냅니다**(`/ko/qna/x/` → `/qna/x/`, `/hub/ja/` → `hub.xconda.ai/ja/`). 그래도 404 면 ① 캐시된 옛 404.html(하드 새로고침) ② `www.xconda.ai/hub/<코드>/` 는 제품 사이트 프록시가 허브의 404 본문을 그대로 돌려줘야 동작(2026-12-02 배포 후 실측: 동작) ③ 번역이 없는 글의 `/ja/qna/<slug>/` 는 의도된 404(사전에 번역을 넣고 빌드). 회귀 테스트: `scripts/seo.test.mjs` › 「언어 별칭」 4건 (순수 함수 · 404.html 인라인 자기완결 · 실제 주소 무시) |
| EN/JA/ZH 전환했는데 일부가 한국어로 남음 | ① Google 번역 미적용(쿠키/리로드) ② `notranslate`로 고의 제외(브랜드명) ③ 지연 로딩 영역의 번역 지연 | ① 쿠키·재방문 확인 ② `notranslate` 의도 확인 ③ 재로딩. `googtrans` 쿠키값은 `/ko/<언어>` |

---

## 17. 운영 런북

### 17.1 일상 (콘텐츠 운영자)

1. 노션에 글 작성 → `Type` 지정 → `Published` 체크
2. 저장소 Actions 의 「Notion 동기화」 마지막 실행 시각 확인
3. 즉시 반영이 필요하면 Actions → **Notion 동기화** → `Run workflow`
4. 글을 검색·공유용 주소로 열고 싶으면 노션 **Slug**(영문 소문자·숫자·하이픈, 예: `flexboard-storyboard`)를 입력하고 **SEO 준비됨** 을 체크 (반영 후 `/post/flexboard-storyboard/`)
5. 허브 도메인 `hub.xconda.ai` 이 연결되면 canonical·sitemap 은 기본값으로 맞습니다. 다른 주소로 바꿀 때만 개발자가 `SITE_URL` 을 등록

### 17.2 주간 (개발자)

- [ ] Actions 실행 이력에 **실패**가 없는지
- [ ] 외부 스케줄러(예: cron-job.org) 최근 응답이 **204**인지 (401이면 토큰 만료 → 재발급)
- [ ] Summary의 `⚠️ 확인 필요` 항목이 줄고 있는지(운영자에게 전달)
- [ ] Pages 사이트가 최신 `index.html`을 서빙하는지

### 17.3 월간

- [ ] GitHub PAT 만료일 확인(스케줄러용)
- [ ] 의존성 업데이트 검토(PR로 분리, `npm ci` 재현성 확인)
- [ ] `notion-content.json` 용량 추이(현재 약 180 KB / 글 15건)

### 17.4 장애 대응 우선순위

1. **사이트가 아예 안 뜸** → `index.html` 커밋 상태 / Pages 워크플로(`pages build and deployment`) 확인 / `hub.xconda.ai` DNS 조회 · 루트 `CNAME` 파일 존재 확인
2. **콘텐츠가 안 바뀜** → Notion 동기화 워크플로 마지막 성공 시각 → 실패면 Summary 확인
3. **분류/표시 이상** → `npm run test:unit` → `smoke-sections` 결과 확인
4. **스타일 깨짐** → Tailwind 스캔 범위(`source("../src")`)와 `vite-plugin-singlefile` 인라인 결과 확인

### 17.5 긴급 롤백

```bash
git revert <문제 커밋>       # src 변경 롤백 → main 푸시 → 워크플로가 index.html 재생성
# 산출물만 되돌려야 한다면
git checkout <정상 커밋> -- index.html notion-content.json
```

---

## 18. 인수인계 체크리스트

### 18.1 계정 · 접근 권한

| 항목 | 내용 | 상태 |
|---|---|---|
| GitHub 저장소 `hanahchafilmaker/XCONDA_info` | write 권한(Actions 재실행, Variables 편집) | ☐ |
| Notion 워크스페이스 `silicon-mascara-c7d` | XCONDA_NEWs 페이지 편집 + **웹 게시(Publish)** 권한 | ☐ |
| GitHub **Fine-grained PAT** (Actions: Read and write, `XCONDA_info` 한정) | 외부 스케줄러가 `workflow_dispatch`를 호출하는 데 사용. **만료일 필수 기재** | ☐ |
| 외부 스케줄러 계정(예: cron-job.org) | 5~10분 주기 크론 잡 목록 · 최근 응답 로그 | ☐ |
| Cloudflare 계정 / `xconda-notion` Worker | **현재 미사용**(방법 A 운영). 사용 전환 시에만 필요 | ☐ (해당 없음) |
| 노션 Integration 토큰 | 방법 B 전환 시에만 필요(저장소에 없음) | ☐ (해당 없음) |

### 18.2 인수 시 반드시 확인할 것

- [ ] **외부 스케줄러가 실제로 살아 있는지** — Actions의 최근 실행이 `workflow_dispatch`로 규칙적(5~10분 간격)인가. (죽어 있으면 수 시간 지연 모드로 되돌아갑니다)
- [ ] 스케줄러 PAT의 만료일과 갱신 담당자
- [ ] 노션 XCONDA_NEWs 페이지의 **웹 게시** 상태와 편집 권한자
- [ ] `NOTION_PAGE_ID` / `NOTION_DATABASE_ID` Variables가 현재 페이지와 일치하는가
- [ ] Actions 두 워크플로의 최근 성공 실행

### 18.3 인계 문서 목록

| 문서 | 대상 |
|---|---|
| `HANDOFF.md` (본 문서) | 개발자 |
| `NOTION_SETUP.md` | 콘텐츠 운영자 (노션 연동 · 반영 속도 · 확인 순서) |
| `admin-guide.html`, `user-guide.html` | 관리자 / 최종 사용자 |

### 18.4 확인해야 할 미기재 사항 (인계자에게 물어볼 것)

- [ ] 제품/콘텐츠 의사결정자 연락처(공지 내용·툴 매뉴얼 승인권자)
- [x] Xconda 공식 SNS 계정 — 2026-11-15 갱신: EN은 Instagram·Threads·YouTube의 `xconda_official` 및 영어 Facebook, KO는 `xconda_korea` 및 한국 Facebook·X. JA/ZH는 기존 언어/문의처 정책과 같이 한국 계정으로 연결합니다. 정확한 이름·URL은 `src/content/socialAccounts.js`에서 관리합니다. 목록에 없는 네이버 블로그는 공개 채널 바로가기에서 제외하되 과거 뉴스의 채널 분류는 유지합니다.
- [ ] 현재 가이드 자산 재생성이 필요할 때만 원본 Drive 다운로드 권한 확인(커밋에는 원본 폴더를 넣지 않음)
- [ ] 커스텀 도메인 `hub.xconda.ai` 연결 확인 — ✅ Pages 커스텀 도메인 등록(2026-10-12) · ☐ DNS CNAME · ☐ HTTPS 강제 · ☐ 도메인 인증(권장) → 「10.3 배포」
- [ ] `xconda.ai` DNS(AWS Route 53) 관리 담당자 — 허브 레코드 변경 · 인증서 문제 시 연락처

---

## 19. 백로그 · 개선 제안

우선순위 높은 순(인수 후 검토 권장).

| 우선순위 | 항목 | 이유 |
|---|---|---|
| 높음 | **스냅샷 생성의 비공개 API 의존 제거** — 공식 Notion API + Integration 토큰을 Actions Secret으로 쓰는 방식으로 전환 | 현재 구조의 단일 취약점(#4). 토큰은 Secret이라 유출 위험 낮고, 스케줄러는 그대로 사용 가능 |
| — | ~~`README.md` 신설~~ (2026-10-25 완료) | 저장소 첫 화면에 진입점 추가 · 링크/명령은 `scripts/docs.test.mjs` 가 검사 |
| 완료 | ~~`redesign-xconda-website-ui/` 정리~~ (2026-10-26 ①-6 삭제) | `src/` 와 중복되는 옛 프로토타입 — 혼동 방지. 기록은 git 이력에 남습니다 |
| 중간 | `notion-content.json` 히스토리 비대화 → Pages를 **Actions 배포**로 전환 검토 | 저장소 용량 · 산출물 커밋 노이즈 제거 |
| — | ~~스모크 테스트를 CI에 연결~~ (2026-10-25 완료) | `build-site.yml` 이 게시 전에 `test:smoke` 를 실행 |
| 낮음 | 툴 상세 매뉴얼(`toolGuides.ts`)을 노션으로 이관 검토 | 운영자가 직접 수정 가능해짐(단, Notion 이미 19개 툴 구조와 중복 관리 이슈) |
| 완료 | **①-4 검수 진행률 도구** — `npm run i18n:progress`(현재 원문 수 × 3언어 진행률 + 검수 우선순위 리포트) | 원어민에게 "무엇이 남았는지" 를 숫자로 전달 |
| 완료 | **①-5 언어별 공유 카드** — 언어 홈 · 목록 · 커버 없는 글 44장(ko·en·ja·zh 각 11장) | 공유 미리보기에 그 언어의 제목이 나옵니다. `npm run og:cards` |
| 완료 | **①-1 본문 번역** — 본문이 있는 글 **20편 전부** + 당시 Q&A 73건(en·ja·zh) | 표·콜아웃·체크리스트까지 번역, Q&A 는 「게시용 출처」 블록 포함 |

---

## 20. 용어집

| 용어 | 뜻 |
|---|---|
| **허브(Hub)** | 이 사이트. 공지·뉴스·가이드·블로그·Q&A를 모아 보여주는 단일 페이지 |
| **스냅샷** | `notion-content.json`. Actions가 서버에서 노션을 읽어 만든 정적 JSON |
| **하트비트** | 내용이 같아도 60분에 한 번 `generatedAt`만 갱신하는 것(배지/낡음 판정용) |
| **낡음(stale)** | 스냅샷이 6시간 이상 경과 → 공개 프록시를 먼저 시도 |
| **지연(delayed)** | 마지막 동기화가 90분 이상 경과 → 배지가 노란 점 |
| **샘플 모드** | `?notion=off` 또는 연동 실패 시 `src/content/sample.ts`의 예시 콘텐츠로 동작 |
| **volt** | 브랜드 옐로 계열 디자인 토큰(`--color-volt-*`, `#ffd60a`) |
| **ink** | 다크 배경 토큰(`--color-ink-950` … `#0b0b0b`) |
| **공개 페이지(방법 A)** | 노션 페이지를 웹에 게시(Publish)해 토큰 없이 읽는 방식 — **현재 운영 방식** |
| **Worker 프록시(방법 B)** | Cloudflare Worker + Integration 토큰으로 비공개 DB를 읽는 방식 — 미사용 |

---

## 21. 부록 · 명령어 치트시트

```bash
# 개발
npm ci
npm run dev            # /dev.html
npm run build          # dist/dev.html → index.html (postbuild)
npm run preview        # 빌드 결과 미리보기

# 테스트
npm run test:unit      # 분류·필드·하트비트 + 섹션 배정 스모크
npm run test:smoke     # IIFE 번들 → jsdom 런타임 스모크

# 동기화
node scripts/notion-snapshot.mjs --out notion-content.json            # 변경 시에만 기록
node scripts/notion-snapshot.mjs --force --heartbeat-min 0            # 강제 재생성
gh workflow run notion-sync.yml --ref main                            # 원격에서 즉시 동기화
gh run list --workflow "Notion 동기화" --limit 10                      # 최근 실행
gh run view <run-id> --log-failed                                     # 실패 로그

# 사이트 확인
gh api repos/hanahchafilmaker/XCONDA_info/pages --jq '{cname, status, https_enforced}'   # 커스텀 도메인 · HTTPS 상태
dig +short CNAME hub.xconda.ai                                        # → hanahchafilmaker.github.io. 가 나와야 정상
open https://hub.xconda.ai/
#   ?notion=off                     → 샘플 모드
#   ?notion=<노션 URL 또는 32자리 ID> → 다른 공개 페이지로 보기
#   #post=<페이지ID>                 → 해당 글 모달로 열기
```

### 참고: 되돌려야 하는 것을 되돌리는 순간

- **노션 글 하나만 숨기고 싶다** → 노션에서 `Published` 체크 해제 → 다음 동기화(최대 호출 주기 + 2분)
- **사이트 전체를 예전 상태로** → `git revert` 후 main 푸시(자동 재빌드)
- **연동을 완전히 끄고 싶다** → `?notion=off`(브라우저 로컬) 또는 `VITE_NOTION_ENDPOINT` 제거 후 재빌드

---

**문서 끝.** 궁금한 점은 이 저장소의 Issues 또는 PR로 남겨 주세요. 코드에서 답을 찾아야 할 때는 먼저 `src/content/classify.js`(분류) → `src/notionPublic.ts`(읽기 경로) → `scripts/notion-snapshot.mjs`(서버 동기화) 순서로 보면 대부분 해결됩니다.
