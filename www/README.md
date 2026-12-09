# www.xconda.ai SEO/GEO 적용 패키지 (C 그룹)

작성 2026-10-25 · XCONDA_info 저장소 `www/` 폴더 · 검사 `npm run www:check`

이 폴더는 **www.xconda.ai에 이관하기 위한 참고 패키지**입니다.
허브(hub.xconda.ai)는 이미 정비했고, www 쪽은 현재 운영 소스 저장소가 이 작업 환경에 연결되어 있지 않아
**원고·예시 코드·검증 스크립트와 적용 지점**을 준비했습니다.

> 2026-11-03 확인: 드라이브의 9월 메인 소스 사본은 Nuxt 4/Vue이고 현재 운영 화면과도 차이가 있습니다. 아래 `.tsx` 예시와 `next.config.ts` 절차는 **Next.js용 참고 코드**여서 Nuxt에 그대로 복사할 수 없습니다. 최신 운영 소스와 프레임워크를 확인한 뒤 포팅하세요. 할인 카드용 Nuxt 참고 예시와 팝업 운영 주의사항은 [`landing-1102.md`](./landing-1102.md)에 있습니다.

2026-11-02 메인·허브 개선 요청의 현재 확인 사항, 메인 소스에 적용할 할인 카드와 미확정 항목은
**[`landing-1102.md`](./landing-1102.md)** 에 따로 정리했습니다. 이 패키지만으로 메인 운영 사이트가 바뀌지는 않습니다.

---

## 0. 지금 www 의 상태 (2026-10-25 직접 확인)

| 확인한 것 | 결과 | 의미 |
|---|---|---|
| `https://www.xconda.ai/sitemap.xml` | 10개 주소 (`/`, `/images`, `/video`, `/storyboards`, `/guides`, `/pricing`, `/support/qna`, `/legal/terms`, `/legal/privacy`, `/legal/refund`) | 툴 페이지가 하나도 없음 |
| `https://www.xconda.ai/ko` | 정상 한국어 랜딩 (KBS 제작 인증, 16개 툴 카드, 크레딧 5종) | 언어별 주소는 이미 있음 |
| `https://www.xconda.ai/ko/studio/turn` | `→ /login?redirect=/ko/studio/turn` | **모든 툴 화면이 로그인 뒤** → 검색·AI 에 노출되는 툴 페이지 0개 |
| 사이트맵에 `/ko` 없음 | 한국어 페이지가 사이트맵·canonical·hreflang 에서 빠짐 | 한국어 검색 노출 손실 |

> 2026-11-03 추가 확인: 메인 홈은 `/`, `/ko`, `/ja`, `/zh`에서 언어별 화면이 보입니다. `/en`은 404 화면이며 사이트맵에는 언어별 홈이 아직 보이지 않습니다. 실제 canonical·hreflang 태그는 별도 확인이 필요합니다. 아래 기능 페이지 원고는 한국어·영어만 제공합니다.

핵심 한 줄: **"flexboard", "ai 스토리보드", "ai 영상 생성" 같은 검색어를 받을 공개 페이지가 없다.**
허브 블로그가 그 자리를 일부 메우고 있지만, 제품 페이지가 없으면 구매 의도 검색은 www 로 오지 않습니다.

---

## 1. 할 일 4가지 (적용 순서)

### C1. 기능 페이지 20개 공개 (`www/feature-pages.json`)

- `www/feature-pages.json` — 20개 페이지 원고(한국어 본문 + 영문 메타)와 연결 정보
  - 툴 18종: flexboard, blocking-board, turn, directors-cut, image, video, upscale, face-swap,
    cloth-swap, scene-snap, youtube-ref, spin-angle, cine-grade, background-blend, auto-angle,
    expression, drct-seq, arw-view
  - 모델 2종: seedance-2-5, nano-banana-pro
- 주소: `www.xconda.ai/features/<slug>` · `www.xconda.ai/ko/features/<slug>`
- 각 항목: `title` · `description`(155자 이내) · `h1` · `intro` · `features[4]` · `faq[3]` · `hub`(허브 글 슬러그) · `hubSection`(실제 `post`·`guide`·`qna` 경로)
- 구현 예시: `www/snippets/features-page.tsx` (Next.js App Router)
- **스튜디오(`/studio/*`)는 그대로 로그인 뒤에 두고, 이 페이지만 공개**합니다.
  공개 페이지의 CTA 가 `/studio/<tool>` 로 보내고, 그쪽은 지금처럼 로그인으로 리다이렉트(307)됩니다.

### C2. `/ko` 메타 · canonical · hreflang

- `www/snippets/seo.tsx` 의 `alternateLanguages(path)` 를 각 페이지 `metadata.alternates` 에 연결
- 규칙: 영어는 접두사 없음(`/features/flexboard`), 한국어는 `/ko` — `x-default` 는 영어
- 지금은 한국어·영어가 서로를 가리키지 않아, 검색엔진이 "같은 문서의 두 언어"로 묶지 못합니다.

### C3. 리다이렉트 302 → 301 (`www/snippets/redirects.ts`)

- **공개 콘텐츠 주소**는 `permanent: true`(301)로 신호를 넘깁니다.
- **로그인 게이트는 301 로 바꾸지 않습니다.** 301 은 "영구 이동"이라 스튜디오 주소가 로그인 주소로
  색인되고, 로그인 후 돌아올 경로가 사라집니다. 게이트는 307 유지.
- 옛 주소(`/storyboards`, `/images`, `/video`, `/guides`)는 지우지 말고 새 기능 페이지로 301.

### C4. 구조화 데이터 · OG 카드 · 사이트맵 · llms.txt

- `Offer` 마크업: `www/snippets/seo.tsx` 의 `creditPackOffersJsonLd()` — 크레딧 패키지 5종 금액을 그대로 노출.
  **가격은 www 에만** 넣습니다(허브는 정보성 콘텐츠라 가격을 넣지 않는 원칙 유지).
- 기능 페이지 = `SoftwareApplication` + `FAQPage` + `BreadcrumbList`
- OG 카드 1200×630: `www/snippets/og-feature-image.tsx` (한글 폰트 파일 등록 필요)
- 사이트맵: `www/snippets/sitemap.ts` — 기존 10개 + 기능 40개(20×2언어) + 언어 대체 링크
- `llms.txt`: `www/snippets/llms.txt` 를 사이트 루트에 배포

---

## 1-1. 바로 배포할 수 있는 정적 산출물 (소스 저장소 없이도 가능)

```bash
npm run www:build     # → www/dist/
```

| 산출물 | 내용 |
|---|---|
| `www/dist/features/<slug>/index.html` | 영어 기능 페이지 **20개** |
| `www/dist/ko/features/<slug>/index.html` | 한국어 기능 페이지 **20개** |
| `www/dist/features/index.html` · `ko/features/index.html` | 기능 목록 2개 |
| `www/dist/**/og.svg` | 공유 카드 40개(SVG) — 제품 스크린샷이 준비되면 PNG 로 교체 |
| `www/dist/sitemap.xml` · `robots.txt` · `llms.txt` | 44 URL · 언어 대체 링크 포함 |

- 빌드가 스스로 검사합니다: JSON-LD 120개 파싱 · canonical · hreflang(en/ko/x-default) · 내부 링크 200개.
- `www/dist/` 는 커밋하지 않습니다(`.gitignore`). 정적 호스팅/CDN 루트에 그대로 올리면 동작합니다.
- **내려받는 방법**: Actions → **www 기능 페이지 산출물** → 최근 실행 → Artifacts → `www-dist`(30일 보관).
  `www/**`·`scripts/www/**` 가 main 에 들어오면 자동으로 돌고, `Run workflow` 로 수동 실행도 됩니다.
- 공유 카드는 PNG(1200×630)가 기본이고, **Pillow·한글 폰트가 없는 환경에서는 자동으로 SVG 로 폴백**합니다
  (`WWW_NO_PNG=1` 로 강제 가능). 한글 폰트는 `OG_FONT_KO` 환경변수로 지정할 수 있습니다.
- CI(`사이트 빌드`)는 `www/**`·`scripts/www/**` 변경에도 다시 돌며, 이때 `www:check` + `www:build` 를 실행합니다.
- 단, `/studio/*`·`/pricing`·`/legal/*` 링크는 www 본사이트에만 있으므로, **같은 도메인에 올려야** 합니다
  (별도 도메인에 올릴 경우 그 링크들을 www 절대 주소로 바꿔야 합니다).

## 2. 옮기는 방법 (Next.js용 예시)

다음 명령은 **실제 www가 Next.js일 때만** 참고합니다. 확인된 9월 Nuxt 사본에는 그대로 실행하지 말고, 최신 운영 구조에 맞게 콘텐츠·라우트·메타데이터를 다시 구현하세요.

```bash
# Next.js 기반 www 저장소에서만
mkdir -p content lib
cp <XCONDA_info>/www/feature-pages.json  content/feature-pages.json
cp <XCONDA_info>/www/snippets/seo.tsx    lib/seo.tsx
cp <XCONDA_info>/www/snippets/redirects.ts lib/redirects.ts
cp <XCONDA_info>/www/snippets/sitemap.ts app/sitemap.ts
mkdir -p "app/[lang]/features/[slug]"
cp <XCONDA_info>/www/snippets/features-page.tsx "app/[lang]/features/[slug]/page.tsx"
cp <XCONDA_info>/www/snippets/og-feature-image.tsx "app/[lang]/features/[slug]/opengraph-image.tsx"
cp <XCONDA_info>/www/snippets/llms.txt  public/llms.txt
```

1. `next.config.ts` 의 `redirects()` 에 `publicRedirects` 연결
2. 기능 목록 페이지(`/features`, `/ko/features`)도 한 장 만든다 — 사이트맵·내부 링크의 허브 역할
3. 기존 페이지 metadata 에 `alternates.languages` 추가
4. 배포 후 **Google Search Console → URL 검사**로 3개 주소 확인:
   `/features/flexboard`, `/ko/features/flexboard`, `/pricing`

---

## 3. 적용 후 확인 체크리스트

- [ ] `/features/flexboard` 200 · canonical = 자기 주소 · `hreflang` en/ko/x-default 3줄
- [ ] `/ko/features/flexboard` canonical = `/ko/features/flexboard` (영어로 가지 않음)
- [ ] `/features/flexboard` HTML 에 `SoftwareApplication` · `FAQPage` · `BreadcrumbList` JSON-LD
- [ ] `/pricing` 에 `Product` + `Offer` 5건 (금액·통화가 화면 표기와 일치)
- [ ] `/storyboards` → 301 → `/features/flexboard` (302 아님)
- [ ] `/ko/studio/turn` → 로그인 (307 유지, 301 아님)
- [ ] `/sitemap.xml` 에 기능 40개 + ko 주소 + `xhtml:link` 대체 링크
- [ ] OG 카드: 카카오톡·X·슬랙 미리보기에서 제목과 카드가 보임
- [ ] `llms.txt` 200 (`www.xconda.ai/llms.txt`)

---

## 4. 이 저장소에서 검증되는 것 / 안 되는 것

| 항목 | 상태 |
|---|---|
| 원고 20개 형식·길이·허브 링크 유효성 | ✅ `npm run www:check` (실행됨, PASS) |
| 정적 산출물 42페이지(20×2언어+목록2) · JSON-LD 120 · 링크 0 깨짐 | ✅ `npm run www:build` (실행됨, PASS) |
| 영문 본문 20개 | ✅ 완료(한국어와 같은 구성: intro·features 4·FAQ 3) |
| 허브 → www 내부 링크(관련 글·llms.txt) | ✅ 허브 쪽은 이미 반영 |
| www 실제 배포 결과(상태코드·JSON-LD·OG) | ⏳ www 저장소 접근 필요 — 적용 후 확인 |

---

## 5. 남은 것 (D·E 그룹, 코드 아님)

- Search Console·네이버 서치어드바이저에 기능 페이지 색인 요청, IndexNow 는 허브만 연결되어 있음
- 기능 페이지용 제품 스크린샷·GIF(현재 OG 카드는 텍스트 카드)
- GEO 모니터링: Perplexity·ChatGPT 에서 "xconda flexboard" 류 질의 추적

## 2026-12-09 적용 주의사항: 운영 www 소스가 없는 상태

이 저장소의 빌드는 **운영 www를 수정하거나 전체 사이트맵을 재생성하지 않습니다.**
`www/dist/sitemap.xml`은 홈 2개와 이 패키지의 기능 페이지 42개만 포함하는 부분 산출물입니다.
운영 `/sitemap.xml`이나 `robots.txt`를 이 파일로 덮어쓰면 기존 공개 페이지와 언어가 누락될 수 있으므로,
운영 사이트의 실제 공개·200·indexable·자기 canonical URL 목록에 병합해야 합니다.
기능 페이지가 실제 배포되기 전에는 해당 URL을 운영 사이트맵에 추가하지 마세요.
`www/snippets/sitemap.ts`의 과거 URL 목록과 날짜 역시 운영 현황으로 간주하지 마세요.

운영 Nuxt 소스에서 할 일:

1. `/ko`의 서버 렌더링 HTML이 실제 한국어 본문과 `lang="ko"`를 제공하는지 점검하고 번역합니다. `/ko` canonical과 `og:url`은 `https://www.xconda.ai/ko`, 영어 홈은 `https://www.xconda.ai/`로 설정합니다. 각 언어 페이지에서 동일한 en/ko/x-default 대체 링크를 출력하되 실제 존재하고 색인 가능한 번역만 연결합니다. ja/zh도 실제 동등 페이지가 확인되면 양쪽에 추가합니다.
2. 실제 라우트, 응답 코드, robots/noindex, canonical, 리다이렉트와 언어별 본문을 확인해 사이트맵을 생성합니다. 로그인·리다이렉트·중복 URL은 제외하고, `lastmod`는 실제 콘텐츠 수정일을 알 때만 넣습니다. 사이트맵의 URL과 canonical 표기(슬래시 포함)를 일치시킵니다.
3. 화면에 실제 표시되는 내용과 일치하는 `Organization`/`WebSite`, 제품 페이지의 `SoftwareApplication`, 실제 FAQ의 `FAQPage`, 표시되는 탐색 경로의 `BreadcrumbList`를 서버 HTML에 JSON-LD로 추가합니다. 가격/Offer는 **현재 화면과 청구 통화가 확인된 경우에만** 넣습니다. `seo.tsx`의 2026년 10월 가격 예시는 오래되었으므로 그대로 배포하지 마세요.
4. 배포 후 운영 `/sitemap.xml`의 모든 URL과 hreflang을 확인하고, `/`, `/ko` 및 주요 페이지의 HTML·canonical·구조화 데이터와 Google URL 검사 결과를 검증합니다.

이 패키지의 기능 페이지는 `/ko` 홈으로 링크할 때 슬래시 없는 대표 URL을 사용하며, 한국어 기능 페이지의 푸터와 OG 이미지를 해당 언어로 출력합니다. 기능 페이지 JSON-LD는 확인되지 않은 무료 가격을 표시하지 않습니다.
