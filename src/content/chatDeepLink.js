/**
 * 공유용 'XCONDA AI 바로 체험' 링크 해석 (§02 · QA 01).
 *
 * 지원 주소 형식 (홈·영문·프록시 /hub/ 공통):
 *   - ?ai=1  /  ?ai=open  /  ?chat=1  /  #ai   → 채팅 패널 열기 (입력칸 비움)
 *   - ?ai=1&q=<예시질문>  /  ?ask=<예시질문>    → 채팅 패널 열고 입력칸에만 채움 (자동 전송 안 함)
 */

const MAX_PREFILL_LEN = 500;
const TRUTHY_FLAG = /^(1|true|open|yes)$/i;

/**
 * @param {string} [search]
 * @param {string} [hash]
 * @returns {{ open: boolean, prefill: string }}
 */
export function parseChatDeepLink(search = "", hash = "") {
  let params;
  try {
    params = new URLSearchParams(String(search || ""));
  } catch {
    return { open: false, prefill: "" };
  }

  const askParam = (params.get("ask") ?? "").trim();
  const aiParam = (params.get("ai") ?? "").trim();
  const chatParam = (params.get("chat") ?? "").trim();
  const qParam = (params.get("q") ?? params.get("prompt") ?? "").trim();
  const hashClean = String(hash || "").replace(/^#/, "").trim().toLowerCase();

  if (askParam) {
    return { open: true, prefill: askParam.slice(0, MAX_PREFILL_LEN) };
  }

  if (aiParam) {
    if (TRUTHY_FLAG.test(aiParam)) {
      return { open: true, prefill: qParam.slice(0, MAX_PREFILL_LEN) };
    }
    return { open: true, prefill: aiParam.slice(0, MAX_PREFILL_LEN) };
  }

  if (chatParam && TRUTHY_FLAG.test(chatParam)) {
    return { open: true, prefill: qParam.slice(0, MAX_PREFILL_LEN) };
  }

  if (hashClean === "ai" || hashClean === "ai-guide" || hashClean === "chat") {
    return { open: true, prefill: qParam.slice(0, MAX_PREFILL_LEN) };
  }

  return { open: false, prefill: "" };
}
