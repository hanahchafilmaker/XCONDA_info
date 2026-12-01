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
