/**
 * Xconda AI 가이드 이용 지표 (QA 10 · §06).
 *
 * 기록 이벤트 (3종):
 *   1. ai_guide_open           — 닫힌 상태에서 열릴 때 1회 (entry_point · lang)
 *   2. ai_guide_first_question — 페이지 세션당 첫 질문 전송 1회 (input_source · entry_point · lang)
 *   3. ai_guide_source_click   — 공식 가이드·공지 출처 클릭 (source_kind · source_slug · source_lang · lang · first_in_session)
 *
 * 개인정보·원문 보호 규칙:
 *   허용된 열거형·메타 키만 전송하며 질문 원문(question)과 답변 본문(answer)은
 *   어떤 경우에도 이벤트 속성에 포함하지 않습니다.
 */

const ALLOWED_ENTRY_POINTS = new Set([
  "hero_button",
  "hero_example",
  "floating_button",
  "header_button",
  "direct_link",
  "tool_guide",
]);

const ALLOWED_INPUT_SOURCES = new Set([
  "example_chip",
  "hero_example",
  "direct_link_prefill",
  "beginner_guide",
  "follow_up_chip",
  "typed",
]);

const ALLOWED_SOURCE_KINDS = new Set(["tool", "guide", "notice", "faq", "manual"]);

function makeSessionId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fallback below */
  }
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function safeLang(lang) {
  const s = String(lang ?? "ko").trim();
  if (s === "en" || s === "ja" || s === "zh-CN") return s;
  if (s.toLowerCase().startsWith("zh")) return "zh-CN";
  return "ko";
}

function safeSlug(slug) {
  return String(slug ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]/g, "")
    .slice(0, 80);
}

/**
 * 테스트에서도 독립적으로 생성할 수 있는 세션 단위 지표 수집기.
 * @param {Window | null | undefined} [win]
 */
export function createChatAnalytics(win = typeof window !== "undefined" ? window : null) {
  let sessionId = makeSessionId();
  let firstQuestionSent = false;
  let sourceClickedInSession = false;
  let lastEntryPoint = "floating_button";
  const events = [];

  function emit(name, params) {
    const record = { event: name, params };
    events.push(record);
    if (!win) return record;
    try {
      if (!Array.isArray(win.__xcondaAiMetrics)) win.__xcondaAiMetrics = [];
      win.__xcondaAiMetrics.push(record);
      if (typeof win.gtag === "function") {
        win.gtag("event", name, params);
      }
      if (Array.isArray(win.dataLayer)) {
        win.dataLayer.push({ event: name, ...params });
      }
      if (typeof win.dispatchEvent === "function" && typeof win.CustomEvent === "function") {
        win.dispatchEvent(new win.CustomEvent("xconda:ai-guide-metric", { detail: record }));
      }
    } catch {
      /* 지표 실패가 챗봇 UI를 막지 않음 */
    }
    return record;
  }

  return {
    get sessionId() {
      return sessionId;
    },
    get events() {
      return [...events];
    },
    /** 닫힌 상태에서 열릴 때 1회 호출 */
    trackOpen({ entryPoint = "floating_button", lang = "ko" } = {}) {
      const safeEntry = ALLOWED_ENTRY_POINTS.has(entryPoint) ? entryPoint : "floating_button";
      lastEntryPoint = safeEntry;
      return emit("ai_guide_open", {
        entry_point: safeEntry,
        lang: safeLang(lang),
        session_id: sessionId,
      });
    },
    /** 현재 페이지 세션의 첫 질문 전송 1회만 기록 */
    trackFirstQuestion({ inputSource = "typed", lang = "ko", entryPoint } = {}) {
      if (firstQuestionSent) return null;
      firstQuestionSent = true;
      const safeInput = ALLOWED_INPUT_SOURCES.has(inputSource) ? inputSource : "typed";
      const safeEntry = ALLOWED_ENTRY_POINTS.has(entryPoint) ? entryPoint : lastEntryPoint;
      return emit("ai_guide_first_question", {
        input_source: safeInput,
        entry_point: safeEntry,
        lang: safeLang(lang),
        session_id: sessionId,
      });
    },
    /** 공식 가이드·공지 출처 링크 클릭 */
    trackSourceClick({ sourceKind = "guide", sourceSlug = "", sourceLang = "ko", lang = "ko" } = {}) {
      const first = !sourceClickedInSession;
      sourceClickedInSession = true;
      const kind = ALLOWED_SOURCE_KINDS.has(sourceKind) ? sourceKind : "guide";
      return emit("ai_guide_source_click", {
        source_kind: kind,
        source_slug: safeSlug(sourceSlug),
        source_lang: safeLang(sourceLang),
        lang: safeLang(lang),
        first_in_session: first,
        session_id: sessionId,
      });
    },
    reset() {
      sessionId = makeSessionId();
      firstQuestionSent = false;
      sourceClickedInSession = false;
      lastEntryPoint = "floating_button";
      events.length = 0;
      if (win && Array.isArray(win.__xcondaAiMetrics)) {
        win.__xcondaAiMetrics.length = 0;
      }
    },
  };
}

const shared = createChatAnalytics();

export const trackChatOpen = (opts) => shared.trackOpen(opts);
export const trackChatFirstQuestion = (opts) => shared.trackFirstQuestion(opts);
export const trackChatSourceClick = (opts) => shared.trackSourceClick(opts);
export const resetChatAnalyticsForTest = () => shared.reset();
