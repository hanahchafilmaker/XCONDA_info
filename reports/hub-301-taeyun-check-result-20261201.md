# 태윤 님 `check-301.sh` 실행 결과 판독 (2026-12-01)

## 받은 출력

```
── 1. Worker 가 붙었는지 ──
✅ x-hub-redirect: observe; would=301; xfh=-  (HTTP 200)

── 2. 제품 사이트 ──
✅ https://www.xconda.ai/hub/ → 200

── 3. 건드리면 안 되는 주소 ──
✅ /ja/ → 200 (Worker 안 탐)
✅ /zh/ → 200 (Worker 안 탐)
⚠️ /en/assets/… → 200 이지만 Worker 를 탔습니다 (pass:assets)

결론: 켜도 되는 상태로 보입니다.
```

## 판정: 이 결론은 **틀렸습니다** (스크립트 버그)

`xfh=-` 는 "프록시가 `x-forwarded-host` 를 보내지 않는다" 는 뜻입니다.
이때 Worker 는 **`ORIGIN_KEY` 로만** 프록시를 구분합니다. 그런데
`check-301.sh` 는 `curl` 이라 **키를 보내지 않습니다.** 즉 이 스크립트는
프록시 구분이 되는지 **확인할 수 없는데** 확인한 것처럼 통과시켰습니다.

기존 판정 조건이 `blocked:` 문자열이 있는지만 봤기 때문입니다.
`observe; would=301; xfh=-` 에는 `blocked:` 가 없어서 통과했습니다.

## 그럼 지금 켜도 되나 — 조건부

`would=301` 이 나왔다는 것은 `hasBypassConfig()` 가 **TRUE**,
즉 **`ORIGIN_KEY` 가 이미 설정돼 있다**는 뜻입니다. (아니면 `blocked:no-bypass` 가 나옵니다.)

실제 동작 (worker.js 직접 실행):

| 구성 | 방문자 | 프록시(키 맞음) | 위험 |
|---|---|---|---|
| **KV 없음** + 키 설정 | **301** ✅ | 200 bypass:key ✅ | 프록시가 키를 빠뜨리면 무한 반복 ⚠️ |
| **KV 있음** + 검증기록 없음 | 200 blocked:key-unverified | 200 bypass:key | 없음 ✅ |

→ **KV(`QNA_STATE`)를 붙이면 지금 바로 안전하게 켤 수 있습니다.**
→ KV 없이 켜면, 프록시가 키를 정상으로 보낸다는 전제에 의존합니다.

## 확인된 좋은 신호

- `/ja/` `/zh/` → Worker 를 타지 않음 ✅ (라우트 정상)
- `/en/assets/…` → Worker 를 타지만 `pass:assets` 로 통과 ✅ (의도된 동작)
- `www.xconda.ai/hub/` → 200 ✅ (무한 반복 위험 없음)

## 조치

1. `check-301.sh` 수정 — `xfh=-` 이면 실패로 처리하고 "사람이 눈으로 확인하라"고 안내
2. `scripts/check-301-sh.test.mjs` 추가 (4개) — 같은 판정 오류가 재발하지 않도록
3. 안내 순서 변경 — **KV 를 먼저 붙이고** 그다음 `MODE=on`
