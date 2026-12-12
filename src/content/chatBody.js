/* =============================================================================
 * 허브 Q&A 챗봇 본문 인용 — 글 본문(Block[])을 검색·답변 근거 청크로 바꿉니다.
 * -----------------------------------------------------------------------------
 * 기존 챗봇은 제목+요약만 색인해서, 본문 표에 있는 숫자(모델 단가 등)를
 * 인용하지 못했습니다. 이 모듈은 본문을 문단·목록·표 행 단위 청크로 나누고,
 * 질문과 가장 관련 있는 청크를 골라 AI 워커에 보낼 근거 텍스트를 만듭니다.
 * 사이트(src/components/ChatBot.tsx)와 테스트(scripts/chatBody.test.mjs)가 함께 씁니다.
 * ============================================================================= */

/** Rich(문자열 또는 서식 조각 배열) → 평문 */
export function richPlainText(rich) {
  if (typeof rich === "string") return rich;
  if (!Array.isArray(rich)) return "";
  return rich
    .map((seg) => (typeof seg === "string" ? seg : String(seg?.text ?? "")))
    .join("");
}

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

/**
 * 본문 블록 → 청크 문자열 배열.
 * - 제목(h2/h3)은 뒤 청크 앞에 맥락으로 붙습니다.
 * - 표는 행마다 청크 1개, 첫 행(머리행)을 앞에 붙여 숫자만 봐도 뜻이 통하게 합니다.
 * - 너무 긴 청크는 maxChunk 자에서 문장 경계로 자릅니다.
 */
export function blocksToChatChunks(blocks, { maxChunk = 700 } = {}) {
  const chunks = [];
  let heading = "";

  const push = (raw) => {
    let text = clean(raw);
    if (!text) return;
    if (heading && !text.startsWith(heading)) text = `${heading} — ${text}`;
    while (text.length > maxChunk) {
      let cut = text.lastIndexOf(". ", maxChunk);
      if (cut < maxChunk * 0.5) cut = text.lastIndexOf(" ", maxChunk);
      if (cut <= 0) cut = maxChunk;
      chunks.push(text.slice(0, cut + 1).trim());
      text = text.slice(cut + 1).trim();
    }
    if (text) chunks.push(text);
  };

  const walk = (items) => {
    for (const block of items ?? []) {
      if (!block || typeof block !== "object") continue;
      switch (block.type) {
        case "h2":
        case "h3":
          heading = clean(richPlainText(block.text));
          break;
        case "p":
        case "quote":
          push(richPlainText(block.text));
          break;
        case "callout":
        case "toggle":
          push(richPlainText(block.text));
          walk(block.children);
          break;
        case "ul":
        case "ol":
          for (const item of block.items ?? []) push(richPlainText(item));
          break;
        case "todo":
          for (const item of block.items ?? []) push(richPlainText(item?.text));
          break;
        case "code":
          push(block.text);
          break;
        case "img":
        case "video":
        case "pdf":
        case "audio":
        case "link":
          push(block.caption);
          break;
        case "table": {
          const rows = (block.rows ?? []).map((row) =>
            (row.cells ?? []).map((cell) => clean(richPlainText(cell))).filter(Boolean),
          );
          const header = rows[0]?.join(" | ") ?? "";
          rows.forEach((cells, i) => {
            if (!cells.length) return;
            const line = cells.join(" | ");
            push(i > 0 && header && line !== header ? `${header} / ${line}` : line);
          });
          break;
        }
        case "column_list":
        case "column":
          walk(block.children);
          break;
        default:
          break;
      }
    }
  };

  walk(blocks);
  return chunks;
}

/** 질문·청크 비교용 토큰: 영문/숫자 낱말 + 한글 두 글자 조각 */
const TOKEN_ALIASES = [
  ["미니맥스", "minimax"],
  ["시댄스", "seedance"],
  ["씨댄스", "seedance"],
  ["클링", "kling"],
  ["비두", "vidu"],
  ["그록", "grok"],
  ["제미나이", "gemini"],
];

function tokens(text) {
  const out = new Set();
  const norm = String(text ?? "").normalize("NFKC").toLowerCase();
  for (const [ko, en] of TOKEN_ALIASES) if (norm.includes(ko)) out.add(en);
  // 480p → 480 + p 처럼 숫자와 영문을 나눠, "480" 질문이 "480p" 청크와 만나게 합니다.
  for (const word of norm.match(/[0-9]+|[a-z]+|[가-힣]+/g) ?? []) {
    if (/^[0-9a-z]+$/.test(word)) {
      out.add(word);
      continue;
    }
    if (word.length === 1) out.add(word);
    for (let i = 0; i < word.length - 1; i++) out.add(word.slice(i, i + 2));
  }
  return out;
}

/**
 * 질문과 가장 관련 있는 청크를 고릅니다.
 * 숫자 토큰(480, 768, 10초의 10 등)이 겹치면 가중치를 더 줍니다 —
 * 단가·해상도 질문은 숫자가 근거를 가르기 때문입니다.
 */
export function pickRelevantChunks(question, chunks, { limit = 3, maxChars = 1600 } = {}) {
  const qTokens = tokens(question);
  if (!qTokens.size || !chunks?.length) return [];
  const scored = chunks
    .map((chunk, i) => {
      const cTokens = tokens(chunk);
      let score = 0;
      for (const t of qTokens) {
        if (!cTokens.has(t)) continue;
        score += /^[0-9]+$/.test(t) ? 3 : 1;
      }
      return { chunk, i, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i);

  const picked = [];
  let used = 0;
  for (const { chunk } of scored) {
    if (picked.length >= limit) break;
    if (used + chunk.length > maxChars && picked.length) continue;
    picked.push(chunk);
    used += chunk.length;
  }
  return picked;
}

/**
 * Master 팩(B2B 전용)은 일반 고객 질문의 근거에서 걷어냅니다.
 *
 * 2026-12-12 검수: 팩 가격 문서에 Master(495,000원/114,000cr)가 함께 실려 있어
 * 원화 환산 하한이 Master 기준(약 1,350원)으로 계산되거나, 일반 고객 답변에
 * Master 팩이 그대로 나열됐습니다. 사용자가 Master·B2B·기업 대량을 직접 물을
 * 때만 남기고, 그 외에는 Master 절(clause)만 제거해 일반 팩 정보는 유지합니다.
 * 워커(qna-bot-worker/worker.js)에도 같은 규칙이 있습니다 — 함께 고치세요.
 */
export function stripMasterPackMentions(text, question = "") {
  if (/master|마스터|b2b|기업|대량\s*구매|조직\s*팩/i.test(String(question ?? ""))) return String(text ?? "");
  return String(text ?? "")
    .replace(/(?:^|[,·]\s*)(?:Master(?:\s*Pack)?|마스터\s*팩)\b[^.;\n]*?(?=(?:,\s*(?:Starter|Pro)\b)|[.;\n]|$)/gi, "")
    .replace(/(?:^|[,·]\s*)[^,.;\n]*?(?:495,000|114,000)[^.;\n]*?(?=(?:,\s*(?:Starter|Pro)\b)|[.;\n]|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .replace(/^[,·]\s*/, "")
    .trim();
}

/**
 * AI 워커에 보낼 근거 텍스트: 요약 + 질문 관련 본문 청크.
 * 워커가 문서당 2,200자에서 자르므로 그 안에 맞춥니다.
 * 요약에 이미 들어 있는 청크는 중복해서 넣지 않습니다.
 */
export function buildAiAnswerText(summary, question, chunks, { maxChars = 2200 } = {}) {
  const base = stripMasterPackMentions(String(summary ?? "").trim(), question);
  const relevant = pickRelevantChunks(question, chunks ?? [], {
    limit: 4,
    maxChars: Math.max(0, maxChars - base.length - 40),
  })
    .map((chunk) => stripMasterPackMentions(chunk, question))
    .filter((chunk) => chunk && !base.includes(chunk.slice(0, 60)));
  if (!relevant.length) return base.slice(0, maxChars);
  const body = relevant.map((chunk) => `- ${chunk}`).join("\n");
  return `${base}\n\n[본문 발췌]\n${body}`.slice(0, maxChars);
}
