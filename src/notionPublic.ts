import { hubBaseFromPathname, modifiedDateOf } from "./content/seo";
import { hubAssetUrl } from "./seo";
/* =============================================================================
 * 공개(웹에 게시된) Notion 페이지 어댑터 — 토큰 · 서버 배포 불필요
 * -----------------------------------------------------------------------------
 * ▸ 읽기 순서 (앞에서 먼저 성공하는 쪽 사용)
 *   1) 정적 스냅샷 `notion-content.json` (같은 출처 · CORS 무관 · workflows/notion-sync.yml 이 갱신.
 *      갱신 주기는 트리거에 달림: GitHub cron 만 쓰면 수 시간, 외부 스케줄러를 붙이면 ~10분)
 *   2) 무료 공개 프록시 notion-api.splitbee.io (실시간이지만 장애가 잦음 — 보조 수단)
 *   ▸ 단, 사용자가 "지금 동기화" 버튼을 직접 누른 경우(manual)에는 2번을 먼저 시도합니다.
 * ▸ 페이지 안에 데이터베이스(표)를 하나 만들면 그 행들이 콘텐츠가 됩니다.
 *   속성 스키마는 NOTION_SETUP.md 와 동일합니다. (Title/Type/Published/Date …)
 * ▸ 엔드포인트 형식: "public:<32자리 페이지 ID>"  → src/notion.ts 가 라우팅합니다.
 * ========================================================================== */

import type { Block, Entry, EntryTranslation, EntryType } from "./content/types";
import { channelName, classifyType, hasPublishedColumn, includeRow, isEntryType } from "./content/classify";
import { AUTHOR_EN_KEYS, AUTHOR_KEYS, COVER_KEYS, coverFromPageMap, personNames, signNotionImage } from "./content/fields";
import { HUB_QNA_SOURCE, includeHubQnaRow } from "./content/hubQna";
import { extractPageId, firstParagraphText, parseLegacyRecordMap } from "./content/body";
import { mentionIndex } from "./content/mentions";
import { seoEligibility, seoFieldsOf, summarize } from "./content/seo";
import {
  normalizeBrandBlocks,
  normalizeBrandEntry,
  normalizeBrandPageMap,
  normalizeBrandRow,
} from "./content/brand";

export { extractPageId };
import { parseChanges } from "./notion";
import {
  loadSnapshot,
  snapshotIsStale,
  snapshotMatches,
  snapshotPageMap,
  snapshotUnavailable,
  type NotionSnapshot,
} from "./notionSnapshot";

type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const API = "https://notion-api.splitbee.io/v1";

type LegacySchema = Record<string, { name?: unknown; type?: unknown }>;

/** A compact description suitable for a user-facing sync error. */
function describeError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return String(error);
}

function isRecord(value: unknown): value is R {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Splitbee's historical `/table` route is no longer reliable (it began
 * returning network/5xx failures in 2026). Its `/page` route is still
 * available and includes the same collection rows in each `collection_view`
 * block. The fallback below decodes that legacy record-map response.
 */
/** 공개 프록시가 응답하지 않을 때 무한정 기다리지 않도록 타임아웃을 겁니다. */
const LIVE_TIMEOUT_MS = 8000;

/**
 * 스냅샷 파일이 없는 배포본에서 쓰는 짧은 타임아웃.
 * /table + /page 두 번 시도하므로 총 대기 시간은 약 2배입니다. 실시간 조회가 성공할
 * 가능성은 남기되, 실패했을 때 화면이 오래 비어 있지 않도록 줄입니다(2026-11-17).
 */
const FAST_FALLBACK_TIMEOUT_MS = 2500;

function withTimeout(signal?: AbortSignal, ms = LIVE_TIMEOUT_MS): AbortSignal | undefined {
  try {
    const timeout = AbortSignal.timeout(ms);
    return signal ? AbortSignal.any([signal, timeout]) : timeout;
  } catch {
    return signal; // 구형 브라우저
  }
}

async function fetchJson(url: string, signal?: AbortSignal, ms = LIVE_TIMEOUT_MS): Promise<unknown> {
  const res = await fetch(url, { signal: withTimeout(signal, ms), headers: { Accept: "application/json" } });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = isRecord(data) && typeof data.error === "string" ? `: ${data.error}` : "";
    throw new Error(`HTTP ${res.status}${message}`);
  }
  return data;
}

/** `[text, decorations?][]` → unformatted text in Notion's legacy format. */
function legacyValueText(value: unknown): string {
  if (!Array.isArray(value)) return value == null ? "" : String(value);
  return value
    .map((part) => (Array.isArray(part) ? String(part[0] ?? "") : ""))
    .join("");
}

function legacyDate(value: unknown): string {
  if (!Array.isArray(value)) return "";
  for (const part of value) {
    if (!Array.isArray(part) || !Array.isArray(part[1])) continue;
    for (const decoration of part[1]) {
      if (!Array.isArray(decoration) || decoration[0] !== "d" || !isRecord(decoration[1])) continue;
      const start = decoration[1].start_date;
      if (typeof start === "string") return start;
    }
  }
  return "";
}

function legacyFiles(value: unknown, rowId: string): Array<{ name: string; url: string; rawUrl: string }> {
  if (!Array.isArray(value)) return [];
  const files: Array<{ name: string; url: string; rawUrl: string }> = [];
  for (const part of value) {
    if (!Array.isArray(part) || !Array.isArray(part[1])) continue;
    const link = part[1].find((decoration: unknown) => Array.isArray(decoration) && decoration[0] === "a");
    const raw = Array.isArray(link) && typeof link[1] === "string" ? link[1] : "";
    if (!raw) continue;
    const rawUrl = raw.startsWith("/") ? `https://www.notion.so${raw}` : raw;
    files.push({ name: String(part[0] ?? ""), url: signNotionImage(rawUrl, rowId), rawUrl });
  }
  return files;
}

/** Convert a raw collection cell returned by Splitbee's `/page` route. */
function decodeLegacyCell(value: unknown, type: unknown, rowId: string): unknown {
  const cellType = typeof type === "string" ? type : "text";
  switch (cellType) {
    case "person":
      return personNames(value); // "‣" 가 아니라 이름이 작성자로 들어가도록
    case "checkbox":
      return legacyValueText(value) === "Yes";
    case "date":
      return legacyDate(value);
    case "multi_select":
      return legacyValueText(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    case "number": {
      const n = Number(legacyValueText(value));
      return Number.isFinite(n) ? n : undefined;
    }
    case "file":
      return legacyFiles(value, rowId);
    default:
      return legacyValueText(value);
  }
}

/**
 * Returns null when the response does not contain an inline database.
 * An empty array is a valid, empty database.
 */
function rowsFromPageRecordMap(payload: unknown): R[] | null {
  if (!isRecord(payload)) return null;

  for (const block of Object.values(payload)) {
    if (!isRecord(block)) continue;
    const collection = isRecord(block.collection)
      ? block.collection
      : isRecord(block.value) && isRecord(block.value.collection)
        ? block.value.collection
        : null;
    if (!collection || !Array.isArray(collection.data)) continue;

    const schema: LegacySchema = isRecord(collection.schema) ? collection.schema as LegacySchema : {};
    return collection.data.filter(isRecord).map((rawRow) => {
      const row: R = { id: typeof rawRow.id === "string" ? rawRow.id : "" };
      const properties = isRecord(rawRow.properties) ? rawRow.properties : {};
      for (const [propertyId, column] of Object.entries(schema)) {
        const name = typeof column.name === "string" ? column.name : "";
        if (!name) continue;
        const value = propertyId in rawRow ? rawRow[propertyId] : properties[propertyId];
        if (value !== undefined) row[name] = decodeLegacyCell(value, column.type, row.id);
      }
      return row;
    });
  }
  return null;
}


/* ------------------------------ 행 → Entry ------------------------------ */

function pick(row: R, names: string[]): unknown {
  const keys = Object.keys(row);
  for (const n of names) {
    const hit = keys.find((k) => k.trim().toLowerCase() === n.toLowerCase());
    if (hit) return row[hit];
  }
  return undefined;
}

const asText = (v: unknown): string => (v == null ? "" : Array.isArray(v) ? v.map(String).join(", ") : String(v)).trim();
const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String).filter(Boolean) : v ? [String(v)] : []);
const asBool = (v: unknown): boolean => v === true || v === "Yes" || v === "true";
const asNum = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : undefined;
};
function asFileUrl(v: unknown): string {
  if (Array.isArray(v) && v[0]) {
    const f: R = v[0];
    return f.url ?? f.rawUrl ?? (typeof f === "string" ? f : "");
  }
  return typeof v === "string" ? v : "";
}

/**
 * 썸네일 우선순위 — `Cover` 속성 → 동기화가 기록한 `__cover` → 동기가 받아 둔 링크 og:image
 * (`__linkImage`, 루트 상대) → 본문 첫 이미지.
 * 규칙 자체는 `src/content/fields.js` 한 곳에서 관리합니다(동기화 스크립트와 동일).
 */
function coverOf(
  row: R,
  snapshot?: NotionSnapshot | null
): { cover?: string; coverFallback?: string } {
  const explicit = asFileUrl(pick(row, COVER_KEYS)) || asText(row.__cover);
  const signed = explicit ? signNotionImage(explicit, String(row.id ?? "")) : asText(row.__linkImage);
  const local = asText(row.__coverLocal);
  // 프록시는 /hub/assets/* 를 넘겨주지 않으므로 같은 저장소 커버는 원본 도메인 절대 주소로
  if (local) return { cover: hubAssetUrl(local), coverFallback: signed || undefined };
  if (signed) return { cover: signed, coverFallback: asText(row.__coverAlt) || (signed !== explicit ? explicit : undefined) };
  if (!snapshot) return {};
  const derived = coverFromPageMap(snapshotPageMap(snapshot, String(row.id ?? "")), String(row.id ?? ""));
  return { cover: derived?.url || undefined, coverFallback: derived?.fallback || undefined };
}

function mapRow(row: R, requirePublished: boolean, snapshot?: NotionSnapshot | null): Entry | null {
  const title = asText(pick(row, ["Title", "Name", "제목", "이름", "질문"]));
  if (!title) return null;
  // Published 열이 있는 표에서는 체크된 행만 (값이 빠진 행 = 미공개 → 제외)
  if (!includeRow(row, requirePublished)) return null;
  // 허브 Q&A 표(`XCONDA 허브 Q&A`)에서 온 문항은 `상태` · `허브 게시` 규칙을 한 번 더 적용합니다.
  // (동기화 스크립트와 같은 함수 — 스냅샷을 손으로 고쳐도 규칙 밖 문항이 나가지 않도록)
  if (row.__source === HUB_QNA_SOURCE && !includeHubQnaRow(row)) return null;

  const category = asText(pick(row, ["Category", "카테고리", "분류"]));
  const link = asText(pick(row, ["Link", "URL", "링크"]));
  const changesRaw = asText(pick(row, ["Changes", "변경사항", "변경 사항"]));
  // 섹션 판정은 `src/content/classify.js` 한 곳에서만 — Type 동의어·내용 추론까지 동일 규칙
  const decision = classifyType({
    type: pick(row, ["Type", "유형", "타입", "구분"]),
    category,
    link,
    changes: changesRaw,
    version: pick(row, ["Version", "버전"]),
    tool: pick(row, ["Tool", "툴", "도구"]),
  });
  // 동기화 서버(scripts/notion-snapshot.mjs)가 기록한 확정 섹션이 있으면 그것을 우선합니다.
  const type: EntryType = isEntryType(row.__type) ? row.__type : decision.type;
  const titleEn = asText(pick(row, ["Title EN", "English Title", "제목 EN", "영문 제목"]));
  const summaryEn = asText(pick(row, ["Summary EN", "English Summary", "요약 EN", "영문 요약", "Answer EN"]));
  const categoryEn = asText(pick(row, ["Category EN", "English Category", "카테고리 EN", "영문 카테고리"]));
  const changesEnRaw = asText(pick(row, ["Changes EN", "English Changes", "변경사항 EN", "영문 변경사항"]));
  const author = asText(pick(row, AUTHOR_KEYS));
  const authorEn = asText(pick(row, AUTHOR_EN_KEYS));
  const english: EntryTranslation = {
    ...(titleEn ? { title: titleEn } : {}),
    ...(summaryEn ? { summary: summaryEn } : {}),
    ...(categoryEn ? { category: categoryEn } : {}),
    ...(changesEnRaw ? { changes: parseChanges(changesEnRaw) } : {}),
    ...(authorEn ? { author: authorEn } : {}),
  };
  const hasEnglish = Object.keys(english).length > 0;
  const { cover, coverFallback } = coverOf(row, snapshot);
  // 글 주소(Slug)와 검색·공유 메타 — 주소 규칙은 src/content/seo.js (빌드 스크립트와 동일)
  const seo = seoFieldsOf(row);
  const summary = asText(pick(row, ["Summary", "요약", "설명", "답변", "Answer"]));
  const sourcePage = snapshot ? snapshotPageMap(snapshot, String(row.id ?? "")) : undefined;
  // 스냅샷 본문은 정규화된 사본으로 읽습니다(원본 스냅샷 파일은 그대로 유지).
  const normalizedPage = sourcePage ? normalizeBrandPageMap(sourcePage) : undefined;
  const firstParagraph = !seo.seoDescription && !summary && normalizedPage ? firstParagraphText(parseLegacyRecordMap(normalizedPage, String(row.id ?? ""))) : "";
  const eligibility = seoEligibility(row, type);

  return normalizeBrandEntry({
    id: row.id,
    type,
    title,
    summary,
    // 주소가 만들어지는 글만 slug 를 가집니다 (SEO 준비됨 · Slug 조건 — 아래 seoEligibility)
    slug: eligibility.eligible ? eligibility.slug : undefined,
    seoTitle: seo.seoTitle || undefined,
    seoDescription: seo.seoDescription || (firstParagraph ? summarize(firstParagraph) : undefined),
    ogImage: seo.ogImage || undefined,
    // Category 가 비어 있으면 공지는 '공지', 뉴스는 링크로 알아낸 채널 이름(X · YouTube …)을 씁니다.
    category: category || (type === "notice" ? "공지" : decision.channel ? channelName(decision.channel) ?? "" : ""),
    date: asText(pick(row, ["Date", "날짜", "게시일"])) || new Date().toISOString(),
    modified: modifiedDateOf(row) || undefined,
    tags: asList(pick(row, ["Tags", "태그"])),
    bannerTitle: asText(pick(row, ["배너 제목", "Banner Title"])) || undefined,
    bannerSubtitle: asText(pick(row, ["배너 부제", "Banner Subtitle"])) || undefined,
    cover,
    coverFallback,
    author: author || undefined,
    url: link || undefined,
    pinned: asBool(pick(row, ["Pinned", "고정", "상단고정"])),
    important: asBool(pick(row, ["Important", "중요"])),
    version: asText(pick(row, ["Version", "버전"])) || undefined,
    tool: asText(pick(row, ["Tool", "툴", "도구"])) || undefined,
    order: asNum(pick(row, ["Order", "순서"])),
    changes: changesRaw ? parseChanges(changesRaw) : undefined,
    remote: true,
    translations: hasEnglish ? { en: english } : undefined,
  });
}

/**
 * @param snapshot 같은 페이지의 정적 스냅샷 — 본문 블록에서 썸네일을 뽑을 때 씁니다.
 *                 실시간(프록시) 행이라도 스냅샷에 본문이 있으면 그대로 썸네일로 사용합니다.
 */
function rowsToEntries(data: R[], snapshot?: NotionSnapshot | null): Entry[] {
  // Published 열이 하나라도 있으면 체크된 행만, 아예 없으면 전부 노출
  const hasPublishedCol = hasPublishedColumn(data);
  return data
    .map((row) => mapRow(normalizeBrandRow(row), hasPublishedCol, snapshot))
    .filter((entry): entry is Entry => entry !== null);
}

/** 무료 공개 프록시(splitbee)에서 표 데이터를 읽습니다. `/table` → `/page` 순서로 시도 */
async function fetchLiveRows(pageId: string, signal?: AbortSignal, ms = LIVE_TIMEOUT_MS): Promise<R[]> {
  const failures: string[] = [];

  try {
    const table = await fetchJson(`${API}/table/${pageId}`, signal, ms);
    if (Array.isArray(table)) return table.filter(isRecord);
    failures.push("table: 응답에 데이터베이스 행이 없습니다");
  } catch (error) {
    // 사용자가 직접 취소한 경우에는 두 번째 요청을 보내지 않습니다.
    if (signal?.aborted) throw error;
    failures.push(`table: ${describeError(error)}`);
  }

  try {
    // `/table` 장애 시, 같은 서비스의 `/page` 응답(레거시 레코드맵)에서 표를 찾습니다.
    const page = await fetchJson(`${API}/page/${pageId}`, signal, ms);
    const rows = rowsFromPageRecordMap(page);
    if (rows) return rows;
    failures.push("page: 페이지 안에서 표(데이터베이스)를 찾지 못했습니다");
  } catch (error) {
    if (signal?.aborted) throw error;
    failures.push(`page: ${describeError(error)}`);
  }

  throw new Error(failures.join(" · "));
}

/** 이 사이트와 같은 폴더의 정적 스냅샷 중, 지금 보는 페이지의 것만 사용 */
async function matchingSnapshot(pageId: string, force = false): Promise<NotionSnapshot | null> {
  const snapshot = await loadSnapshot(force);
  return snapshot && snapshotMatches(snapshot, pageId) ? snapshot : null;
}

/**
 * 마지막 공개 읽기의 출처.
 *  - "live"     공개 프록시에서 방금 읽음 (실시간)
 *  - "snapshot" 정적 스냅샷(notion-content.json)에서 읽음 → 데이터 시각은 스냅샷 생성 시각
 *
 * "지금 동기화"를 눌러도 프록시가 죽어 있으면 스냅샷으로 폴백하는데, 이때 배지에
 * "방금 전"이라고 표시하면 몇 시간 전 데이터를 방금 동기화한 것처럼 보여 혼란을 줍니다.
 * notion.ts 가 이 값을 보고 배지 시각을 정직하게 결정합니다.
 */
export type PublicOrigin = "live" | "snapshot";
let lastOrigin: PublicOrigin | null = null;
export const getLastPublicOrigin = (): PublicOrigin | null => lastOrigin;

/**
 * 공개 페이지 읽기 전략 — 정적 스냅샷 우선 · 공개 프록시 보조
 * -----------------------------------------------------------------------------
 * 1) 같은 폴더의 `notion-content.json` 이 이 페이지의 것이고 신선하면 그대로 사용
 *    → 외부 프록시를 아예 부르지 않아 콘솔에 CORS 오류가 남지 않습니다.
 * 2) 스냅샷이 없거나 낡았으면 공개 프록시로 실시간 조회를 시도합니다.
 *    (프록시가 빈 표를 돌려주면 스냅샷 쪽을 우선합니다 — 기존 방어 로직 유지)
 * 3) 프록시마저 실패하면 낡은 스냅샷이라도 표시하고, 둘 다 없으면 안내 오류를 던집니다.
 */
export async function fetchPublicEntries(
  pageId: string,
  signal?: AbortSignal,
  force = false,
  manual = false
): Promise<Entry[]> {
  const snapshot = await matchingSnapshot(pageId, force);
  // 이 배포본에 스냅샷 파일이 없다고 판정됐으면 공개 프록시 폴백의 **타임아웃을 줄입니다**.
  // 기본값은 /table 8초 + /page 8초(=16초)라 그동안 화면이 비어 있습니다. 실시간 조회
  // 자체는 남겨 두되(스냅샷 없이도 도는 배포본이 있으므로) 기다리는 시간만 줄입니다.
  const liveTimeout = !force && !manual && snapshotUnavailable() ? FAST_FALLBACK_TIMEOUT_MS : LIVE_TIMEOUT_MS;

  // 신선한 스냅샷이 있으면 외부 호출 없이 즉시 응답 (가장 빠르고 조용한 경로)
  // 단, 사용자가 "지금 동기화"를 직접 눌렀다면 공개 프록시에서 실시간 데이터를
  // 먼저 시도합니다 — GitHub Actions 스케줄이 밀리는 동안에도 새 글을 바로 읽어옵니다.
  if (snapshot && !snapshotIsStale(snapshot) && !manual) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    lastOrigin = "snapshot";
    return rowsToEntries(snapshot.rows, snapshot);
  }

  let liveRows: R[];
  try {
    liveRows = await fetchLiveRows(pageId, signal, liveTimeout);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (snapshot) {
      lastOrigin = "snapshot";
      return rowsToEntries(snapshot.rows, snapshot); // 프록시 장애 중에는 낡은 스냅샷이라도 표시
    }
    throw new Error(
      `공개 Notion 동기화에 실패했습니다 (${describeError(error)}). ` +
        "잠시 후 자동으로 다시 시도합니다. 계속 실패하면 저장소의 “Notion 동기화” 워크플로 상태를 확인하거나, " +
        "NOTION_SETUP.md 의 Cloudflare Worker 프록시를 연결해 주세요."
    );
  }

  const liveEntries = rowsToEntries(liveRows, snapshot);
  // 프록시가 빈 표를 돌려준 경우(장애·권한 변경)에는 낡은 스냅샷이라도 씁니다.
  if (!liveEntries.length && snapshot?.rows.length) {
    lastOrigin = "snapshot";
    return rowsToEntries(snapshot.rows, snapshot);
  }
  lastOrigin = "live";
  return liveEntries;
}

/**
 * 상세 본문 읽기 — 정적 스냅샷 우선 · 공개 프록시 보조.
 * 스냅샷에 해당 글이 담겨 있으면 외부 호출 없이 즉시 표시합니다.
 */
export async function fetchPublicBlocks(pageId: string): Promise<Block[]> {
  const snapshot = await loadSnapshot();
  const embedded = snapshot ? snapshotPageMap(snapshot, pageId) : undefined;
  const mentions = mentionIndex(snapshot?.rows ?? [], `${window.location.origin}${hubBaseFromPathname(window.location.pathname)}`);
  if (embedded) return normalizeBrandBlocks(parseLegacyRecordMap(normalizeBrandPageMap(embedded), pageId, { mentions }));

  // 스냅샷에 없는 글(예: ?notion= 으로 연 다른 페이지)만 실시간으로 시도합니다.
  try {
    const res = await fetch(`${API}/page/${pageId}`, {
      signal: withTimeout(),
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const pageMap = normalizeBrandPageMap((await res.json()) as R);
      return normalizeBrandBlocks(parseLegacyRecordMap(pageMap, pageId, { mentions }));
    }
  } catch {
    /* 공개 프록시 장애 — 모달이 빈 본문으로 처리 */
  }
  return [];
}
