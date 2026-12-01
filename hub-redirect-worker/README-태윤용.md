# `hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 301 Worker (태윤 님 배포용)

- 2026-11-30 · 대상: **태윤 님** (Cloudflare `xconda.ai` 존 운영)
- 이 폴더는 **`xconda.ai` 존 + `hub` 프록시(주황 구름)가 준비된 뒤에만** 동작합니다.
- **시크릿(`ORIGIN_KEY` 값)은 이 폴더에 없습니다.** 값은 차하나 님이 DM 으로 보내 드립니다.
- 301 대상은 **`hub.xconda.ai/en` · `/en/*` 두 주소뿐**입니다. 다른 경로·다른 언어(ko/ja/zh)·`/assets/*` 는 Worker 를 아예 타지 않습니다.

---

## 파일

| 파일 | 내용 |
|---|---|
| `worker.js` | Worker 본체. 301 판정(`decide`) + 응답 |
| `wrangler.toml` | Worker 이름 · 라우트(`hub.xconda.ai/en`, `/en/*`) · `MODE` |
| `check-301.html` | **브라우저로 여는 점검 페이지** — 클릭만으로 판정 (터미널 불필요) |
| `check-301.sh` | 같은 점검을 터미널에서 (읽기 전용, 아무것도 바꾸지 않음) |
| `README-태윤용.md` | 이 문서 |

## 배포 순서 (중요 — 건너뛰지 마세요)

> 전제: `hub.xconda.ai` 가 Cloudflare **프록시(주황 구름)** + SSL/TLS **Full** 이어야 Worker 가 요청을 받습니다.
> `hub` 가 회색 구름(DNS only)인 동안은 배포해 둬도 요청이 한 건도 안 갑니다.

```bash
cd hub-redirect-worker
npx wrangler secret put ORIGIN_KEY   # ← 차하나 님이 DM 으로 준 값 (git 에 적지 마세요)
npx wrangler deploy                  # MODE = "observe" 그대로 배포 — 301 은 아직 안 나갑니다
```

배포가 끝나면 **아무것도 바꾸지 않는 점검 페이지**를 두 가지 방법 중 편한 것으로 확인해 주세요.
둘 다 설치·터미널이 필요 없습니다.

**① 브라우저에서 열기 (권장 — 클릭만)**

`check-301.html` 파일을 더블클릭하면 브라우저에서 열립니다. 4단계를 클릭으로 답하면
"켜도 되는 상태입니다 / 아직 켜지 마세요" 를 바로 판정해 줍니다.
특히 **4단계(프록시 우회)** 를 빼먹으면 안 됩니다 — 그게 없으면 `MODE=on` 순간
`/hub/ → /en/ → /hub/` 무한 반복이 납니다.

**② 터미널이 되는 PC라면 (선택)**

```bash
bash check-301.sh
```

결과가 `결론: 켜도 되는 상태로 보입니다.` 이면 알려 주세요 — 저희가 한 번 더 확인하고
`MODE = "on"` 배포를 요청드립니다.

> ⚠️ 특히 **2번 항목(`www.xconda.ai/hub/` 가 200 인지)** 이 중요합니다. 여기가 301 이면
> 301 을 켜는 순간 `/hub/` 가 무한 반복으로 멈춥니다. 스크립트가 이 경우 `켜지 마세요` 로 끝납니다.
> (저희 쪽 `npm run redirect:check` 와 같은 판정 기준입니다.)

그 결과를 확인한 **뒤에만** `wrangler.toml` 의 `MODE = "on"` 으로 바꿔 다시 배포합니다.
(그 단계도 저희 확인 후에 요청드릴게요.)

## 절대 하지 마실 것

- `MODE` 를 저희 확인 없이 `on` 으로 바꾸기 — 제품 사이트 프록시가 `x-hub-origin-key` 를 안 붙이면 `/hub/` 가 무한 반복으로 멈춥니다.
- `ORIGIN_KEY` 값을 `wrangler.toml` · `worker.js` · 메모 등 **어디에도 적기** (값은 시크릿으로만)
- `workers_dev = true` 로 바꾸기, 라우트에 다른 경로(`*`) 추가하기
- 배포 후 `x-hub-redirect` 응답 헤더를 지우거나 가리기 (점검이 이 헤더를 읽습니다)

## 동작 (MODE = observe)

| 요청 | 결과 |
|---|---|
| `hub.xconda.ai/en/*` | 301 **안 냄**. 응답 헤더 `x-hub-redirect: observe; would=301; xfh=<…>` 만 붙여 그대로 통과 |
| `x-hub-origin-key: <ORIGIN_KEY>` 가 있는 요청 | `x-hub-redirect: bypass:key` 로 통과 |
| `/en/assets/*` · ko/ja/zh · 그 밖의 경로 | Worker 를 타지 않음 (라우트 자체가 `/en` 만) |

`xfh=` 뒤 값은 프록시가 보내는 `x-forwarded-host` 입니다. 저희가 이 값을 보고
키 헤더 없이 움직이는 구성인지 판단합니다(필요 시 `BYPASS_FORWARDED_HOSTS` 로 대체 가능).

## 문제가 생기면

1. `wrangler.toml` 의 `MODE = "off"` → `npx wrangler deploy` (301 즉시 중단, 사이트는 그대로)
2. 급하면 Cloudflare 대시보드 → Workers Routes 에서 `hub.xconda.ai/en*` 라우트 삭제
3. 그래도 이상하면 `hub` 레코드를 회색 구름으로 (Worker 를 안 거치고 원본으로 직행)

## 참고

- 허브 호스팅은 **GitHub Pages 그대로**입니다. Cloudflare Pages 이전은 하지 않습니다.
  그래서 허브 내용이 바뀌어도 Worker 재배포는 필요 없습니다(라우트만 살아 있으면 됩니다).
- 가이드 문서(`/assets/guides/*.html`)의 CORS/`Access-Control-Allow-Origin`, 가이드 문서 주소,
  화면 삽입 관련 헤더는 GitHub Pages 설정 그대로 유지됩니다.
- Cloudflare **Web Analytics 는 켜지 마세요** — 허브는 GA4 만 씁니다.

문의: 차하나 (큐브베리원)
