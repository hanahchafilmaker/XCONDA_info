#!/usr/bin/env node
/* =============================================================================
 * Xconda허브 · 공개 Notion 스냅샷 생성기
 * -----------------------------------------------------------------------------
 * 웹에 게시(Publish)된 Notion 페이지/데이터베이스를 서버(깃허브 액션)에서 읽어
 * 사이트와 같은 도메인에 놓이는 `notion-content.json` 으로 저장합니다.
 *
 *   왜 필요한가?
 *   ▸ 브라우저에서 api.notion.com / www.notion.so 를 직접 부르면 CORS 로 막힙니다.
 *   ▸ 그래서 지금까지 무료 공개 프록시(notion-api.splitbee.io)를 썼는데,
 *     해당 서비스의 /table 경로가 응답하지 않아(500) 동기화가 실패했습니다.
 *   ▸ 서버(액션 러너)에는 CORS 가 없으므로 여기서 미리 읽어 두면
 *     사이트는 같은 출처의 정적 JSON 만 읽으면 됩니다. (항상 성공)
 *
 * 사용법
 *   node scripts/notion-snapshot.mjs [--out notion-content.json] [--print]
 * 환경 변수
 *   NOTION_PAGE_ID      게시된 페이지 ID/URL            (기본: XCONDA_NEWs)
 *   NOTION_DATABASE_ID  페이지 안 데이터베이스 ID/URL   (선택, 있으면 우선)
 * ========================================================================== */

import { applyFactFixes } from "../src/content/factFixes.js";
import { SECTION_LABELS, TYPE_CHOICES, classifyType, pickRow } from "../src/content/classify.js";
import { AUTHOR_KEYS, COVER_KEYS, COVER_SOURCE_LABELS, coverFromPageMap, personNames, signNotionImage } from "../src/content/fields.js";
import {
  normalizeBrandLegacyBlock,
  normalizeBrandPageMap,
  normalizeBrandRow,
  normalizeBrandText,
} from "../src/content/brand.js";
import {
  HUB_QNA_SOURCE,
  hubAnswerFromPage,
  hubPublicPageMap,
  hubQnaCategory,
  hubQnaDecision,
  hubQnaNumber,
  hubQnaPriority,
  hubQnaSiteRow,
  hubQnaTitle,
} from "../src/content/hubQna.js";

const DEFAULT_PAGE_ID = "3e72ebc017ad8024a3f5ef8fb9f8c6dd";
const DEFAULT_DATABASE_ID = "3b54d2ea0d5e4ab5b33cff12de807517";

/**
 * 허브 Q&A 표(XCONDA 허브 Q&A) — 질문 1건 = 페이지 1개, 답변은 페이지 본문의 `답변` 섹션.
 * 노출·본문 규칙은 `src/content/hubQna.js` 한 곳에서 관리합니다.
 * (GitHub 저장소 Settings → Variables 의 `NOTION_FAQ_PAGE_ID` / `NOTION_FAQ_DATABASE_ID` 로 바꿀 수 있습니다)
 */
const DEFAULT_FAQ_PAGE_ID = "15d208576a644c499959ace667de40a2";
/** Public-page collection view ID (`?v=…`); separate from the API data-source ID below. */
const DEFAULT_FAQ_DATABASE_ID = "2d3c8b526b4845999e2014f1db5eab93";
/** Notion API 2025-09 data source ID for the same XCONDA 허브 Q&A database. */
export const DEFAULT_FAQ_DATA_SOURCE_ID = "d04aa2a0-accb-4c5a-972b-2a2e17de21e6";

/** 섹션 표시 순서 (사이트와 동일: 공지사항 → 뉴스 → 툴 사용법 → 블로그 → Q&A) */
const SECTION_ORDER = ["notice", "news", "guide", "blog", "faq"];

const API = "https://www.notion.so/api/v3";
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36";
const ROW_LIMIT = 300;
const TIME_ZONE = "Asia/Seoul";

/* ------------------------------ 공통 유틸 ------------------------------ */

const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

export function extractId(input) {
  if (!input) return undefined;
  const m = String(input).replace(/-/g, "").match(/[0-9a-f]{32}(?![0-9a-f])/i);
  return m ? m[0].toLowerCase() : undefined;
}

const undashed = (id) => String(id).replace(/-/g, "").toLowerCase();

/** 하이픈이 있든 없든 항상 8-4-4-4-12 UUID 형태로 정규화합니다. */
const dashed = (id) => {
  const raw = undashed(id);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
};

/**
 * 노션 공개 API 호출.
 *
 * ⚠️ 2026-11-08 05:13Z 이후 동기화가 44시간 동안 매번 실패한 원인은 **HTTP 429(Cloudflare 1015,
 *    "You are being rate limited")** 였습니다. 5분마다 도는 동기화가 한 번에 100건이 넘는
 *    `loadPageChunk`(글 본문 + Q&A 본문)를 요청해 노션 쪽 레이트리밋에 걸린 것입니다.
 *    그래서 ① 429 는 `Retry-After` 를 존중해 더 길게 쉬고, ② 본문은 바뀐 것만 다시 읽습니다
 *    (`reusableBody` · `loadHubQna` 의 previous 캐시).
 */
async function notionPost(path, body, { retries = 3 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(`${API}/${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": USER_AGENT,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      const text = await res.text();
      if (!res.ok) {
        const error = new Error(`${path} HTTP ${res.status}: ${text.slice(0, 300)}`);
        error.status = res.status;
        const retryAfter = Number(res.headers.get("retry-after"));
        if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterMs = Math.min(retryAfter, 60) * 1000;
        throw error;
      }
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`${path}: JSON 파싱 실패 — ${text.slice(0, 200)}`);
      }
    } catch (error) {
      lastError = error;
      console.warn(`  ! ${path} 시도 ${attempt}/${retries} 실패: ${error?.message ?? error}`);
      if (attempt < retries) {
        // 429(레이트리밋)는 짧게 재시도하면 더 오래 막힙니다 — 길게, 지터를 섞어 쉽니다.
        const waitMs =
          error?.status === 429
            ? (error.retryAfterMs ?? attempt * 6_000) + Math.floor(Math.random() * 1_000)
            : attempt * 1_200;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastError;
}

/* --------------------------- 레코드맵 읽기 --------------------------- */

/** recordMap 의 `{ id: { role, value } }` / `{ id: { value: { value } } }` 양쪽 형태 지원 */
function unwrap(entry) {
  if (!isRecord(entry)) return undefined;
  const v = entry.value;
  if (isRecord(v) && isRecord(v.value)) return v.value;
  return isRecord(v) ? v : undefined;
}

/** 렌더링에 필요한 필드만 남겨 스냅샷 용량을 줄입니다. (crdt_data 등 제거) */
function slimBlock(value) {
  const slim = { id: value.id, type: value.type };
  if (isRecord(value.properties)) slim.properties = value.properties;
  if (isRecord(value.format)) slim.format = value.format;
  if (Array.isArray(value.content)) slim.content = value.content;
  if (Array.isArray(value.view_ids)) slim.view_ids = value.view_ids;
  if (value.collection_id) slim.collection_id = value.collection_id;
  if (value.space_id) slim.space_id = value.space_id;
  if (value.alive === false) slim.alive = false;
  return slim;
}

async function loadPageChunk(pageId, chunkNumber = 0, cursor = { stack: [] }) {
  return notionPost("loadPageChunk", {
    pageId: dashed(pageId),
    limit: 200,
    cursor,
    chunkNumber,
    verticalColumns: false,
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 페이지(또는 데이터베이스) 하위 블록을 전부 담은 recordMap.block 을 모읍니다. */
async function loadBlockMap(pageId) {
  const blocks = {};
  let cursor = { stack: [] };
  let chunkNumber = 0;
  for (let i = 0; i < 12; i += 1) {
    const data = await loadPageChunk(pageId, chunkNumber, cursor);
    const chunk = data?.recordMap?.block ?? {};
    for (const [id, entry] of Object.entries(chunk)) {
      const value = unwrap(entry);
      if (value?.id && value?.type) blocks[id] = { value: normalizeBrandLegacyBlock(slimBlock(value)) };
    }
    const next = data?.cursor;
    if (!next || !Array.isArray(next.stack) || next.stack.length === 0) break;
    cursor = next;
    chunkNumber += 1;
  }
  return blocks;
}

/**
 * 본문 페이지 하나를 읽습니다 — 노션 공개 API 는 문항 수가 많으면(수십 건 연속 요청)
 * 일시적으로 **빈 recordMap** 이나 오류를 돌려주므로, 잠시 쉬었다가 다시 시도합니다.
 * (실측: 71건 중 16건이 한 번에 빈 본문으로 와서 답변이 비어 나간 적이 있음)
 */
async function loadBodyMap(pageId, { attempts = 3, pauseMs = 900 } = {}) {
  let lastError = new Error("본문을 읽지 못했습니다");
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const blocks = await loadBlockMap(pageId);
      if (Object.keys(blocks).length) return blocks;
      lastError = new Error("빈 본문 응답");
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts) await sleep(pauseMs * attempt);
  }
  throw lastError;
}

/**
 * 페이지 안의 데이터베이스(collection_view) 블록을 **모두** 찾습니다.
 * 표가 2개 이상이면 지금은 첫 번째(또는 지정한 ID)만 동기화하므로, 리포트에서 경고합니다
 * — "글을 다른 표에 추가해서 사이트에 안 보이는" 상황을 바로 알 수 있게 하기 위함입니다.
 */
function findCollectionViews(blocks) {
  const views = [];
  for (const entry of Object.values(blocks)) {
    const b = entry.value;
    if (!b || !/^collection_view/.test(String(b.type))) continue;
    const collectionId = b.collection_id ?? b.format?.collection_pointer?.id;
    const viewIds = Array.isArray(b.view_ids) ? b.view_ids.filter(Boolean) : [];
    const viewId = viewIds[0];
    if (!collectionId || !viewId) continue;
    views.push({
      blockId: b.id,
      collectionId,
      viewId,
      viewIds,
      spaceId: b.space_id ?? b.format?.collection_pointer?.spaceId,
    });
  }
  return views;
}

/** 지정한 ID(없으면 첫 번째)에 해당하는 표를 고릅니다. 블록 ID · 뷰 ID 어느 쪽으로도 찾습니다. */
function pickCollectionView(views, preferredId) {
  if (!views.length) return undefined;
  const wanted = preferredId ? undashed(preferredId) : undefined;
  const hit = wanted
    ? views.find(
        (v) =>
          undashed(v.blockId) === wanted || (v.viewIds ?? []).some((id) => undashed(id) === wanted)
      )
    : undefined;
  return hit ?? views[0];
}

/** 이 행이 어느 섹션으로 들어가는지 — 사이트와 같은 규칙(src/content/classify.js)으로 판정 */
function classifyRow(row) {
  return classifyType({
    type: pickRow(row, ["Type", "유형", "타입", "구분"]),
    category: pickRow(row, ["Category", "카테고리", "분류"]),
    link: pickRow(row, ["Link", "URL", "링크"]),
    changes: pickRow(row, ["Changes", "변경사항", "변경 사항"]),
    version: pickRow(row, ["Version", "버전"]),
    tool: pickRow(row, ["Tool", "툴", "도구"]),
  });
}

async function queryCollection({ collectionId, viewId, spaceId }) {
  // 현재(reducer) 형식 → 실패 시 구(loader:table) 형식으로 재시도
  const attempts = [
    {
      collection: { id: collectionId, spaceId },
      collectionView: { id: viewId, spaceId },
      loader: {
        type: "reducer",
        reducers: {
          collection_group_results: { type: "results", limit: ROW_LIMIT },
        },
        searchQuery: "",
        userTimeZone: TIME_ZONE,
      },
    },
    {
      collectionId,
      collectionViewId: viewId,
      loader: { type: "table", limit: ROW_LIMIT, loadContentCover: true, userTimeZone: TIME_ZONE },
      query: {},
    },
  ];

  let lastError;
  for (const body of attempts) {
    try {
      const data = await notionPost("queryCollection?src=initial_load", body, { retries: 2 });
      const result = data?.result ?? {};
      const blockIds =
        result?.reducerResults?.collection_group_results?.blockIds ??
        result?.blockIds ??
        result?.reducerResults?.results?.blockIds ??
        [];
      if (!Array.isArray(blockIds)) throw new Error("queryCollection: blockIds 없음");
      return { blockIds, recordMap: data?.recordMap ?? {} };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/* --------------------------- 셀 값 디코딩 --------------------------- */

const cellText = (value) =>
  Array.isArray(value) ? value.map((part) => (Array.isArray(part) ? String(part[0] ?? "") : "")).join("") : "";

function cellDate(value) {
  if (!Array.isArray(value)) return "";
  for (const part of value) {
    if (!Array.isArray(part) || !Array.isArray(part[1])) continue;
    for (const deco of part[1]) {
      if (Array.isArray(deco) && deco[0] === "d" && isRecord(deco[1]) && typeof deco[1].start_date === "string") {
        return deco[1].start_date;
      }
    }
  }
  return "";
}

function cellFiles(value, rowId) {
  if (!Array.isArray(value)) return [];
  const files = [];
  for (const part of value) {
    if (!Array.isArray(part) || !Array.isArray(part[1])) continue;
    const link = part[1].find((d) => Array.isArray(d) && d[0] === "a");
    const raw = Array.isArray(link) && typeof link[1] === "string" ? link[1] : "";
    if (!raw) continue;
    const rawUrl = raw.startsWith("/") ? `https://www.notion.so${raw}` : raw;
    files.push({
      name: String(part[0] ?? ""),
      url: signNotionImage(rawUrl, rowId),
      rawUrl,
    });
  }
  return files;
}

function decodeCell(value, type, rowId) {
  switch (type) {
    case "person":
      // 사람 속성은 이름만 — 계정 참조("‣")가 작성자로 표시되지 않게 합니다
      return personNames(value);
    case "checkbox":
      return cellText(value) === "Yes";
    case "date":
      return cellDate(value);
    case "multi_select":
      return cellText(value)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    case "number": {
      const n = Number(cellText(value));
      return Number.isFinite(n) ? n : undefined;
    }
    case "file":
      return cellFiles(value, rowId);
    default:
      return cellText(value);
  }
}

const PUBLISHED_KEYS = ["published", "공개", "게시"];

/** collection 스키마 + row 블록 → `{ id, Title, Published, … }` 평면 객체 */
function rowToObject(block, schema) {
  const row = { id: block.id };
  const props = isRecord(block.properties) ? block.properties : {};
  for (const [propId, column] of Object.entries(schema)) {
    const name = typeof column?.name === "string" ? column.name.trim() : "";
    if (!name) continue;
    const value = props[propId];
    if (value === undefined) continue;
    const decoded = decodeCell(value, column.type, block.id);
    if (decoded !== undefined && decoded !== "") row[name] = decoded;
  }
  // Cover 속성이 없으면 노션 페이지 커버 이미지를 대신 사용합니다.
  // (그래도 없으면 본문 첫 이미지가 썸네일이 됩니다 — 아래 buildSnapshot 참조)
  const coverKey = Object.keys(row).find((k) => COVER_KEYS.includes(k.trim()));
  if ((!coverKey || !row[coverKey]) && block.format?.page_cover) {
    row.__cover = signNotionImage(String(block.format.page_cover), block.id);
    row.__coverFrom = "page_cover";
  }
  // 사용자에게 보이는 속성(제목·요약·SEO·카테고리 등)만 표기를 맞춥니다.
  // 첨부 파일 이름 · Slug · Link · __cover* 는 그대로 둡니다.
  return normalizeBrandRow(row);
}

/**
 * Published 계열 열이 있는 스키마에서는 체크된 행만 공개합니다.
 * 체크를 해제한 행은 레거시 레코드맵에서 속성 자체가 빠지므로,
 * "열이 있는데 키가 없음" = 미공개로 간주합니다. (사이트 표시 규칙과 동일)
 */
const isPublished = (row) => {
  const key = Object.keys(row).find((k) => PUBLISHED_KEYS.includes(k.trim().toLowerCase()));
  return key !== undefined && row[key] === true;
};

const hasPublishedColumn = (schema) =>
  Object.values(schema).some((c) => PUBLISHED_KEYS.includes(String(c?.name ?? "").trim().toLowerCase()));

/* --------------------------- 허브 Q&A 표 (XCONDA 허브 Q&A) --------------------------- */

/** 노션 시각(ms) → `YYYY-MM-DD` (없으면 빈 문자열) */
const msToDate = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  const date = new Date(n);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "";
};

/* --------------------------- 본문 재사용 캐시 --------------------------- */

/** 방금 고친 글은 아직 편집 중일 수 있습니다(노션 수정 시각은 분 단위로 뭉쳐 옵니다) — 이 시간이 지나야 확정합니다. */
const EDIT_SETTLE_MS = 2 * 60_000;
/** 수정 시각 기록이 없는 글 중 다시 확인할 범위 — 이보다 오래된 글은 날짜만 같으면 재사용합니다. */
const RECHECK_DAYS = 7;

/**
 * 노션 수정 시각(ms) → `__editedAt`(ISO). 날짜만 있는 `__modified` 로는 **같은 날 두 번째 수정**을
 * 알 수 없어(2026-12-30 Q&A 본문 누락) 시각까지 남깁니다. 방금 고친 글은 빈 값 → 다음 실행에서 다시 읽습니다.
 */
export function editedAtOf(value, now = Date.now()) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || now - n < EDIT_SETTLE_MS) return "";
  const date = new Date(n);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}

/** 이전 스냅샷을 만든 뒤로 글이 그대로인가 (모르면 false → 다시 읽기) */
export function isSameEdit(before, { modified, editedAt }, now = Date.now()) {
  if (!modified || String(before?.__modified ?? "") !== String(modified)) return false;
  if (before.__editedAt && editedAt) return before.__editedAt === editedAt;
  return now - Date.parse(modified) > RECHECK_DAYS * 86_400_000;
}

/**
 * 이전 스냅샷의 본문을 그대로 써도 되는지 판단합니다.
 *
 * 노션 공개 API 는 한 번에 100건이 넘는 요청을 레이트리밋(429)합니다. 그런데 동기화는 5분마다
 * 돌면서 **모든 글의 본문**을 다시 읽고 있었습니다. 행의 `last_edited_time`(스냅샷의 `__modified` · `__editedAt`)이
 * 그대로면 본문도 그대로이므로, 그때는 이전 스냅샷의 본문 블록을 재사용합니다.
 * (수정 시각을 모르는 경우에는 안전하게 다시 읽습니다.)
 *
 * @returns {object|null} 재사용할 `pages[id]` 블록맵 (없으면 null)
 */
export function reusableBody(previous, row) {
  if (!isRecord(previous) || !isRecord(previous.pages) || !isRecord(row) || !row.id) return null;
  const cached = previous.pages[row.id];
  if (!isRecord(cached) || Object.keys(cached).length === 0) return null;
  const before = (Array.isArray(previous.rows) ? previous.rows : []).find((r) => r?.id === row.id);
  if (!before) return null;
  if (!isSameEdit(before, { modified: row.__modified, editedAt: row.__editedAt })) return null;
  return cached;
}

/** 이전 스냅샷에 남아 있는 본문 블록맵 (없거나 비었으면 null) */
function previousBodyOf(previous, id) {
  const body = previous?.pages?.[id];
  return isRecord(body) && Object.keys(body).length ? body : null;
}

/** 이전 스냅샷의 허브 Q&A 행 + 본문 (없으면 null) — 수정 시각과 무관하게 찾습니다. */
function previousQnaRow(previous, id) {
  if (!isRecord(previous) || !Array.isArray(previous.rows) || !id) return null;
  const row = previous.rows.find((r) => r?.id === id && r?.__source === HUB_QNA_SOURCE);
  if (!row) return null;
  return { row, body: previousBodyOf(previous, id) };
}

/** 허브 Q&A 문항 — 질문 페이지가 그대로면 이전 스냅샷의 사이트 행·본문을 그대로 씁니다. */
function cachedQnaRow(previous, id, edit) {
  const cached = previousQnaRow(previous, id);
  if (!cached || !cached.body) return null;
  if (!isSameEdit(cached.row, edit)) return null;
  return edit.editedAt ? { ...cached.row, __editedAt: edit.editedAt } : cached.row;
}

/**
 * 허브 Q&A 표(`XCONDA 허브 Q&A`)를 읽어 **사이트 행**으로 바꿉니다.
 *
 *   ▸ 노출 판단(`상태` · `허브 게시`)과 본문 규칙(`답변` → 답변 글 · `게시용 출처` → 모달 ·
 *     `내부 근거` 는 제외)은 `src/content/hubQna.js` 한 곳에서 관리합니다 — 사이트도 같은 함수를 씁니다.
 *   ▸ 이 표를 읽지 못해도 메인 동기화는 계속됩니다(경고만 남기고 넘어갑니다).
 */
export async function loadHubQna({ pageId, databaseId, dataSourceId, previous } = {}) {
  const page = extractId(firstFilled(pageId, process.env.NOTION_FAQ_PAGE_ID, DEFAULT_FAQ_PAGE_ID));
  // `databaseId` is the public/private collection *view* ID (`?v=`). The API's
  // 2025-09 data-source ID is a different ID and must not be used as the view.
  const viewId = extractId(firstFilled(databaseId, process.env.NOTION_FAQ_DATABASE_ID, DEFAULT_FAQ_DATABASE_ID));
  const sourceId = extractId(firstFilled(dataSourceId, process.env.NOTION_FAQ_DATA_SOURCE_ID, DEFAULT_FAQ_DATA_SOURCE_ID));
  const report = {
    skipped: null,
    dataSourceId: sourceId ? dashed(sourceId) : null,
    rowCount: 0,
    reused: 0, // 본문을 다시 읽지 않고 이전 스냅샷에서 재사용한 문항 수
    kept: 0, // 읽기 실패로 이전 스냅샷의 답변을 그대로 쓴 문항 수
    included: [],
    excluded: [],
    missingAnswer: [],
    unsectioned: [],
    notes: [],
    columns: [],
    viewBlockId: null,
    collectionId: null,
  };
  const result = { rows: [], pages: {}, report };

  if (!page && !viewId) {
    report.skipped = "표 ID 가 없습니다 (NOTION_FAQ_PAGE_ID / NOTION_FAQ_DATABASE_ID / NOTION_FAQ_DATA_SOURCE_ID)";
    return result;
  }

  let blocks;
  try {
    blocks = await loadBlockMap(page ?? viewId);
  } catch (error) {
    report.skipped = `표를 읽지 못했습니다 — ${error?.message ?? error}`;
    console.warn(`⚠️ [Notion Sync 경고] 허브 Q&A 표를 읽지 못했습니다: ${report.skipped}`);
    return result;
  }

  let views = findCollectionViews(blocks);
  let view = pickCollectionView(views, viewId);
  // 데이터 소스 ID만으로 들어온 커넥터/공식 API 호출도 같은 표를 찾을 수 있게 합니다.
  if (!view) view = views.find((v) => undashed(v.collectionId) === undashed(sourceId));
  if (!view && (viewId || sourceId)) {
    // 데이터베이스 페이지 대신 뷰(블록) ID 만 준 경우 — 블록을 직접 읽어 봅니다.
    for (const candidateId of [viewId, sourceId].filter(Boolean)) {
      try {
        const dbBlocks = await loadBlockMap(candidateId);
        const dbViews = findCollectionViews(dbBlocks);
        if (dbViews.length) views = dbViews;
        view = pickCollectionView(dbViews, candidateId) ?? dbViews.find((v) => undashed(v.collectionId) === undashed(sourceId));
        if (view) break;
      } catch (error) {
        report.notes.push(`표 블록을 직접 읽지 못했습니다 — ${error?.message ?? error}`);
      }
    }
  }
  if (!view) {
    report.skipped = "게시된 페이지 안에서 허브 Q&A 표(데이터베이스)를 찾지 못했습니다";
    console.warn(`⚠️ [Notion Sync 경고] ${report.skipped}`);
    return result;
  }
  report.viewBlockId = view.blockId ?? null;
  report.collectionId = view.collectionId ?? null;

  const { blockIds, recordMap } = await queryCollection(view);
  const collection = unwrap(recordMap?.collection?.[view.collectionId]) ?? {};
  const schema = isRecord(collection.schema) ? collection.schema : {};
  report.columns = Object.values(schema).map((c) => `${c?.name ?? "?"}(${c?.type ?? "?"})`);
  console.log(`[Notion Sync] 허브 Q&A 열: ${report.columns.join(", ")}`);

  const emptyBodies = []; // 본문을 못 읽은 문항 — 마지막에 한 번 더 시도
  for (const id of blockIds) {
    const block = unwrap(recordMap?.block?.[id]);
    if (!block || block.alive === false) continue;
    const row = rowToObject(block, schema);
    if (!row.id) continue;

    const decision = hubQnaDecision(row);
    const info = {
      title: hubQnaTitle(row),
      category: hubQnaCategory(row),
      priority: hubQnaPriority(row),
      no: hubQnaNumber(row),
      status: decision.status,
      publish: decision.publish,
      reason: decision.reason,
      answerLength: 0,
      answerFrom: "",
      sections: [],
      note: null,
    };
    report.rowCount += 1;

    if (!decision.include) {
      report.excluded.push(info);
      console.log(`[Notion Sync] Q&A 제외: "${info.title}" (${info.reason})`);
      continue;
    }

    /* 질문 페이지가 그대로면 본문을 다시 읽지 않습니다 — 5분마다 70여 건을 다시 받아
     * 노션 레이트리밋(429)에 걸리던 문제의 주 원인이었습니다. */
    const modified = msToDate(block.last_edited_time);
    const editedAt = editedAtOf(block.last_edited_time);
    const cached = cachedQnaRow(previous, row.id, { modified, editedAt });
    if (cached) {
      result.rows.push(normalizeBrandRow(cached));
      if (isRecord(previous.pages?.[row.id])) result.pages[row.id] = normalizeBrandPageMap(previous.pages[row.id]);
      info.answerLength = String(cached.Summary ?? "").length;
      info.answerFrom = "cache";
      if (!info.answerLength) report.missingAnswer.push(info);
      report.included.push(info);
      report.reused += 1;
      continue;
    }

    let body;
    try {
      // 문항이 많으면 연속 요청이 잠깐 막히므로, 본문은 재시도 + 요청 사이 짧은 휴식으로 읽습니다.
      body = await loadBodyMap(row.id);
    } catch (error) {
      report.notes.push(`본문 로드 실패 — "${info.title}": ${error?.message ?? error}`);
    }
    if (!body) {
      // 본문을 못 읽었다고 **빈 답변을 게시하지 않습니다.** 이전 스냅샷의 답변이 있으면 그대로 씁니다.
      // (빈 답변이 게시되면 사이트에는 "답변 없는 Q&A"가 잠깐 보이고, 다음 실행에서 되돌아오는 요동 커밋이 생깁니다.)
      const fallback = previousQnaRow(previous, row.id);
      if (fallback?.body) {
        result.rows.push(normalizeBrandRow(fallback.row));
        result.pages[row.id] = normalizeBrandPageMap(fallback.body);
        info.answerLength = String(fallback.row.Summary ?? "").length;
        info.answerFrom = "cache";
        if (!info.answerLength) report.missingAnswer.push(info);
        report.included.push(info);
        report.kept += 1;
        console.warn(`  └ Q&A 본문 읽기 실패 — 이전 답변 유지: "${info.title}"`);
        continue;
      }
    }
    await sleep(200);
    const answer = body ? hubAnswerFromPage(body, row.id) : { text: "", from: "none", sections: [] };
    const publicBody = body ? hubPublicPageMap(body, row.id) : { map: {}, note: null };
    info.answerLength = answer.text.length;
    info.answerFrom = answer.from;
    info.sections = answer.sections.map((section) => section.heading || `(${section.mode})`);
    info.note = publicBody.note ?? null;
    if (!answer.text) report.missingAnswer.push(info);
    if (publicBody.note) report.unsectioned.push(info);

    const siteRow = hubQnaSiteRow(row, {
      summary: answer.text,
      dateFallback: msToDate(block.created_time ?? block.last_edited_time),
    });
    // 다음 실행에서 본문을 재사용할 수 있도록 수정 시각을 남깁니다(메인 표 행의 __modified 와 같은 규칙).
    if (modified) siteRow.__modified = modified;
    if (editedAt) siteRow.__editedAt = editedAt;
    result.rows.push(siteRow);
    if (Object.keys(publicBody.map).length) result.pages[siteRow.id] = publicBody.map;
    report.included.push(info);
    // 본문 자체를 못 읽은 문항은 아래에서 한 번 더 시도합니다(일시적인 빈 응답 대비).
    if (!body) emptyBodies.push({ row, info, siteRow });
    console.log(
      `[Notion Sync] Q&A 포함: "${info.title}" (${info.reason} · 답변 ${info.answerLength}자${
        answer.from === "answer" ? "" : ` · 출처=${answer.from}`
      })`
    );
  }

  /* 본문을 못 읽은 문항 재시도 — 한 바퀴 돌고 나면 노션의 일시 제한이 풀려 있는 경우가 많습니다. */
  for (const item of emptyBodies) {
    try {
      const body = await loadBodyMap(item.row.id, { attempts: 2, pauseMs: 2000 });
      const answer = hubAnswerFromPage(body, item.row.id);
      const publicBody = hubPublicPageMap(body, item.row.id);
      if (!answer.text && !Object.keys(publicBody.map).length) continue;
      item.siteRow.Summary = answer.text;
      item.info.answerLength = answer.text.length;
      item.info.answerFrom = answer.from;
      item.info.sections = answer.sections.map((section) => section.heading || `(${section.mode})`);
      item.info.note = publicBody.note ?? null;
      if (answer.text) report.missingAnswer = report.missingAnswer.filter((entry) => entry !== item.info);
      if (publicBody.note && !report.unsectioned.includes(item.info)) report.unsectioned.push(item.info);
      if (Object.keys(publicBody.map).length) result.pages[item.siteRow.id] = publicBody.map;
      console.log(`[Notion Sync] Q&A 본문 재시도 성공: "${item.info.title}" (답변 ${answer.text.length}자)`);
    } catch (error) {
      report.notes.push(`본문 재시도 실패 — "${item.info.title}": ${error?.message ?? error}`);
    }
    await sleep(400);
  }

  return result;
}

/* ------------------------------ 스냅샷 ------------------------------ */

/** 빈 문자열(설정하지 않은 GitHub Variables 가 공백으로 넘어오는 경우)은 없는 값으로 취급합니다. */
const firstFilled = (...values) => values.find((v) => typeof v === "string" && v.trim() !== "");

export async function buildSnapshot({ pageId, databaseId, previous } = {}) {
  const page = extractId(firstFilled(pageId, process.env.NOTION_PAGE_ID, DEFAULT_PAGE_ID));
  const database = extractId(firstFilled(databaseId, process.env.NOTION_DATABASE_ID, DEFAULT_DATABASE_ID));
  if (!page && !database) throw new Error("NOTION_PAGE_ID 또는 NOTION_DATABASE_ID 가 필요합니다");

  // 허브 Q&A 표(별도 표) — 메인 표 선택에서 빼 둡니다. (아래에서 따로 읽습니다)
  const faqPage = extractId(firstFilled(process.env.NOTION_FAQ_PAGE_ID, DEFAULT_FAQ_PAGE_ID));
  const faqView = extractId(firstFilled(process.env.NOTION_FAQ_DATABASE_ID, DEFAULT_FAQ_DATABASE_ID));
  const faqDataSource = extractId(firstFilled(process.env.NOTION_FAQ_DATA_SOURCE_ID, DEFAULT_FAQ_DATA_SOURCE_ID));
  const belongsToFaq = (v) => {
    const ids = [v.blockId, v.collectionId, ...(v.viewIds ?? [])].map(undashed);
    return [faqPage, faqView, faqDataSource].filter(Boolean).some((id) => ids.includes(undashed(id)));
  };
  const mainViews = (all) => {
    const filtered = all.filter((v) => !belongsToFaq(v));
    return filtered.length ? filtered : all; // 전부 Q&A 표로 판정되는 비정상 상황에서는 원래대로
  };

  const rootId = page ?? database;
  const blocks = await loadBlockMap(rootId);
  let views = findCollectionViews(blocks);
  let view = pickCollectionView(mainViews(views), database);

  // 페이지가 아니라 데이터베이스 ID 만 주어진 경우 해당 블록을 직접 조회
  if (!view && database) {
    const dbBlocks = await loadBlockMap(database);
    const dbViews = findCollectionViews(dbBlocks);
    if (dbViews.length) views = dbViews;
    view = pickCollectionView(mainViews(dbViews), database);
  }
  if (!view) throw new Error("게시된 페이지 안에서 데이터베이스(표)를 찾지 못했습니다");

  const { blockIds, recordMap } = await queryCollection(view);
  const collection = unwrap(recordMap?.collection?.[view.collectionId]) ?? {};
  const schema = isRecord(collection.schema) ? collection.schema : {};
  const requirePublished = hasPublishedColumn(schema);

  console.log(`[Notion Sync] 데이터베이스 컬럼: ${Object.values(schema).map((c) => `${c?.name}(${c?.type})`).join(", ")}`);
  console.log(`[Notion Sync] 조회된 전체 행 수: ${blockIds.length}`);

  const rows = [];
  const included = []; // 요약(Actions Summary)에 쓰는 행 정보
  const includedByRowId = new Map(); // 본문 로드 후 썸네일 정보를 같은 글에 되돌려 놓을 때 사용
  const excluded = []; // Published 미체크로 제외된 행
  for (const id of blockIds) {
    const block = unwrap(recordMap?.block?.[id]);
    if (!block || block.alive === false) continue;
    const row = rowToObject(block, schema);
    if (!row.id) continue;
    const title = row.Title ?? row.title ?? row["제목"] ?? "(제목 없음)";
    const decision = classifyRow(row);
    // 사이트가 그대로 쓰는 확정 섹션 — 노션 Type/내용으로 판정한 결과를 스냅샷에 함께 기록합니다.
    row.__type = decision.type;
    // 마지막 수정일 — 빌드가 JSON-LD `dateModified` · `article:modified_time` · 사이트맵 `lastmod`
    // 로 씁니다(작성일과 다를 때만 노출). 노션 블록의 last_edited_time 을 그대로 옮겨 둡니다.
    const editedDate = msToDate(block.last_edited_time);
    if (editedDate) row.__modified = editedDate;
    const editedAt = editedAtOf(block.last_edited_time);
    if (editedAt) row.__editedAt = editedAt;
    const link = pickRow(row, ["Link", "URL", "링크"]);
    const info = {
      title,
      type: decision.type,
      rawType: decision.raw,
      source: decision.source,
      reason: decision.reason,
      channel: decision.channel,
      category: String(pickRow(row, ["Category", "카테고리", "분류"]) ?? ""),
      author: String(pickRow(row, AUTHOR_KEYS) ?? ""),
      link: typeof link === "string" ? link : "",
    };
    const published = isPublished(row);
    console.log(
      `[Notion Sync] 행 확인: "${title}" | Type=${row.Type ?? "없음"} | Published=${row.Published ?? "없음"} (isPublished=${published}) → ${SECTION_LABELS[decision.type]} (${decision.reason})`
    );
    if (requirePublished && !published) {
      console.log(`  └ [미공개 제외] "${title}" 은(는) Published 가 체크되지 않아 스냅샷에서 제외되었습니다.`);
      excluded.push(info);
      continue;
    }
    included.push(info);
    includedByRowId.set(row.id, info);
    rows.push(row);
  }

  if (rows.length === 0 && blockIds.length > 0) {
    console.warn(`⚠️ [Notion Sync 경고] ${blockIds.length}개의 행이 있지만 Published 조건으로 인해 0개가 포함되었습니다.`);
  }

  // 각 글의 본문 블록(상세 모달용)까지 미리 담아 둡니다.
  //  - 수정되지 않은 글은 이전 스냅샷의 본문을 그대로 씁니다(노션 레이트리밋 회피).
  const pages = {};
  let reusedBodies = 0;
  let keptBodies = 0; // 읽기 실패로 이전 본문을 그대로 쓴 수
  for (const row of rows) {
    const cachedBody = reusableBody(previous, row);
    if (cachedBody) {
      pages[row.id] = normalizeBrandPageMap(cachedBody);
      reusedBodies += 1;
    } else {
      try {
        pages[row.id] = await loadBlockMap(row.id);
      } catch (error) {
        console.warn(`  · 본문 로드 실패 (${row.id}): ${error?.message ?? error}`);
        delete row.__editedAt; // 이번 본문은 확정하지 않습니다 — 다음 실행에서 다시 읽습니다.
        // 읽기에 실패했다고 **빈 본문을 게시하지 않습니다.** 이전 스냅샷에 본문이 있으면 그대로 씁니다.
        // (빈 본문을 쓰면 사이트에서 글이 잠깐 사라지고, 다음 실행에서 되돌아오는 요동 커밋이 생깁니다.)
        const fallback = previousBodyOf(previous, row.id);
        if (fallback) {
          pages[row.id] = normalizeBrandPageMap(fallback);
          keptBodies += 1;
          console.warn(`  └ 이전 스냅샷 본문 유지 (${row.id}) — 빈 본문 게시 방지`);
        }
      }
    }

    /* 썸네일 확정 — Cover 속성 → 페이지 커버 → 본문 첫 이미지 (규칙: src/content/fields.js) */
    const info = includedByRowId.get(row.id);
    const coverKey = Object.keys(row).find((k) => COVER_KEYS.includes(k.trim()));
    if (coverKey && row[coverKey]) {
      info && (info.cover = "cover_property");
      continue;
    }
    if (row.__cover) {
      info && (info.cover = row.__coverFrom ?? "page_cover");
      continue;
    }
    const derived = coverFromPageMap(pages[row.id], row.id);
    if (derived) {
      row.__cover = derived.url;
      row.__coverFrom = derived.source;
      if (derived.fallback) row.__coverAlt = derived.fallback;
      info && (info.cover = derived.source);
      console.log(`  · 썸네일: "${row.Title ?? row.id}" → ${COVER_SOURCE_LABELS[derived.source] ?? derived.source}`);
    } else {
      info && (info.cover = "");
      console.log(`  · 썸네일 없음: "${row.Title ?? row.id}" — Cover 속성 · 페이지 커버 · 본문 이미지 모두 없습니다.`);
    }
  }

  /* ------------------------------ 허브 Q&A 표 병합 ------------------------------ */
  // 고객 지원 Q&A(질문 1건 = 페이지 1개, 답변은 페이지 본문의 `답변` 섹션)를 같은 스냅샷에 합칩니다.
  // 노출 판단(상태 · 허브 게시)과 본문 필터(내부 근거 제외)는 src/content/hubQna.js 한 곳에서 관리합니다.
  const qna = await loadHubQna({ pageId: faqPage, databaseId: faqView, dataSourceId: faqDataSource, previous });
  rows.push(...qna.rows);
  Object.assign(pages, qna.pages);
  if (qna.report.skipped) console.warn(`⚠️ [Notion Sync 경고] 허브 Q&A: ${qna.report.skipped}`);
  console.log(
    `[Notion Sync] 허브 Q&A: 포함 ${qna.report.included.length} · 제외 ${qna.report.excluded.length} (읽은 문항 ${qna.report.rowCount} · 본문 재사용 ${qna.report.reused})`
  );
  console.log(
    `[Notion Sync] 본문 요청 절약: 글 ${reusedBodies}/${rows.length - qna.rows.length} · Q&A ${qna.report.reused}/${qna.rows.length} 재사용` +
      (keptBodies || qna.report.kept ? ` · 읽기 실패로 이전 본문 유지 ${keptBodies + qna.report.kept}건` : "")
  );

  return {
    generatedAt: new Date().toISOString(),
    source: {
      pageId: page ? dashed(page) : null,
      collectionViewId: view.blockId ?? null,
      collectionId: view.collectionId ?? null,
      faqPageId: faqPage ? dashed(faqPage) : null,
      faqViewId: qna.report.viewBlockId ?? (faqView ? dashed(faqView) : null),
      faqCollectionId: qna.report.collectionId ?? null,
      faqDataSourceId: qna.report.dataSourceId ?? null,
    },
    rows,
    pages,
    /* ↓ 스냅샷 파일에는 저장하지 않고, Actions 요약 리포트에만 쓰는 정보 */
    report: {
      included,
      excluded,
      columns: Object.values(schema).map((c) => `${c?.name ?? "?"}(${c?.type ?? "?"})`),
      // 같은 표를 여러 뷰(표·갤러리 등)로 보여주는 경우가 있으므로 데이터베이스(collection) 기준으로 셉니다.
      // (허브 Q&A 표는 따로 읽으므로 이 수에서 뺍니다)
      viewCount: new Set(views.filter((v) => !belongsToFaq(v)).map((v) => undashed(v.collectionId))).size,
      rowCount: included.length + excluded.length,
      viewBlockId: view.blockId ?? null,
      qna: qna.report,
    },
  };
}

/* --------------------------- Actions 요약 리포트 --------------------------- */

const cell = (value, max = 80) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/\|/g, "\\|")
    .trim()
    .slice(0, max);

/**
 * "글이 어느 섹션으로 들어갔는지" + "손볼 곳"을 한 장으로 정리합니다.
 * GitHub Actions 실행 화면의 **Summary** 탭에 그대로 표시됩니다.
 * (분류가 이상하다고 느낄 때 로그를 뒤지지 않고 바로 확인할 수 있게 하는 것이 목적)
 */
export function renderSyncSummary({ report, generatedAt, writeReason = null, previousGeneratedAt = null, now = Date.now() } = {}) {
  const included = report?.included ?? [];
  const excluded = report?.excluded ?? [];
  const columns = report?.columns ?? [];
  const viewCount = report?.viewCount ?? 0;
  const rowCount = report?.rowCount ?? included.length + excluded.length;

  const qna = report?.qna ?? null;
  const qnaIncluded = qna?.included ?? [];
  const qnaExcluded = qna?.excluded ?? [];
  const qnaMissing = qna?.missingAnswer ?? [];
  const qnaUnsectioned = qna?.unsectioned ?? [];

  const counts = Object.fromEntries(SECTION_ORDER.map((type) => [type, 0]));
  for (const item of included) counts[item.type] = (counts[item.type] ?? 0) + 1;

  const lines = [];
  lines.push("## 📥 Notion 동기화 결과");
  lines.push("");
  lines.push(
    `표에서 읽은 행 **${rowCount}개** · 사이트에 포함 **${included.length}개** · 미공개(제외) **${excluded.length}개**` +
      (qna && !qna.skipped ? ` · 허브 Q&A 포함 **${qnaIncluded.length}개**` : "") +
      (writeReason ? ` · 스냅샷 파일: ${writeReason}` : "")
  );
  lines.push("");
  lines.push("### 섹션별 글 수");
  lines.push("");
  lines.push("| 섹션 | 글 수 |");
  lines.push("| --- | --- |");
  for (const type of SECTION_ORDER) lines.push(`| ${SECTION_LABELS[type]} | ${counts[type] ?? 0} |`);
  lines.push("");

  if (included.length) {
    lines.push("### 포함된 글");
    lines.push("");
    lines.push("| 제목 | 노션 Type | → 사이트 섹션 | 분류 근거 | Category | 썸네일 | 작성자 |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- |");
    for (const item of included) {
      lines.push(
        `| ${cell(item.title)} | ${cell(item.rawType || "(비어 있음)", 20)} | ${SECTION_LABELS[item.type] ?? item.type} | ${cell(item.reason, 40)} | ${cell(item.category, 20)} | ${
          item.cover ? COVER_SOURCE_LABELS[item.cover] ?? item.cover : "(없음)"
        } | ${item.author ? cell(item.author, 20) : item.author === "" ? "(없음)" : "—"} |`
      );
    }
    lines.push("");
  }

  if (excluded.length) {
    lines.push("### 제외된 글 (Published 미체크)");
    lines.push("");
    lines.push("| 제목 | 노션 Type |");
    lines.push("| --- | --- |");
    for (const item of excluded) lines.push(`| ${cell(item.title)} | ${cell(item.rawType || "(비어 있음)", 20)} |`);
    lines.push("");
  }

  /* ------------------------------ 허브 Q&A ------------------------------ */
  if (qna) {
    lines.push("### 허브 Q&A (XCONDA 허브 Q&A)");
    lines.push("");
    if (qna.skipped) {
      lines.push(`표를 읽지 못했습니다 — ${qna.skipped}`);
    } else {
      lines.push(
        `표에서 읽은 문항 **${qna.rowCount}개** · 사이트에 포함 **${qnaIncluded.length}개** · 제외 **${qnaExcluded.length}개**` +
          ` · 열: ${qna.columns.join(", ")}`
      );
    }
    lines.push("");
    if (qnaIncluded.length) {
      lines.push("<details>");
      lines.push(`<summary>포함된 문항 ${qnaIncluded.length}개 보기 (질문 · 카테고리 · 우선순위 · 상태 · 답변 길이)</summary>`);
      lines.push("");
      lines.push("| 질문 | 카테고리 | 우선순위 | 상태 | 답변 |");
      lines.push("| --- | --- | --- | --- | --- |");
      for (const item of qnaIncluded) {
        lines.push(
          `| ${cell(item.title)} | ${cell(item.category, 16)} | ${item.priority ?? "—"} | ${cell(item.status, 14)} | ${
            item.answerLength ? `${item.answerLength}자` : "**(없음)**"
          } |`
        );
      }
      lines.push("");
      lines.push("</details>");
      lines.push("");
    }
    if (qnaExcluded.length) {
      lines.push("<details>");
      lines.push(`<summary>제외된 문항 ${qnaExcluded.length}개 보기 (아직 게시하지 않는 문항)</summary>`);
      lines.push("");
      lines.push("| 질문 | 카테고리 | 상태 | 판단 |");
      lines.push("| --- | --- | --- | --- |");
      for (const item of qnaExcluded) {
        lines.push(`| ${cell(item.title)} | ${cell(item.category, 16)} | ${cell(item.status, 14)} | ${cell(item.reason, 40)} |`);
      }
      lines.push("");
      lines.push("</details>");
      lines.push("");
    }
  }

  /* ------------------------------ 확인 필요 ------------------------------ */
  const notes = [];
  if (viewCount > 1) {
    notes.push(
      `**메인 페이지에 표(데이터베이스)가 ${viewCount}개** 있습니다. 지금은 \`XCONDA_NEWs\` 표와 허브 Q&A 표만 읽습니다 — 다른 표에 글을 추가했다면 사이트에 나타나지 않습니다. (저장소 Settings → Variables 의 \`NOTION_DATABASE_ID\` · \`NOTION_FAQ_DATABASE_ID\` 로 대상 표를 바꿀 수 있습니다)`
    );
  }
  const unknown = included.filter((item) => item.source === "unknown");
  if (unknown.length) {
    const values = [...new Set(unknown.map((item) => `\`${item.rawType}\``))].join(", ");
    notes.push(
      `**처음 보는 Type 값**: ${values} → 내용으로 추정했습니다. 정확히 분류하려면 노션에서 \`Type\` 을 ${TYPE_CHOICES} 중 하나로 바꾸세요.`
    );
  }
  const blank = included.filter((item) => item.source === "default");
  if (blank.length) {
    notes.push(
      `**Type 칸이 비어 있는 글 ${blank.length}개** — 내용으로 추정했습니다(${blank
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}). 노션에서 \`Type\` 을 지정하는 것이 가장 확실합니다.`
    );
  }
  const linkedNotices = included.filter((item) => item.type === "notice" && item.channel);
  if (linkedNotices.length) {
    notes.push(
      `**SNS 링크가 있는 공지 ${linkedNotices.length}개** — ${linkedNotices
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}. 지금은 **공지사항**에 표시됩니다. 뉴스 섹션에 넣으려면 노션에서 \`Type\` 을 \`뉴스\` 로 바꾸세요. (Type 을 적어 두면 자동 이동하지 않습니다)`
    );
  }
  // `cover` · `author` 는 동기화가 직접 확인한 값만 판단합니다.
  // ("" = 확인했는데 없음 → 안내 · undefined = 리포트에 그 정보가 없음 → 판단 보류)
  const noCover = included.filter((item) => item.cover === "");
  if (noCover.length) {
    notes.push(
      `**썸네일이 없는 글 ${noCover.length}개** — ${noCover
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}. 카드에 이미지 대신 자리 표시자가 나옵니다. \`Cover\`(커버) 속성에 이미지를 넣거나, 노션 페이지 커버를 지정하거나, 본문에 이미지를 하나 이상 넣으면 자동으로 첫 이미지가 썸네일이 됩니다.`
    );
  }
  const noAuthor = included.filter((item) => item.type === "blog" && item.author === "");
  if (noAuthor.length) {
    notes.push(
      `**작성자가 없는 블로그 글 ${noAuthor.length}개** — ${noAuthor
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}. 표에 \`Author\`(작성자) 속성을 만들고 이름을 넣으면 카드와 상세 화면에 표시됩니다.`
    );
  }
  if (qna?.skipped) {
    notes.push(
      `**허브 Q&A 표를 읽지 못했습니다** — ${qna.skipped}. 사이트 Q&A 에는 기존 문항만 표시됩니다. (저장소 Settings → Variables 의 \`NOTION_FAQ_PAGE_ID\` · \`NOTION_FAQ_DATABASE_ID\`, 그리고 그 페이지가 **웹에 게시**되어 있는지 확인하세요)`
    );
  }
  if (qnaExcluded.length) {
    notes.push(
      `**허브 Q&A 제외 ${qnaExcluded.length}개** — ${qnaExcluded
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}${qnaExcluded.length > 5 ? " …" : ""}. \`상태\` 가 ‘확인 필요’ 계열이거나 \`허브 게시\` 가 \`보류\` 인 문항입니다. 노션에서 확인이 끝난 문항의 \`상태\` 를 \`초안 완료\` 로 바꾸거나 \`허브 게시\` 를 \`게시\` 로 바꾸면 다음 동기화부터 사이트에 나타납니다.`
    );
  }
  if (qnaMissing.length) {
    notes.push(
      `**허브 Q&A 답변 글이 비어 있는 문항 ${qnaMissing.length}개** — ${qnaMissing
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}${qnaMissing.length > 5 ? " …" : ""}. 노션 페이지에 \`답변\` 제목(섹션)을 만들고 답변을 적어 주세요. 지금은 질문만 표시됩니다.`
    );
  }
  if (qnaUnsectioned.length) {
    notes.push(
      `**허브 Q&A 섹션 구분이 없는 문항 ${qnaUnsectioned.length}개** — ${qnaUnsectioned
        .slice(0, 5)
        .map((item) => `“${cell(item.title, 30)}”`)
        .join(", ")}${qnaUnsectioned.length > 5 ? " …" : ""}. \`답변\` / \`게시용 출처\` / \`내부 근거\` 제목이 없어 **본문 전체가 공개**됩니다. 내부 메모가 있다면 \`내부 근거\` 제목 아래로 옮겨 주세요.`
    );
  }
  if (!included.length && rowCount) {
    notes.push(`**게시된 글이 0개**입니다. 노션에서 \`Published\`(또는 \`공개\`) 체크박스를 확인하세요.`);
  }
  if (excluded.length) {
    notes.push(`제외된 ${excluded.length}개 글은 \`Published\` 를 체크하면 다음 동기화부터 사이트에 나타납니다.`);
  }
  const previousAt = Date.parse(previousGeneratedAt ?? "");
  const ageMin = Number.isFinite(previousAt) ? Math.round((now - previousAt) / 60_000) : NaN;
  if (Number.isFinite(ageMin) && ageMin >= 60) {
    notes.push(
      `직전 스냅샷이 **${(ageMin / 60).toFixed(1)}시간 전**입니다. GitHub 기본 스케줄은 수 시간까지 밀립니다 — NOTION_SETUP.md 의 「⏱ 반영 속도 보장하기」(외부 스케줄러, 무료)를 설정하면 약 10분 주기로 반영됩니다.`
    );
  }
  for (const note of qna?.notes ?? []) notes.push(`**허브 Q&A** — ${note}`);
  if (!notes.length) notes.push("특별히 확인할 항목이 없습니다. ✅");

  lines.push("### ⚠️ 확인 필요");
  lines.push("");
  for (const note of notes) lines.push(`- ${note}`);
  lines.push("");
  lines.push(
    `_스냅샷 생성: ${generatedAt ?? new Date(now).toISOString()} · 사이트: https://hub.xconda.ai/ · 분류 규칙: src/content/classify.js_`
  );
  return lines.join("\n");
}

/** GitHub Actions 요약(Summary) 탭에 리포트를 씁니다. (로컬 실행에서는 조용히 넘어갑니다) */
export async function appendSyncSummary(markdown) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file || !markdown) return false;
  const { appendFile } = await import("node:fs/promises");
  await appendFile(file, markdown.endsWith("\n") ? markdown : `${markdown}\n`, "utf8");
  return true;
}

/* ------------------------ 변경 감지 (빈 커밋 방지) ------------------------ */

/**
 * 내용이 그대로여도 `generatedAt` 은 매번 달라지므로, 그대로 두면 동기화가 돌 때마다
 * 커밋 + GitHub Pages 빌드가 발생합니다. (실측: 스냅샷 커밋의 83% 가 generatedAt 만 바뀐 빈 커밋)
 * GitHub Pages(브랜치 배포)는 시간당 10회 빌드가 soft limit 이라, 외부 스케줄러로 동기화를
 * 자주 호출하려면 "내용이 바뀔 때만" 파일을 갱신해야 합니다.
 *
 * 단, 사이트의 "n분 전" 표시가 generatedAt 에 의존하므로 예전에는 내용이 같아도
 * HEARTBEAT_MS(1시간)마다 한 번씩 파일을 다시 썼습니다(하트비트).
 *
 * ⚠️ 2026-11-10 부터 **하트비트를 기본으로 끕니다**(워크플로가 `--heartbeat-min 0` 을 넘깁니다).
 *    1시간마다 1.5MB 스냅샷을 다시 커밋해 하루 24회 사이트를 재배포했고, 그게 "매번 사이트 전체가
 *    갱신되는" 주 원인이었습니다. 이제 **콘텐츠가 실제로 바뀔 때만** 커밋합니다.
 *    동기화가 살아 있는지는 사이트 상단 배지가 GitHub Actions 실행 상태로 직접 확인합니다
 *    (`src/syncHealth.ts`). 수동으로 하트비트가 필요하면 `--heartbeat-min 60`.
 */
export const HEARTBEAT_MS = 60 * 60 * 1000;

/** 키 순서와 무관하게 같은 값이면 같은 문자열이 되는 직렬화 (비교 전용) */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v ?? null)).join(",")}]`;
  if (isRecord(value)) {
    const body = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`);
    return `{${body.join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** `generatedAt` · 동기화가 나중에 덧붙인 `__linkImage` 를 제외한 "내용" 지문 */
const stripLocalAssets = (value) => {
  if (Array.isArray(value)) return value.map(stripLocalAssets);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "__localAsset").map(([key, item]) => [key, stripLocalAssets(item)]));
};
export const snapshotContentKey = (snapshot) =>
  stableStringify({
    source: snapshot?.source ?? null,
    rows: (snapshot?.rows ?? []).map((row) => {
      if (!isRecord(row)) return row;
      const { __linkImage: _skip, __coverLocal: _cover, ...rest } = row;
      return rest;
    }),
    pages: stripLocalAssets(snapshot?.pages ?? {}),
  });

/**
 * 새 스냅샷을 파일에 쓸지 결정합니다. 애매하면 항상 "쓴다" 쪽으로 판단합니다.
 *  - 이전 스냅샷이 없거나 형식이 다르면 쓴다
 *  - 내용(source · rows · pages)이 달라졌으면 쓴다
 *  - 내용이 같아도 이전 generatedAt 이 heartbeatMs 이상 지났거나 읽을 수 없으면 쓴다(하트비트)
 */
export function shouldWriteSnapshot(previous, next, { now = Date.now(), heartbeatMs = HEARTBEAT_MS } = {}) {
  if (!isRecord(previous) || !Array.isArray(previous.rows)) return { write: true, reason: "이전 스냅샷 없음" };
  if (snapshotContentKey(previous) !== snapshotContentKey(next)) return { write: true, reason: "내용 변경" };
  // generatedAt 이 깨졌으면 표시·판정이 어긋나므로 한 번 바로잡습니다(내용은 그대로).
  const previousAt = Date.parse(previous.generatedAt ?? "");
  if (!Number.isFinite(previousAt) || previousAt > now) return { write: true, reason: "하트비트 갱신" };
  // heartbeatMs <= 0 → 하트비트 없음: 내용이 같으면 파일을 건드리지 않습니다(커밋·재배포 0회).
  if (heartbeatMs > 0 && now - previousAt >= heartbeatMs) return { write: true, reason: "하트비트 갱신" };
  return { write: false, reason: "변경 없음" };
}

/* ------------------- 대량 삭제(사고) 방지 가드 -------------------
 *
 * 2026-10-29 실제 사고: 노션 쪽에서 기존 글(공지 6 · 뉴스 8 · 블로그 11 · 가이드 1)이
 * 한 번에 사라진 상태로 동기화가 실행되어, 스냅샷이 99행 → 73행(Q&A만)으로 덮어써지고
 * 글별 페이지(post/ · notice/ · guide/)까지 삭제됐습니다. 게다가 스냅샷과 번역 파일이
 * 어긋나 단위 테스트가 실패하면서 이후 동기화가 전부 막혀(=자동 복구 불가) 15시간 동안
 * 사이트에는 Q&A 만 남았습니다.
 *
 * 그래서 "직전 스냅샷보다 글이 크게 줄어드는" 변경은 사고로 보고 **파일을 덮어쓰지 않습니다.**
 * 의도된 대량 삭제라면 --allow-shrink (또는 ALLOW_SNAPSHOT_SHRINK=1) 로 한 번만 통과시킵니다.
 */

/** 이보다 적은 글을 가진 사이트에서는 가드하지 않습니다(첫 구축·소규모 사이트 보호). */
export const MASS_REMOVAL_MIN_ROWS = 5;

/** 직전 스냅샷 대비 이 비율을 넘게 줄면 사고로 봅니다. */
export const MASS_REMOVAL_MAX_DROP = 0.3;

const countRowsByType = (rows) => {
  const out = {};
  for (const row of Array.isArray(rows) ? rows : []) {
    const type = row?.__type ?? "unknown";
    out[type] = (out[type] ?? 0) + 1;
  }
  return out;
};

/**
 * 새 스냅샷이 "대량 삭제"인지 판단합니다. (네트워크 없음)
 *
 *  - 직전 글이 MASS_REMOVAL_MIN_ROWS 미만이면 비교를 생략합니다(첫 구축 · 소규모 사이트).
 *  - 전체 글 수가 MASS_REMOVAL_MAX_DROP(30%) 넘게 줄면 막습니다.
 *  - 이전에 글이 있던 섹션(공지 · 뉴스 · 가이드 · 블로그 · Q&A)이 통째로 0이 되면 막습니다.
 *
 * @returns {{ block: boolean, reason: string, previousTotal: number, nextTotal: number, dropRatio: number, lostTypes: Array<{type:string,count:number}> }}
 */
export function checkMassRemoval(previous, next, { maxDropRatio = MASS_REMOVAL_MAX_DROP, minRows = MASS_REMOVAL_MIN_ROWS } = {}) {
  const previousRows = Array.isArray(previous?.rows) ? previous.rows : null;
  const nextRows = Array.isArray(next?.rows) ? next.rows : null;
  const result = { block: false, reason: "", previousTotal: 0, nextTotal: 0, dropRatio: 0, lostTypes: [] };
  if (!previousRows || !nextRows) {
    result.reason = "이전 스냅샷이 없어 비교를 생략합니다";
    return result;
  }

  const before = countRowsByType(previousRows);
  const after = countRowsByType(nextRows);
  result.previousTotal = previousRows.length;
  result.nextTotal = nextRows.length;
  result.dropRatio = previousRows.length > 0 ? 1 - nextRows.length / previousRows.length : 0;
  result.lostTypes = Object.keys(before)
    .filter((type) => before[type] > 0 && !after[type])
    .map((type) => ({ type, count: before[type] }));

  if (previousRows.length < minRows) {
    result.reason = `직전 글이 ${previousRows.length}개뿐이라 비교를 생략합니다`;
    return result;
  }

  const reasons = [];
  if (result.dropRatio > maxDropRatio) {
    reasons.push(
      `전체 글이 ${previousRows.length}개 → ${nextRows.length}개 (${Math.round(result.dropRatio * 100)}% 감소)`
    );
  }
  if (result.lostTypes.length) {
    const label = (type) => SECTION_LABELS?.[type] ?? type;
    reasons.push(
      `섹션이 통째로 비었습니다: ${result.lostTypes.map(({ type, count }) => `${label(type)} ${count}개 → 0개`).join(", ")}`
    );
  }
  if (reasons.length) {
    result.block = true;
    result.reason = reasons.join(" · ");
  }
  return result;
}

/** 대량 삭제 가드에 걸렸을 때 Actions 요약 탭에 남길 안내 */
export function renderMassRemovalSummary({ reason, out = "notion-content.json", previousGeneratedAt = null } = {}) {
  return [
    "## 🛑 동기화 중단 — 노션 글이 대량으로 사라졌습니다",
    "",
    `- 감지 내용: ${reason}`,
    `- 이전 스냅샷 생성 시각: ${previousGeneratedAt ?? "알 수 없음"}`,
    `- 조치: \`${out}\` 을(를) **덮어쓰지 않았습니다.** 사이트는 직전 정상 상태를 그대로 유지합니다.`,
    "",
    "### 확인 순서",
    "1. 노션 **XCONDA_NEWs** 페이지에서 공지 · 뉴스 · 가이드 · 블로그 표의 행이 남아 있는지 봅니다.",
    "2. 표 보기의 필터/정렬이 글을 숨기고 있지 않은지, 행이 **휴지통**에 들어가지 않았는지 확인합니다.",
    "3. `Published`(또는 `공개`) 체크가 풀리지 않았는지 확인합니다.",
    "4. 페이지 공유 → **웹에 게시(Publish)** 가 켜져 있는지 확인합니다.",
    "",
    "### 정말로 지운 것이 맞다면 (의도된 대량 삭제)",
    "`Actions → “Notion 동기화” → Run workflow` 에서 **allow_shrink** 를 체크해 한 번 실행하세요.",
    "로컬에서는 `node scripts/notion-snapshot.mjs --allow-shrink` 입니다.",
    "",
    "### 실수로 지웠다면 (복구)",
    "정상이던 스냅샷은 git 기록에 남아 있습니다. 아래처럼 되돌린 뒤 다시 동기화하세요.",
    "",
    "```bash",
    "# 1) 정상이던 스냅샷 찾기 (내용이 급감한 커밋의 직전)",
    "git log --oneline -- notion-content.json | head",
    "# 2) 그 커밋의 스냅샷 · 글 페이지를 되살리기",
    "git checkout <정상이던_커밋> -- notion-content.json post notice guide",
    "node scripts/build-seo.mjs --snapshot notion-content.json && git commit -am \"fix: 노션 글 복구\"",
    "```",
    "",
  ].join("\n");
}

/* ------------------------------ CLI ------------------------------ */

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf("--out");
  const out = outIndex >= 0 ? args[outIndex + 1] : "notion-content.json";
  const print = args.includes("--print");
  const force = args.includes("--force"); // 변경 여부와 관계없이 항상 다시 쓴다
  // 의도된 대량 삭제를 한 번 통과시키는 스위치 (사고 방지 가드 해제)
  const allowShrink = args.includes("--allow-shrink") || process.env.ALLOW_SNAPSHOT_SHRINK === "1";
  const heartbeatIndex = args.indexOf("--heartbeat-min");
  const heartbeatMin = heartbeatIndex >= 0 ? Number(args[heartbeatIndex + 1]) : NaN;
  const heartbeatMs = Number.isFinite(heartbeatMin) && heartbeatMin >= 0 ? heartbeatMin * 60_000 : HEARTBEAT_MS;

  // 이전 스냅샷을 **먼저** 읽습니다 — 본문 재사용 캐시(reusableBody)의 기준이 됩니다.
  (async () => {
    const { readFile, writeFile } = await import("node:fs/promises");
    let previous = null;
    try {
      previous = JSON.parse(await readFile(out, "utf8"));
    } catch {
      /* 첫 생성이거나 읽을 수 없음 → 새로 씁니다 */
    }

    const snapshot = applyFactFixes(await buildSnapshot({ previous }));
    // 스냅샷 파일에는 generatedAt · source · rows · pages 만 저장합니다.
    // (report 는 Actions 요약 전용 — 파일 크기와 커밋 노이즈를 늘리지 않습니다)
    const payload = { generatedAt: snapshot.generatedAt, source: snapshot.source, rows: snapshot.rows, pages: snapshot.pages };
    const json = `${JSON.stringify(payload, null, 0)}\n`;
    if (print) console.log(JSON.stringify(payload.rows, null, 2));

    const decision = force ? { write: true, reason: "--force" } : shouldWriteSnapshot(previous, payload, { heartbeatMs });

    // 대량 삭제 가드 — 사고로 글이 통째로 사라진 스냅샷은 게시하지 않습니다.
    const guard = allowShrink
      ? { block: false, reason: "" }
      : checkMassRemoval(previous, payload);
    if (guard.block) {
      const message = `✖ 대량 삭제 감지 — ${out} 을(를) 덮어쓰지 않았습니다. ${guard.reason}`;
      console.error(message);
      console.error("  의도된 삭제라면 --allow-shrink (또는 ALLOW_SNAPSHOT_SHRINK=1) 로 다시 실행하세요.");
      await appendSyncSummary(
        renderMassRemovalSummary({
          reason: guard.reason,
          out,
          previousGeneratedAt: previous?.generatedAt ?? null,
        })
      );
      process.exit(1);
    }

    let writeReason;
    if (decision.write) {
      await writeFile(out, json, "utf8");
      writeReason = `갱신 (${decision.reason})`;
      console.log(
        `✔ ${out} 갱신 (${decision.reason}) — 글 ${payload.rows.length}개 (Q&A ${payload.rows.filter((r) => r.__source === "hub-qna").length}개 포함) / 본문 ${Object.keys(payload.pages).length}개 (${(json.length / 1024).toFixed(1)} KB)`
      );
    } else {
      writeReason = `유지 (${decision.reason})`;
      console.log(
        `＝ ${out} 유지 (${decision.reason}) — 글 ${payload.rows.length}개, 내용 동일 · 마지막 갱신 ${previous.generatedAt} (하트비트 ${Math.round(heartbeatMs / 60_000)}분) → 빈 커밋 방지`
      );
    }

    // 어느 글이 어느 섹션으로 들어갔는지 + 노션에서 손볼 곳을 요약으로 남깁니다.
    const summary = renderSyncSummary({
      report: snapshot.report,
      generatedAt: payload.generatedAt,
      writeReason,
      previousGeneratedAt: previous?.generatedAt ?? null,
    });
    if (!(await appendSyncSummary(summary))) console.log(`\n${summary}`);
    })()
    .catch(async (error) => {
      console.error(`✖ Notion 스냅샷 생성 실패: ${error?.message ?? error}`);
      const help = [
        "## ✖ Notion 동기화 실패",
        "",
        "```",
        String(error?.message ?? error),
        "```",
        "",
        "**확인 순서**",
        "0. `HTTP 429` · `Error 1015 (rate limited)` 라면 노션 쪽 레이트리밋입니다 — 15분쯤 뒤 다시 실행하면 됩니다.",
        "   (5분 주기로 100건이 넘는 본문을 요청하던 것이 원인이라, 지금은 바뀐 글만 다시 읽습니다.)",
        "1. 노션 페이지 공유 → **웹에 게시(Publish)** 상태인지",
        "2. 페이지 안에 표(데이터베이스)가 있고, `Published` 체크된 행이 있는지",
        "3. 저장소 Settings → Variables 의 `NOTION_PAGE_ID` / `NOTION_DATABASE_ID` 가 맞는지",
        "4. 허브 Q&A 표(`NOTION_FAQ_PAGE_ID` / `NOTION_FAQ_DATABASE_ID` / `NOTION_FAQ_DATA_SOURCE_ID`)도 같은 조건인지 — 뷰 ID와 데이터 소스 ID는 서로 다릅니다",
        "5. 그래도 실패하면 NOTION_SETUP.md 의 「동기화가 안 될 때 확인 순서」",
      ].join("\n");
      if (!(await appendSyncSummary(help))) console.error(help);
      process.exit(1);
    });
}
