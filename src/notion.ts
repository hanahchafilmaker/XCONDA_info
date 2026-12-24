/* =============================================================================
 * Xconda허브  ⇄  Notion 연동 어댑터
 * -----------------------------------------------------------------------------
 * ▸ Notion 데이터베이스 1개로 공지 · 뉴스 · 가이드 · 블로그 · FAQ 를 모두 관리합니다.
 * ▸ 브라우저에서 api.notion.com 을 직접 호출하면 CORS 차단 + 토큰 노출 문제가
 *   있으므로, 프록시(Cloudflare Worker 등)를 경유합니다.
 *     └ 예제: /notion-worker/worker.js , 설정 가이드: /NOTION_SETUP.md
 *
 * 엔드포인트 지정 방법 (우선순위 순)
 *   1) URL 파라미터  ?notion=…   (테스트용, 로컬에 기억됨 · ?notion=off 로 해제 → 샘플 모드)
 *   2) .env          VITE_NOTION_ENDPOINT=…
 *   3) 기본값        DEFAULT_ENDPOINT (아래 상수)
 *
 * 공개 페이지("public:…") 모드는 src/notionPublic.ts 가 아래 순서로 읽습니다.
 *   1) 같은 폴더의 정적 스냅샷 notion-content.json  (CORS 무관 · 항상 성공)
 *      └ .github/workflows/notion-sync.yml 이 서버에서 Notion 을 읽어 생성
 *   2) 무료 공개 프록시 notion-api.splitbee.io  (보조 — 장애 시 스냅샷으로 회복)
 *
 * 엔드포인트 값으로 쓸 수 있는 것
 *   ▸ Cloudflare Worker 프록시 주소  https://xxx.workers.dev        (비공개 DB용)
 *   ▸ 웹에 게시(Publish)된 노션 페이지 — URL / 32자리 ID / public:ID  (토큰·배포 불필요)
 *     예) https://silicon-mascara-c7d.notion.site/XCONDA_NEWs-3e72ebc017ad8024a3f5ef8fb9f8c6dd
 *
 * 프록시 API (Worker 방식)
 *   GET {endpoint}               → Notion database query 응답 (results[])
 *   GET {endpoint}/blocks/{id}   → Notion block children 응답 (results[])
 * ========================================================================== */

import type { Block, Change, ChangeKind, Entry, EntryTranslation, EntryType, Rich, RichSeg } from "./content/types";
import { TYPE_ALIASES, channelName, classifyType } from "./content/classify";
import {
  normalizeBrandBlocks,
  normalizeBrandEntry,
  normalizeBrandText,
} from "./content/brand";
import { AUTHOR_EN_KEYS, AUTHOR_KEYS, COVER_KEYS } from "./content/fields";
import { SEO_READY_KEYS, SLUG_KEYS, seoEligibility, seoFieldsOf } from "./content/seo";
import { extractPageId, fetchPublicBlocks, fetchPublicEntries, getLastPublicOrigin } from "./notionPublic";
import { getLastSnapshotGeneratedAt, invalidateSnapshot } from "./notionSnapshot";
import { getLang } from "./i18n/dict";

type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const LS_ENDPOINT = "xconda:notion-endpoint";
const LS_CACHE = "xconda:notion-cache:v1";

/**
 * 기본 연동 대상: 웹에 게시된 XCONDA_NEWs 페이지.
 * 공개 API가 실패하면 notionPublic 어댑터가 동일 출처의 notion-content.json
 * 스냅샷으로 자동 전환하므로 브라우저 CORS/Worker 장애에 영향을 받지 않습니다.
 */
const DEFAULT_ENDPOINT = "public:3e72ebc017ad8024a3f5ef8fb9f8c6dd";

/** 이전 배포에서 저장된 장애 프록시는 새 공개 페이지 + 스냅샷 방식으로 승격합니다. */
const STALE_ENDPOINTS = [
  "https://xconda-info-news.wjwn93.workers.dev",
  "https://xconda-info-news.wjwn93.workers.dev/v1",
  "https://notion-api.splitbee.io/v1",
  "https://notion-api.splitbee.io",
];

/** Worker URL은 그대로, 노션 페이지 URL·ID는 "public:<id>" 로 정규화 */
function normalizeEndpoint(raw: string): string {
  const v = raw.trim().replace(/\/$/, "");
  if (/^https?:\/\//i.test(v) && !/notion\.(so|site)\//i.test(v)) return v; // Worker 프록시
  const id = extractPageId(v);
  return id ? `public:${id}` : v;
}

export const isPublicEndpoint = (endpoint: string) => endpoint.startsWith("public:");

export function resolveEndpoint(): string | undefined {
  try {
    const qs = new URLSearchParams(window.location.search).get("notion");
    if (qs === "off") {
      localStorage.removeItem(LS_ENDPOINT);
      return undefined; // 샘플 콘텐츠 모드
    }
    if (qs) {
      const norm = normalizeEndpoint(qs);
      localStorage.setItem(LS_ENDPOINT, norm);
      return norm;
    }
    const stored = localStorage.getItem(LS_ENDPOINT);
    if (stored) {
      const norm = normalizeEndpoint(stored);
      // 브라우저에 남아 있는 옛 Splitbee/공개 API 설정은 무시하고 기본값(Worker)으로 승격
      if (STALE_ENDPOINTS.includes(norm)) localStorage.removeItem(LS_ENDPOINT);
      else return norm;
    }
  } catch {
    /* SSR / private mode */
  }
  const env = import.meta.env.VITE_NOTION_ENDPOINT;
  if (env) return normalizeEndpoint(env);
  return DEFAULT_ENDPOINT;
}

/* ------------------------------ 속성 읽기 ------------------------------ */

function prop(props: R, names: string[]): R | undefined {
  const keys = Object.keys(props);
  for (const n of names) {
    const hit = keys.find((k) => k.trim().toLowerCase() === n.toLowerCase());
    if (hit) return props[hit];
  }
  return undefined;
}

const plain = (arr?: R[]): string => (Array.isArray(arr) ? arr.map((t) => t.plain_text ?? "").join("") : "");

function text(p?: R): string {
  if (!p) return "";
  switch (p.type) {
    case "title":
      return normalizeBrandText(plain(p.title).trim());
    case "rich_text":
      return normalizeBrandText(plain(p.rich_text).trim());
    case "select":
      return normalizeBrandText(p.select?.name ?? "");
    case "status":
      return normalizeBrandText(p.status?.name ?? "");
    case "number":
      return p.number != null ? String(p.number) : "";
    case "url":
      return p.url ?? "";
    case "people":
      // 노션 "사람(Person)" 속성 — 이름을 그대로 씁니다. (계정 연결이 없으면 빈 문자열)
      return normalizeBrandText((p.people ?? []).map((u: R) => u?.name ?? "").filter(Boolean).join(", "));
    case "formula":
      return normalizeBrandText(String(p.formula?.[p.formula?.type] ?? ""));
    default:
      return "";
  }
}
const multi = (p?: R): string[] => (p?.multi_select ?? []).map((t: R) => t.name).filter(Boolean);
const date = (p?: R): string => p?.date?.start ?? "";
const check = (p?: R): boolean => Boolean(p?.checkbox);
const num = (p?: R): number | undefined => (typeof p?.number === "number" ? p.number : undefined);
function fileUrl(p?: R): string {
  const f = p?.files?.[0];
  return f?.external?.url ?? f?.file?.url ?? "";
}

/**
 * `Type` 값 → 섹션 (하위 호환용 표).
 * 실제 판정 규칙·동의어 목록은 **`src/content/classify.js` 한 곳**에서만 관리합니다.
 * (사이트 · 동기화 스크립트가 같은 규칙을 쓰도록 이 표를 그대로 다시 내보냅니다.)
 */
export const TYPE_MAP: Record<string, EntryType> = TYPE_ALIASES;

export function parseChanges(raw: string): Change[] {
  return raw
    .split(/\n+/)
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^\[?(new|신규|추가|improved|개선|fixed|수정|버그)\]?\s*[:\-]?\s*(.*)$/i);
      if (!m) return { kind: "Improved" as ChangeKind, text: normalizeBrandText(line) };
      const k = m[1].toLowerCase();
      const kind: ChangeKind = /new|신규|추가/.test(k) ? "New" : /fix|수정|버그/.test(k) ? "Fixed" : "Improved";
      return { kind, text: normalizeBrandText(m[2]) };
    });
}

export function mapPage(page: R): Entry | null {
  const p: R = page.properties ?? {};
  const title = text(prop(p, ["Title", "Name", "제목", "이름", "질문"]));
  if (!title) return null;
  const published = prop(p, ["Published", "공개", "게시"]);
  if (published && published.type === "checkbox" && !published.checkbox) return null;

  const changesRaw = text(prop(p, ["Changes", "변경사항", "변경 사항"]));
  const category = text(prop(p, ["Category", "카테고리", "분류"]));
  const link = text(prop(p, ["Link", "URL", "링크"]));
  // 섹션 판정은 `src/content/classify.js` 한 곳에서만 (스냅샷·동기화 리포트와 동일 규칙)
  const decision = classifyType({
    type: text(prop(p, ["Type", "유형", "타입", "구분"])),
    category,
    link,
    changes: changesRaw,
    version: text(prop(p, ["Version", "버전"])),
    tool: text(prop(p, ["Tool", "툴", "도구"])),
  });
  const type = decision.type;
  const titleEn = text(prop(p, ["Title EN", "English Title", "제목 EN", "영문 제목"]));
  const summaryEn = text(prop(p, ["Summary EN", "English Summary", "요약 EN", "영문 요약", "Answer EN"]));
  const categoryEn = text(prop(p, ["Category EN", "English Category", "카테고리 EN", "영문 카테고리"]));
  const changesEnRaw = text(prop(p, ["Changes EN", "English Changes", "변경사항 EN", "영문 변경사항"]));
  const author = text(prop(p, AUTHOR_KEYS));
  const authorEn = text(prop(p, AUTHOR_EN_KEYS));
  const english: EntryTranslation = {
    ...(titleEn ? { title: titleEn } : {}),
    ...(summaryEn ? { summary: summaryEn } : {}),
    ...(categoryEn ? { category: categoryEn } : {}),
    ...(changesEnRaw ? { changes: parseChanges(changesEnRaw) } : {}),
    ...(authorEn ? { author: authorEn } : {}),
  };
  const hasEnglish = Object.keys(english).length > 0;
  // 글 주소 · SEO 값 — 스냅샷 경로(notionPublic.ts)와 같은 규칙(src/content/seo.js)을 씁니다.
  const readyProp = prop(p, SEO_READY_KEYS);
  const flat = {
    [SLUG_KEYS[0]]: text(prop(p, SLUG_KEYS)),
    [SEO_READY_KEYS[0]]:
      readyProp?.type === "checkbox" ? readyProp.checkbox : readyProp?.formula?.boolean ?? readyProp?.formula?.string ?? "",
    "SEO 제목": text(prop(p, ["SEO 제목"])),
    "SEO 설명": text(prop(p, ["SEO 설명"])),
    "OG 이미지": fileUrl(prop(p, ["OG 이미지"])),
  };
  const eligibility = seoEligibility(flat, type);
  const seo = seoFieldsOf(flat);
  return normalizeBrandEntry({
    id: page.id,
    type,
    title,
    summary: text(prop(p, ["Summary", "요약", "설명", "답변", "Answer"])),
    slug: eligibility.eligible ? eligibility.slug : undefined,
    seoTitle: seo.seoTitle || undefined,
    seoDescription: seo.seoDescription || undefined,
    ogImage: seo.ogImage || undefined,
    // Category 가 비어 있으면 공지는 '공지', 뉴스는 링크로 알아낸 채널 이름(X · YouTube …)을 씁니다.
    category: category || (type === "notice" ? "공지" : decision.channel ? channelName(decision.channel) ?? "" : ""),
    date: date(prop(p, ["Date", "날짜", "게시일"])) || page.created_time || new Date().toISOString(),
    tags: multi(prop(p, ["Tags", "태그"])),
    // 썸네일: Cover 속성 → 노션 페이지 커버. (본문 첫 이미지는 notionPublic 쪽 스냅샷 경로에서 채웁니다)
    cover: fileUrl(prop(p, COVER_KEYS)) || page.cover?.external?.url || page.cover?.file?.url || undefined,
    author: author || undefined,
    url: text(prop(p, ["Link", "URL", "링크"])) || undefined,
    pinned: check(prop(p, ["Pinned", "고정", "상단고정"])),
    important: check(prop(p, ["Important", "중요"])),
    version: text(prop(p, ["Version", "버전"])) || undefined,
    tool: text(prop(p, ["Tool", "툴", "도구"])) || undefined,
    order: num(prop(p, ["Order", "순서"])),
    changes: changesRaw ? parseChanges(changesRaw) : undefined,
    remote: true,
    translations: hasEnglish ? { en: english } : undefined,
  });
}

/* ------------------------------ 블록 변환 ------------------------------ */

function rich(arr?: R[]): Rich {
  if (!Array.isArray(arr)) return "";
  return arr.map<RichSeg>((t) => {
    const code = t.annotations?.code;
    return {
      text: code ? t.plain_text ?? "" : normalizeBrandText(t.plain_text ?? ""),
      bold: t.annotations?.bold,
      italic: t.annotations?.italic,
      code,
      strike: t.annotations?.strikethrough,
      href: t.href ?? undefined,
      color: t.annotations?.color ?? undefined,
    };
  });
}

export function mapBlocks(results: R[], depth = 0): Block[] {
  const out: Block[] = [];
  for (const b of results) {
    const d = b[b.type] ?? {};
    const last = out[out.length - 1];
    switch (b.type) {
      case "paragraph":
        if (plain(d.rich_text).trim()) out.push({ type: "p", text: rich(d.rich_text), color: d.color });
        break;
      case "heading_1":
      case "heading_2":
        out.push({ type: "h2", text: rich(d.rich_text), color: d.color });
        break;
      case "heading_3":
        out.push({ type: "h3", text: rich(d.rich_text), color: d.color });
        break;
      case "bulleted_list_item":
        if (last?.type === "ul") last.items.push(rich(d.rich_text));
        else out.push({ type: "ul", items: [rich(d.rich_text)] });
        break;
      case "numbered_list_item":
        if (last?.type === "ol") last.items.push(rich(d.rich_text));
        else out.push({ type: "ol", items: [rich(d.rich_text)] });
        break;
      case "to_do":
        if (last?.type === "todo") last.items.push({ text: rich(d.rich_text), checked: !!d.checked });
        else out.push({ type: "todo", items: [{ text: rich(d.rich_text), checked: !!d.checked }] });
        break;
      case "quote":
        out.push({ type: "quote", text: rich(d.rich_text) });
        break;
      case "callout":
        out.push({ type: "callout", text: rich(d.rich_text), icon: d.icon?.emoji, color: d.color, children: Array.isArray(b.children) ? mapBlocks(b.children, depth + 1) : undefined });
        break;
      case "code":
        out.push({ type: "code", text: plain(d.rich_text), language: d.language });
        break;
      case "divider":
        out.push({ type: "divider" });
        break;
      case "image":
        out.push({ type: "img", src: d.external?.url ?? d.file?.url ?? "", caption: plain(d.caption) || undefined });
        break;
      case "video":
        out.push({ type: "video", src: d.external?.url ?? d.file?.url ?? "", caption: plain(d.caption) || undefined });
        break;
      case "file":
      case "pdf": {
        const file = d.external ?? d.file ?? {};
        const url = file.url ?? "";
        if (url) out.push(b.type === "file" ? { type: "file", name: file.name ?? plain(d.caption) ?? "Download file", url, size: d.size } : { type: "pdf", src: url, caption: plain(d.caption) || file.name });
        break;
      }
      case "audio": {
        const url = d.external?.url ?? d.file?.url ?? "";
        if (url) out.push({ type: "audio", src: url, caption: plain(d.caption) || undefined });
        break;
      }
      case "table":
        out.push({ type: "table", rows: (b.children ?? []).map((row: R) => ({ cells: ((row.table_row?.cells ?? []) as R[][]).map((cell) => rich(cell)) })) });
        break;
      case "column_list":
        out.push({ type: "column_list", children: mapBlocks(b.children ?? [], depth + 1) });
        break;
      case "column":
        out.push({ type: "column", ratio: d.ratio, children: mapBlocks(b.children ?? [], depth + 1) });
        break;
      case "bookmark":
      case "embed":
      case "link_preview":
        if (d.url) out.push({ type: "link", href: d.url, caption: plain(d.caption) || undefined });
        break;
      case "toggle":
        out.push({ type: "toggle", text: rich(d.rich_text), children: b.children ? mapBlocks(b.children, depth + 1) : undefined });
        break;
      default:
        if (b.type) console.warn(`지원하지 않는 블록: ${b.type}`);
        break;
    }
  }
  return normalizeBrandBlocks(out);
}

/* ------------------------------ Fetch / Cache ------------------------------ */

export type ContentPayload = {
  entries: Entry[];
  source: "notion" | "sample";
  syncedAt: number;
  snapshotGeneratedAt?: string;
};

export function readCache(): ContentPayload | null {
  try {
    const raw = localStorage.getItem(LS_CACHE);
    if (!raw) return null;
    const payload = JSON.parse(raw) as ContentPayload;
    // 이전 버전이 저장한 캐시에도 옛 표기가 남아 있으므로 읽을 때 정규화합니다.
    if (Array.isArray(payload?.entries)) {
      payload.entries = payload.entries.map((entry) => normalizeBrandEntry(entry));
    }
    return payload;
  } catch {
    return null;
  }
}

function writeCache(p: ContentPayload) {
  try {
    localStorage.setItem(LS_CACHE, JSON.stringify(p));
  } catch {
    /* quota */
  }
}

export async function fetchEntries(
  endpoint: string,
  signal?: AbortSignal,
  force = false,
  manual = false
): Promise<Entry[]> {
  if (isPublicEndpoint(endpoint)) return fetchPublicEntries(endpoint.slice("public:".length), signal, force, manual);
  const res = await fetch(endpoint, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Notion proxy ${res.status}`);
  const data = await res.json();
  const results: R[] = Array.isArray(data) ? data : data.results ?? [];
  // 프록시가 이미 Entry[] 형태로 반환하는 경우도 지원
  if (results.length && "type" in results[0] && "title" in results[0] && typeof results[0].title === "string") {
    return results.map((entry) => normalizeBrandEntry(entry as Entry));
  }
  return results.map(mapPage).filter((e): e is Entry => e !== null);
}

export async function syncFromNotion(
  endpoint: string,
  signal?: AbortSignal,
  force = false,
  manual = false
): Promise<ContentPayload> {
  if (force) invalidateSnapshot();
  const entries = await fetchEntries(endpoint, signal, force, manual);
  const snapshotAt = getLastSnapshotGeneratedAt();
  const snapshotTime = snapshotAt ? Date.parse(snapshotAt) : NaN;
  // 데이터를 정적 스냅샷에서 읽었다면 수동 동기화라도 "스냅샷 생성 시각"을 표시합니다.
  // (공개 프록시가 죽어 있으면 "지금 동기화"도 스냅샷으로 폴백하는데, 이때 "방금 전"이라고
  //  표시하면 몇 시간 전 데이터를 방금 읽은 것처럼 보여 새 글이 안 보이는 이유를 오해하게 됩니다.)
  // 실시간(프록시/Worker)에서 읽은 경우에만 지금 시각을 씁니다.
  const fromSnapshot =
    isPublicEndpoint(endpoint) && getLastPublicOrigin() === "snapshot" && Number.isFinite(snapshotTime);
  const payload: ContentPayload = {
    entries,
    source: "notion",
    syncedAt: fromSnapshot ? snapshotTime : Date.now(),
    snapshotGeneratedAt: snapshotAt,
  };
  writeCache(payload);
  return payload;
}

const blockCache = new Map<string, Block[]>();

export async function fetchBlocks(endpoint: string, pageId: string): Promise<Block[]> {
  if (blockCache.has(pageId)) return blockCache.get(pageId)!;
  if (isPublicEndpoint(endpoint)) {
    const blocks = await fetchPublicBlocks(pageId);
    blockCache.set(pageId, blocks);
    return blocks;
  }
  const res = await fetch(`${endpoint}/blocks/${pageId}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Notion blocks ${res.status}`);
  const data = await res.json();
  const results: R[] = Array.isArray(data) ? data : data.results ?? [];
  const hydrateChildren = async (items: R[], level = 0): Promise<void> => {
    if (level >= 12) return;
    await Promise.all(items.map(async (block) => {
      if (!block.has_children || Array.isArray(block.children)) return;
      const childRes = await fetch(`${endpoint}/blocks/${block.id}`, { headers: { Accept: "application/json" } });
      if (!childRes.ok) return;
      const childData = await childRes.json();
      block.children = Array.isArray(childData) ? childData : childData.results ?? [];
      await hydrateChildren(block.children, level + 1);
    }));
  };
  await hydrateChildren(results);
  const blocks = mapBlocks(results);
  blockCache.set(pageId, blocks);
  return blocks;
}

/* ------------------------------ 포맷 유틸 ------------------------------ */

export function formatDate(iso: string): string {
  const raw = String(iso ?? "").trim();
  if (!raw) return "";
  const lang = getLang();
  try {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    if (lang === "en") {
      return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(d);
    }
    return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" })
      .format(d)
      .replace(/\.\s?/g, ".")
      .replace(/\.$/, "");
  } catch {
    return raw;
  }
}

export function timeAgo(ts: number | string): string {
  const t = typeof ts === "number" ? ts : new Date(ts).getTime();
  const s = Math.max(0, (Date.now() - t) / 1000);
  const en = getLang() === "en";
  if (s < 60) return en ? "just now" : "방금 전";
  if (s < 3600) {
    const m = Math.floor(s / 60);
    return en ? `${m}m ago` : `${m}분 전`;
  }
  if (s < 86400) {
    const h = Math.floor(s / 3600);
    return en ? `${h}h ago` : `${h}시간 전`;
  }
  if (s < 86400 * 7) {
    const d = Math.floor(s / 86400);
    return en ? `${d}d ago` : `${d}일 전`;
  }
  return formatDate(new Date(t).toISOString());
}

/**
 * NEW 표시 기준 — 올린 날부터 1주일(2026-12-24 확정). 날짜로만 셉니다: 12/18 글은 12/24 까지 NEW, 12/25 0시에 사라집니다.
 * (예전에는 UTC 자정 기준이라 한국에서는 오전 9시에 사라졌습니다.)
 */
export const isNew = (iso: string, days = 7, now = new Date()) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return Boolean(m && now < new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
};
