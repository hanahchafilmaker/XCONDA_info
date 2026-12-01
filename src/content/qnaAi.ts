/**
 * 허브 Q&A 챗봇이 Cloudflare Worker(qna-bot-worker)를 통해 AI 답변을 받아오는 클라이언트.
 * ----------------------------------------------------------------------------
 * - 워커 URL이 비어 있거나, 시간 초과(26초)·한도 초과(429)·장애(503) 시
 *   구조화된 오류 상태({ ok: false, reason })를 돌려줘 채팅 화면이 복구 버튼
 *   (다시 시도 · 관련 가이드 보기)을 표시할 수 있게 합니다.
 * - 후속 대화 맥락 유지를 위해 최근 대화(history, 최대 6턴)를 함께 전달합니다.
 */

export const QNA_AI_ENDPOINT = "https://xconda-qna-bot.wjwn93.workers.dev";

/**
 * 위젯이 기다리는 최대 시간(ms).
 *
 * 워커의 구조: ① Claude 를 `PROVIDER_TIMEOUT_MS`(12초)까지 기다리고 → ② 실패하면 백업
 * (Workers AI)을 부른다. 예전 14초 제한은 ①만으로 거의 차 버려서, 백업이 정상으로 답하고
 * 있어도 위젯이 먼저 오류 화면을 띄웠습니다(2026-11-30 실측: 백업 첫 답변 14초).
 *
 * ⚠️ 2026-12-01 태윤 확인 두 가지:
 *   · 백업(Workers AI) 호출 자체에는 **시간 제한이 없습니다** — 백업을 기다리는 유일한 상한이
 *     바로 이 값입니다.
 *   · 그래서 "Claude 12초 + 백업"이 26초를 넘길 수 있습니다. 26초는 실측 백업 시간(14초)에
 *     딱 붙는 경계값이라 여유가 없었습니다.
 *
 * 그래서 **32초**로 늘립니다: Claude 12초 + 백업 20초. 백업 실측(14초)에 6초 여유를 둔 값입니다.
 * (12 + 20 = 32 가 이 상수의 근거입니다 — 한쪽을 바꾸면 다른 쪽도 함께 맞춰야 합니다.)
 */
export const QNA_AI_TIMEOUT_MS = 32_000;

export interface AiDoc {
  title: string;
  answer: string;
  url: string;
  kind: string;
  date?: string;
}

export interface AiHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export type AiFailureReason = "no_endpoint" | "timeout" | "rate_limited" | "http_error" | "network" | "empty";

export type AiAskResult =
  | { ok: true; answer: string }
  | { ok: false; reason: AiFailureReason };

/**
 * 실제로 쓸 워커 주소.
 * 테스트·점검 시 `window.__XCONDA_QNA_AI__` 또는 `localStorage.setItem("xconda-qna-ai-endpoint", ...)`
 * 으로 바꿀 수 있으며, https 주소(또는 로컬 localhost/127.0.0.1)만 허용합니다.
 */
export function resolveQnaAiEndpoint(): string {
  const override = (globalThis as { __XCONDA_QNA_AI__?: unknown }).__XCONDA_QNA_AI__;
  if (typeof override === "string") return override.trim().replace(/\/+$/, "");
  try {
    const v = (window.localStorage.getItem("xconda-qna-ai-endpoint") ?? "").trim();
    if (/^https:\/\/[^\s]+$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.test(v)) {
      return v.replace(/\/+$/, "");
    }
  } catch {
    /* 저장소를 못 읽는 환경 → 기본 주소 사용 */
  }
  return QNA_AI_ENDPOINT.trim().replace(/\/+$/, "");
}

/**
 * 검색된 허브 문서(docs)와 최근 대화(history)를 워커로 보내 구조화된 결과를 받습니다.
 */
export async function askQnaAiDetailed(
  question: string,
  docs: AiDoc[],
  lang: string,
  options: {
    endpoint?: string;
    history?: AiHistoryTurn[];
    timeoutMs?: number;
  } = {},
): Promise<AiAskResult> {
  const base = (options.endpoint ?? resolveQnaAiEndpoint()).replace(/\/+$/, "");
  if (!base || docs.length === 0) return { ok: false, reason: "no_endpoint" };

  const ctrl = new AbortController();
  const timeoutMs = options.timeoutMs ?? QNA_AI_TIMEOUT_MS;
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const safeHistory = (options.history ?? [])
    .filter((t) => (t.role === "user" || t.role === "assistant") && t.content.trim())
    .slice(-6)
    .map((t) => ({ role: t.role, content: t.content.trim().slice(0, 1000) }));

  try {
    const res = await fetch(`${base}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question.slice(0, 500),
        docs: docs.slice(0, 5),
        lang,
        ...(safeHistory.length > 0 ? { history: safeHistory } : {}),
      }),
      signal: ctrl.signal,
    });
    if (res.status === 429) return { ok: false, reason: "rate_limited" };
    if (!res.ok) return { ok: false, reason: "http_error" };
    const data = (await res.json()) as { answer?: unknown };
    const answer = typeof data.answer === "string" ? data.answer.trim() : "";
    return answer ? { ok: true, answer } : { ok: false, reason: "empty" };
  } catch (err) {
    if (ctrl.signal.aborted || (err instanceof Error && err.name === "AbortError")) {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "network" };
  } finally {
    clearTimeout(timer);
  }
}

/** 기존 호출부 호환용 헬퍼 (실패 시 null 반환) */
export async function askQnaAi(
  question: string,
  docs: AiDoc[],
  lang: string,
  endpoint?: string,
  history?: AiHistoryTurn[],
): Promise<string | null> {
  const res = await askQnaAiDetailed(question, docs, lang, { endpoint, history });
  return res.ok ? res.answer : null;
}
