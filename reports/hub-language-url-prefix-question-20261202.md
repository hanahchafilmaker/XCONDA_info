# 허브 언어 전환 · 주소 — "홈페이지처럼 /kr 이 붙지 않는다" 제기 확인

- 작성일: 2026-12-02
- 발단: 나서영(큐브베리 기획운영) 카톡 — 대표 지시 사진(사진 내용은 이 문서 작성 시점에 확인 못 함)을 받고
  *"허브는 HTML이라 그냥 hub.xconda.ai 인데, 언어를 바꿔도 홈 화면처럼 /kr 이런 게 안 붙는다"* 는 확인 요청
- 확인 방법: 코드(`src/content/seo.js` · `src/i18n/index.tsx` · `scripts/build-seo.mjs`) + 운영 사이트 실측 + 실제 앱 번들을 jsdom 으로 실행

## 1. 결론 한 줄

**고장이 아니라 설계대로입니다.** 허브에도 언어별 주소는 있고, 한국어가 **원문·기본 언어라 주소에 접두사가 없는** 것입니다.
홈페이지가 영어 기본이라 영어만 접두사가 없고 한국어가 `/ko/` 인 것과 같은 규칙이 허브에는 한국어 기준으로 적용된 상태입니다.

**추가(같은 날 저녁) — "언어별 주소 확인 시 404"**: 404 가 뜨는 주소는 **홈페이지 방식으로 유추한 주소**(`hub.xconda.ai/ko/` · `/kr/` ·
`www.xconda.ai/hub/ja/` 등)로, 허브에는 그 폴더가 없어서입니다. 이제 `404.html` 이 그 주소들을 **실제 허브 주소로 바로 보냅니다**(10 장 · 적용 완료).

## 2. 실측 (2026-12-02)

| | 제품 사이트 `www.xconda.ai` (Nuxt) | 허브 `hub.xconda.ai` (정적 HTML · GitHub Pages) |
|---|---|---|
| 기본 언어(접두사 없음) | **영어** `/` | **한국어** `/` |
| 한국어 | `/ko/` ✓ 열림 | `/` (접두사 없음) |
| 영어 | `/` | `/en/` → 공개 주소는 **`https://www.xconda.ai/hub/`** (프록시) |
| 일본어 | `/ja/` ✓ 열림 | `/ja/` (브라우저에서는 `/?lang=ja` 로 이동 — 아래 3-b) |
| 중국어 | `/zh/` | `/zh/` (브라우저에서는 `/?lang=zh-CN`) |
| `/kr/` | ✗ 열리지 않음 | ✗ 404 (`404.html`) |
| 언어 전환 시 주소 | **바뀜**(서버 라우팅 — 모든 링크가 `/ko/…` · `/ja/…`) | **안 바뀜**(같은 주소에서 리로드) — 앱 토글 기준 |
| `kr` 문자열 | 없음 | 코드·산출물 어디에도 없음 (`ko` 만 사용 — `assets/guides/current/ko/` 등) |

> `kr` 은 **나라 코드**(ISO 3166, 대한민국), `ko` 는 **언어 코드**(ISO 639-1, 한국어)입니다.
> 제품 사이트도 한국어 주소는 `/kr/` 이 아니라 **`/ko/`** 입니다. 지시 사항·전달 메시지의 `/kr` 는 `/ko` 의 의미로 쓴 것으로 보입니다.

## 3. 허브가 언어를 다루는 세 가지 층

| 층 | 주소 | 언어 결정 | 누구를 위한 것 |
|---|---|---|---|
| **a. 앱 토글** (헤더 EN·KO·JA·ZH) | `hub.xconda.ai/` 그대로 | localStorage `xconda-lang` + `googtrans` 쿠키 → **같은 주소 리로드**. 주소에 이미 `?lang=` 이 있을 때만 그 값 갱신 | 사람(한 페이지에서 공지·뉴스·가이드·블로그·Q&A·검색·챗봇을 모두 씀) |
| **b. 언어별 홈·목록** (정적) | `/ja/` `/zh/` `/en/` `/ja/qna/` … | 정적 번역 HTML. **JS 가 도는 브라우저는 `data-hub-entry` 스크립트로 `/?lang=<코드>` 로 즉시 이동** (실측: `hub.xconda.ai/ja/` → `hub.xconda.ai/?lang=ja`) | 검색엔진·AI 크롤러(no-JS 읽기용), 노링크 공유 |
| **c. 언어별 글** (정적) | `/ja/qna/<slug>/` `/en/qna/<slug>/`(공개: `www.xconda.ai/hub/qna/<slug>/`) | 번역 읽기 페이지 그대로. 상단 `nav.seo-langs`(English → 한국어 → 日本語 → 中文)가 형제 주소로 연결, 한국어는 `/qna/<slug>/` | 검색·링크로 들어온 독자 |

- a 가 주소를 안 바꾸는 것은 **의도**입니다(`src/i18n/index.tsx` › `setTarget` 주석: *"Stay on this route so navigation, search and guides survive switching"*).
  JA/ZH 번역은 Google 위젯(쿠키 + 리로드)이라 주소를 바꿀 이유도 없습니다.
- 영어는 2026-11-17 부터 공개 주소가 `https://www.xconda.ai/hub/` 입니다(`seo.js` › `LOCALE_BASE_URLS.en`).
  파일은 이 저장소 `en/` 에 있고 제품 사이트가 `/hub/* → hub.xconda.ai/en/*` 로 역프록시합니다.
- 사이트맵·canonical·hreflang·`x-default` 는 모두 위 주소 기준으로 빌드마다 생성됩니다(루트 `sitemap.xml` 318건 + `en/sitemap.xml` 108건).
- 대표 언어 결정 배경: [`reports/language-policy-20261115.md`](./language-policy-20261115.md) —
  *"한국어 주소 `/` (접두사 없음, 원문) → `/` 유지 — 주소는 바꾸지 않습니다"*.

## 4. 실제 번들 실행 결과 (jsdom, `scripts/smoke-lang.mjs` 과 같은 방식)

| 주소 | 브라우저 언어 | 결과 |
|---|---|---|
| `hub.xconda.ai/` | ko-KR | KO 토글 활성 · `<html lang="ko">` |
| `hub.xconda.ai/` | en-US | EN 토글 활성 · `<html lang="en">` · `googtrans=/ko/en` |
| `hub.xconda.ai/` 에서 **EN 클릭** | ko-KR | **주소 그대로** `https://hub.xconda.ai/` · 쿠키 `/ko/en` · `xconda-lang=en` 저장 → 리로드 |
| `www.xconda.ai/hub/` | ko-KR | ⚠️ **KO 토글 활성 · 한국어 화면** (주소만 영어 허브) |
| `www.xconda.ai/hub/` | en-US | EN 토글 활성 · 영어 화면 |

→ 나서영님이 보신 "언어를 바꿔도 주소에 `/kr` 이 안 붙는다"는 세 번째 행 그대로입니다.
→ ⚠️ 표시한 행은 별도 관찰입니다. `pathLanguage("/hub/")` 가 `null` 이라(`seo.js` 주석에 명시) 영어 허브 공개 주소에서
브라우저 언어가 한국어면 한국어 앱이 열립니다. 이 주소를 한국 브라우저로 열면 "영어 허브 주소인데 한국어" 로 보여
오해를 키울 수 있습니다. 고치려면 `/hub/` 를 `en` 으로 보되, 그 경우 경로가 저장값보다 우선이라 KO 토글이
무효가 되므로 `setTarget` 이 항상 `?lang=` 를 쓰도록 함께 바꿔야 합니다(옵션 2 와 묶음). **결정 필요.**

## 5. 대표 지시가 어느 쪽이든 쓸 수 있는 답

| 지시가 이런 뜻이면 | 답 |
|---|---|
| ① 허브에도 언어별 페이지·주소가 있는지 확인 | **있음** — 2 번 표. 검색엔진용 canonical·hreflang·사이트맵도 언어별로 생성 중 |
| ② 허브에서 언어를 바꾸면 홈페이지처럼 주소에 언어 코드가 붙어야 한다 | 허브 토글은 **화면만 바꾸고 주소는 유지**하도록 되어 있음(이유: 3-a). 주소에 반영하려면 아래 옵션 |
| ③ 허브 한국어 주소를 `/kr/`(또는 `/ko/`)로 맞추고 싶다 | `/kr/` 은 어느 사이트에도 없는 주소이고(제품 사이트는 `/ko/`), 한국어를 `/ko/` 로 옮기는 것은 옵션 3 — **비권장**. "`/ko/`·`/kr/` 을 쳐도 한국어 허브가 열리게" 하는 별칭(옵션 1)이 현실적 |

## 6. 허브 주소에 언어 코드를 더 넣고 싶을 때의 옵션

| 옵션 | 내용 | 공수 · 위험 | 판단 |
|---|---|---|---|
| **1. 별칭 추가 — 적용 완료(10 장)** | `hub.xconda.ai/ko/…` · `/kr/…` (그리고 `www.xconda.ai/hub/<코드>/…`) 를 열면 **실제 허브 주소로 브라우저 이동**. GitHub Pages 는 이 주소를 404 로 주므로 `build-seo.mjs` 의 `404.html` 생성부(`notFoundBody`) 맨 앞에 `langAliasScript` 를 넣었습니다 — 규칙은 `src/content/seo.js` › `langAliasTarget`(자기완결 함수를 `toString()` 으로 인라인). 검색엔진은 계속 404(+noindex) 를 받아 **중복 색인 없음**. Cloudflare Worker(`hub-redirect-worker/`)가 살아나면 서버 301 규칙으로 격상 가능 | 적용됨 — `scripts/seo.test.mjs` 「언어 별칭」 4건 추가 · `test:unit` 467/467 · `test:smoke` 통과 · 빌드 산출물은 `404.html` 만 변경 | **적용** |
| **2. 토글 선택을 주소에 표시** | `setTarget` 이 항상 `?lang=<코드>` 를 쓰도록 변경 → 주소창이 `hub.xconda.ai/?lang=ko` 처럼 보임. `/hub/` 영어 고정(4 번 ⚠️)과 묶으면 그 주소에서도 KO/JA/ZH 토글이 정상 동작 | ~2시간(`smoke-lang.mjs` 기대값 수정 포함). 접두사 기대는 못 채움, canonical 이 이미 있어 색인 영향은 작음 | 4 번 ⚠️ 를 고칠 때만 |
| **3. 한국어를 `/ko/` 로 이전** | 제품 사이트와 완전 동일 구조. 루트 `/` 는 리다이렉트가 되어야 하는데 **GitHub Pages 는 서버 301 불가**(Worker 는 DNS 이전 대기 중). canonical·hreflang·사이트맵·`llms.txt`·가이드 iframe 경로·제품 사이트의 허브 링크(`hub.xconda.ai/qna/` 등)가 모두 바뀌고 11-15 대표 결정("한국어 주소 `/` 유지")과 충돌 | 수일 + 색인 혼란 위험 | **비권장** |

## 7. 권장

1. 지시 사진의 문구를 확인해 5 번 표 ①~③ 중 어느 쪽인지 정하기.
2. ① 이면 이 문서 2~3 번으로 답변 종료. ② 면 "설계상 주소 유지" 설명 + 원할 때 옵션 2.
3. ③ 이면 **옵션 1**(별칭) 만 진행 — 한국어 원문 주소 `/` 는 바꾸지 않습니다. → **"언어별 주소 404" 제기로 같은 날 적용했습니다(10 장).**
4. 4 번 ⚠️(`www.xconda.ai/hub/` 한국어 노출)는 지시와 별개로 결정이 필요합니다. 두면 "영어 허브 주소에서 한국어" 가 계속 보입니다.

## 8. 전달 문안

### 나서영님 (카톡)

```text
서영님, 확인해 봤어요! 정리하면 이렇습니다.

1) 허브에도 언어별 주소는 있어요.
   한국어 hub.xconda.ai/ · 영어 www.xconda.ai/hub/ · 일본어 hub.xconda.ai/ja/ · 중국어 hub.xconda.ai/zh/
   (글도 /ja/qna/… 처럼 언어별 주소가 따로 있고, 검색엔진용 설정도 되어 있어요)
2) 허브는 한국어가 '원문·기본 언어'라서 한국어 주소에는 접두사가 안 붙어요.
   홈페이지가 영어 기본이라 영어만 접두사가 없고 한국어가 /ko/ 인 것과 같은 원리예요.
   (참고로 홈페이지 한국어 주소는 /kr/ 이 아니라 /ko/ 입니다 — ko 는 언어 코드, kr 은 나라 코드!)
3) 허브 안에서 EN/JA/ZH 를 누르면 주소는 그대로이고 화면만 바뀌는 게 지금 설계예요.
   한 페이지 안에서 공지·뉴스·가이드·Q&A 를 다 보는 구조라, 주소를 바꾸면 페이지를 새로 불러와야 해서 그렇게 해 뒀습니다.

그래서 "언어를 바꿔도 /kr 이 안 붙는다"는 건 고장이 아니라 원래 이렇게 동작하는 거예요.

4) 404 가 뜨는 주소는 hub.xconda.ai/ko/ · /kr/ · www.xconda.ai/hub/ja/ 처럼 홈페이지 방식으로 유추한 주소예요.
   허브에는 그 폴더가 없어서(한국어는 hub.xconda.ai/ 가 정식, /hub/ 아래는 영어만) 404 가 났던 거고,
   지금은 그 주소들을 쳐도 자동으로 맞는 허브 페이지로 넘어가게 고쳤어요(배포 반영 중).
   → 언어별 정식 주소는 위 1) 번 네 개만 쓰시면 되고, /kr/ 은 어느 사이트에도 없는 주소예요.

대표님 지시가 ① 언어별 주소 확인이면 → 있음(위 주소) /
② 허브도 홈페이지처럼 주소에 언어 코드가 붙길 원하는 거면 → 위 4) 번으로 "/ko/ 를 쳐도 열림" 까지는 해 뒀고, 그 이상(주소창이 계속 /ko/ 로 보이게)은 범위를 정리해 드릴게요.

지시 사진 속 문구를 그대로 한 번만 보여주시면 정확히 맞춰서 답드릴게요 :)
```

### 대표님

```text
대표님, 허브 언어별 주소 확인 결과 보고드립니다.

• 허브에도 언어별 주소는 모두 있습니다 — 한국어 hub.xconda.ai/ · 영어 www.xconda.ai/hub/ · 일본어 hub.xconda.ai/ja/ · 중국어 hub.xconda.ai/zh/.
  검색엔진용 대표 주소(canonical)·언어 연결(hreflang)도 언어별로 설정되어 있습니다.
• 홈페이지는 영어가 기본이라 영어만 주소에 접두사가 없고 한국어가 /ko/ 입니다.
  허브는 반대로 한국어가 기본(원문)이라 한국어가 hub.xconda.ai/ 이고, 번역 언어만 /ja/ · /zh/ (영어는 www.xconda.ai/hub/) 주소를 가집니다.
  두 사이트 모두 "기본 언어는 접두사 없음"이라는 같은 규칙입니다.
• 허브 안의 EN/KO/JA/ZH 버튼은 주소를 바꾸지 않고 화면 언어만 바꾸도록 되어 있습니다(한 페이지에서 모든 콘텐츠를 보는 구조).
  언어별 주소는 검색 노출·링크 공유용으로 따로 운영하고 있습니다.
• 참고: 홈페이지 한국어 주소는 /kr/ 이 아니라 /ko/ (ko = 언어 코드) 입니다.
• "언어별 주소에서 404" 는 hub.xconda.ai/ko/ · /kr/ · www.xconda.ai/hub/ja/ 처럼 홈페이지 방식으로 유추한 주소에서 난 것입니다.
  허브에는 해당 폴더가 없기 때문이고, 오늘 그 주소들을 입력해도 맞는 허브 페이지로 자동 이동하도록 조치했습니다(배포 반영 중).
  언어별 정식 주소는 위 네 개입니다.

혹시 허브 주소에도 홈페이지처럼 언어 코드가 주소창에 계속 보이길 원하시면 범위와 일정을 정리해 다시 말씀드리겠습니다.
```

## 9. 근거 · 재현

| 항목 | 위치 |
|---|---|
| 언어 목록·접두사(`ko` = `""`) · `PRIMARY_LANG` · `LOCALE_BASE_URLS.en` · `pathLanguage` · `isProxiedLocalePath` | `src/content/seo.js` 252~330 · 560~660 행 |
| 토글이 주소를 유지하는 이유 · `?lang=` 갱신 조건 | `src/i18n/index.tsx` `setTarget` |
| `data-hub-entry`(`/ja/` → `/?lang=ja`) · `data-hub-moved`(`/en/*` → `www.xconda.ai/hub/*`) · `404.html` 생성(`notFoundBody`) | `scripts/build-seo.mjs` 682~691 · 1901~1926 행 |
| 영어 허브 하위 폴더 이전 절차 | `reports/en-hub-subdirectory-handoff-20261114.md` · `HANDOFF.md` 14 장 "영어 허브를 www.xconda.ai/hub/ 로 옮기기" |
| 실측(운영) | `https://www.xconda.ai/ko/` · `/ja/` 열림, `/kr` 열리지 않음 · `https://hub.xconda.ai/ja/` → `/?lang=ja` (2026-12-02) |
| 실측(번들) | `vite build --config scripts/vite.smoke.config.ts` 후 jsdom 으로 `src/main.tsx` 번들 실행 — 4 번 표 |

## 10. "언어별 주소 404" 추가 확인 · 조치 (2026-12-02 저녁)

### 10-1. 어느 주소가 404 인가 (운영 실측)

| 주소 | 결과 | 왜 |
|---|---|---|
| `hub.xconda.ai/ko/` · `/kr/` · `/ko` | **404** | 한국어 허브는 접두사 없는 `/` — 폴더가 없음. `kr` 은 나라 코드라 어느 사이트에도 없음 |
| `www.xconda.ai/hub/ja/` · `/hub/zh/` · `/hub/ko/` | **404** | 프록시가 `/hub/* → hub.xconda.ai/en/*` 로만 매핑 → `en/ja/` 같은 없는 경로 |
| `www.xconda.ai/en/` | **404** | 제품 사이트의 영어는 `/` (Nuxt 라우팅) — **이 저장소 밖**, 여기서 고칠 수 없음 |
| `hub.xconda.ai/ja/qna/<슬러그>/` (번역 없는 글) | **404 (의도)** | 번역 사전에 없는 글은 언어별 페이지를 만들지 않음 — Q&A 116건 중 84건만 번역(3언어 동일) |
| `hub.xconda.ai/` `/ja/` `/zh/` `/en/` `/ja/qna/` | 200 | 정식 주소 |
| `www.xconda.ai/hub/` `/hub/qna/` `/hub/sitemap.xml` | 200 | 영어 허브 정식 주소 |
| `www.xconda.ai/ko/` `/ja/` | 200 | 제품 사이트 정식 주소 |

### 10-2. 조치 — `404.html` 언어 별칭 이동 (옵션 1)

GitHub Pages 는 없는 주소에 `404.html` 을 돌려주므로, 그 문서 맨 앞에 인라인 스크립트를 넣어 **사람만** 실제 주소로 보냅니다.

| 입력 주소 | 이동 |
|---|---|
| `hub.xconda.ai/ko/…` · `/kr/…` | `hub.xconda.ai/…` (뒤쪽 경로 유지 — `/ko/qna/x/` → `/qna/x/`) |
| `www.xconda.ai/hub/ko/…` · `/hub/kr/…` | `hub.xconda.ai/…` |
| `www.xconda.ai/hub/en/…` | `www.xconda.ai/hub/…` |
| `www.xconda.ai/hub/ja/…` · `/hub/zh/…` | `hub.xconda.ai/ja/…` · `/zh/…` |

- 쿼리·해시(UTM·앵커)는 그대로 붙여 보냅니다. `location.replace` 라 히스토리에 별칭 주소가 남지 않습니다.
- **검색엔진에는 계속 404 + `noindex`** — 별칭 주소가 색인되어 정식 주소와 경쟁하지 않습니다.
- 실제로 있는 주소(`/`, `/ja/`, `/en/qna/…`, `/hub/qna/…`, `/korea/`, `/ko-KR/`)는 건드리지 않습니다.
- 구현: 규칙 `src/content/seo.js` › `langAliasTarget`(자기완결 · ES5 — `toString()` 으로 인라인) · 스크립트 조립 `scripts/build-seo.mjs` › `langAliasScript` · `notFoundBody` 맨 앞에 삽입.
- 검증: `scripts/seo.test.mjs` › 「언어 별칭」 4건(규칙 · `/hub/` 케이스 · 무시 목록 · 404.html 인라인 자기완결) — `npm run test:unit` 467/467, `npm run test:smoke` 통과. 빌드 산출물은 **`404.html` 만** 바뀜(나머지는 바이트 동일).
- 서버 301 로 격상할 때: `hub-redirect-worker/` 에 같은 규칙 추가(DNS·Cloudflare 전환 뒤).

### 10-3. 이번 조치로 **해결되지 않는** 것

1. `www.xconda.ai/en/` — 제품 사이트(Nuxt) 라우팅. 영어는 `/` 가 정식이므로 404 가 맞지만, "`/en/` 도 열리게" 를 원하면 제품 사이트 쪽 리다이렉트 필요.
2. `www.xconda.ai/hub/<코드>/…` — 제품 사이트 프록시가 허브의 `404.html` **본문을 그대로 돌려줄 때만** 동작합니다. → **2026-12-02 배포 후 실측: 동작합니다**(10-4). 프록시 구성이 바뀌어 자체 404 페이지를 돌려주면 그때는 이 저장소에서 못 고칩니다.
3. 번역이 없는 글의 `/ja/qna/<slug>/` — 의도된 404. 표시하려면 `content/i18n/<언어>.json` 에 번역을 넣고 빌드.
4. 4 번 ⚠️ `www.xconda.ai/hub/` 를 한국어 브라우저로 열면 한국어 앱이 보이는 문제 — 별개 결정(옵션 2 와 묶음).

### 10-4. 배포 후 실측 (PR #222 머지 → Pages 배포 직후, 2026-12-02 19:4x KST)

| 입력 | 결과 |
|---|---|
| `hub.xconda.ai/ko/qna/contact-inquiry/` | → `hub.xconda.ai/qna/contact-inquiry/` (한국어 글 "문의는 어디로 하나요?") — 수정 전 404 |
| `hub.xconda.ai/kr/` | → `hub.xconda.ai/` (한국어 홈) — 수정 전 404 |
| `www.xconda.ai/hub/ja/qna/contact-inquiry/` | → `hub.xconda.ai/ja/qna/contact-inquiry/` (일본어 글 "問い合わせ先はどこですか？") — 수정 전 404 |

세 경우 모두 브라우저(JS) 기준으로 실제 페이지가 열립니다. 크롤러 입장에서는 여전히 404 입니다.

