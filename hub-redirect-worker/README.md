# hub-redirect-worker

`hub.xconda.ai/en/*` → `www.xconda.ai/hub/*` 301 리다이렉트 Worker.

## 현재 상태 (2026-12-01)

대시보드에 `MODE=on`, `ORIGIN_KEY`, KV `QNA_STATE` 가 모두 붙어 있고
태윤 님이 3·4번 검증(리다이렉트 정상 · www/hub/ 정상)을 마쳤습니다.

`wrangler.toml` 도 같은 값을 갖도록 맞춰 두었습니다.

## ★ wrangler.toml 과 대시보드는 같이 움직여야 합니다

**대시보드에만 있는 설정은 `wrangler deploy` 를 하는 순간 사라집니다.**

| 설정 | 대시보드에만 두면 | 그래서 |
|---|---|---|
| `MODE` | `wrangler.toml` 의 값이 덮어씀 | 파일에도 같은 값을 적는다 |
| `[[kv_namespaces]] QNA_STATE` | 배포 후 바인딩이 사라져 KV 검사가 꺼짐 | 파일에 선언한다 |
| `ORIGIN_KEY` | — | Secret 이라 **절대** 파일에 적지 않는다 (`wrangler secret put`) |

`MODE` 가 `on` 인데 `QNA_STATE` 선언이 없으면
`scripts/hub-redirect-worker.test.mjs` 가 실패합니다.

## 오늘 있었던 일 (재발 방지용)

1. `check-301.sh` 가 `xfh=-` 를 "통과"로 처리해 **켜도 된다고 잘못 판정**했습니다.
   → 수정 + `scripts/check-301-sh.test.mjs` (4개)
2. `wrangler.toml` 은 `observe` 인데 대시보드는 `on` 이었습니다.
   다음 배포 때 301 이 조용히 꺼집니다. → `on` 으로 맞춤
3. `QNA_STATE` 가 대시보드에만 있었습니다.
   다음 배포 때 KV 검사가 사라져 무한 반복 위험이 되살아납니다. → 파일에 선언 추가

## 왜 KV 가 필요한가

프록시가 키를 빠뜨린 요청이 오면 301 이 나가고, 그 301 이 다시 프록시로 가서
또 301 이 나는 **무한 반복**이 생길 수 있습니다.

KV 에 "키가 맞는 요청을 봤다"를 한 줄 적어 두면, 그 뒤로는 키 없는 요청도
301 을 내지 않고 통과시킵니다.

```
키 맞음                → 우회 200  + KV 에 기록
키 없음, KV 기록 있음  → 통과 200  (blocked:key-unverified)
키 없음, KV 기록 없음  → 301
```

## 확인

```
npm run test:unit        # .mjs 는 필요한 것만 (아래)
node --test scripts/hub-redirect-worker.test.mjs
node --test scripts/hub-301-safety.test.mjs
node --test scripts/check-301-sh.test.mjs
```

브라우저만으로 확인: `check-301.html` (터미널 불필요)

## KV 바인딩이 파일에 없는 이유 (2026-12-01)

`wrangler.toml` 의 `[[kv_namespaces]]` 는 **주석 처리**되어 있습니다. 실수가 아니라 의도입니다.

- 이 Worker 는 **계정 `a38a2345…`** (존 `xconda.ai`) 에 있습니다.
- `dc29279a…` 는 **다른 계정 `5f880e91…`** (`xconda-qna-bot` 이 있는 곳)의 KV 입니다.
- KV 네임스페이스는 **계정을 넘을 수 없습니다.** 그 id 를 적으면 배포가 실패합니다.

지금은 태윤 님이 **대시보드에서** `QNA_STATE` 를 붙여 둔 상태로 동작합니다.

### ⚠️ `wrangler deploy` 를 쓰기 전에

대시보드에만 있는 바인딩은 `wrangler deploy` 때 **사라집니다.** 그러면 `worker.js` 의
KV 검사가 꺼지고(바인딩 없으면 건너뜀) **301 무한 반복 위험이 되살아납니다.**

둘 중 하나를 먼저 하세요.

| 선택 | 방법 |
|---|---|
| (a) KV 를 이 계정에 만든다 | `npx wrangler kv namespace create QNA_STATE` → 나온 id 를 `wrangler.toml` 에 넣고 주석 해제 |
| (b) 대시보드 배포만 쓴다 | `wrangler deploy` 를 쓰지 않는다 |

`scripts/hub-redirect-worker.test.mjs` 가 이 상태를 지킵니다 — 선언이 없으면
위 설명이 주석으로 남아 있는지 검사하고, 다른 계정의 KV id 가 들어오면 실패합니다.
