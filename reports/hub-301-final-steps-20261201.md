# 허브 301 — 마지막 두 단계 (2026-12-01)

상태: `providers: ["claude","workers-ai"]` 확인 완료. 남은 것 = ① 점검 ② `MODE=on`.

## 이 문서가 생긴 이유

"이거 그냥 네가 해주면 안 되나" 라는 질문에 대한 답.

| 할 일 | 가능? | 이유 |
|---|---|---|
| `hub.xconda.ai/en/` 열어보기 | ❌ | 샌드박스 아웃바운드는 `github.com` · `registry.npmjs.org` · `pypi.org` 만 허용. xconda.ai → HTTP 000 (api.github.com 은 200, 대조군 확인) |
| `www.xconda.ai/hub/` 열어보기 | ❌ | 같음 |
| Cloudflare Logs 보기 | ❌ | Cloudflare 자격증명 없음 (`~/.wrangler` 없음, `CF_*` 환경변수 없음) |
| `MODE=on` 배포 | ❌ | = Worker 실제 배포. 권한 필요 |
| **ORIGIN_KEY 생성·전달** | ✅ | **저희 몫이었는데 11/30 이후 미뤄져 있었음.** 이번에 생성 |

## 발견한 위험 — 방법 B 안내가 틀렸습니다

`ORIGIN_KEY` 시크릿이 없거나 값이 틀리면, 프록시 요청에 **301 이 나갑니다**:

| 설정 | 프록시 요청 | 결과 |
|---|---|---|
| on + 아무 설정 없음 | `blocked:no-bypass` | ✅ 막힘 (이번에 추가) |
| on + 키 일치 | `bypass:key` | ✅ 정상 |
| on + **키 오타** | `redirect 301` | 💥 무한 반복 |
| on + 방법 B | `bypass:forwarded-host` | ✅ 정상 |

`observe` 단계에서는 301 이 안 나가므로 이 사고가 **보이지 않습니다.**

## 코드 변경 (`hub-redirect-worker/worker.js`)

1. **`blocked:no-bypass`** — `MODE=on` 인데 `ORIGIN_KEY` 도 `BYPASS_FORWARDED_HOSTS` 도 없으면
   301 을 내지 않고 `x-hub-redirect: blocked:no-bypass; would=301` 로 통과시킵니다.
2. **`blocked:key-unverified`** — `ORIGIN_KEY` 는 있는데 `observe` 단계에서 `bypass:key` 가
   한 번도 관측되지 않았으면(오타 의심) on 이어도 301 을 내지 않습니다.
   관측 기록은 KV 바인딩 `QNA_STATE` 에 30일 보관. KV 가 없으면 이 검사는 건너뜁니다.

## 남은 순서 (태윤 님)

1. `xconda-workers-20261201.zip` 재다운로드 → `hub-redirect-worker/worker.js` 붙여넣고 **observe 로 배포**
2. Settings → Variables and Secrets → **Secret** `ORIGIN_KEY` = 전달받은 값
   (제품 사이트 프록시에도 **같은 값**을 `x-hub-origin-key` 헤더로)
3. `check-301.html` 열어 4단계까지 → "켜도 되는 상태" 확인
4. `MODE = "on"` → 배포 → 시크릿 창에서 `hub.xconda.ai/en/` 확인

3번에서 `xfh=` 가 비어 있으면 프록시가 `x-forwarded-host` 를 안 보내는 것이므로
반드시 `ORIGIN_KEY`(방법 A)로 가야 합니다.

## 검증

`scripts/hub-301-safety.test.mjs` (10개) — 누락/오타/일치/방법B/KV없음/실제 fetch 경로
`npm run test:unit` **436/436**, `tsc --noEmit` 0
