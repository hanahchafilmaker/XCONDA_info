# `hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 301 Worker (태윤 님 배포용)

- 2026-11-30 · 대상: **태윤 님** (Cloudflare `xconda.ai` 존 운영)
- 이 폴더는 **`xconda.ai` 존 + `hub` 프록시(주황 구름)가 준비된 뒤에만** 동작합니다.
- **시크릿(`ORIGIN_KEY` 값)은 이 폴더에 없습니다.** 태윤님이 직접 정해서 두 곳에 넣어주세요. 값은 저희에게 보내지 마세요 (비밀값은 파일·채팅에 적지 않습니다).
- 301 대상은 **`hub.xconda.ai/en` · `/en/*` 두 주소뿐**입니다. 다른 경로·다른 언어(ko/ja/zh)·`/assets/*` 는 Worker 를 아예 타지 않습니다.

---

## 파일

| 파일 | 내용 |
|---|---|
| `worker.js` | Worker 본체. 301 판정(`decide`) + 응답 |
| `wrangler.toml` | Worker 이름 · 라우트(`hub.xconda.ai/en`, `/en/*`) · `MODE` |
| `check-301.html` | 브라우저로 여는 점검 페이지 (4단계, 붙여넣기 판정) |
| `check-301.sh` | 터미널용 점검 스크립트 (curl 만으로 확인) |
| `README-태윤용.md` | 이 문서 |

## 배포 순서 (중요 — 건너뛰지 마세요)

> 전제: `hub.xconda.ai` 가 Cloudflare **프록시(주황 구름)** + SSL/TLS **Full** 이어야 Worker 가 요청을 받습니다.
> `hub` 가 회색 구름(DNS only)인 동안은 배포해 둬도 요청이 한 건도 안 갑니다.

```bash
cd hub-redirect-worker
npx wrangler secret put ORIGIN_KEY   # ← 태윤님이 직접 정한 값 (저희에게 보내지 마세요. git 에 적지 마세요)
npx wrangler deploy                  # MODE = "observe" 그대로 배포 — 301 은 아직 안 나갑니다
```

> ⚠️ 두 곳의 값이 꼭 같아야 합니다. Worker 시크릿(`ORIGIN_KEY`)과 제품 사이트 프록시의
> `x-hub-origin-key` 헤더 — 다르면 점검에서 막힙니다.
> (값은 태윤님이 정해서 두 곳에 직접 넣으세요. 저희는 값을 몰라도 됩니다.
> Logs 에 `bypass:key` 가 찍히면 제대로 된 겁니다.)

배포가 끝나면 **차하나 님에게 알려 주세요.** 저희 쪽에서 점검합니다:

```bash
npm run redirect:check    # 관찰 단계 → "켜도 안전합니다" 가 나와야 합니다
```

점검은 이 폴더의 `check-301.html` 을 브라우저에서 여는 방법도 있습니다.

그 결과를 확인한 **뒤에만** `wrangler.toml` 의 `MODE = "on"` 으로 바꿔 다시 배포합니다.
(그 단계도 저희 확인 후에 요청드릴게요.)

## 절대 하지 마실 것

- `MODE` 를 저희 확인 없이 `on` 으로 바꾸기 — 우회 확인 없이 켜면 리다이렉트가 안 되거나(미설정) `/hub/` 가 무한 반복으로 멈출 수 있습니다(프록시 표식 없음).
- `ORIGIN_KEY` 값을 `wrangler.toml` · `worker.js` · 메모 등 **어디에도 적기** (값은 시크릿으로만)
- `workers_dev = true` 로 바꾸기, 라우트에 다른 경로(`*`) 추가하기
- 배포 후 `x-hub-redirect` 응답 헤더를 지우거나 가리기 (점검이 이 헤더를 읽습니다)

## 동작 (MODE = observe)

| 요청 | 결과 |
|---|---|
| `hub.xconda.ai/en/*` | 301 **안 냄**. 응답 헤더 `x-hub-redirect: observe; would=301; xfh=<…>` 만 붙여 그대로 통과 |
| 우회 설정이 아예 없을 때 | `observe; would=blocked:no-bypass` — 켜도 301 이 안 나감 (설정부터 하세요) |
| 프록시 요청인데 키가 안 맞을 때 | `observe; would=blocked:key-unverified` — 이 요청에는 301 이 안 나감 |
| `x-hub-origin-key: <ORIGIN_KEY>` 가 있는 요청 | `x-hub-redirect: bypass:key` 로 통과 |
| `/en/assets/*` · ko/ja/zh · 그 밖의 경로 | Worker 를 타지 않음 (라우트 자체가 `/en` 만) |

## 페일세이프 — 설정이 잘못돼도 사이트는 안 멈춥니다 (2026-12-01)

Worker 가 301 을 내기 전에 우회 설정부터 확인합니다 (fail-closed).

| 상태 | 뜻 | 301 |
|---|---|---|
| `blocked:no-bypass` | 우회 설정이 아예 없음 (ORIGIN_KEY 없음 + BYPASS 없음) | 어떤 요청에도 안 냄 |
| `blocked:key-unverified` | 프록시를 거쳤는데 키 표식이 없음 | 이 요청에는 안 냄 |
| `bypass:key` / `bypass:forwarded-host` | 프록시 요청이 우회로 확인됨 | 안 냄 (그대로 통과) |
| (그 외 직접 온 방문자 요청) | — | 냄 |

즉 최악의 경우 리다이렉트가 안 될 뿐, 사이트는 그대로 돕니다.
`blocked:` 가 뜨면 우회 설정부터 하고 다시 확인하세요.
observe 에서는 같은 판정을 `observe; would=blocked:…` 로 미리 보여 줍니다.

⚠️ 남은 한계 하나: 프록시가 `x-hub-origin-key` 도 `x-forwarded-host` 도 안 보내면
Worker 는 그 요청을 방문자로 보고 301 을 냅니다 (상태 저장 없이 구분할 방법이 없음).
그래서 켜기 전에는 Logs(tail)에서 프록시 요청에 `bypass:key`(또는 `bypass:forwarded-host`)가
찍히는지 반드시 확인해야 합니다. 확인 방법은 `check-301.html` 4단계에 있습니다.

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
