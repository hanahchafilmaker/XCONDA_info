# XCONDA Q&A 도우미 · Claude LLM 프록시 Worker (`qna-bot-worker`)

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

Secret(`ANTHROPIC_API_KEY`)을 등록하면 `providers`에 `claude`가 뜨고, 등록 전에는 Workers AI 백업만 뜹니다(`["workers-ai"]`). 둘 다 비어 있으면 `[ai]` 바인딩이 안 된 겁니다. 키 값은 `/health`에 노출되지 않습니다.

허브 챗봇과 연결: `src/content/qnaAi.ts` 의 `QNA_AI_ENDPOINT` 에 위 주소를 적고 main 에 합치면 끝입니다. **위젯 주소 교체는 Worker 배포·검증이 끝난 뒤 별도로 진행합니다.**
합치기 전에 내 브라우저에서만 먼저 시험하려면 허브를 열고 개발자 도구 Console 에
`localStorage.setItem("xconda-qna-ai-endpoint", "https://xconda-qna-bot.<회사계정>.workers.dev")` 를 입력한 뒤 새로고침하세요 (지우기: `localStorage.removeItem("xconda-qna-ai-endpoint")`).

---

## 1. 사용량 제한

| 제한 | 기본값 | 설정 위치 | 비고 |
| --- | --- | --- | --- |
| IP당 분당 최대 질문 수 | 20회 | `RATE_LIMIT_RPM` | 초과 시 429 + BM25 폴백 |
| 하루 전체 최대 질문 수 | 500건 | `DAILY_LIMIT` | KV 바인딩이 있을 때만 적용 |
| IP 하나당 하루 최대 질문 수 | 50건 | `DAILY_LIMIT_PER_IP` | KV 바인딩이 있을 때만 적용 |
| 답변 최대 토큰 | 700 | 코드 고정 (`max_tokens`) | 비용 상한용 |

- **초과 시 동작:** Worker가 503(`daily_limit` / `rate_limited`)을 돌려주고, 챗봇은 AI 칸을 지운 채 지금처럼 허브 글 검색 답변만 보여 줍니다.
- **초기화:** 일일 상한은 UTC 날짜 기준이라 매일 UTC 0시 = 한국 오전 9시에 초기화됩니다.
- **KV 주의:** KV 증감은 원자적 연산이 아니라 읽고-쓰기라서, 동시 요청이 몰리면 상한을 조금 넘겨서 셀 수 있습니다. 근사치로 동작합니다. KV 읽기·쓰기에 실패하면 상한 검사를 건너뛰고 요청을 진행합니다 (상한 검사가 챗봇을 막지 않습니다).
- **비용:** Claude는 Anthropic 유료 API입니다. 실제 사용량·비용은 [Anthropic 콘솔](https://console.anthropic.com/)의 Usage·Billing에서 확인하고, 필요하면 콘솔에서 월 예산 알림을 따로 설정하세요. 이 Worker는 API 키를 밖으로 내보내지 않지만, 브라우저 밖에서 흉내 낸 요청까지 완전히 막지는 못합니다. 그래서 위 제한이 걸려 있습니다.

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

  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 8000);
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

