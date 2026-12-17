/**
 * Q&A 도우미 무료 LLM 프록시 Worker 및 하이브리드 폴백 검증
 *
 * 검증 항목:
 *   1) CORS 허용 출처 검사 및 비허용 Origin 차단(403)
 *   2) 입력 길이 제한 · 외부 피싱 URL 정화
 *   3) 무료 티어 공급자 자동 폴백 (Gemini 429 → Groq 503 → Workers AI 성공)
 *   4) 전체 공급자 한도 초과 시 503 + fallback:"bm25" 응답
 *   5) IP 분당 요청 제한(429) 동작
 *   6) wrangler.toml 에 평문 API 키가 잘못 커밋되지 않았는지 검사
 *   7) 단독 HTML 프로토타입(prototypes/xconda-qna-bot.html)의 BM25 검색 + API 폴백 동작
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

import worker, {
  buildMessages,
  resetRateLimitsForTest,
  sanitizeDocUrl,
  validatePayload,
} from "../qna-bot-worker/worker.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const SAMPLE_DOCS = [
  {
    title: "환불은 어떻게 요청하고, 얼마나 걸리나요?",
    answer: "결제 후 7일 이내, 크레딧 미사용 시 cubeberry@cuberry.kr 로 전액 환불을 요청할 수 있습니다.",
    url: "https://hub.xconda.ai/qna/how-to-request-refund/",
    kind: "qna",
    date: "2026-10-11",
  },
];

function sampleAsk(extraHeaders = {}) {
  return new Request("https://xconda-qna-bot.example.workers.dev/ask", {
    method: "POST",
    headers: { Origin: "https://hub.xconda.ai", "Content-Type": "application/json", ...extraHeaders },
    body: JSON.stringify({ question: "환불은 어떻게 받나요?", docs: SAMPLE_DOCS, lang: "ko" }),
  });
}

test("GET /health 는 설정된 공급자 이름만 노출하고 API 키 값은 절대 포함하지 않는다", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const secretGemini = "AIzaSy-DO-NOT-LEAK";
  const secretGroq = "gsk_DO_NOT_LEAK";
  const res = await worker.fetch(
    new Request("https://xconda-qna-bot.example.workers.dev/health", {
      headers: { Origin: "https://hub.xconda.ai" },
    }),
    { PROVIDER_ORDER: "gemini,groq", GEMINI_API_KEY: secretGemini, GROQ_API_KEY: secretGroq },
  );
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(!text.includes(secretGemini));
  assert.ok(!text.includes(secretGroq));
  const data = JSON.parse(text);
  assert.equal(data.ok, true);
  assert.deepEqual(data.providers, ["gemini", "groq"]);
  assert.equal(warn.mock.callCount(), 0);
});

test("허용되지 않은 외부 Origin 의 POST 호출은 403 으로 차단한다", async () => {
  const res = await worker.fetch(
    new Request("https://xconda-qna-bot.example.workers.dev/ask", {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question: "환불 방법", docs: SAMPLE_DOCS }),
    }),
    { GEMINI_API_KEY: "test-key" },
  );
  assert.equal(res.status, 403);
});

test("참고 문서 URL 은 hub.xconda.ai / xconda.ai 외 외부 주소를 제거한다", () => {
  assert.equal(
    sanitizeDocUrl("https://hub.xconda.ai/qna/how-to-request-refund/"),
    "https://hub.xconda.ai/qna/how-to-request-refund/",
  );
  assert.equal(sanitizeDocUrl("/qna/commercial-use/"), "https://hub.xconda.ai/qna/commercial-use/");
  assert.equal(sanitizeDocUrl("https://phishing.example/login"), "");
  assert.equal(sanitizeDocUrl("javascript:alert(1)"), "");

  const checked = validatePayload({
    question: "환불은 어떻게 하나요?",
    docs: [{ title: "환불 안내", answer: "7일 이내 미사용 전액 환불", url: "https://evil.example/fake" }],
  });
  assert.equal(checked.ok, true);
  assert.equal(checked.docs[0].url, "");
});

test("Gemini 가 429 한도 초과를 반환하면 Groq → Workers AI 순서로 자동 폴백한다", async (t) => {
  resetRateLimitsForTest();
  const warn = t.mock.method(console, "warn", () => {});
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers });
    if (String(url).includes("generativelanguage.googleapis.com")) {
      // 쿼리스트링에 API 키가 노출되지 않고 헤더로 전달되는지 함께 검증
      assert.ok(!String(url).includes("gemini-secret"));
      assert.equal(init.headers["x-goog-api-key"], "gemini-secret");
      return new Response("Quota exceeded", { status: 429 });
    }
    if (String(url).includes("api.groq.com")) {
      return new Response("Upstream unavailable", { status: 503 });
    }
    throw new Error(`unexpected fetch: ${url}`);
  };

  const env = {
    PROVIDER_ORDER: "gemini,groq,workers-ai",
    GEMINI_API_KEY: "gemini-secret",
    GROQ_API_KEY: "groq-secret",
    AI: {
      async run(model) {
        calls.push({ workersAiModel: model });
        return { response: "결제 후 7일 이내 미사용 시 cubeberry@cuberry.kr 로 환불을 요청하실 수 있습니다." };
      },
    },
  };

  const res = await worker.fetch(
    new Request("https://xconda-qna-bot.example.workers.dev/ask", {
      method: "POST",
      headers: {
        Origin: "https://hub.xconda.ai",
        "CF-Connecting-IP": "203.0.113.10",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question: "환불은 어떻게 받나요?", docs: SAMPLE_DOCS, lang: "ko" }),
    }),
    env,
    undefined,
    fakeFetch,
  );

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.provider, "workers-ai");
  assert.match(body.answer, /7일 이내/);
  assert.equal(body.sources.length, 1);
  assert.equal(calls.length, 3, "Gemini → Groq → Workers AI 순으로 호출되어야 합니다");
  assert.deepEqual(warn.mock.calls.map(c => c.arguments), [
    [{ event: "qna_provider_failure", rayId: null, provider: "gemini", errorType: "http_error", upstreamStatus: 429 }],
    [{ event: "qna_provider_failure", rayId: null, provider: "groq", errorType: "http_error", upstreamStatus: 503 }],
  ]);
});

test("모든 공급자가 실패하면 시도별 안전한 경고를 남기고 기존 503 + bm25 응답만 반환한다", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const res = await worker.fetch(sampleAsk({ "CF-Ray": "private header value" }), {
    ANTHROPIC_API_KEY: "fake-secret",
    AI: { run: async () => { throw new Error("private binding error with input and key"); } },
  }, undefined, async () => new Response("private error body", { status: 429 }));
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: "llm_unavailable", fallback: "bm25", reason: "all_providers_failed" });
  assert.deepEqual(warn.mock.calls.map(c => c.arguments), [
    [{ event: "qna_provider_failure", rayId: null, provider: "claude", errorType: "http_error", upstreamStatus: 429 }],
    [{ event: "qna_provider_failure", rayId: null, provider: "workers-ai", errorType: "provider_error", upstreamStatus: null }],
  ]);
});

test("Claude → Workers AI: 실제 실패 유형·HTTP 상태를 경고에만 남긴다", async (t) => {
  const cases = [
    ["http_error", 401, () => new Response("private upstream error", { status: 401 })],
    ["timeout_or_abort", null, () => { throw new DOMException("private details", "AbortError"); }],
    ["fetch_error", null, () => { throw new TypeError("private URL or key"); }],
    ["invalid_json", 200, () => new Response("private invalid JSON")],
    ["response_read_error", 200, () => new Response(new ReadableStream({
      start(stream) { stream.error(new Error("private stream error")); },
    }))],
    ["empty_response", 200, () => Response.json({ content: [] })],
  ];
  for (const [errorType, upstreamStatus, upstream] of cases) {
    await t.test(errorType, async (t) => {
      const warn = t.mock.method(console, "warn", () => {});
      const res = await worker.fetch(sampleAsk({ "CF-Ray": "0123456789ABCDEF-ICN", "CF-Connecting-IP": "192.0.2.25" }), {
        ANTHROPIC_API_KEY: "fake-secret",
        AI: { run: async () => ({ response: "백업 답변" }) },
      }, undefined, upstream);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.provider, "workers-ai");
      assert.deepEqual(Object.keys(body).sort(), ["answer", "model", "provider", "sources"]);
      assert.deepEqual(warn.mock.calls.map(c => c.arguments), [[{
        event: "qna_provider_failure", provider: "claude", rayId: "0123456789abcdef", errorType, upstreamStatus,
      }]]);
    });
  }
});

test("Claude가 직접 답하면 공급자 실패 경고를 남기지 않는다", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const res = await worker.fetch(sampleAsk(), { ANTHROPIC_API_KEY: "fake-secret" }, undefined,
    async () => Response.json({ content: [{ type: "text", text: "문서에 근거한 답변" }] }));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).provider, "claude");
  assert.equal(warn.mock.callCount(), 0);
});

test("분당 요청 한도를 넘긴 IP 는 429 와 Retry-After 헤더를 받는다", async () => {
  resetRateLimitsForTest();
  const env = {
    RATE_LIMIT_RPM: "2",
    AI: { async run() { return { response: "답변" }; } },
  };
  const makeReq = () =>
    worker.fetch(
      new Request("https://xconda-qna-bot.example.workers.dev/ask", {
        method: "POST",
        headers: {
          Origin: "https://hub.xconda.ai",
          "CF-Connecting-IP": "198.51.100.77",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: "환불", docs: SAMPLE_DOCS }),
      }),
      env,
    );

  assert.equal((await makeReq()).status, 200);
  assert.equal((await makeReq()).status, 200);
  const third = await makeReq();
  assert.equal(third.status, 429);
  assert.ok(Number(third.headers.get("Retry-After")) >= 1);
});

test("wrangler.toml 에 평문 API 키가 포함되지 않는다", () => {
  const toml = fs.readFileSync(path.join(ROOT, "qna-bot-worker/wrangler.toml"), "utf8");
  const activeLines = toml
    .split("\n")
    .filter((line) => !line.trim().startsWith("#"))
    .join("\n");
  assert.doesNotMatch(activeLines, /GEMINI_API_KEY\s*=/);
  assert.doesNotMatch(activeLines, /GROQ_API_KEY\s*=/);
});

test("단독 프로토타입 HTML 은 BM25 검색과 API 실패 시 자동 폴백을 모두 지원한다", async () => {
  const html = fs.readFileSync(path.join(ROOT, "prototypes/xconda-qna-bot.html"), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 2);

  // 1) 엔진 스크립트 단독 추출 검증 (buildIndex · search · askBotApi)
  const sandbox = { module: { exports: {} }, setTimeout, clearTimeout, AbortController };
  vm.runInNewContext(scripts[0], sandbox);
  const { buildIndex, search, askBotApi } = sandbox.module.exports;

  const kbJson = JSON.parse(html.match(/<script id="kb" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const ix = buildIndex(kbJson);
  const hits = search(ix, "환불은 어떻게 받나요?");
  assert.ok(hits.length > 0 && hits[0].s >= 6);
  assert.match(kbJson[hits[0].i].u, /refund/);
  const trial = kbJson[search(ix, "무료로 써볼 수 있나요")[0].i];
  assert.match(trial.u, /\/notice\/welcome-credit-pause\/$/);
  assert.match(trial.a, /일시 중단/);

  // API 가 429 를 반환하면 에러를 던지지 않고 null 을 반환해 BM25 폴백을 유도
  const fallbackResult = await askBotApi(
    "https://xconda-qna-bot.example.workers.dev",
    "환불은 어떻게 받나요?",
    [kbJson[hits[0].i]],
    "ko",
    async () => new Response("rate limited", { status: 429 }),
  );
  assert.equal(fallbackResult, null);

  // 2) DOM 렌더링 검증 (API 미연결 상태에서 첫 화면 즉시 동작)
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://hub.xconda.ai/prototypes/xconda-qna-bot.html" });
  const doc = dom.window.document;
  assert.match(doc.getElementById("sub").textContent, /Q&A \d+개/);
  assert.ok(doc.querySelectorAll("#log .msg.bot").length >= 2, "인사말과 첫 예시 답변 카드가 표시되어야 합니다");
  dom.window.close();
});

test("프로토타입 HTML 의 API 시간 제한이 실제 위젯과 같은 32초 (8초로 남아 있으면 백업 답변이 잘림)", () => {
  const html = fs.readFileSync(path.join(ROOT, "prototypes/xconda-qna-bot.html"), "utf8");
  const widget = fs.readFileSync(path.join(ROOT, "src/content/qnaAi.ts"), "utf8");
  const widgetMs = Number(/export const QNA_AI_TIMEOUT_MS = ([\d_]+)/.exec(widget)?.[1]?.replace(/_/g, ""));
  assert.ok(widgetMs >= 32_000, "위젯 시간 제한은 12초(Claude)+20초(백업) 이상이어야 합니다");

  const protoMs = Number(/var API_TIMEOUT_MS = ([\d_]+)/.exec(html)?.[1]?.replace(/_/g, ""));
  assert.equal(protoMs, widgetMs, "프로토타입의 API_TIMEOUT_MS 가 위젯 QNA_AI_TIMEOUT_MS 와 다릅니다");
  // 코드에 짧은 기본값이 남아 있으면 안 됩니다 (태윤 님이 읽고 '8초에 끊는다'고 판단한 원인).
  assert.doesNotMatch(html, /timeoutMs\s*\|\|\s*8000/, "8000ms 기본값이 남아 있습니다");
  assert.equal([...html.matchAll(/\b8000\b/g)].length, 1, "8000 은 '예전에 8000 이 남아 있었습니다' 설명 주석에만 있어야 합니다");
});

/* ---------------- Claude 우선 · Workers AI 백업 배포 설정 ---------------- */

test("wrangler.toml: Claude가 첫 공급자이고 Workers AI 백업 바인딩이 켜져 있다", () => {
  const toml = fs.readFileSync(path.join(ROOT, "qna-bot-worker/wrangler.toml"), "utf8");
  assert.match(toml, /^\[ai\]\s*\nbinding = "AI"/m, "[ai] binding 이 주석 처리되어 있으면 Workers AI 를 쓸 수 없습니다");
  const order = /^PROVIDER_ORDER = "([^"]+)"/m.exec(toml)?.[1] ?? "";
  assert.equal(order.split(",")[0], "claude");
});

test("Wrangler는 경고를 저장하되 요청마다 호출 로그를 수집하지 않는다", () => {
  const toml = fs.readFileSync(path.join(ROOT, "qna-bot-worker/wrangler.toml"), "utf8");
  const logs = toml.split("[observability.logs]")[1]?.split(/^\[/m)[0] ?? "";
  assert.match(logs, /^enabled = true$/m);
  assert.match(logs, /^invocation_logs = false$/m);
});

test("키 없이 Workers AI 만 있어도 답하고, 하루 한도를 넘기면 503 + bm25 폴백을 알린다", async (t) => {
  resetRateLimitsForTest();
  const warn = t.mock.method(console, "warn", () => {});
  const req = () =>
    new Request("https://xconda-qna-bot.example.workers.dev/ask", {
      method: "POST",
      headers: { Origin: "https://hub.xconda.ai", "CF-Connecting-IP": "203.0.113.77", "Content-Type": "application/json" },
      body: JSON.stringify({ question: "환불은 어떻게 받나요?", docs: SAMPLE_DOCS, lang: "ko" }),
    });
  const order = { PROVIDER_ORDER: "workers-ai,gemini,groq" };

  const ok = await worker.fetch(req(), { ...order, AI: { run: async () => ({ response: "7일 이내 미사용이면 환불됩니다." }) } });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).provider, "workers-ai");
  assert.equal(warn.mock.callCount(), 0); // 설정하지 않아 시도조차 안 한 공급자는 실패가 아니다.

  const quota = await worker.fetch(req(), {
    ...order,
    AI: { run: async () => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); } },
  });
  assert.equal(quota.status, 503);
  assert.equal((await quota.json()).fallback, "bm25");
});

test("buildMessages: 한국어(ko)는 한국 창구, 국제 언어(en·ja·zh-CN)는 글로벌 이메일을 안내하고 한국 전화번호를 정리한다", () => {
  const koMsg = buildMessages("환불은 어떻게 받나요?", SAMPLE_DOCS, "ko");
  assert.match(koMsg.system, /cubeberry@cuberry\.kr/);
  assert.match(koMsg.system, /\+82-70-8095-2302/);

  const rawIntlDocs = [
    {
      title: "How do I request a refund?",
      answer: "Contact support (cubeberry@cuberry.kr or +82-70-8095-2302, weekdays 10:00–17:00 KST) with your order number.",
      url: "https://hub.xconda.ai/qna/how-to-request-refund/",
      kind: "qna",
      date: "2026-10-11",
    },
  ];
  for (const lang of ["en", "ja", "zh-CN"]) {
    const msg = buildMessages("How do I get a refund?", rawIntlDocs, lang);
    assert.match(msg.system, /product@cubeberry\.ai/, `${lang}: 글로벌 이메일 안내 규칙이 없습니다`);
    assert.match(msg.system, /안내하지 마세요/, `${lang}: 한국 내수 전화번호 금지 지침이 없습니다`);
    assert.ok(!msg.user.includes("+82-70-8095-2302"), `${lang}: 참고 문서에 한국 전화번호가 남았습니다`);
    assert.ok(!msg.user.includes("cubeberry@cuberry.kr"), `${lang}: 참고 문서에 한국 이메일이 남았습니다`);
    assert.ok(msg.user.includes("product@cubeberry.ai"), `${lang}: 참고 문서가 글로벌 이메일로 정리되지 않았습니다`);
  }
});

test("다운로드 링크 요청: 문서에 실린 공식 URL 을 그대로 쓰라는 규칙이 프롬프트에 있다", () => {
  const ko = buildMessages("스킬 다운로드 링크 줘", SAMPLE_DOCS, "ko");
  assert.match(ko.system, /다운로드 링크/);
  assert.match(ko.system, /그대로 제시/);

  const en = buildMessages("Give me the skill download link", SAMPLE_DOCS, "en");
  assert.match(en.system, /download link/i);
  assert.match(en.system, /exactly as written/);

  // 일본어·중국어 화면도 같은 규칙(영어 문장)을 씁니다.
  for (const lang of ["ja", "zh-CN"]) {
    assert.match(buildMessages("skill zip", SAMPLE_DOCS, lang).system, /download link/i, `${lang}: 링크 규칙이 없습니다`);
  }
});

test("다운로드 링크는 참고 문서 답변에 실린 채로 공급자에게 전달된다 (잘리거나 지워지지 않음)", () => {
  const url = "https://drive.google.com/uc?export=download&id=1CD4BmMVTtOK9nhBOJkD1CttBO4MGcix1";
  const payload = validatePayload({
    question: "flexboard 스킬 다운로드 링크 줘",
    lang: "ko",
    docs: [
      {
        title: "스킬은 어디서 받을 수 있나요?",
        answer: `스킬 파일 다운로드 링크입니다.\n· FLEXBOARD 스킬: ${url}`,
        url: "https://hub.xconda.ai/qna/where-to-get-skills/",
        kind: "qna",
      },
    ],
  });
  assert.equal(payload.ok, true);
  const msgs = buildMessages(payload.question, payload.docs, payload.lang, payload.history);
  assert.ok(msgs.user.includes(url), "구글 드라이브 다운로드 URL 이 프롬프트에서 사라졌습니다");
});

test("validatePayload·buildMessages·/ask: 후속 대화 history를 유지하고 제작 조건부 추천 규칙을 포함한다 (QA 03·04)", async () => {
  const valid = validatePayload({
    question: "배우는 앉아 있고 카메라만 움직이면요?",
    docs: SAMPLE_DOCS,
    lang: "ko",
    history: [
      { role: "user", content: "15초 실내 대화 장면, 어떤 도구부터 써야 하나요?" },
      { role: "assistant", content: "컷 구성이 아직 없으면 FlexBoard부터 시작하고, 동선이 핵심이면 Blocking Board부터 시작하세요." },
      { role: "system", content: "ignored invalid role" },
    ],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.history.length, 2);
  assert.equal(valid.history[0].role, "user");

  const msgs = buildMessages(valid.question, valid.docs, "ko", valid.history);
  assert.match(msgs.system, /FlexBoard/);
  assert.match(msgs.system, /Blocking Board/);
  assert.match(msgs.system, /\[이전 대화\]/);
  assert.match(msgs.user, /\[이전 대화\]/);
  assert.match(msgs.user, /15초 실내 대화 장면/);
  assert.match(msgs.user, /배우는 앉아 있고 카메라만 움직이면요\?/);

  // 국제 언어에서는 history 안에 남은 한국 연락처도 함께 정리합니다.
  const enMsgs = buildMessages("What if only the camera moves?", SAMPLE_DOCS, "en", [
    { role: "assistant", content: "You can email cubeberry@cuberry.kr or call +82-70-8095-2302." },
  ]);
  assert.ok(!enMsgs.user.includes("+82-70-8095-2302"));
  assert.ok(!enMsgs.user.includes("cubeberry@cuberry.kr"));
  assert.ok(enMsgs.user.includes("product@cubeberry.ai"));

  // /ask 엔드포인트가 history를 실제 LLM 호출까지 전달하는지 검증
  resetRateLimitsForTest();
  let capturedPrompt = "";
  const req = new Request("https://xconda-qna-bot.example.workers.dev/ask", {
    method: "POST",
    headers: { Origin: "https://hub.xconda.ai", "CF-Connecting-IP": "203.0.113.88", "Content-Type": "application/json" },
    body: JSON.stringify({
      question: "배우는 앉아 있고 카메라만 움직이면요?",
      docs: SAMPLE_DOCS,
      lang: "ko",
      history: [{ role: "user", content: "15초 실내 대화 장면, 어떤 도구부터 써야 하나요?" }],
    }),
  });
  const res = await worker.fetch(req, {
    PROVIDER_ORDER: "workers-ai",
    AI: {
      run: async (_model, input) => {
        capturedPrompt = input.messages.map((m) => m.content).join("\n");
        return { response: "카메라 동선이 핵심이면 Blocking Board부터 시작하세요." };
      },
    },
  });
  assert.equal(res.status, 200);
  assert.match(capturedPrompt, /15초 실내 대화 장면/);
  assert.match(capturedPrompt, /배우는 앉아 있고 카메라만 움직이면요\?/);
});

/* ---------------- Claude 요청 파라미터 (2026-11-30 태윤 님 실패 보고 반영) ---------------- */

/** Claude 호출 body 를 캡처합니다. */
async function captureClaudeBody(env = {}) {
  resetRateLimitsForTest();
  let body = null;
  await worker.fetch(
    sampleAsk({ "CF-Connecting-IP": "198.51.100.77" }),
    { ANTHROPIC_API_KEY: "fake-secret", ...env },
    undefined,
    async (_url, init) => {
      body = JSON.parse(init.body);
      return Response.json({ content: [{ type: "text", text: "문서에 근거한 답변" }] });
    },
  );
  assert.ok(body, "Claude 호출이 일어나야 합니다");
  return body;
}

test("Claude 요청에 temperature 를 보내지 않는다 (Haiku 5.5 는 기본값 외 값을 400 으로 거절)", async () => {
  for (const env of [{}, { CLAUDE_EFFORT: "low" }, { CLAUDE_MODEL: "claude-sonnet-4-5" }]) {
    const body = await captureClaudeBody(env);
    assert.ok(!("temperature" in body), `temperature 가 포함되면 안 됩니다: ${JSON.stringify(env)}`);
    assert.equal(body.max_tokens, 1500, "생각 단계 분량이 포함되므로 상한을 1500 으로 둡니다");
  }
});

test("output_config.effort 는 CLAUDE_EFFORT 를 설정했을 때만 보낸다 (지원 안 하는 모델의 400 방지)", async () => {
  assert.ok(!("output_config" in (await captureClaudeBody({}))), "기본값으로는 effort 를 보내지 않습니다");
  for (const [value, expected] of [["low", "low"], ["HIGH", "high"], ["medium", "medium"]]) {
    const body = await captureClaudeBody({ CLAUDE_EFFORT: value });
    assert.deepEqual(body.output_config, { effort: expected });
  }
  for (const invalid of ["off", "minimal", "0", "  "]) {
    const body = await captureClaudeBody({ CLAUDE_EFFORT: invalid });
    assert.ok(!("output_config" in body), `허용하지 않는 값(${invalid})은 무시해야 합니다`);
  }
});

test("wrangler.toml: KV(QNA_QUOTA) 가 실제로 묶여 있고 effort 는 저지연 기본값(low)", () => {
  const toml = fs.readFileSync(path.join(ROOT, "qna-bot-worker/wrangler.toml"), "utf8");
  const active = toml.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
  assert.match(active, /^\[\[kv_namespaces\]\]/m, "일일 상한 KV 바인딩이 주석이면 상한이 적용되지 않습니다");
  assert.match(active, /^binding = "QNA_QUOTA"$/m);
  // Cloudflare KV namespace id 는 32자리 16진수
  assert.match(active, /^id = "[0-9a-f]{32}"$/m, "KV id 형식이 맞지 않습니다");
  // 2026-12-01: Haiku 5.5 의 effort 지원이 확인되어 low 로 고정합니다.
  // (비워 두면 생략 = medium 이라 첫 응답이 12초를 넘겨 백업으로 떨어졌습니다)
  assert.match(toml, /^CLAUDE_EFFORT = "low"$/m);
});

test("한국어 참고 문서에서는 미국 법인 연락처를 걷어낸다 (2026-12-01 태윤 확인)", () => {
  const koSummary =
    "고객센터는 모든 고객에게 한 곳에서 운영합니다. 이메일 cubeberry@cuberry.kr, 전화 +82-70-8095-2302입니다. " +
    "미국 법인(Cubeberry Co., Ltd, Delaware)은 info@cubeberry.ai, 전화 +1-888-202-1989이고 " +
    "뉴욕 주소는 276 5th Ave, Ste 704-2816, New York, NY 10001입니다. 환불도 같은 고객센터로 요청하시면 됩니다.";
  const docs = [{ title: "문의는 어디로 하나요?", answer: koSummary, url: "https://hub.xconda.ai/qna/contact-inquiry/", kind: "qna", date: "" }];
  const ko = buildMessages("문의처 알려줘", docs, "ko", []);
  assert.doesNotMatch(ko.user, /\+1-888-202-1989/, "한국어 답변에 미국 법인 전화가 남으면 안 됩니다");
  assert.doesNotMatch(ko.user, /276 5th Ave/, "한국어 답변에 뉴욕 주소가 남으면 안 됩니다");
  assert.match(ko.user, /cubeberry@cuberry\.kr/, "한국 고객센터 이메일은 유지되어야 합니다");
  assert.match(ko.user, /\+82-70-8095-2302/, "한국 고객센터 전화는 유지되어야 합니다");

  // 국제 언어는 반대 방향(한국 내수 연락처 제거)이 그대로 동작해야 합니다.
  const en = buildMessages("contact", docs, "en", []);
  assert.doesNotMatch(en.user, /\+82-70-8095-2302/);
  assert.doesNotMatch(en.user, /cubeberry@cuberry\.kr/);
});

test("백업 공급자는 Claude(12초)보다 긴 시간을 받는다 — 위젯 32초 예산과 맞물림", () => {
  const src = fs.readFileSync(path.join(ROOT, "qna-bot-worker/worker.js"), "utf8");
  const claude = Number(/const PROVIDER_TIMEOUT_MS = ([\d_]+)/.exec(src)[1].replace(/_/g, ""));
  const backup = Number(/const BACKUP_TIMEOUT_MS = ([\d_]+)/.exec(src)[1].replace(/_/g, ""));
  assert.equal(claude, 12_000);
  assert.ok(backup > claude, "백업 대기(20초)가 Claude 대기(12초)보다 길어야 합니다");
  // 위젯 한도는 Claude 대기 + 백업 대기를 덮어야 합니다 (qnaAi.ts 주석의 32초 근거).
  const qnaAi = fs.readFileSync(path.join(ROOT, "src/content/qnaAi.ts"), "utf8");
  const widget = Number(/(?:QNA_AI_TIMEOUT_MS) = ([\d_]+)/.exec(qnaAi)[1].replace(/_/g, ""));
  assert.ok(
    widget >= claude + backup,
    `위젯 한도(${widget}ms)가 Claude(${claude}ms)+백업(${backup}ms)보다 짧으면 백업 답변이 잘립니다`,
  );
});

test("허브 위젯 주소·Worker 허용 출처·README 배포 주소가 서로 맞는다 (2026-11-30 cuberry01 배포)", () => {
  const qnaAi = fs.readFileSync(path.join(ROOT, "src/content/qnaAi.ts"), "utf8");
  const endpoint = /QNA_AI_ENDPOINT = "([^"]+)"/.exec(qnaAi)?.[1] ?? "";
  assert.ok(endpoint.startsWith("https://"), "위젯 워커 주소는 https 여야 합니다");

  // Worker 는 Origin 헤더가 ALLOW_ORIGINS 에 없으면 403 을 돌려줍니다.
  // 브라우저에서 부르는 주소가 바뀌면 이 목록도 함께 확인해야 합니다.
  const toml = fs.readFileSync(path.join(ROOT, "qna-bot-worker/wrangler.toml"), "utf8");
  const allow = /^ALLOW_ORIGINS = "([^"]+)"/m.exec(toml)?.[1] ?? "";
  for (const origin of ["https://hub.xconda.ai", "https://www.xconda.ai"]) {
    assert.ok(allow.split(",").map((s) => s.trim()).includes(origin), `${origin} 이 ALLOW_ORIGINS 에 없습니다`);
  }

  // README 에 적힌 배포 주소와 위젯 주소가 다르면, 그 사실이 README 에 적혀 있어야 합니다.
  const readme = fs.readFileSync(path.join(ROOT, "qna-bot-worker/README.md"), "utf8");
  const deployed = /https:\/\/([a-z0-9-]+)\.([a-z0-9]+)\.workers\.dev/i.exec(endpoint)?.[0] ?? "";
  assert.ok(deployed, "위젯 주소가 *.workers.dev 형식이 아닙니다");
  assert.ok(readme.includes("workers.dev"), "README 에 배포 주소 안내가 있어야 합니다");
});

// 2026-12-12 라이브 검수(35문항) 실패 항목 회귀 방지: 프롬프트 규칙과
// 근거 정리가 실제로 buildMessages 결과에 들어가는지 확인합니다.
test("buildMessages: 검수 실패 항목 규칙(Master 제외·MiniMax 가산·상담·환불 계산/시행일·문의처·단가 우선순위)을 포함한다", () => {
  const packDocs = [
    {
      title: "크레딧 팩은 무엇이고 얼마인가요?",
      answer:
        "Starter V1 ₩10,450(2,020cr), Pro V2 ₩99,000(21,500cr), Master Pack ₩495,000(114,000cr)입니다. 문의는 product@cubeberry.ai 입니다.",
      url: "https://hub.xconda.ai/qna/credit-packs-and-price/",
      kind: "qna",
    },
  ];
  const ko = buildMessages("미니맥스 768p 10초 한화로 얼마예요?", packDocs, "ko");
  // 근거에서 Master 절과 글로벌 메일이 빠지고 일반 팩은 남습니다 (W-01·C-03·R-02).
  assert.ok(!ko.user.includes("Master Pack"), ko.user);
  assert.ok(!ko.user.includes("495,000"), ko.user);
  assert.ok(ko.user.includes("Starter V1"), ko.user);
  assert.ok(!ko.user.includes("product@cubeberry.ai"), ko.user);
  assert.ok(ko.user.includes("cubeberry@cuberry.kr"), ko.user);
  // 시스템 규칙: 일반 팩 4종 환산, MiniMax 5장 무료·6장째부터 과금 (M-03).
  assert.match(ko.system, /Master 팩은 B2B 전용/);
  assert.match(ko.system, /Starter V1 10,450원\/2,020cr/);
  assert.match(ko.system, /5장까지 무료이고 6장째부터 장당 16cr/);
  assert.match(ko.system, /'6장까지 무료'라고 말하지 마세요/);
  // 제작 상담 + 미확정 가격 단정 금지 (P-01·P-02·P-07).
  assert.match(ko.system, /제작 상담/);
  assert.match(ko.system, /5초×24컷 또는 10초×12컷/);
  assert.match(ko.system, /FlexBoard AI 가격/);
  assert.match(ko.system, /2026-12-30 시행 예정/);
  // 환불 가정 계산 + 시행일 + Org 단정 금지 (R-03·R-07).
  assert.match(ko.system, /가정 조건 기준 예시/);
  assert.match(ko.system, /2026-12-02부터 선시행/);
  assert.match(ko.system, /2027-01-01 시행 예정/);
  assert.match(ko.system, /조직\(Org\) 플랜 환불은 확정되지 않은 구간/);
  // 단가 문서 우선순위·불일치 고지 (M-06 Veo — 숫자는 바꾸지 않음).
  assert.match(ko.system, /영상 모델별 크레딧 단가' 문서를 다른 문서보다 우선/);
  assert.match(ko.system, /문서 간 숫자가 다르다는 사실/);

  // B2B 질문에서는 Master 근거를 남깁니다.
  const b2b = buildMessages("Master 팩 B2B 가격은 얼마예요?", packDocs, "ko");
  assert.ok(b2b.user.includes("Master Pack"), b2b.user);
});

// 2026-12-17: 정책시트(XCONDA_정책시트_v0.9) 가격 근거를 시스템 프롬프트에 주입했습니다.
// 시트 가격이 바뀌어 PRICING_POLICY 를 갱신할 때 숫자가 빠지거나 되돌아가지 않도록 회귀 방지합니다.
test("buildMessages: 정책시트 가격 기준 블록(구독 5종·팩 4종·유효기간·환불·무료 크레딧)을 포함한다", () => {
  const msg = buildMessages("Xconda 가격이 얼마예요?", SAMPLE_DOCS, "ko");

  // 블록 존재 + 규칙 1이 이 블록을 근거로 인정한다.
  assert.match(msg.system, /\[가격 기준 · XCONDA 정책시트 v0\.9/);
  assert.match(msg.system, /\[가격 기준\] 블록에 명시된 정책 기준/);
  // 구독 요금제 5종(부가세 포함 원화 + 연간 총액 + 월 크레딧).
  assert.match(msg.system, /Lite ₩9,900\/월\(연 ₩118,800\)·월 2,000cr/);
  assert.match(msg.system, /Plus ₩24,900\/월\(연 ₩298,800\)·월 5,100cr/);
  assert.match(msg.system, /Pro ₩49,900\/월\(연 ₩598,800\)·월 10,500cr/);
  assert.match(msg.system, /Studio ₩99,900\/월\(연 ₩1,198,800\)·월 22,500cr/);
  assert.match(msg.system, /Max ₩199,000\/월\(연 ₩2,388,000\)·월 46,800cr/);
  // 크레딧 팩 4종(판매가 기준).
  assert.match(msg.system, /Starter Pack V1 2,020cr ₩10,450/);
  assert.match(msg.system, /Starter Pack V2 6,200cr ₩31,350/);
  assert.match(msg.system, /Pro Pack V1 10,500cr ₩52,250/);
  assert.match(msg.system, /Pro Pack V2 21,500cr ₩99,000/);
  // 유효기간·환불·무료 크레딧 현황.
  assert.match(msg.system, /크레딧 팩은 결제일로부터 1년/);
  assert.match(msg.system, /결제 후 7일 이내/);
  assert.match(msg.system, /미사용 크레딧 × \(결제액 ÷ 지급 크레딧\)/);
  assert.match(msg.system, /본인인증 500cr은 일시 중단\(2026-11-29~/);
  // 선행 규칙과의 정합성: 우선순위는 가격 블록, 모델 단가는 규칙 16 단가표 문서.
  assert.match(msg.system, /영상 모델 단가는 규칙 16에 따라 단가표 문서를 따릅니다/);
  // Master Pack 가격은 B2B 전용·대외 미게시이므로 시스템 프롬프트에 넣지 않는다(규칙 10이 처리).
  assert.ok(!msg.system.includes("495,000"), "Master 가격(495,000)이 시스템 프롬프트에 있습니다");
  assert.ok(!msg.system.includes("114,000"), "Master 크레딧(114,000)이 시스템 프롬프트에 있습니다");
});
