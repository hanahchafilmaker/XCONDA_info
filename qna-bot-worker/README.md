# Xconda Q&A 도우미 · Claude LLM 프록시 Worker (`qna-bot-worker`)

정적 사이트(`hub.xconda.ai`)에서 API 키 노출 없이 **Claude API**를 연결하기 위한 Cloudflare Worker입니다.

브라우저의 **BM25 검색으로 관련 허브 문서 상위 3~4건만 먼저 추려 전달**하고, Worker가 Claude(`claude-haiku-5-5`)로 그 문서만을 근거로 답변을 만들어 돌려줍니다. Claude가 한도 초과(`429`)나 오류로 실패하면 Workers AI 백업으로 답하고, 둘 다 안 되면 프런트엔드가 기존 **BM25 원문 카드 답변**으로 즉시 폴백합니다. 허브 문서에 없는 내용은 지어내지 않고 고객센터로 안내하도록 시스템 프롬프트에 못 박혀 있습니다.

---

## 0. 배포 순서 (회사 Cloudflare 계정 기준)

```bash
cd qna-bot-worker

# 1) 회사 Cloudflare 계정으로 로그인 (처음 한 번)
npx wrangler login

# 2) Claude 키를 Secret으로 등록 — 키 값은 직접 입력하고, 파일·저장소·채팅에 적지 않습니다
npx wrangler secret put ANTHROPIC_API_KEY

# 3) 일일 상한용 KV 네임스페이스 생성 (처음 한 번, 선택이지만 권장)
npx wrangler kv namespace create QNA_QUOTA
# 나온 id를 wrangler.toml의 [[kv_namespaces]] 블록에 넣고 주석을 해제하세요.
# KV를 안 묶으면 일일 상한 검사는 건너뛰고 분당 제한만 적용됩니다.

# 4) 배포
npx wrangler deploy
# 끝에 https://xconda-qna-bot.<회사계정>.workers.dev 주소가 나옵니다
```

배포 확인:

```bash
curl https://xconda-qna-bot.<회사계정>.workers.dev/health
# {"ok":true,"service":"xconda-qna-bot-worker","providers":["claude","workers-ai"]}
```

### 0-B. 콘솔 없이 **대시보드만**으로 배포 (회사 PC에서 `npx` 불가할 때)

> 위 0번은 CLI 기준입니다. 터미널을 못 쓰는 환경이면 이 순서로 하세요.
> **주의: 대시보드에 코드를 붙여넣으면 `wrangler.toml` 은 적용되지 않습니다.**
> 그래서 아래 ③~⑦(Secret·변수·바인딩)을 **반드시 손으로** 넣어야 합니다. 빼먹으면 오류 없이 조용히 기능이 빠집니다.

| # | 대시보드 위치 | 할 일 |
|---|---|---|
| ① | Workers & Pages → Create → Workers → **Start with Hello World!** → Deploy | Worker 하나 생성 |
| ② | 방금 만든 Worker → **Edit code** | `worker.js` 내용 **전체**를 붙여넣고 **Deploy** |
| ③ | Settings → **Variables and Secrets** → Add → **Secret** | Name `ANTHROPIC_API_KEY`, 값은 직접 붙여넣기 (채팅·파일·레포에 남기지 않기) |
| ④ | 같은 화면 → Add → **Text** | 아래 3개를 **그대로** |
| ⑤ | Settings → **Bindings** → Add → **Workers AI** | Variable name `AI` (이걸 빼면 **백업 공급자가 사라집니다**) |
| ⑥ | Workers & Pages → **KV** → Create namespace | 이름 예: `QNA_QUOTA` — 만든 뒤 그 **ID** 를 복사 |
| ⑦ | Worker → Settings → **Bindings** → Add → **KV namespace** | Variable name `QNA_QUOTA`, ⑥ 의 네임스페이스 선택 |

④에 넣을 텍스트 변수:

```
CLAUDE_EFFORT   = low
PROVIDER_ORDER  = claude,workers-ai
CLAUDE_MODEL    = claude-haiku-5-5
```

- `CLAUDE_EFFORT=low` 는 **속도** 때문입니다. 이 값이 없으면 코드는 effort 를 **보내지 않고**,
  Claude Haiku 5.5 의 기본값은 `medium` 이라 답이 느려집니다(태윤 님이 체감한 지연의 원인).
- `ALLOW_ORIGINS` 는 **넣지 않아도 됩니다.** 비어 있으면 코드 기본값에 `hub.xconda.ai`·`www.xconda.ai` 가 들어 있습니다.
- ⑤의 Workers AI 바인딩은 **유료 결제 없이** 쓸 수 있는 백업입니다(계정 무료 한도 내).
- ⑥⑦(KV)을 빼면 **일일 상한(500건)이 조용히 사라집니다.** 코드가 `QNA_QUOTA` 가 없으면
  검사를 `skipped` 로 넘기기 때문에 **오류가 나지 않습니다** — 그냥 무제한이 됩니다.
  분당 제한(20회)도 KV 가 아니라 Worker 메모리에서 세므로 인스턴스마다 따로 셉니다.
  비용이 걱정되면 ⑥⑦은 **꼭** 넣으세요.
- `wrangler.toml` 의 `[[kv_namespaces]] id` 는 **이미 만들어진 네임스페이스**를 가리킵니다.
  대시보드에서 새로 만들면 **ID 가 달라지므로**, 새 ID 를 ⑦ 에 넣으면 됩니다
  (파일의 옛 ID 를 그대로 쓰지 마세요 — 그건 CLI 로 배포할 때만 유효합니다).

배포 뒤 확인:

```
https://xconda-qna-bot.cuberry01.workers.dev/health
→ {"ok":true,...,"providers":["claude","workers-ai"]}
```

`providers` 에 `workers-ai` 가 없으면 ⑤ 를 빠뜨린 것이고, `claude` 가 없으면 ③ 을 빠뜨린 것입니다.
**둘 다 있어야** "Claude 가 느리거나 실패해도 백업이 답하는" 구조가 완성됩니다.

KV 는 `/health` 에 나오지 않습니다. ⑥⑦ 확인 방법:

```
/ask 를 51번 연속 호출 → 50번째 이후 503 + {"reason":"daily_limit_per_ip"}
```

(정상 동작이면 걸립니다. 안 걸리면 ⑦ 바인딩이 빠진 것입니다.)

Secret(`ANTHROPIC_API_KEY`)을 등록하면 `providers`에 `claude`가 뜨고, 등록 전에는 Workers AI 백업만 뜹니다(`["workers-ai"]`). 둘 다 비어 있으면 `[ai]` 바인딩이 안 된 겁니다. 키 값은 `/health`에 노출되지 않습니다.

허브 챗봇과 연결: `src/content/qnaAi.ts` 의 `QNA_AI_ENDPOINT` 에 위 주소를 적고 main 에 합치면 끝입니다. **위젯 주소 교체는 Worker 배포·검증이 끝난 뒤 별도로 진행합니다.**
합치기 전에 내 브라우저에서만 먼저 시험하려면 허브를 열고 개발자 도구 Console 에
`localStorage.setItem("xconda-qna-ai-endpoint", "https://xconda-qna-bot.<회사계정>.workers.dev")` 를 입력한 뒤 새로고침하세요 (지우기: `localStorage.removeItem("xconda-qna-ai-endpoint")`).

### 먼저 확인 — 배포한 주소와 허브가 부르는 주소가 같은가

| 확인 | 값 |
|---|---|
| 실제 배포 주소 | `https://xconda-qna-bot.cuberry01.workers.dev` (2026-11-30 배포) |
| 허브 위젯이 부르는 주소 | `src/content/qnaAi.ts` 의 `QNA_AI_ENDPOINT` |
| Worker 가 허용하는 출처 | `wrangler.toml` 의 `ALLOW_ORIGINS` (기본값에 `hub.xconda.ai` 있음) |

`curl https://<배포주소>/health` 가 `{"ok":true,...,"providers":["claude","workers-ai"]}` 를 돌려주면 Worker 는 정상입니다.
여기에 `claude` 가 없으면 Secrets 에 `ANTHROPIC_API_KEY` 가 없는 것이고, 그러면 Claude 는 시도조차 하지 않습니다.

> ⚠️ **예전에 받은 폴더로 배포하면 안 됩니다.** 이 저장소의 `qna-bot-worker/` 는 그 뒤로
> 후속 대화(history) 유지, 국제 사용자 문의처 정리, 공급자 실패 로그 같은 수정이 들어갔습니다.
> 오래된 사본을 배포하면 그 기능들이 조용히 빠집니다. **항상 이 폴더의 최신 파일로 배포**하고,
> 배포 뒤 `curl /health` 로 확인하세요.

---

## 1. 사용량 제한

| 제한 | 기본값 | 설정 위치 | 비고 |
| --- | --- | --- | --- |
| IP당 분당 최대 질문 수 | 20회 | `RATE_LIMIT_RPM` | 초과 시 429 + BM25 폴백 |
| 하루 전체 최대 질문 수 | 500건 | `DAILY_LIMIT` | KV 바인딩이 있을 때만 적용 |
| IP 하나당 하루 최대 질문 수 | 50건 | `DAILY_LIMIT_PER_IP` | KV 바인딩이 있을 때만 적용 |
| 답변 최대 토큰 | 1500 (Claude) / 700 (백업 공급자) | 코드 고정 (`max_tokens`) | 비용 상한용. Claude 는 생각 단계 분량이 포함되어 여유를 둠 |
| 공급자 대기 | Claude 12초 / 백업 20초 | 코드 고정 (`PROVIDER_TIMEOUT_MS` · `BACKUP_TIMEOUT_MS`) | 워커 `/health` 가 아니라 위젯 `QNA_AI_TIMEOUT_MS`(32초)와 함께 봅니다 |
| Claude 생각 단계(effort) | `low` | `CLAUDE_EFFORT` (`low`/`medium`/`high`/`xhigh`/`max`) | 2026-12-01 확인: Haiku 5.5 는 없는 값이 아니라 5단계를 모두 지원하고, **생략하면 medium** 입니다. 챗봇은 저지연이 목표라 `low` 로 둡니다 |

- **초과 시 동작:** Worker가 503(`daily_limit` / `rate_limited`)을 돌려주고, 챗봇은 AI 칸을 지운 채 지금처럼 허브 글 검색 답변만 보여 줍니다.
- **초기화:** 일일 상한은 UTC 날짜 기준이라 매일 UTC 0시 = 한국 오전 9시에 초기화됩니다.
- **KV 주의:** KV 증감은 원자적 연산이 아니라 읽고-쓰기라서, 동시 요청이 몰리면 상한을 조금 넘겨서 셀 수 있습니다. 근사치로 동작합니다. KV 읽기·쓰기에 실패하면 상한 검사를 건너뛰고 요청을 진행합니다 (상한 검사가 챗봇을 막지 않습니다).
- **비용:** Claude는 Anthropic 유료 API입니다. 실제 사용량·비용은 [Anthropic 콘솔](https://console.anthropic.com/)의 Usage·Billing에서 확인하고, 필요하면 콘솔에서 월 예산 알림을 따로 설정하세요. 이 Worker는 API 키를 밖으로 내보내지 않지만, 브라우저 밖에서 흉내 낸 요청까지 완전히 막지는 못합니다. 그래서 위 제한이 걸려 있습니다.

---

## 1-B. 가격 기준 블록 (정책시트 동기화)

시스템 프롬프트 맨 뒤에는 `worker.js` 의 `PRICING_POLICY` 상수가 `[가격 기준]` 블록으로 주입됩니다 (2026-12-17 추가).

- **근거 문서:** Google 시트 `XCONDA_정책시트_v0.9_20261205` — `구독 요금제` · `크레딧 팩` · `정책 조항` 탭 (기준일 2026-12-17 · 정책 v4.26)
- **우선순위:** 가격·환불·유효기간 질문에서는 이 블록의 숫자가 `[참고 문서]` 보다 **우선**합니다 (정책시트 00_안내: "정본은 이 시트"). 모델별 크레딧 단가만은 규칙 16대로 단가표 문서를 따릅니다.
- **빠지는 항목 (의도적):** Master Pack 가격(B2B 전용·대외 미게시)과 모델 단가는 블록에 넣지 않습니다. Master 는 규칙 10이 처리합니다.
- **갱신 방법:** 시트 가격이 바뀌면 `PRICING_POLICY` 의 숫자와 상단 기준일을 함께 수정 → `node --test scripts/qna-bot-worker.test.mjs` (가격 블록 회귀 테스트 포함) → 재배포.

---

## 2. 공급자 구조 (Claude + Workers AI 백업)

`PROVIDER_ORDER` 기본값은 `"claude,workers-ai"`입니다. `callClaude`가 429·401·오류로 실패하면 Workers AI(`@cf/meta/llama-3.3-70b-instruct-fp8-fast`, 계정 무료 한도 하루 10,000 Neurons)로 답하고, 둘 다 실패해야 Worker가 503 + BM25 폴백을 돌려줍니다. Secret이 없어도 Workers AI 백업은 동작합니다.

추가 백업이 필요하면 `wrangler.toml`의 `PROVIDER_ORDER`에 `gemini,groq`를 추가하고 해당 키를 등록하세요.

- **Gemini:** `npx wrangler secret put GEMINI_API_KEY` (Google AI Studio 무료 티어)
- **Groq:** `npx wrangler secret put GROQ_API_KEY` (Groq Console 무료 티어)
- **Workers AI:** `wrangler.toml`의 `[ai] binding = "AI"` (계정 무료 한도 하루 10,000 Neurons)

---

## 3. 프런트엔드(위젯 / HTML) 연동 스니펫

다른 작업 브랜치의 허브 위젯이나 단독 HTML(`prototypes/xconda-qna-bot.html`)에서 그대로 복사해 쓸 수 있는 호출 함수입니다.

```ts
export type BotDocInput = {
  title: string;
  answer: string;
  url: string;
  kind?: "qna" | "notice" | "guide" | "blog" | "news";
  date?: string;
};

export type BotAskResult =
  | { mode: "ai"; answer: string; provider: string; sources: BotDocInput[] }
  | { mode: "bm25-fallback"; primary: BotDocInput };

export async function askXcondaBot(
  workerUrl: string,
  question: string,
  rankedDocs: BotDocInput[],
  lang: "ko" | "en" | "ja" | "zh" = "ko",
): Promise<BotAskResult> {
  const topDocs = rankedDocs.slice(0, 4);
  if (!workerUrl || topDocs.length === 0) {
    return { mode: "bm25-fallback", primary: topDocs[0] };
  }

  // 워커는 Claude 를 12초까지 기다린 뒤 백업(최대 20초)을 부릅니다. 이 예시의 8초처럼 짧게
  // 끊으면 백업이 정상으로 답하고 있어도 화면은 오류가 됩니다.
  // 허브 위젯은 src/content/qnaAi.ts 의 QNA_AI_TIMEOUT_MS(**32초**)를 씁니다.
  // 예시 코드라도 8초/26초를 남겨 두면 "위젯이 8초에 끊는다"는 오해를 만듭니다(2026-12-01).
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 32000);
  try {
    const res = await fetch(`${workerUrl.replace(/\/$/, "")}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, docs: topDocs, lang }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      return { mode: "bm25-fallback", primary: topDocs[0] };
    }
    const data = await res.json();
    if (!data?.answer) {
      return { mode: "bm25-fallback", primary: topDocs[0] };
    }
    return {
      mode: "ai",
      answer: data.answer,
      provider: data.provider,
      sources: data.sources ?? topDocs,
    };
  } catch {
    // 타임아웃·오프라인·429 한도 초과 시 서비스 중단 없이 BM25 원문 카드로 즉시 폴백
    return { mode: "bm25-fallback", primary: topDocs[0] };
  } finally {
    window.clearTimeout(timer);
  }
}
```

---

## 4. 단독 프로토타입에서 바로 시험하기

[`prototypes/xconda-qna-bot.html`](../prototypes/xconda-qna-bot.html)은 기본 상태에서는 내장 BM25로 동작하고, 주소 뒤에 `?api=https://xconda-qna-bot.<계정>.workers.dev`를 붙이거나 파일 상단 `<meta name="xconda:qna-api" content="...">`에 배포한 Worker 주소를 적으면 즉시 AI 요약 + 원문 근거 모드로 전환됩니다.

---

## 5. 검증 방법 (배포 후)

1. `curl <운영 주소>/health` → `providers: ["claude","workers-ai"]` 확인 (Secret 등록 전에는 `["workers-ai"]`)
2. 허브에 있는 내용으로 질문 (예: 크레딧·환불·가격 관련) → 허브 문서 근거로 답하고 출처 카드가 뜨는지 확인
3. 허브에 없는 내용으로 질문 → 지어내지 않고 "허브 문서에서 확인되지 않으니 고객센터(cubeberry@cuberry.kr)로 문의" 안내가 나오는지 확인
4. 같은 IP로 분당 20회 초과 호출 → 429 + BM25 폴백 확인 (필요 시)

### `/ask`는 200인데 `provider`가 `workers-ai`일 때

1. 운영 허브의 **질문하기**에 `무료로 써볼 수 있나요?`를 직접 보냅니다. 개발자 도구 → Network에서 **`POST /ask`**의 Response → `provider`와 응답 헤더 `cf-ray`를 확인합니다. `/health`를 열기만 하면 추론 요청이 나가지 않습니다. 위젯은 관련 글이 충분히 일치할 때만 `/ask`를 보냅니다.
2. Cloudflare **Workers & Pages → xconda-qna-bot → Observability → Logs**에서 같은 시각의 `qna_provider_failure`를 찾습니다. 브라우저 `cf-ray` 뒤의 `-ICN` 같은 위치 접미사를 뺀 값이 로그의 `rayId`입니다. 실시간으로는 로그인된 계정에서 `cd qna-bot-worker && npx wrangler tail --format pretty`를 먼저 열고 질문을 한 번 보낼 수 있습니다.
3. 다음은 **예시**입니다. 이 경고는 다음 공급자를 시도하기 전, 실패한 호출마다 한 번씩 남습니다.

   ```json
   {"event":"qna_provider_failure","rayId":"0123456789abcdef","provider":"claude","errorType":"http_error","upstreamStatus":429}
   ```

   `upstreamStatus`는 **공급자가 돌려준 HTTP 상태**, `errorType`은 Worker의 고정 분류입니다. HTTP 응답 전에 중단되면 `timeout_or_abort` 또는 `fetch_error`와 `null`이 기록됩니다. 200이어도 JSON을 읽지 못하면 `invalid_json`/`response_read_error`, 답변 텍스트가 없으면 `empty_response`가 될 수 있습니다. 바인딩이 던진 미분류 오류는 `provider_error`이며 HTTP 상태를 추정하지 않습니다. `rayId`가 없다면 실시간 로그를 열고 한 번만 재현해 시각을 맞추세요.

위젯에서 `/ask`를 찾을 수 없으면 아래처럼 공개 문서로 운영 Worker를 **한 번** 직접 호출해 응답 헤더 `cf-ray`와 JSON `provider`를 확인할 수 있습니다. 실제 모델을 호출하며 API 키는 필요 없습니다.

```sh
curl -siS --max-time 30 'https://xconda-qna-bot.cuberry01.workers.dev/ask' \
  -H 'Content-Type: application/json' \
  --data '{"lang":"ko","question":"가입 시 웰컴 크레딧이 지급되나요?","docs":[{"title":"웰컴 크레딧 지급 일시 중단 안내","answer":"신규 가입 웰컴 크레딧 지급을 일시 중단했습니다.","url":"https://hub.xconda.ai/notice/welcome-credit-pause/"}]}'
```

### `/ask` 상태 코드 읽는 법 (403 · 400 · 200)

태윤 님이 확인한 "목록 없으면 403, 있으면 400, 그 외 질문은 200"은 **정상 동작**입니다. 셋 다
LLM 을 부르기 전에 워커가 직접 돌려주는 값이라, 이 패턴이 보이면 배포와 라우팅은 살아 있다는 뜻입니다.

| 응답 | 의미 | 원인 |
| --- | --- | --- |
| **403** `forbidden_origin` | 호출 출처가 허용 목록에 없음 | 브라우저/curl 이 `Origin` 헤더를 보냈는데 `ALLOW_ORIGINS` 에 없음. `curl` 은 기본적으로 `Origin` 을 보내지 않으므로 대개 문제되지 않고, 대신 아래 400 이 납니다 |
| **400** `empty_docs` | `docs` 배열이 비었거나 유효 문서가 0개 | 검색 결과가 없는 질문이라 참고 문서가 없음 → 위젯은 이 경우 AI 를 부르지 않고 BM25 원문 카드로 폴백합니다 |
| **200** | 정상 | 문서가 있는 질문. `provider` 가 `claude` 인지 `workers-ai` 인지 확인하세요 |

`httpRequestsAdaptive`의 `edgeResponseStatus: 200`은 백업이 답해도 나옵니다. `originResponseStatus: 0`은 Anthropic 상태 코드가 아닙니다. `/health`에 Claude가 없다면 Claude는 시도하지 않으므로 실패 경고도 없습니다. 이 경고는 배포 **이후**의 요청부터 볼 수 있습니다. 질문·문서·IP·키·원본 오류 본문은 애플리케이션 경고에 넣지 않으며 공개 `/ask` 응답에도 진단 필드를 추가하지 않습니다.

