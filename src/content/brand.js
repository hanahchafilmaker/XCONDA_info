/* =============================================================================
 * 사용자에게 보이는 브랜드 표기 정규화 — Xconda (대문자 X 하나)
 * -----------------------------------------------------------------------------
 * 노션 원문 · 스냅샷 · 번역 파일은 사람이 고치기 전까지 옛 표기(XCONDA · XConda ·
 * xconda)가 섞일 수 있습니다. 화면마다 따로 치환하지 않고 이 함수 한 곳에서만
 * 바꿔, 다음 동기화 때 옛 표기가 되살아나는 것을 막습니다.
 *
 * ⚠️ 대소문자 무시 일괄 치환이 아닙니다. 아래 기술 식별자·고유 이름은 먼저
 *    보호한 뒤 **낱말 단위**로만 바꿉니다.
 *      XCONDA_info · XCONDA_NEWs · __XCONDA_QNA_AI__ · XCONDA 허브 Q&A
 *      #XCONDA · XCONDA-Hub-* User-Agent · URL/도메인 · attachment: 식별자
 *      파일 이름(XCONDA Draft … .png 등)
 * ========================================================================== */

/** 공식 표기 — 대문자 X 만 씁니다. */
export const BRAND_NAME = "Xconda";

const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * 먼저 치환 대상에서 빼 둘 조각들. 순서가 중요합니다(URL·파일 이름을 먼저).
 * 정규식은 모두 전역(g)이어야 합니다.
 */
const PROTECTED_PATTERNS = [
  // 주소 · 첨부 식별자 — 경로에 옛 표기가 있어도 그대로 둡니다.
  /attachment:[^\s<>"']+/gi,
  /https?:\/\/[^\s<>"']+/gi,
  /\b(?:[a-z0-9-]+\.)+(?:ai|com|kr|net|org|so|io)(?::\d+)?(?:\/[^\s<>"']*)?/gi,
  // 저장소 상대 경로 · 파일 이름 — 소문자 `xconda-video-generator`,
  // 공백이 있는 `XCONDA Draft …png`, `cobalt_…_XCONDA_….webp` 를 그대로 둡니다.
  /[^\s<>"']*\/[^\s<>"']*xconda[^\s<>"']*/gi,
  /\bxconda-[a-z0-9]+(?:-[a-z0-9]+)*\b/g,
  /\bXCONDA_Draft[^\n<>"']*?\.(?:png|jpe?g|webp|gif|svg|mp4|webm|zip|pdf)\b/gi,
  /\b[^\s<>"']*XCONDA[^\s<>"']*\.(?:png|jpe?g|webp|gif|svg|mp4|webm|zip|pdf)\b/gi,
  // 저장소 · 노션 페이지/표 · 실행 전역 · 해시태그 · HTTP User-Agent · 이벤트 이름
  /\bXCONDA_info\b/g,
  /\bXCONDA_NEWs\b/g,
  /__XCONDA_QNA_AI__/g,
  /\bXCONDA 허브 Q&A\b/g,
  /#XCONDA\b/g,
  /\bXCONDA-Hub-[A-Za-z0-9]+(?:[./-][A-Za-z0-9._-]+)*/g,
  /\bxconda:[A-Za-z0-9_-]+/g,
];

const PROTECTED_OPEN = "\u0000";
const PROTECTED_CLOSE = "\u0000";

/**
 * 보호 대상(주소 · 파일 이름 · 기술 식별자)을 검사에서 제외할 수 있게 지웁니다.
 * 정규화 자체와 같은 패턴을 쓰므로 테스트·감사가 서로 어긋나지 않습니다.
 */
export function stripProtectedBrandTokens(value) {
  let text = value == null ? "" : String(value);
  for (const pattern of PROTECTED_PATTERNS) text = text.replace(pattern, " ");
  return text;
}

/**
 * 문자열에 남은 **옛 표기**(XCONDA · XConda · xconda …)를 찾아 돌려줍니다.
 * 공식 표기 `Xconda` 와 보호 대상은 제외합니다. 스냅샷·빌드 산출물 감사에 씁니다.
 */
export function findLegacyBrandCase(value) {
  const rest = stripProtectedBrandTokens(value);
  const hits = [];
  for (const match of rest.matchAll(/\bxconda\b/gi)) {
    if (match[0] !== BRAND_NAME) hits.push(match[0]);
  }
  return hits;
}

/**
 * 사용자에게 보이는 문자열의 브랜드 표기만 바로잡습니다.
 * 문자열이 아니면 그대로 돌려줍니다(숫자·null·URL 객체 등을 건드리지 않음).
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeBrandText(value) {
  if (typeof value !== "string" || !value) return value == null ? "" : String(value);
  const saved = [];
  let text = value;

  for (const pattern of PROTECTED_PATTERNS) {
    text = text.replace(pattern, (match) => {
      const token = `${PROTECTED_OPEN}${saved.length}${PROTECTED_CLOSE}`;
      saved.push(match);
      return token;
    });
  }

  // XCONDA · XConda · xconda · XcOnDa … → Xconda. 밑줄이 붙은 식별자는 낱말 경계가
  // 아니므로 위 보호 규칙과 무관하게 바뀌지 않습니다.
  text = text.replace(/\bxconda\b/gi, BRAND_NAME);

  if (saved.length) {
    text = text.replace(/\u0000(\d+)\u0000/g, (whole, index) => saved[Number(index)] ?? whole);
  }
  return text;
}

/**
 * Rich 텍스트(`string | {text}[]`)의 글자만 정규화합니다. 링크·서식은 그대로 둡니다.
 * 코드 서식(`code: true`)도 기술 식별자일 수 있어 건드리지 않습니다.
 */
export function normalizeBrandRich(rich) {
  if (typeof rich === "string") return normalizeBrandText(rich);
  if (!Array.isArray(rich)) return rich;
  return rich.map((seg) => {
    if (typeof seg === "string") return normalizeBrandText(seg);
    if (!isRecord(seg) || typeof seg.text !== "string" || seg.code) return seg;
    return { ...seg, text: normalizeBrandText(seg.text) };
  });
}

/**
 * 노션 레거시 rich text(`[ ["글", decorations], … ]`)의 글자만 정규화합니다.
 * 장식 배열(링크 URL · 멘션 ID · 색상)은 건드리지 않습니다.
 */
export function normalizeBrandLegacyRich(value) {
  if (!Array.isArray(value)) return value;
  return value.map((part) => {
    if (Array.isArray(part)) {
      if (typeof part[0] !== "string") return part;
      return [normalizeBrandText(part[0]), ...part.slice(1)];
    }
    if (isRecord(part) && typeof part.plain_text === "string") {
      return { ...part, plain_text: normalizeBrandText(part.plain_text) };
    }
    return typeof part === "string" ? normalizeBrandText(part) : part;
  });
}

/** 레거시 블록의 사용자 노출 속성(title · caption · description)만 정규화합니다. */
export function normalizeBrandLegacyBlock(block) {
  if (!isRecord(block)) return block;
  if (block.type === "code") return block;
  if (!isRecord(block.properties)) return block;
  const properties = { ...block.properties };
  // 레거시 블록의 properties 값은 모두 rich text 배열입니다(title·caption·표 셀 ID …).
  for (const key of Object.keys(properties)) {
    if (Array.isArray(properties[key])) properties[key] = normalizeBrandLegacyRich(properties[key]);
  }
  return { ...block, properties };
}

/** 레거시 record map(`{ id: { value: block } }`) 전체를 정규화합니다. */
export function normalizeBrandPageMap(pageMap) {
  if (!isRecord(pageMap)) return pageMap;
  const out = {};
  for (const [id, entry] of Object.entries(pageMap)) {
    if (!isRecord(entry)) {
      out[id] = entry;
      continue;
    }
    if (isRecord(entry.value) && isRecord(entry.value.value)) {
      out[id] = { ...entry, value: { ...entry.value, value: normalizeBrandLegacyBlock(entry.value.value) } };
    } else if (isRecord(entry.value)) {
      out[id] = { ...entry, value: normalizeBrandLegacyBlock(entry.value) };
    } else {
      out[id] = entry;
    }
  }
  return out;
}

/** Block[](src/content/types.ts 모양)의 사용자 노출 글자만 정규화합니다. */
export function normalizeBrandBlock(block) {
  if (!isRecord(block)) return block;
  if (block.type === "code") return block; // 코드 본문은 기술 내용 그대로
  const out = { ...block };
  if ("text" in out) out.text = normalizeBrandRich(out.text);
  if (typeof out.caption === "string") out.caption = normalizeBrandText(out.caption);
  if (Array.isArray(out.items)) {
    out.items = out.items.map((item) => {
      if (isRecord(item) && "text" in item) return { ...item, text: normalizeBrandRich(item.text) };
      return normalizeBrandRich(item);
    });
  }
  if (Array.isArray(out.rows)) {
    out.rows = out.rows.map((row) => {
      // 번역 파일의 표는 `rows: [[칸, 칸], …]`, 노션 변환본은 `rows: [{ cells }]`` 입니다.
      if (Array.isArray(row)) return row.map((cell) => normalizeBrandRich(cell));
      if (isRecord(row) && Array.isArray(row.cells)) {
        return { ...row, cells: row.cells.map((cell) => normalizeBrandRich(cell)) };
      }
      return row;
    });
  }
  if (Array.isArray(out.children)) out.children = out.children.map(normalizeBrandBlock);
  return out;
}

export const normalizeBrandBlocks = (blocks) => (Array.isArray(blocks) ? blocks.map(normalizeBrandBlock) : blocks);

/**
 * Entry 객체(미리 변환된 Worker 응답 · 캐시 · 스냅샷 행)의 사용자 노출 필드만 정규화합니다.
 * Slug · URL · 첨부 · 날짜 · id 는 그대로 둡니다.
 */
export function normalizeBrandEntry(entry) {
  if (!isRecord(entry)) return entry;
  const out = { ...entry };
  for (const key of ["title", "summary", "category", "author", "seoTitle", "seoDescription", "version", "tool"]) {
    if (typeof out[key] === "string") out[key] = normalizeBrandText(out[key]);
  }
  if (Array.isArray(out.tags)) out.tags = out.tags.map((tag) => normalizeBrandText(tag));
  if (Array.isArray(out.changes)) {
    out.changes = out.changes.map((change) =>
      isRecord(change) && typeof change.text === "string"
        ? { ...change, text: normalizeBrandText(change.text) }
        : change,
    );
  }
  if (Array.isArray(out.blocks)) out.blocks = normalizeBrandBlocks(out.blocks);
  if (isRecord(out.translations)) {
    out.translations = Object.fromEntries(
      Object.entries(out.translations).map(([lang, tr]) => {
        if (!isRecord(tr)) return [lang, tr];
        const next = { ...tr };
        for (const key of ["title", "summary", "category", "author"]) {
          if (typeof next[key] === "string") next[key] = normalizeBrandText(next[key]);
        }
        if (Array.isArray(next.changes)) {
          next.changes = next.changes.map((change) =>
            isRecord(change) && typeof change.text === "string"
              ? { ...change, text: normalizeBrandText(change.text) }
              : change,
          );
        }
        if (Array.isArray(next.blocks)) next.blocks = normalizeBrandBlocks(next.blocks);
        return [lang, next];
      }),
    );
  }
  return out;
}

/**
 * 스냅샷·프록시의 **평면 행(row)** 에서 사용자에게 보이는 글 속성만 정규화합니다.
 * Slug · Link · OG 이미지 · Cover · __cover* · 날짜 · id 는 건드리지 않습니다
 * (파일 이름·주소·첨부 식별자를 보존하기 위해서입니다).
 */
const ROW_TEXT_KEYS = [
  "Title", "Name", "title", "제목", "이름", "질문",
  "Title EN", "English Title", "제목 EN", "영문 제목",
  "Summary", "요약", "설명", "답변", "Answer",
  "Summary EN", "English Summary", "요약 EN", "영문 요약", "Answer EN",
  "Category", "카테고리", "분류",
  "Category EN", "English Category", "카테고리 EN", "영문 카테고리",
  "Author", "Author EN", "작성자", "작성자 EN", "영문 작성자",
  "SEO 제목", "SEO 설명", "SEO Title", "SEO Description",
  "SEO 제목 EN", "SEO 설명 EN", "SEO Title EN", "SEO Description EN",
  "Changes", "변경사항", "변경 사항",
  "Changes EN", "English Changes", "변경사항 EN", "영문 변경사항",
  "Version", "버전", "Tool", "툴", "도구",
];
const ROW_LIST_KEYS = ["Tags", "태그"];

export function normalizeBrandRow(row) {
  if (!isRecord(row)) return row;
  const out = { ...row };
  for (const key of ROW_TEXT_KEYS) {
    if (!(key in out)) continue;
    const value = out[key];
    if (typeof value === "string") out[key] = normalizeBrandText(value);
    else if (Array.isArray(value)) {
      // 평면 행의 다중 선택/태그 형태도 보존하면서 글자만 정규화합니다.
      out[key] = value.map((item) => (typeof item === "string" ? normalizeBrandText(item) : item));
    }
  }
  for (const key of ROW_LIST_KEYS) {
    if (Array.isArray(out[key])) {
      out[key] = out[key].map((item) => (typeof item === "string" ? normalizeBrandText(item) : item));
    }
  }
  return out;
}

/** 스냅샷 `pages`(pageId → record map) 전체를 정규화합니다. */
export function normalizeBrandPages(pages) {
  if (!isRecord(pages)) return pages;
  const out = {};
  for (const [pageId, pageMap] of Object.entries(pages)) out[pageId] = normalizeBrandPageMap(pageMap);
  return out;
}

function normalizeTranslationEntry(entry) {
  if (!isRecord(entry)) return entry;
  const out = { ...entry };
  for (const key of [
    "title", "summary", "category", "author", "seoTitle", "seoDescription",
    "seoTitleEn", "seoDescriptionEn",
  ]) {
    if (typeof out[key] === "string") out[key] = normalizeBrandText(out[key]);
  }
  if (Array.isArray(out.changes)) {
    out.changes = out.changes.map((change) =>
      isRecord(change) && typeof change.text === "string"
        ? { ...change, text: normalizeBrandText(change.text) }
        : change,
    );
  }
  if (Array.isArray(out.blocks)) out.blocks = normalizeBrandBlocks(out.blocks);
  return out;
}

/**
 * `content/i18n/<lang>.json` (또는 테스트가 넘기는 같은 모양)의 사용자 노출 문구만 정규화합니다.
 * `entries` 키(`qna/slug`) · `lang` · `updated` · `review` 등 메타/주소 값은 그대로 둡니다.
 */
export function normalizeBrandTranslations(dict) {
  if (!isRecord(dict)) return dict;
  const out = { ...dict };
  if (isRecord(out.site)) {
    out.site = { ...out.site };
    for (const key of ["title", "description"]) {
      if (typeof out.site[key] === "string") out.site[key] = normalizeBrandText(out.site[key]);
    }
  }
  if (isRecord(out.ui)) {
    out.ui = Object.fromEntries(
      Object.entries(out.ui).map(([key, value]) => [
        key,
        typeof value === "string" ? normalizeBrandText(value) : value,
      ]),
    );
  }
  if (isRecord(out.sections)) {
    out.sections = Object.fromEntries(
      Object.entries(out.sections).map(([key, section]) => {
        if (!isRecord(section)) return [key, section];
        const next = { ...section };
        for (const field of ["title", "description"]) {
          if (typeof next[field] === "string") next[field] = normalizeBrandText(next[field]);
        }
        return [key, next];
      }),
    );
  }
  if (isRecord(out.authors)) {
    out.authors = Object.fromEntries(
      Object.entries(out.authors).map(([key, name]) => [
        key,
        typeof name === "string" ? normalizeBrandText(name) : name,
      ]),
    );
  }
  if (isRecord(out.entries)) {
    out.entries = Object.fromEntries(
      Object.entries(out.entries).map(([key, entry]) => [key, normalizeTranslationEntry(entry)]),
    );
  }
  return out;
}

/** `{ en: dict, ja: dict, … }` 전체를 정규화합니다. */
export function normalizeBrandTranslationsMap(translations) {
  if (!isRecord(translations)) return translations;
  return Object.fromEntries(
    Object.entries(translations).map(([code, dict]) => [code, normalizeBrandTranslations(dict)]),
  );
}
