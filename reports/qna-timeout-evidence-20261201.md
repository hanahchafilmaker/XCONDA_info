# QNA 타임아웃 "숫자 대조" 근거 (2026-12-01)

태윤 님 발송 전 숫자 검증용. 모든 값은 **main 커밋에서 직접** 뽑았습니다.

## 0. 먼저 — 이 저장소 클론은 shallow 였습니다

작업 환경의 클론이 `depth=1` 이라 `git log -S` 로 과거 값을 찾으면 **아무것도 안 나옵니다**.
`14_000`·`26_000` 이 "역사에 없다"고 보인 이유가 이것입니다. `git fetch --unshallow` 후 정상 조회됩니다.
(태윤 님이 파일을 직접 열어 14초를 보신 것은 **정확합니다** — 다만 그건 11/30 판입니다.)

## 1. 위젯 제한 시간의 변천

| 커밋 | 날짜 | `QNA_AI_TIMEOUT_MS` | 비고 |
|---|---|---|---|
| `584887d1` | 2026-11-30 | **없음** (`options.timeoutMs ?? 14_000` 인라인) | 태윤 님이 대조한 판 |
| `aa736184` | 2026-12-01 01:44 | **26_000** | 상수 도입, 14초 → 26초 |
| `05d4508f` | 2026-12-01 03:11 | **32_000** | 백업 전용 20초 분리와 함께 |
| `d579444` (현재 main) | 2026-12-01 | **32_000** | |

- 14초 → 26초 커밋: **PR #202**, 머지 `0fe58e9`
- 26초 → 32초 커밋: **PR #202**, 머지 `0fe58e9` (같은 PR 안의 두 커밋)
- 확인: `git show 05d4508f:src/content/qnaAi.ts | grep QNA_AI_TIMEOUT_MS`
- 브라우저가 실제로 받는 번들: `assets/app.js` → `dC="https://xconda-qna-bot.wjwn93.workers.dev",fC=32e3` (**32e3**, `26e3` 없음)

## 2. 11/30 zip README 의 "26초" — 그건 26초를 **설명하는** 문장입니다

`584887d1` 의 README 예시 코드는 `setTimeout(…, 8000)` 이었습니다.
`aa736184` 에서 26초로 올리면서 이런 주석이 붙었습니다:

```
// 허브 위젯은 src/content/qnaAi.ts 의 QNA_AI_TIMEOUT_MS(26초)를 씁니다.
const timer = window.setTimeout(() => ctrl.abort(), 26000);
```

즉 README 의 "26초"는 **그 시점 위젯 값이 26초였다**는 서술이고, 실제로 `aa736184` 의
`qnaAi.ts` 는 26_000 입니다. 11/30 판(584887d1)의 README 에는 26초가 **없습니다**(8000 만 있음).
→ 26초가 적힌 zip 을 가지고 계시다면 그 zip 은 **11/30 이 아니라 12/01 새벽(aa736184 이후)** 판입니다.

## 3. `BACKUP_TIMEOUT_MS = 12_000` 은 존재한 적이 없습니다

`BACKUP_TIMEOUT_MS` 자체가 `05d4508f` 에서 **처음 생겼고**, 그 값이 `20_000` 입니다.

| 판 | Claude/Gemini/Groq | Workers AI(백업) |
|---|---|---|
| `584887d1` (11/30) | `PROVIDER_TIMEOUT_MS = 12_000` | **타임아웃 없음** (`env.AI.run` 직접 await) |
| `05d4508f` (12/01, 현재) | `PROVIDER_TIMEOUT_MS = 12_000` | Gemini/Groq = `BACKUP_TIMEOUT_MS = 20_000`, **Workers AI 는 여전히 타임아웃 없음** (위젯 32초가 유일한 상한) |

12초는 `PROVIDER_TIMEOUT_MS` = **첫 공급자(Claude)** 값입니다. 백업 값이 아닙니다.

## 4. 그래서 "15초 백업이 200으로 온다"는 실측은 유효합니다

11/30 판과 현재 판 **둘 다**로 재현했습니다 (Claude 500 즉시 실패 + Workers AI 15초 지연):

```
11/30 build (584887d1): ok=true provider=workers-ai elapsed=15.0s
12/01 build (HEAD)    : ok=true provider=workers-ai elapsed=15.0s
```

Workers AI 경로에는 코드 타임아웃이 없으므로 12초에 잘리지 않습니다.
**잘리는 지점은 위젯 쪽**이고, 그게 14초(11/30) → 26초 → 32초로 올라간 이유입니다.

## 5. 11/30 zip 의 worker.js — 실제 내용

`584887d1:qna-bot-worker/worker.js` 기준:

| 항목 | 값 |
|---|---|
| `max_tokens` (Claude) | **1600** (not 1500) |
| `temperature` (Claude) | **미전송** (맞음) |
| `output_config` | 하드코딩 `claude-haiku-5-5` 일 때 **항상** `{effort:"low"}` — env 로 켜고 끄는 구조 아님 |
| `CLAUDE_EFFORTS` 허용 목록 | **없음** |
| `sanitizeKoreanContext` (한국어 문맥에서 미국 연락처 제거) | **없음** |

`max_tokens: 1500` 과 `CLAUDE_EFFORTS` 는 `aa736184`, `sanitizeKoreanContext` 는 `05d4508f` 에서 들어왔습니다.
→ **"11/30 zip 기준"으로 세 가지가 다 맞는다"는 성립하지 않습니다.** 그 세 가지가 다 있는 판은
`05d4508f` 이후이고, 거기엔 `BACKUP_TIMEOUT_MS = 20_000` 도 함께 있습니다.

## 6. check-301.sh 위치

| 항목 | 값 |
|---|---|
| 저장소 경로 | `hub-redirect-worker/check-301.sh` (3,197 B, 실행 권한 있음) |
| 들어온 커밋 | `59180ea` → PR **#203** → main `63529d1` |
| raw 다운로드 | `https://raw.githubusercontent.com/hanahchafilmaker/XCONDA_info/main/hub-redirect-worker/check-301.sh` |
| 설명 문서 | `hub-redirect-worker/README-태윤용.md` (§ 배포 뒤 확인) |

`qna-bot-worker` zip 안에는 **들어 있지 않습니다** (다른 Worker 용이라 분리).

## 7. README 는 현재 정상 (확인 완료)

앞선 초안에서 "README 가 아직 26초라고 적혀 있다"고 의심했으나 **사실이 아닙니다.**
`05d4508f` 이후 README 156-162행은 예시 코드 `setTimeout(…, 32000)` + `QNA_AI_TIMEOUT_MS(**32초**)` 로
정리되어 있고, 남은 `26초` 문자열은 "예시 코드라도 8초/26초를 남겨 두면 오해를 만듭니다" 라는
**금지 문구 1곳**뿐입니다. `qna-bot-worker.test.mjs` 28/28 통과 (프로토타입 값 == 위젯 값 가드 포함).
