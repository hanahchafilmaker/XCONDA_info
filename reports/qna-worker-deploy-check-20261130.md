# Q&A Worker 배포본 점검 — 2026-11-30

- 대상: `https://xconda-qna-bot.cuberry01.workers.dev` (태윤 님 배포, 회사 Cloudflare 계정)
- 비교 기준: 이 저장소 `qna-bot-worker/` (`main` → `b6585aa`)
- 검증: `node --test scripts/qna-bot-worker.test.mjs` (25개)

> **샌드박스 한계 먼저.** 이 환경은 GitHub/npm/PyPI 만 나갈 수 있어서 배포된 주소를 직접 부를 수 없습니다
> (`curl https://xconda-qna-bot.cuberry01.workers.dev/health` → `SSL_ERROR_SYSCALL`).
> 그래서 아래 판정은 **태윤 님이 보내준 `worker.js` 파일 내용**을 저장소 `main` 과 대조한 것입니다.
> `curl /health` 결과는 태윤 님(또는 사내 PC)에서 확인해야 합니다.

---

## 1. 결론 (한 줄)

**보내주신 `worker.js` 는 저장소 `main` 의 예전 사본입니다.** 받으신 파일로 배포하면
그 사이 들어간 수정이 조용히 빠지고, 지금 저장소 테스트 25개 중 **11개가 실패**합니다.

```
보낸 파일 → node --test scripts/qna-bot-worker.test.mjs
  tests 25 / pass 14 / fail 11
저장소 main → 25 / 25 pass
```

## 2. 보낸 파일에 **없는** 것 (저장소에는 있음)

| 빠진 기능 | 생기면 안 되는 일 |
|---|---|
| 후속 대화(`history`) 유지 — `MAX_HISTORY_TURNS`, `buildMessages(..., history)` | "카메라만 움직이면?" 같은 후속 질문이 **앞 장면 조건을 잃고** 처음부터 다시 답합니다 |
| 국제 사용자 문의처 정리 — `sanitizeInternationalContext` | 영어·일본어·중국어 답변에 **한국 내수 전화번호(+82-70-8095-2302)와 `cubeberry@cuberry.kr`** 가 섞여 나갑니다 (시장별 창구 정책 위반) |
| 공급자 실패 로그 — `ProviderFailure`, `qna_provider_failure` 경고 | Claude 가 400/429 로 실패해도 **왜 실패했는지 로그에 안 남습니다**. 이번처럼 "Claude 가 계속 실패" 를 추적할 수 없습니다 |
| `wrangler.toml` 의 `[observability.logs]` | 대시보드 Logs 에 아무것도 안 쌓입니다 |

## 3. 보낸 파일이 **맞게 고친** 것 (저장소에 반영함)

태윤 님이 짚어 준 Claude 호출 문제는 실제로 맞았습니다. 저장소에도 같은 방향으로 반영했습니다.

| 항목 | 저장소(main) | 보낸 파일 | 이번에 반영한 값 |
|---|---|---|---|
| `temperature` | 없음(이미 제거됨) | 없음 | 없음 — 테스트로 고정 |
| `output_config.effort` | `claude-haiku-5-5` 일 때만 `low` | **항상** `low` | **`CLAUDE_EFFORT` 를 설정했을 때만** 전송 |
| `max_tokens` | 1600 | 1500 | 1500 |

- `effort` 를 항상 보내면, 나중에 `CLAUDE_MODEL` 을 effort 를 모르는 모델로 바꾸는 순간 **400** 이 납니다.
  그래서 `wrangler.toml` 의 `CLAUDE_EFFORT = ""` 를 기본으로 두고, 응답이 느릴 때만 `"low"` 를 넣게 했습니다.
- 같은 이유로 `temperature` 는 코드에서 아예 빼고, **다시 들어오면 테스트가 실패**하게 했습니다.

## 4. `wrangler.toml`

| 항목 | 보낸 파일 | 반영 |
|---|---|---|
| `QNA_QUOTA` KV id | `dc29279a4f144b40b7bd75ed84815ffd` | **그대로 채택** — 이제 일일 상한(전체 500 / IP 50)이 실제로 동작합니다 |
| `[observability.logs]` | 없음 | **저장소 값 유지**(`enabled = true`, `invocation_logs = false`) |
| `CLAUDE_EFFORT` | — | 신규, 기본 `""` |

> KV id 는 비밀값이 아닙니다(계정·존 안에서만 의미가 있고, 남이 쓸 수 없습니다). 저장소에 두어도 됩니다.
> 비밀값(`ANTHROPIC_API_KEY`)은 여전히 `wrangler secret put` 으로만 넣습니다.

## 5. "백업 답변이 8초에 끊긴다" — 원인은 위젯이 아니라 예전 안내문

태윤 님이 본 8초는 **허브 위젯 코드가 아닙니다.** 실제 배포 번들에는 14초로 들어가 있습니다.

| 위치 | 값 | 상태 |
|---|---|---|
| 배포된 허브 번들 (`assets/app.js`) | 14초 | 실제 동작값 |
| `qna-bot-worker/README.md` 연동 스니펫 | **8초** | ← 태윤 님이 본 숫자. **26초로 수정** |
| `prototypes/xconda-qna-bot.html` | 8초 | 단독 프로토타입(허브 위젯 아님) |
| 이번 변경 (`src/content/qnaAi.ts`) | **26초** | 워커 12초 + 백업 응답 시간을 덮음 |

**왜 14초로도 부족한가**: 워커는 Claude 를 최대 **12초** 기다린 뒤에야 Workers AI 백업을 부릅니다.
백업이 몇 초 더 걸리면 총 14초를 넘겨서, **백업이 정상으로 답하고 있는데도 위젯이 먼저 끊습니다.**
실측 14초는 정확히 이 경계에 걸린 값입니다. 26초로 늘리면 백업 답변이 화면에 나옵니다.

## 6. 태윤 님께 확인 부탁할 것 (순서대로)

1. **최신 폴더로 다시 배포** — 저장소 `qna-bot-worker/` (또는 이번 PR 의 zip). 예전 사본으로 배포하면 §2 기능이 빠집니다.
2. `curl https://xconda-qna-bot.cuberry01.workers.dev/health`
   → `{"ok":true,...,"providers":["claude","workers-ai"]}` 인지. **`claude` 가 없으면 Anthropic 시크릿 미등록**입니다.
3. Claude 400 이 아직 나는지 — `[observability.logs]` 를 켜 두었으므로 대시보드 → Workers → Logs 에서
   `{"event":"qna_provider_failure","provider":"claude","errorType":"http_error","upstreamStatus":400}` 로 확인.
4. `claude-haiku-5-5` 가 **`output_config.effort` 를 지원하는지** Anthropic 문서/콘솔에서 확인.
   지원이 확인되면 `CLAUDE_EFFORT = "low"` 로 응답 시간을 줄일 수 있습니다. 확인 전에는 비워 둡니다.
5. 위젯 연결은 **저희 몫** — `src/content/qnaAi.ts` 의 `QNA_AI_ENDPOINT` 를 `cuberry01` 주소로 바꾸는 PR.
   단, **1~2번이 끝나고 Claude 가 실제로 답하는 것을 본 뒤**에 합칩니다(지금 바꾸면 위젯이 403/오류만 띄웁니다).

## 7. 이번에 저장소에서 바꾼 파일

| 파일 | 변경 |
|---|---|
| `qna-bot-worker/worker.js` | `max_tokens` 1500, `output_config.effort` 를 `CLAUDE_EFFORT` 로만, temperature 금지 주석 |
| `qna-bot-worker/wrangler.toml` | `QNA_QUOTA` KV 활성화, `CLAUDE_EFFORT = ""` |
| `qna-bot-worker/README.md` | 연동 스니펫 8초→26초, effort 행, "예전 사본 배포 금지" 경고 |
| `src/content/qnaAi.ts` | `QNA_AI_TIMEOUT_MS = 26_000` 상수화 |
| `scripts/qna-bot-worker.test.mjs` | +4 — temperature 금지, effort 게이트, KV 바인딩, 주소·출처 정합 |
| `scripts/chatSearch.test.mjs` | +2 — 위젯 제한 시간이 워커 12초+백업을 덮는지, 실패 상태 3종 |

---

## 8. 슬랙 회신 문안 (복사용)

```text
태윤님, 확인해서 정리했습니다! 두 가지 먼저 말씀드릴게요.

① 보내주신 worker.js 는 저희 저장소의 *예전 사본*입니다.
   temperature/effort 를 짚어주신 건 정확했고 그 부분은 반영했습니다.
   다만 받으신 파일에는 그 뒤에 들어간 수정이 빠져 있어서, 그대로 배포하면
   - 후속 질문("카메라만 움직이면?")이 앞 장면 조건을 잃고 답합니다
   - 영어·일본어·중국어 답변에 한국 전화번호(+82-70-8095-2302)가 섞여 나갑니다
   - Claude 가 왜 실패했는지 로그에 안 남습니다
   제가 최신 폴더를 다시 정리해서 보내드릴게요. 그걸로 한 번만 더 배포해 주세요!

② 8초는 저희 위젯 코드가 아니라 *제가 예전에 드린 안내문*에 적힌 숫자였습니다.
   실제 허브는 14초로 기다리고 있었고, 그래서 백업 답변이 잘렸습니다.
   → 워커가 Claude 를 12초까지 기다린 뒤 백업을 부르니, 14초로는 부족합니다.
   위젯을 26초로 늘렸습니다. 다음 배포부터는 백업 답변도 화면에 나옵니다.

*배포 후 확인 부탁드릴 것*
1) curl https://xconda-qna-bot.cuberry01.workers.dev/health
   → "providers":["claude","workers-ai"] 인지 봐 주세요.
   claude 가 없으면 Secrets 에 ANTHROPIC_API_KEY 가 없는 것입니다.
2) KV(QNA_QUOTA) id 넣어주신 것 확인했습니다 — 이제 하루 상한(전체 500 / IP 50)이 동작합니다.
3) claude-haiku-5-5 가 output_config.effort 를 지원하는지 Anthropic 문서에서 확인 가능하실까요?
   지원되면 CLAUDE_EFFORT="low" 로 응답 시간을 줄일 수 있습니다. 확인 전엔 비워둡니다(지원 안 하면 400).
   지금은 temperature 도 effort 도 *보내지 않는* 상태라, 400 이 나면 모델명/키 문제입니다.

위젯 주소 연결은 제가 하겠습니다. 다만 1)에서 claude 가 보이고 실제 답변이 나오는 걸 확인한 뒤에
합치겠습니다 — 지금 바꾸면 위젯이 오류만 띄웁니다.
```
