# 영어 허브를 제품 사이트 하위 폴더로 — 개발자 전달 사항

- 작성일: 2026-11-14
- 근거: MHW 허브·블로그 이의 제기 검토 의견서 B안 (`reports/mhw-hub-blog-objection-review-20261114.md`)
- 대상: 제품 사이트(www.xconda.ai) 담당 개발자
- 범위: **영어만** 옮깁니다. 한국어·일본어·중국어는 `hub.xconda.ai` 그대로입니다.

## 1. 한 줄 요약

`www.xconda.ai/hub/*` 요청을 `hub.xconda.ai/en/*` 로 **리버스 프록시**해 주시면, 허브 쪽은 스위치 한 줄만 켜면 됩니다. 허브 쪽 준비는 끝났습니다.

> **2026-11-17 완료.** 프록시가 열린 것을 확인하고 스위치를 켰습니다. 확인 결과·켜진 결과·되돌리는 방법은 **5. 진행 기록**을 보세요.

## 2. 제품 사이트 쪽에서 해 주실 일

### 2-1. 프록시 규칙 (필수)

| 들어오는 주소 | 가져올 곳 |
| --- | --- |
| `https://www.xconda.ai/hub/` | `https://hub.xconda.ai/en/` |
| `https://www.xconda.ai/hub/<경로>` | `https://hub.xconda.ai/en/<경로>` |

조건:

1. **리다이렉트가 아니라 프록시**여야 합니다. 주소창에는 `www.xconda.ai/hub/…` 가 남고 응답은 200 이어야 합니다.
2. 원본으로 보낼 때 **Host 헤더는 `hub.xconda.ai`** 로 바꿔 주세요. GitHub Pages 는 Host 로 사이트를 찾기 때문에 `www.xconda.ai` 그대로 보내면 404 가 납니다.
3. **끝 슬래시**: `/hub` → `/hub/` 로 301 해 주세요. 페이지 안 링크가 상대 주소(`./qna/…`, `../../`)라서 슬래시가 없으면 링크가 깨집니다. 글 주소도 같습니다(`/hub/post/abc` → `/hub/post/abc/`).
4. 원본이 주는 `Location` 헤더를 고쳐 주세요. GitHub Pages 는 슬래시 없는 폴더 주소를 `hub.xconda.ai/en/…/` 로 301 하는데, 그대로 넘기면 방문자가 예전 주소로 샙니다. 3번을 프록시 앞단에서 처리하면 이 경우는 거의 생기지 않습니다.
5. 응답 본문은 **고치지 않습니다**. HTML 치환·스크립트 삽입 없이 그대로 넘겨 주세요. (제품 사이트의 GA4·태그를 넣어야 하면 4번 항목을 먼저 정한 뒤 알려 주세요. 허브에서 넣는 쪽이 안전합니다.)
6. `x-robots-tag: noindex` 나 로그인 미들웨어가 `/hub/*` 에 걸리지 않게 해 주세요.
7. 캐시는 짧게(5~10분 권장). 허브는 Notion 동기화로 수시로 다시 배포됩니다.
8. `/hub/sitemap.xml` 도 같은 규칙으로 넘어가면 됩니다(→ `hub.xconda.ai/en/sitemap.xml`). 별도 처리 없음.

Next.js 라면 `rewrites` 의 외부 주소 재작성, Cloudflare 라면 Worker 의 `fetch` 로 충분합니다. 예시(Cloudflare Worker):

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/hub") return Response.redirect(`${url.origin}/hub/${url.search}`, 301);
    const target = new URL(`/en/${url.pathname.slice("/hub/".length)}${url.search}`, "https://hub.xconda.ai");
    const res = await fetch(target, { method: request.method, headers: { accept: request.headers.get("accept") ?? "*/*" }, redirect: "manual" });
    const location = res.headers.get("location");
    if (location) {
      // hub.xconda.ai/en/… → www.xconda.ai/hub/…
      const next = new URL(location, target);
      if (next.hostname === "hub.xconda.ai" && next.pathname.startsWith("/en/")) {
        return Response.redirect(`${url.origin}/hub/${next.pathname.slice(4)}${next.search}`, 301);
      }
    }
    return new Response(res.body, res);
  },
};
```

### 2-2. 주소 확정 (필수 · 답변 필요)

허브 스위치에 넣을 주소가 **`https://www.xconda.ai/hub/`** 인지 **`https://xconda.ai/hub/`** 인지 알려 주세요. 제품 사이트가 실제로 응답하는(리다이렉트되지 않는) 쪽이어야 합니다. 허브의 제품 링크는 지금 `www.xconda.ai` 를 씁니다.

### 2-3. 프록시가 열린 뒤 확인

허브 저장소에서 아래를 돌리면 됩니다. 전부 ✅ 가 나와야 스위치를 켭니다.

```
npm run proxy:check                       # https://www.xconda.ai/hub/ 점검
npm run proxy:check -- https://xconda.ai/hub/
```

### 2-4. 검색·분석 (스위치를 켠 뒤)

1. **robots.txt**: 제품 사이트 `robots.txt` 에 `Sitemap: https://www.xconda.ai/hub/sitemap.xml` 한 줄 추가. `/hub/` 를 Disallow 하지 않는지 확인.
2. **Search Console**: `xconda.ai` 속성에 위 사이트맵 제출.
3. **GA4**: 영어 허브 페이지가 제품 사이트 도메인에서 열리게 됩니다. 허브의 GA4 측정 ID 가 제품 사이트와 같은 속성인지, 다르면 어느 쪽으로 볼지 나서영 님과 정해 주세요. 같은 속성이면 영어 허브 → 제품 페이지 이동이 같은 세션으로 이어집니다(그래서 영어 허브의 제품 링크에서는 UTM 을 뺐습니다).
4. **쿠키 동의 배너·공통 헤더**: 허브 페이지는 제품 사이트의 헤더·푸터·배너를 쓰지 않는 독립 HTML 입니다. 같은 도메인에서 열리니 배너가 필요하면 알려 주세요.

### 2-5. 예전 주소의 301 (선택 · 가능하면)

`hub.xconda.ai` 는 GitHub Pages 라 서버 301 을 못 냅니다. 허브는 대신 **canonical + 스크립트 이동**으로 처리합니다(3번 참고). `hub.xconda.ai` 앞에 Cloudflare 프록시(주황 구름)를 둘 수 있으면 `hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 301 규칙을 거는 편이 검색엔진에 더 분명합니다. **이때 프록시가 원본을 가져오는 요청까지 301 되면 무한 반복**이 되니, 프록시 요청은 규칙에서 빼야 합니다(예: Worker 가 붙이는 비밀 헤더가 있으면 통과).

### 2-6. 별건: 브랜치 빌드 실패

GitHub 체크 **"Workers Builds: xconda-info-news"** 가 PR 브랜치(#122~#126)에서 매번 실패하고 `main` 에서는 성공합니다. PR 은 `notion-worker/` 를 건드리지 않았습니다. Cloudflare 대시보드의 브랜치 빌드 설정(비프로덕션 브랜치 빌드 명령·환경 변수)을 봐 주세요. 저장소에서는 로그를 볼 수 없습니다.

## 3. 허브 쪽에서 이미 해 둔 것

스위치: `src/content/seo.js` 의 `LOCALE_BASE_URLS`

```js
export const LOCALE_BASE_URLS = { en: "" };                              // 지금 (꺼짐)
export const LOCALE_BASE_URLS = { en: "https://www.xconda.ai/hub/" };    // 켬
```

켜고 `npm run build` 후 커밋하면 아래가 한꺼번에 바뀝니다.

| 항목 | 켠 뒤 |
| --- | --- |
| 영어 페이지 canonical · og:url · 구조화 데이터 주소 | `www.xconda.ai/hub/…` |
| 모든 언어 페이지의 hreflang `en` · 언어 전환 링크(정적 페이지와 앱 모두) | `www.xconda.ai/hub/…` |
| 사이트맵 | 영어 주소는 `hub.xconda.ai/sitemap.xml` 에서 빠지고 `en/sitemap.xml`(= `www.xconda.ai/hub/sitemap.xml`)로 분리 |
| `llms.txt` 의 영어 허브 주소 | `www.xconda.ai/hub/` |
| 예전 주소 `hub.xconda.ai/en/…` 로 직접 온 방문자 | 같은 글의 새 주소로 이동(쿼리·해시 유지 → 공유 링크의 UTM 보존) |
| 영어 홈·목록 페이지 | 허브 앱으로 넘기지 않고 정적 페이지 그대로 표시 |
| 영어 페이지의 제품 링크(무료로 시작·요금제 등) | UTM 없음(같은 사이트 안 이동). 한·일·중은 `utm_source=hub…` 유지 |

파일 위치는 바뀌지 않습니다. 영어 페이지는 계속 `en/` 폴더에 만들어지고 프록시가 그걸 가져갑니다. 그래서 스위치를 끄면 바로 원래대로 돌아갑니다.

알아 둘 점:

- 예전 주소의 이동은 **스크립트**(호스트가 `hub.xconda.ai` 일 때만 실행)입니다. 같은 파일이 프록시로도 읽히므로 meta refresh 는 쓸 수 없습니다(무한 반복). 검색엔진에는 canonical 이 신호입니다.
- 영어 홈의 "XCONDA Hub / English" 경로 표시와 "한국어" 링크는 `hub.xconda.ai` 로 갑니다(의도된 동작).
- 영어 페이지의 이미지는 Notion 주소, 글꼴은 CDN 입니다. `hub.xconda.ai` 의 CSS·JS 파일을 불러오지 않으므로 프록시에서 자산 경로를 따로 열 필요가 없습니다.
- 영어 Q&A 는 지금처럼 사이트맵에 넣지 않습니다(`SITEMAP_SKIP_LOCALIZED_SECTIONS`).

## 4. 순서

1. (개발자) 주소 확정 → 프록시 배포
2. (허브) `npm run proxy:check` 전부 ✅
3. (허브) 스위치 켬 → 빌드 → 배포
4. (개발자) robots.txt · Search Console 사이트맵 제출 · GA4 확인
5. 2~4주 뒤 Search Console 에서 `hub.xconda.ai/en/` 색인이 `www.xconda.ai/hub/` 로 넘어갔는지 확인

**프록시보다 스위치를 먼저 켜면 안 됩니다.** 영어 방문자가 없는 주소로 보내집니다. 문제가 생기면 스위치를 `""` 로 되돌려 다시 배포하면 됩니다.

---

## 5. 진행 기록

### 5-1. 2026-11-17 — 프록시 확인 · 스위치 켬

- **배포 완료**: 제품 사이트 프록시가 열렸습니다. 아래는 실제 응답 헤더로 확인한 결과입니다.

| 확인 항목 (요청 2-1 조건) | 결과 |
| --- | --- |
| `www.xconda.ai/hub/` → 200 (리다이렉트 아님) | ✅ `200`, `content-type: text/html; charset=utf-8` |
| `/hub` → `/hub/` 301 | ✅ `301`, `location: /hub/` |
| 글 주소 `/hub/qna/commercial-use` → `/hub/qna/commercial-use/` 301 | ✅ `301` |
| 끝 슬래시 301 의 `Location` 이 `hub.xconda.ai/en/…` 로 새지 않음 | ✅ `Location` 이 `/hub/…` 상대 주소 |
| Host 헤더 → `hub.xconda.ai` (404 가 안 남) | ✅ 허브 페이지가 그대로 200 |
| `x-robots-tag: noindex` 없음 | ✅ 헤더에 없음 |
| 로그인 미들웨어에 안 걸림 | ✅ 비로그인 요청이 200 |
| 캐시 짧게 | ✅ `cache-control: public, max-age=300, s-maxage=600` (5~10분) |
| 응답 본문 무가공 | ✅ 원본과 제목·본문 동일 |
| 사이트맵 `/hub/sitemap.xml` | ⏳ 스위치를 켜고 배포한 뒤 열립니다 (`en/sitemap.xml` → 프록시) |

- **주소 확정 (요청 2-2)**: `https://xconda.ai/hub/` 는 `302 → https://www.xconda.ai/hub/…` 로 넘어갑니다.
  실제로 200 을 주는 쪽은 **`https://www.xconda.ai/hub/`** 이므로 스위치에 이 주소를 넣었습니다.

- **스위치 켬**: `src/content/seo.js` › `LOCALE_BASE_URLS = { en: "https://www.xconda.ai/hub/" }` → `npm run build`.
  켜진 결과(빌드 산출물에서 확인):

| 항목 | 켠 뒤 |
| --- | --- |
| 영어 페이지 canonical · og:url | `https://www.xconda.ai/hub/…` |
| 모든 언어 페이지의 `hreflang="en"` | `https://www.xconda.ai/hub/…` |
| 허브 사이트맵(`hub.xconda.ai/sitemap.xml`)의 영어 주소 | 빠짐 (`/en/` 0건) → `en/sitemap.xml`(22개) 로 분리 |
| `llms.txt` 영어 허브 주소 | `https://www.xconda.ai/hub/` |
| 영어 홈·목록의 허브 앱 이동 스크립트(`data-hub-entry`) | 없어짐 → 주소창이 `/hub/` 에 그대로 머무름 |
| 예전 주소 `hub.xconda.ai/en/…` 방문자 | 같은 글의 새 주소로 이동(쿼리·해시 유지) |
| 검사 | `npm run test:unit` 289개 · `npm run test:smoke` 전부 통과 |

- **함께 고친 것**: 앱의 "전체 화면 가이드" 버튼이 `manuals/…` 를 **페이지 기준 상대 주소**로 열어
  `/hub/manuals/en/index.html` 이 404 였습니다. 매뉴얼 폴더는 프록시 범위(`en/` 만) 밖이라
  이 링크만 원본 주소(`HUB_MANUALS_BASE_URL`)로 엽니다. 개별 툴 가이드 모달은 처음부터
  `hub.xconda.ai` 절대 주소라 정상이었습니다.

- **개발자에게 남은 일 (요청 2-4)**
  1. `robots.txt` 에 `Sitemap: https://www.xconda.ai/hub/sitemap.xml` 한 줄 (`/hub/` Disallow 없음 — 현재 차단 없음 확인)
  2. Search Console `xconda.ai` 속성에 위 사이트맵 제출
  3. GA4 — 영어 허브가 제품 사이트 도메인에서 열립니다. 허브 측정 ID 와 같은 속성인지 확인

- **되돌리기**: `LOCALE_BASE_URLS` 를 `{ en: "" }` 로 바꿔 다시 빌드·배포하면 영어 주소가
  즉시 `hub.xconda.ai/en/` 로 돌아갑니다(파일 위치는 그대로라 되돌리기가 안전합니다).
  **5-2 의 301 을 켠 뒤라면 Worker 를 먼저 끄세요**(`MODE = "off"` 배포). 301 이 켜진 채로
  스위치만 끄면 영어의 대표 주소(`hub.xconda.ai/en/`)가 계속 새 주소로 튕깁니다.

### 5-2. 2026-11-23 — 예전 주소 301 (요청 2-5) 준비 · **아직 배포 전**

`hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 를 **서버 301** 로 보내는 Cloudflare Worker 를 저장소에 넣었습니다.
코드와 검사만 준비된 상태입니다.

> **⚠️ 아래 순서는 지금 구성에서 실행할 수 없습니다 (2026-11-23 확인).**
> `xconda.ai` DNS 는 Cloudflare 가 아니라 **AWS Route 53** 입니다(NS 조회 · `HANDOFF.md` 10.3). 순서 1번(hub 레코드를 Cloudflare 프록시로)과
> `wrangler.toml` 의 라우트(`zone_name = "xconda.ai"`)는 도메인이 Cloudflare 에 있어야만 동작합니다.
> 진짜 301 을 내려면 `hub.xconda.ai` 앞에 무언가를 세워야 하고, `hub` DNS 레코드는 Route 53 담당(태윤 님)이 바꿔야 합니다.
> 앞단을 어디에 둘지는 **미정**입니다 — A) AWS CloudFront(태윤 님 운영) · B) Cloudflare Pages 로 허브 호스팅 이전 · C) 지금처럼 canonical + 스크립트 이동 유지.
> 정해지면 이 절의 순서와 `wrangler.toml` 을 그에 맞게 다시 씁니다. 301 판정(`decide`)과 검사는 A·B 어느 쪽에도 옮겨 쓸 수 있습니다.
> 참고: `www.xconda.ai` 서버 IP 는 Google Cloud 대역으로 조회됩니다(프록시가 도는 곳은 태윤 님 확인 필요).
>
> **업데이트 2026-11-30** — 앞단은 **Cloudflare(호스팅은 GitHub Pages 그대로, DNS만 연결하는 수정안)** 로 확정됐고, 태윤 님이 1~2단계(존 생성 · 전 레코드 회색 구름 입력 · 후이즈 NS 교체)를 완료했습니다. 이제 순서 1(hub 주황 구름 + SSL Full)부터 실행 가능하지만, **`hub` 가 회색 구름인 동안 Worker 는 요청을 하나도 받지 못합니다.** 최신 상태·남은 순서는 [`reports/dns/migration-status-20261130.md`](dns/migration-status-20261130.md).

아래는 **도메인이 Cloudflare 에 있을 때**의 순서입니다.

| 파일 | 내용 |
| --- | --- |
| `hub-redirect-worker/worker.js` | 301 Worker. `/en` · `/en/*` 만 다룹니다 |
| `hub-redirect-worker/wrangler.toml` | 라우트 · `MODE`(observe → on) |
| `scripts/check-en-301.mjs` | 점검 — `npm run redirect:check` |
| `scripts/hub-redirect-worker.test.mjs` | 회귀 검사(`npm run test:unit` 에 포함) |

**동작**

| 요청 | 결과 |
| --- | --- |
| `hub.xconda.ai/en/` · `/en` · `/en/index.html` | 301 → `www.xconda.ai/hub/` |
| `hub.xconda.ai/en/qna/<글>/?utm_…` | 301 → `www.xconda.ai/hub/qna/<글>/?utm_…` (쿼리 유지) |
| 끝 슬래시 없는 글 주소 `/en/qna/<글>` | 301 한 번에 `…/hub/qna/<글>/` |
| `hub.xconda.ai/en/assets/*` | 그대로 200 (새 주소에는 `/hub/assets/` 가 없음) |
| 한국어 · `/ja/` · `/zh/` · `/assets/` | Worker 를 거치지 않음 |
| **제품 사이트 프록시가 원본을 가져오는 요청** | 그대로 200 (통과) — 아래 ②가 필요 |

301 응답은 `cache-control: public, max-age=3600` 입니다. 기한이 없으면 브라우저가 301 을 계속 기억해 되돌릴 수 없습니다.
해시(`#…`)는 서버로 오지 않지만 브라우저가 이동 뒤에도 그대로 붙입니다.

**순서** — ③에서 ✅ 가 나오기 전에는 ④를 하지 마세요. 통과 표식 없이 켜면 `/hub/` 가 무한 반복으로 멈춥니다.

1. **(Cloudflare)** `xconda.ai` DNS 의 `hub` 레코드를 **프록시(주황 구름)** 로. SSL/TLS 모드는 **Full**.
   - Flexible 이면 GitHub Pages 의 HTTPS 강제와 맞물려 리다이렉트가 반복됩니다.
   - 프록시를 켜면 GitHub 이 Pages 인증서를 갱신하지 못할 수 있어 Full (strict) 은 나중에 실패할 수 있습니다.
   - 이 두 가지는 일반적으로 알려진 동작이고 이 저장소에서 확인한 것은 아닙니다. 켠 직후 `https://hub.xconda.ai/` 가 열리는지 먼저 보세요.
2. **(제품 사이트 개발자)** `/hub/*` 프록시가 `hub.xconda.ai` 로 보내는 요청에 헤더 **`x-hub-origin-key: <값>`** 을 붙입니다.
   값은 임의의 긴 문자열로 정해 허브 담당자와 공유합니다. 응답 헤더 `x-hub-redirect` 는 지우지 말고 넘겨 주세요(점검이 읽습니다).
   - 헤더를 붙일 수 없는 구성이면: 프록시가 `x-forwarded-host: www.xconda.ai` 를 보내는 경우에 한해 `wrangler.toml` 의 `BYPASS_FORWARDED_HOSTS = "www.xconda.ai"` 로 대신할 수 있습니다. 보내는지는 ③의 실패 메시지(`xfh=` 값)에 나옵니다.
3. **(허브)** 관찰 단계로 배포 → 점검. 이 단계에서는 301 이 **나가지 않습니다**.
   ```
   cd hub-redirect-worker
   npx wrangler secret put ORIGIN_KEY      # ②에서 정한 값
   npx wrangler deploy                     # MODE = "observe"
   cd .. && npm run redirect:check         # "켜도 안전합니다" 가 나와야 함
   ```
   제품 사이트 프록시는 응답을 5~10분 캐시합니다. 점검은 주소마다 새 쿼리를 붙여 캐시를 피합니다.
4. **(허브)** `wrangler.toml` 의 `MODE = "on"` → `npx wrangler deploy` → `npm run redirect:check` 전부 ✅.
5. 2~4주 뒤 Search Console 에서 `hub.xconda.ai/en/` 색인이 `www.xconda.ai/hub/` 로 넘어갔는지 확인합니다.

**문제가 생기면**: `MODE = "off"` 로 바꿔 `npx wrangler deploy`. 급하면 Cloudflare 대시보드에서 Worker 라우트를 지워도 됩니다.
끄면 지금처럼 canonical + 스크립트 이동으로 돌아갑니다(페이지의 `data-hub-moved` 스크립트는 그대로 남겨 두었습니다).

**확인한 것 / 못 한 것**

- 확인: 회귀 검사 22개 통과. Worker 와 제품 사이트 프록시를 흉내 낸 가짜 네트워크에서 점검 스크립트가 ① 통과 표식 없이 켠 경우의 무한 반복 ② 관찰 단계에서 "켜면 반복" ③ 정상 구성을 각각 맞게 판정. `wrangler deploy --dry-run` (4.166.0) 통과.
- 미확인: **실제 Cloudflare·실제 프록시에서는 돌려 보지 않았습니다.** 제품 사이트 프록시가 어떤 헤더를 보내는지는 저장소에서 알 수 없습니다. 그래서 관찰 단계(③)를 두었습니다.
