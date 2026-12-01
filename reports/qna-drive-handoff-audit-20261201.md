# 드라이브 전달물 대조 결과 (2026-12-01)

폴더: `qna-bot-worker` (id `1Qy8L9YYRzrWmu1hwKif1T85U1aN6umty`, 소유 `wjwn93@gmail.com`)

## 결론 먼저 — 드라이브가 아니라 **zip 이 문제**였습니다

스크린샷의 3개 파일(README.md / worker.js / wrangler.toml) 구성은 **정확합니다.**
그런데 같은 폴더에 zip 이 **3개** 있고, 그중 **진짜 오래된 것**이 섞여 있습니다.
태윤 님이 파일을 대조해 "숫자가 안 맞는다"고 하신 직접적 원인입니다.

| 파일 | 수정 시각(KST) | 크기 | 정체 |
|---|---|---|---|
| `qna-bot-worker.zip` | 12-01 10:29 (01:29Z) | 12,979 B | **구버전 — 저장소 어느 커밋과도 일치하지 않음** |
| `qna-bot-worker (1).zip` | 12-01 12:23 (03:23Z) | 12,979 B | 위와 **바이트 단위 동일** (sha256 `1851a4de…`) = 중복 업로드 |
| `qna-bot-worker-20261130.zip` | 12-01 10:43 (01:43Z) | 16,759 B | `aa736184` 와 worker.js **일치** |
| `hub-redirect-worker-20261130.zip` | 11-30 12:34 | 6,117 B | 301 Worker (별개, 정상) |

즉 폴더를 시간순으로 보면 **10:29 에 구버전**, **10:43 에 새 버전**이 올라왔고,
12:23 에 10:29 짜리가 `(1)` 로 한 번 더 올라왔습니다. 이름만 `(1)` 이라 "최신"처럼 보입니다.

## 구버전(`qna-bot-worker.zip`)의 실제 내용 — 이게 논쟁의 정체

`worker.js` Claude 본문:

```js
// claude-haiku-5-5 는 temperature 기본값 외의 값에 400 을 돌려줍니다 — 보내지 않습니다.
body: JSON.stringify({
  model,
  max_tokens: 1500,
  output_config: { effort: "low" },        // ← 하드코딩
  system,
  messages: [{ role: "user", content: user }],
}),
```

- `max_tokens: 1500` ✅
- `temperature` 미전송 ✅
- `output_config: { effort: "low" }` ✅ — **그런데 하드코딩**이고 `CLAUDE_EFFORTS` 허용 목록이 **없음**

→ 태윤 님이 "세 가지 다 맞다"고 하신 근거가 **이 zip** 입니다. 실제로 이 파일 안에서는 맞습니다.

## 두 zip 의 차이 (168줄)

| 기능 | 구버전 | `-20261130.zip` |
|---|---|---|
| `CLAUDE_EFFORTS` 허용 목록 (오타 방지) | ✗ | ✅ |
| `MAX_HISTORY_TURNS` (후속 대화 맥락) | ✗ | ✅ |
| `sanitizeInternationalContext` (국제 문의처 정리) | ✗ | ✅ |
| `max_tokens` / temperature / effort low | ✅ | ✅ |
| `BACKUP_TIMEOUT_MS` | ✗ | ✗ |
| `sanitizeKoreanContext` (한국어에서 미국 연락처 제거) | ✗ | ✗ |

**구버전으로 배포하면**: 후속 질문 맥락이 사라지고, 영어/일본어/중국어 답변에 한국 내수
연락처가 다시 섞입니다. (한국어 미국 연락처 문제는 최신 HEAD 에서만 고쳐집니다.)

## 파일 3개로 충분한가 — 충분합니다

- `worker.js` 는 **의존성 0** (`import`/`require` 없음) → `package.json`·`node_modules` 불필요
- 대시보드에 붙여넣을 것은 `worker.js` 하나뿐. `wrangler.toml` 은 **읽히지 않습니다** (README §0-B)
- 다만 **파일로 전달할 수 없는 설정**이 3개 있습니다. 이게 진짜 "빠진 것":

| 설정 | 대시보드 위치 | 빠지면 |
|---|---|---|
| `ANTHROPIC_API_KEY` | Settings → Variables and Secrets → **Secret** | `providers` 에 `claude` 없음 |
| Workers AI 바인딩 `AI` | Settings → Bindings → **Workers AI** | 백업 공급자 소멸 |
| KV 네임스페이스 `QNA_QUOTA` | KV 만들고 → Bindings → **KV namespace** | **일일 상한 500건이 조용히 사라짐** (오류 없음) |
| `CLAUDE_EFFORT=low` | Variables → **Text** | effort 미전송 → 기본 medium → 느려짐 |

⑥⑦(KV)는 이번에 README §0-B 에 **새로 추가**했습니다. 이전 판에는 없었습니다.

## 조치

1. README §0-B 에 KV 네임스페이스 단계(⑥⑦)와 "빠지면 조용히 무제한" 경고 추가
2. `deliveries/qna-bot-worker-20261201.zip` 재생성 (HEAD 기준, 3파일)
3. 드라이브 정리는 **태윤 님 확인 후** 진행 (아래 문구 참고)
