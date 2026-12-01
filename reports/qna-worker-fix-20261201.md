# QNA 워커 수정 — 태윤 피드백 반영 (2026-12-01)

브랜치 `arena/f4bf6a8e-xconda-info` · 커밋 `05d4508`

## 태윤 피드백 → 조치

| # | 태윤 확인 | 판정 | 조치 |
| --- | --- | --- | --- |
| 1 | `ANTHROPIC_API_KEY` 없어서 `providers: ["workers-ai"]` | 맞음 | 태윤 쪽 Secret 등록 대기 (코드 아님) |
| 1-1 | 목록 없으면 403, 있으면 400, 그 외 200 / 문의처가 미국 계정 | **403·400 은 정상 동작**, 문의처는 **실제 버그** | 아래 ① 참고 — 상태 코드 표를 README 에 추가 |
| 2 | README 예시가 wjwn93 (cuberry01 엔 claude 없음) | 맞음 | README 예시 주소를 cuberry01 로 교체 |
| 3 | effort 지원함 (low~max, 기본 medium) | 맞음 (Anthropic 문서 확인) | `CLAUDE_EFFORT="low"`, 허용값 5단계로 확장 — 아래 ② |
| 4 | 백업에 시간 제한 없음 → 26초를 넘길 수 있음 | **맞음, 지적 정확** | 위젯 32초 + 백업 전용 20초 — 아래 ③ |

## ① 문의처가 미국 계정으로 나가던 문제 (실제 버그)

원인: 문의처 문서(`qna/contact-inquiry`) 요약이 **미국 법인 전화 +1-888-202-1989 와 뉴욕 주소**를
함께 담고 있는데, `localizeChatContact` 가 한국어(`ko`)를 "원문 그대로" 통과시켰습니다.
그래서 한국 사용자가 "문의처 알려줘"라고 물으면 미국 법인 연락처를 받았습니다.

수정 2곳:
- `src/content/chatContact.js` — ko 전용 문의처 카드(`KOREAN_CONTACT_INQUIRY`)를 따로 두고,
  한국 고객센터를 먼저 안내. 미국 법인은 Stripe 결제 건에 한해서만 언급(전화·주소 없이).
- `qna-bot-worker/worker.js` — `sanitizeKoreanContext()` 추가. ko 참고 문서에서 미국 법인
  전화·뉴욕 주소 문장을 제거해 **LLM 이 인용할 수 없게** 만듭니다.
  국제 언어의 반대 방향 정리(`sanitizeInternationalContext`, 한국 내수 연락처 제거)는 그대로 유지.

## ② effort — 지금까지 "미설정"이 아니라 medium 이었음

Anthropic 문서 기준 `claude-haiku-5-5`: `output_config.effort` 5단계(`low`/`medium`/`high`/`xhigh`/`max`)
지원, **생략 시 기본 medium**, adaptive thinking 기본 켜짐. 즉 `CLAUDE_EFFORT=""` 는 "effort 없음"이
아니라 **medium** 이었고, 그게 Claude 가 12초를 넘겨 백업으로 떨어지던 주된 이유입니다.

- `CLAUDE_EFFORT = "low"` (wrangler.toml) — 저지연 우선. 품질이 부족하면 medium 으로.
- `CLAUDE_EFFORTS` 허용값에 `xhigh`·`max` 추가.

## ③ 시간 예산 — "26초를 넘길 수 있다" 지적 반영

기존: Claude 12초 + 백업 실측 14초 = 26초, 여유 0. 백업이 정상으로 답해도 화면이 오류가 됐습니다.

| 값 | 이전 | 이후 | 근거 |
| --- | --- | --- | --- |
| Claude 대기 (`PROVIDER_TIMEOUT_MS`) | 12초 | 12초 | 유지 |
| 백업 대기 (`BACKUP_TIMEOUT_MS`) | 12초(공용) | **20초** | 백업 실측 14초 + 6초 여유 |
| 위젯 (`QNA_AI_TIMEOUT_MS`) | 26초 | **32초** | 12 + 20 |

테스트가 이 관계를 고정합니다 (`scripts/qna-bot-worker.test.mjs`):
`widget >= claude + backup`. 한쪽만 바꾸면 실패합니다.

## 검증

- `node --test scripts/qna-bot-worker.test.mjs` → **28/28**
- `node --test scripts/chatSearch.test.mjs` → **49/49**
- `npm run test:unit` → **418/418**, `npm run test:smoke` → exit 0, `tsc --noEmit` → 0

## 배포 파일

`deliveries/qna-bot-worker-20261201.zip`

- `worker.js` sha256 `5a97f268562b3559a707f2e2fc83007f637cc1e934056077be4390131bd0c10a`
- `wrangler.toml` sha256 `93dcd7157b7629b40d08a2658033b67a5443cc880aadfd7ad80e27bf098d04d9`
- zip sha256 `4df438bb5d8e4145758a12004a696048851e4f5183f801f966418cbc68eb440b`

배포 후 확인:
1. `curl https://xconda-qna-bot.cuberry01.workers.dev/health` → `providers` 에 `claude` 가 보이는지
   (Secret 등록 전이면 `["workers-ai"]` 가 정상)
2. 한국어로 "문의처 알려줘" → **한국 고객센터**가 나오고 미국 전화(+1-888)가 없어야 함
3. 같은 질문의 응답 시간이 12초 안쪽으로 떨어지는지 (effort low 효과)

## 3차 피드백 추가분 (PR #203, main `63529d1`)

태윤 님이 "위젯이 8초에 끊으면 백업 답변이 안 나온다"고 하신 근거는 **코드가 아니라 예시 두 군데**였습니다. 둘 다 제거했습니다.

| 위치 | 문제 | 수정 |
|---|---|---|
| `qna-bot-worker/README.md` | 예시 `setTimeout(…, 26000)` + "8초" 주석 | `32000` + 이유 주석 |
| `prototypes/xconda-qna-bot.html` | `timeoutMs \|\| 8000` (공개 주소로 서빙됨) | `API_TIMEOUT_MS = 32000` |

가드 테스트: 프로토타입 값 == 위젯 `QNA_AI_TIMEOUT_MS`, `8000` 리터럴 부재.

실제 위젯은 처음부터 32초였고, 14초 백업 답변은 정상 표시됩니다.

## hub 301 — 태윤 님용 판정 스크립트

`hub-redirect-worker/check-301.sh` (읽기 전용, curl 만 사용 · 레포 체크아웃·npm 불필요)

```
bash check-301.sh
```

- `켜도 되는 상태로 보입니다.` → MODE=on 배포 요청
- `아직 켜지 마세요 (N 건 실패)` → 특히 `www.xconda.ai/hub/` 가 301 이면 무한 반복이므로 **절대 켜지 않음**
