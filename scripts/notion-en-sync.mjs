#!/usr/bin/env node
/**
 * 노션 영어 글 DB → 허브 원고 (승인 체크박스 방식, 2026-12-04)
 *
 *   node scripts/notion-en-sync.mjs --dry-run                 # 읽기만, 무엇이 바뀔지 표시
 *   node scripts/notion-en-sync.mjs --write --page <page_id>  # 승인 1건만 반영
 *   node scripts/notion-en-sync.mjs --write --slug <slug>     # 승인 1건(슬러그로)
 *   node scripts/notion-en-sync.mjs --write --links-only      # 본문은 그대로, Hub URL 만 채우기
 *   node scripts/notion-en-sync.mjs --write                   # 승인된 글 전부(워크플로 기본)
 *
 * 하는 일
 *   0. 한국어 시트를 번역해 영어 시트에 넣으면 **피터가 영어 검수·수정**을 합니다.
 *      영어 페이지의 원본은 피터가 수정한 영어 시트이며, 한국어 시트로 다시 덮어쓰지 않습니다.
 *   1. 영어 글 DB 에서 **`승인` 체크박스가 true** 인 페이지만 읽습니다(그 밖은 건드리지 않음).
 *   2. 페이지 본문을 Notion API(`/v1/blocks/{id}/children`)로 **구조 그대로** 읽습니다.
 *      → 대시보드 JSON 과 달리 이미지 블록의 임시 URL 을 받을 수 있어, 33장을 사람이
 *        손으로 올리지 않아도 됩니다(받은 즉시 `assets/en/{slug}/` 에 내려서 커밋).
 *   3. `scripts/mhw-approval-gate.mjs` 의 게이트를 그대로 통과시킵니다(한국어 원문 없으면 보류 등).
 *   4. 통과한 글만 `content/i18n/en.json › entries["post/<slug>"]` 에 씁니다.
 *   5. 반영한 글의 노션 **`Hub URL` 속성만** 실제 공개 주소로 채웁니다.
 *      (본문·제목·다른 속성·`승인` 체크는 절대 건드리지 않습니다)
 *
 * 안전 원칙
 *   · `승인` 이 없는 페이지는 **읽지도 쓰지도 않습니다**(기본값 false).
 *     단, `--links-only --slug/--page` 는 이미 공개된 글의 주소 보정이므로
 *     운영자가 콕 집은 그 페이지의 `Hub URL` 만 씁니다(본문·승인 체크는 그대로).
 *   · 게이트를 통과하지 못한 글은 en.json 에 쓰지 않고 경고만 남깁니다.
 *   · `review`(검수 표시)는 **사람이 쓴 값이 있으면 절대 덮어쓰지 않습니다.**
 *     새 글은 "초안(자동 변환) — MHW 승인분; 사람 검수 필요" 로 시작합니다.
 *   · 허브에서 내린 문구(Blocking Board 무료 베타)나 잘못된 문의처가 노션에 남아 있으면 그 글은
 *     **쓰지 않고** 허브의 지금 글을 유지합니다(`retiredWording`·`contactErrors`). 노션을 고치면 저절로 풀립니다.
 *   · 이미지 1장이라도 받지 못하면 그 글은 **쓰지 않습니다**(깨진 이미지로 공개 방지).
 *   · 기본은 dry-run. `--write` 를 줘야 파일을 쓰고, 노션에도 Hub URL 을 씁니다.
 *   · 노션 통합에 쓰기 권한이 없으면 Hub URL 기록은 경고만 남기고 게시는 계속합니다.
 *
 * 환경 변수
 *   NOTION_TOKEN          노션 통합 토큰(워크플로에서는 secrets.NOTION_TOKEN)
 *   NOTION_EN_DATABASE_ID 영어 글 DB ID (data source ID 도 됩니다 — 자동 변환)
 *                         비워 두면 아래 DEFAULT_EN_DATABASE_ID (대표 확인, 2026-12-04)
 *   NOTION_EN_TITLE_PROP  제목 속성 이름 (기본 `Title`)
 *   NOTION_EN_SLUG_PROP   슬러그 속성 이름 (기본 `Slug`)
 *   NOTION_EN_SEO_TITLE_PROP / NOTION_EN_SEO_DESC_PROP  (기본 `SEO Title` / `SEO Description`)
 *   NOTION_EN_SUMMARY_PROP 요약 속성 이름 (기본 `Summary`)
 *   NOTION_EN_APPROVE_PROP 승인 체크박스 이름 (기본 `승인`)
 *   NOTION_EN_HUB_URL_PROP 공개 주소 속성 이름 (기본 `Hub URL`)
 *   SITE_URL              이미지 절대 주소 기준 (기본 https://www.xconda.ai/hub/)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { EN_PUBLIC_BASE, gateArticle, koSections, liveEnSlugs, koSlugs } from "./mhw-approval-gate.mjs";
import { koSources, loadAllowlist, qcLanguage } from "./i18n-qc.mjs";
import { syncApprovalsToNotion, APPROVALS_URL_DEFAULT } from "./sync-dashboard-approvals-to-notion.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const NOTION = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";
const SITE = (process.env.SITE_URL || "https://www.xconda.ai/hub/").replace(/\/?$/, "/");
/** 이미지로 받아도 되는 형식 (활성 콘텐츠는 허브 도메인에 두지 않습니다). */
const IMAGE_EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX_BYTES = 20 * 1024 * 1024;
/**
 * 영어 글 DB(대표가 2026-12-04 전달한 값). DB ID 이며, 아래 `resolveDataSource` 가
 * data source ID 로 바꿔 씁니다. 저장소 Variable 로 덮어쓸 수 있습니다.
 */
export const DEFAULT_EN_DATABASE_ID = "6b8bcf8bb797495ca8911f32d7cdd3e3";

/* --------------------------- 노션 API --------------------------- */

function env(name, fallback = "") {
  // GitHub Actions 는 Variable 이 없으면 빈 문자열을 넘깁니다.
  // 빈 값이면 기본 속성 이름을 써야 `Title`·`Slug`·`Hub URL` 이 통째로 비지 않습니다.
  const value = String(process.env[name] ?? "").trim();
  return value || String(fallback ?? "").trim();
}

/** 하이픈 없는 32자리 ID → 8-4-4-4-12 (노션 주소에서 복사한 값 그대로 쓸 수 있게) */
export function dashId(id) {
  const raw = String(id ?? "").trim().replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(raw)) return String(id ?? "").trim();
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
}

/**
 * data source ID 정규화 — DB ID 를 줘도 data source 로 바꿔 줍니다.
 * 이미 data source ID 인 경우(DB 조회가 실패하는 경우)에는 받은 값을 그대로 씁니다.
 */
export async function resolveDataSource(id, { log = () => {} } = {}) {
  const dbId = dashId(id);
  const res = await fetch(`${NOTION}/databases/${encodeURIComponent(dbId)}`, { headers: headers() });
  if (res.ok) {
    const db = await res.json();
    const ds = db?.data_sources?.[0]?.id;
    if (ds) return ds;
    log("ℹ️ DB 는 읽었지만 data source 가 없습니다 — 받은 ID 를 그대로 사용합니다");
    return dbId;
  }
  if (res.status === 404) {
    // DB ID 가 아니라 data source ID 이거나, 통합에 DB 가 연결되지 않은 경우.
    // 연결 문제는 /query 단계에서 다시 드러나므로 여기서는 넘깁니다.
    log(`ℹ️ DB 조회 HTTP 404 — 받은 ID 를 data source 로 보고 진행합니다`);
    return dbId;
  }
  throw new Error(`DB 조회 실패 HTTP ${res.status}`);
}

function headers() {
  return {
    Authorization: `Bearer ${env("NOTION_TOKEN")}`,
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
  };
}

async function notion(pathname, init = {}) {
  // 노션은 요청이 몰리면 429 를 줍니다. 한 글 때문에 전체 반영이 멈추지 않게 다시 시도합니다.
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(`${NOTION}${pathname}`, { headers: headers(), ...init });
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < 4) {
      const header = Number(res.headers.get("retry-after"));
      const wait = Number.isFinite(header) && header > 0 ? Math.min(header * 1000, 10000) : Math.min(500 * 2 ** attempt, 8000);
      await new Promise((resolve) => setTimeout(resolve, wait));
      continue;
    }
    const body = await res.text().catch(() => "");
    throw new Error(`Notion ${pathname} HTTP ${res.status} ${body.slice(0, 200)}`);
  }
}

/**
 * 노션 페이지의 URL 속성 **하나만** 채웁니다.
 * 본문 블록·다른 속성은 요청에 담지 않습니다. `승인` 체크도 건드리지 않습니다.
 *
 * @param {string} pageId 노션 페이지 ID
 * @param {string} url 실제 공개 주소
 * @param {string} [propName="Hub URL"] URL 속성 이름
 * @returns {Promise<boolean>} 실제로 보냈으면 true, 값이 비어 건너뛰면 false
 */
async function writeHubUrl(pageId, url, propName = "Hub URL") {
  const id = String(pageId ?? "").trim();
  const value = String(url ?? "").trim();
  const name = String(propName ?? "").trim() || "Hub URL";
  if (!id || !value) return false;
  await notion(`/pages/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ properties: { [name]: { url: value } } }),
  });
  return true;
}

/**
 * slug 의 실제 공개 주소. 섹션은 이미 영어 페이지가 있는 곳 → 한국어 원문 → post 순입니다.
 * `mhw-approval-gate.mjs` 의 판정과 같은 규칙입니다.
 */
function publicUrlForSlug(slug, { koSec = new Map(), live = new Map() } = {}) {
  const liveSections = live.get(slug);
  const section = (liveSections && [...liveSections][0]) || koSec.get(slug) || "post";
  return `${EN_PUBLIC_BASE}${section}/${slug}/`;
}

/** 승인(true)된 페이지만. 정렬·필터는 속성 이름이 틀리면 400 이 나므로 서버 필터를 쓰지 않습니다. */
async function queryApproved(dbOrDsId, approveProp) {
  const out = [];
  let cursor;
  for (let page = 0; page < 20; page += 1) {
    const body = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    const data = await notion(`/databases/${encodeURIComponent(dbOrDsId)}/query`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    out.push(...(data.results ?? []));
    if (!data.has_more) break;
    cursor = data.next_cursor;
  }
  const approved = out.filter((p) => p?.properties?.[approveProp]?.checkbox === true);
  return { all: out, approved };
}

const plain = (rich) => (Array.isArray(rich) ? rich.map((s) => s?.plain_text ?? s?.text?.content ?? "").join("") : "");

/**
 * rich_text → 허브 표기(`**굵게**`).
 * 노션은 한 문단을 여러 조각으로 나눠 주고, 조각마다 굵게 여부가 다릅니다.
 * 그냥 이어 붙이면 `1. Write the story Write down…` 처럼 붙어 버리고 굵게도 사라집니다.
 */
export function richToMarkdown(rich) {
  if (!Array.isArray(rich)) return plain(rich);
  return rich
    .map((seg) => {
      const text = seg?.plain_text ?? seg?.text?.content ?? "";
      const bold = seg?.annotations?.bold;
      // 앞뒤 공백은 굵게 표기 밖으로 뺍니다(`**첫 줄 **` 처럼 되면 마크다운이 깨집니다).
      if (!bold || !text.trim()) return text;
      const lead = text.match(/^\s*/)?.[0] ?? "";
      const tail = text.match(/\s*$/)?.[0] ?? "";
      return `${lead}**${text.trim()}**${tail}`;
    })
    .join("");
}
const prop = (page, name) => page?.properties?.[name];
const textProp = (page, name) => plain(prop(page, name)?.title ?? prop(page, name)?.rich_text ?? []).trim();
const urlProp = (page, name) => String(prop(page, name)?.url ?? "").trim();

/* --------------------------- 블록 순회 --------------------------- */

/**
 * 페이지 본문을 허브 블록으로. 노션 블록 → 허브 9종(p·h2·h3·ul·ol·quote·callout·table·code) + img.
 * 이미지·파일은 받아서 `assets/en/<slug>/` 에 저장합니다.
 */
async function readBody(pageId, { slug, dryRun, log = console.log }) {
  const blocks = [];
  const warnings = [];
  const images = [];
  let imageFailures = 0;
  let count = 0;

  async function listChildren(id) {
    const out = [];
    let cursor;
    for (let guard = 0; guard < 20; guard += 1) {
      const q = new URLSearchParams({ page_size: "100" });
      if (cursor) q.set("start_cursor", cursor);
      const data = await notion(`/blocks/${encodeURIComponent(id)}/children?${q}`);
      out.push(...(data.results ?? []));
      if (!data.has_more) break;
      cursor = data.next_cursor;
    }
    return out;
  }

  async function walk(id, depth = 0) {
    for (const block of await listChildren(id)) {
      count += 1;
      const type = block.type;
      const value = block[type] ?? {};
      const rich = plain(value.rich_text);
      switch (type) {
        case "paragraph": {
          const text = richToMarkdown(value.rich_text).trim();
          if (text) blocks.push({ type: "p", text });
          break;
        }
        case "heading_1":
        case "heading_2":
        case "heading_3": {
          const text = richToMarkdown(value.rich_text).trim();
          if (text) blocks.push({ type: type === "heading_3" ? "h3" : "h2", text });
          break;
        }
        case "bulleted_list_item": {
          const items = [rich.trim()];
          for (const child of value.children ?? []) {
            const t = plain(child[child.type]?.rich_text).trim();
            if (t) items.push(t);
          }
          const last = blocks[blocks.length - 1];
          if (last?.type === "ul") last.items.push(...items.filter(Boolean));
          else blocks.push({ type: "ul", items: items.filter(Boolean) });
          break;
        }
        case "numbered_list_item": {
          const last = blocks[blocks.length - 1];
          if (last?.type === "ol") last.items.push(rich.trim());
          else blocks.push({ type: "ol", items: [rich.trim()] });
          break;
        }
        case "quote":
        case "callout": {
          // ⚠️ 노션의 quote/callout 은 **자식 블록을 담는 상자**입니다.
          // rich_text 만 읽으면 제목 한 줄만 남고 설명 문단이 통째로 사라집니다
          // (2026-12-04: 초보자 가이드 박스 50개가 제목만 남은 사고).
          // `has_children` 는 API 버전에 따라 빠져 오기도 합니다 → 실제로 읽어 보고 판단합니다.
          const kids = await listChildren(block.id);
          const inner = kids
            .map((child) => {
              const t = child.type;
              const v = child[t] ?? {};
              if (t === "bulleted_list_item") return `- ${richToMarkdown(v.rich_text).trim()}`;
              if (t === "numbered_list_item") return `1. ${richToMarkdown(v.rich_text).trim()}`;
              return richToMarkdown(v.rich_text ?? []).trim();
            })
            .filter(Boolean);
          const bodyText = [richToMarkdown(value.rich_text).trim(), ...inner].filter(Boolean).join("\n\n");
          if (bodyText) {
            blocks.push({
              type: type === "quote" ? "quote" : "callout",
              icon: type === "callout" ? (value.icon?.emoji ?? "📌") : undefined,
              text: bodyText,
            });
          } else if (kids.length) {
            warnings.push("내용이 빈 인용/콜아웃을 건너뛰었습니다");
          }
          break;
        }
        case "code":
          if (rich.trim()) blocks.push({ type: "code", text: rich, language: value.language === "plain text" ? "" : String(value.language ?? "") });
          break;
        case "to_do":
          if (!value.checked) warnings.push(`체크되지 않은 할 일 항목을 건너뛰었습니다: ${rich.slice(0, 40)}`);
          break;
        case "divider":
          break;
        case "image": {
          const asset = await saveImage(block, { slug, dryRun, log });
          if (asset) {
            blocks.push({ type: "img", src: asset.src, caption: plain(value.caption) || asset.name || undefined });
            images.push(asset);
          } else imageFailures += 1;
          break;
        }
        case "table": {
          await tableBlock(block);
          break;
        }
        case "column_list":
        case "column":
        case "synced_block":
        case "toggle":
          // 배치용 컨테이너는 내용을 잃지 않도록 순서대로 펼칩니다.
          if (type === "toggle" && rich.trim()) blocks.push({ type: "h3", text: rich.trim() });
          if (depth < 6) await walk(block.id, depth + 1);
          break;
        case "video":
          warnings.push("영상 블록은 옮기지 않았습니다 — 사람이 확인하세요");
          break;
        case "file":
        case "pdf":
          warnings.push(`${type} 첨부는 옮기지 않았습니다 — 사람이 확인하세요`);
          break;
        case "bookmark":
        case "embed":
        case "link_preview":
          if (value.url) blocks.push({ type: "p", text: value.url });
          break;
        default:
          if (rich.trim()) blocks.push({ type: "p", text: rich.trim() });
          else warnings.push(`옮기지 않은 블록 종류: ${type}`);
      }
    }
  }

  async function tableBlock(block) {
    const rows = await listChildren(block.id);
    const cells = rows.map((r) => (r.table_row?.cells ?? []).map((cell) => plain(cell).trim()));
    if (!cells.length) return;
    const width = Math.max(...cells.map((r) => r.length));
    // 표는 rich text 배열이 아니라 **문자열 2차원 배열**이 허브 번역 형식입니다(build-seo 확인).
    blocks.push({ type: "table", rows: cells.map((r) => [...r, ...Array(width - r.length).fill("")]) });
  }

  await walk(pageId);
  return { blocks, images, imageFailures, warnings, blockCount: count };
}

/** 노션 이미지 블록 → 다운로드 → assets/en/<slug>/<hash>.<ext> */
async function saveImage(block, { slug, dryRun, log }) {
  const value = block.image ?? {};
  const src = value.type === "external" ? value.external?.url : value.file?.url;
  const name = plain(value.caption).trim() || `image-${block.id.slice(0, 6)}`;
  if (!src) {
    log(`  ⚠️ 이미지 URL 없음: ${name}`);
    return null;
  }
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = String(res.headers.get("content-type") ?? "").split(";")[0].toLowerCase();
    const ext = IMAGE_EXT[ct] ?? (/\.(png|jpe?g|webp|gif)(\?|$)/i.exec(src)?.[1] ?? "").toLowerCase().replace("jpeg", "jpg");
    if (!ext) throw new Error(`이미지가 아닌 응답(${ct || "형식 없음"})`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.length) throw new Error("빈 파일");
    if (bytes.length > MAX_BYTES) throw new Error("20MB 초과");
    const file = `${crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 24)}.${ext}`;
    const rel = `assets/en/${slug}/${file}`;
    if (!dryRun) {
      fs.mkdirSync(path.join(ROOT, `assets/en/${slug}`), { recursive: true });
      fs.writeFileSync(path.join(ROOT, rel), bytes);
    }
    log(`  🖼 ${rel} (${Math.round(bytes.length / 1024)}KB) ${name}`);
    return { src: new URL(rel, SITE).href, rel, name };
  } catch (error) {
    log(`  ❌ 이미지 실패(${name}): ${error.message}`);
    return null;
  }
}

/**
 * 승인된 글의 노션 `Hub URL` 만 채웁니다(본문·다른 속성은 쓰지 않습니다).
 * 이미 같은 주소면 호출하지 않고, dry-run 이면 후보만 보여 줍니다.
 *
 * @param {object} input
 * @param {object[]} input.pages 노션 페이지(승인된 글)
 * @param {object} input.P 속성 이름 모음
 * @param {boolean} input.dryRun 쓰지 않고 후보만 표시
 * @param {string} [input.root] 저장소 루트(테스트용)
 * @param {Function} [input.log]
 * @returns {Promise<{linked:number, failed:number, skipped:number, results:object[]}>}
 */
async function syncHubLinks({ pages, P, dryRun, root = ROOT, log = console.log }) {
  const ko = koSlugs(root);
  const koSec = koSections(root);
  const live = liveEnSlugs(root);
  const normalizeUrl = (u) => String(u ?? "").trim().replace(/\/+$/, "");
  const results = [];
  let linked = 0;
  let failed = 0;
  let skipped = 0;
  for (const page of pages) {
    const slug = slugOf(page, P);
    if (!slug) {
      skipped += 1;
      log("  ⚠️ 슬러그가 없어 건너뜁니다");
      results.push({ slug: "", status: "skipped" });
      continue;
    }
    if (!ko.has(slug) && !live.has(slug)) {
      skipped += 1;
      log(`  ⚠️ ${slug}: 한국어 원문·영어 페이지가 없어 건너뜁니다`);
      results.push({ slug, status: "skipped" });
      continue;
    }
    const url = publicUrlForSlug(slug, { koSec, live });
    const current = urlProp(page, P.hubUrl);
    if (current && normalizeUrl(current) === normalizeUrl(url)) {
      log(`  · ${slug}: 이미 같습니다`);
      results.push({ slug, status: "same", url });
      continue;
    }
    if (dryRun) {
      log(`  · ${slug}: ${url} (dry-run)`);
      results.push({ slug, status: "dry-run", url });
      continue;
    }
    try {
      await writeHubUrl(page.id, url, P.hubUrl);
      linked += 1;
      log(`  🔗 ${slug}: ${url}`);
      results.push({ slug, status: "written", url });
    } catch (error) {
      failed += 1;
      log(`  ⚠️ ${slug}: ${error.message}`);
      results.push({ slug, status: "failed", url, error: error.message });
    }
  }
  log(`\nHub URL만 갱신: ${linked}건${failed ? ` · 실패 ${failed}건` : ""}`);
  return { linked, failed, skipped, results };
}

/* --------------------------- 되돌림 방지 --------------------------- */

/** 문의처 안내 글만 미국 법인 창구를 함께 적습니다(`seo.test.mjs` 와 같은 기준). */
const US_ENTITY_CONTACT_KEY = "qna/contact-inquiry";
const US_ENTITY_CONTACTS = ["info@cubeberry.ai", "+1-888-202-1989"];
const FREE_BETA = /\bfree\s+(?:open\s+)?beta\b|\bfree\s+in\s+beta\b|\bbeta\s+(?:is\s+)?(?:now\s+)?(?:open(?:s|ed)?\s+)?(?:for\s+)?free\b/i;

/** 원고 안의 글자를 문단·칸 단위로 모읍니다. */
function textChunks(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textChunks);
  if (value && typeof value === "object") return Object.values(value).flatMap(textChunks);
  return [];
}

/**
 * 허브에서 이미 내린 문구가 노션 원고에 남아 있는지 봅니다(2026-12-25).
 * 노션 영어 글은 허브를 통째로 덮어쓰므로, 노션을 고치기 전에는 허브에서 고친 문구가 되돌아옵니다.
 *
 * @param {string} key `qna/what-is-xconda` 같은 항목 키
 * @param {object} entry 허브에 쓸 항목(title·summary·blocks·seo…)
 * @returns {string[]} 보류 사유(없으면 빈 배열)
 */
export function retiredWording(key, entry) {
  // 노션에서 바로 찾을 수 있게 문제 문구 앞뒤를 함께 보여 줍니다.
  const quote = (text, at) => `"…${text.slice(Math.max(0, at - 40), at + 50).replace(/\s+/g, " ").trim()}…"`;
  const out = [];
  for (const text of textChunks(entry)) {
    // 다른 제품의 베타 소식은 그대로 둡니다 — Blocking Board 를 말하는 문단만 봅니다.
    if (/blocking\s*board/i.test(text) && FREE_BETA.test(text)) {
      out.push(`Blocking Board 무료 베타 문구가 노션에 남아 있습니다: ${quote(text, text.search(FREE_BETA))}`);
    }
    if (key === US_ENTITY_CONTACT_KEY) continue;
    for (const contact of US_ENTITY_CONTACTS) {
      if (text.includes(contact)) out.push(`미국 법인 연락처(${contact})가 노션에 남아 있습니다: ${quote(text, text.indexOf(contact))}`);
    }
  }
  return [...new Set(out)];
}

/** 번역 QC 의 **오류**(문의처·주소 누락)만 미리 봅니다. 쓰고 나면 다음 동기화와 배포가 함께 막힙니다. */
export function contactErrors(key, entry, { sources, allow }) {
  return qcLanguage("en", { entries: { [key]: entry } }, sources, allow)
    .errors.filter((e) => e.key === key)
    .map((e) => `번역 QC 오류 ${e.kind}: ${e.detail}`);
}

/** 검수자가 속성 끝에 적어 둔 대안 문구 "(Proposed - …)" 는 공개 화면에 내보내지 않습니다. */
export const stripReviewNote = (text) => (typeof text === "string" ? text.replace(/\s*\(Proposed\s*[-–—:][\s\S]*\)\s*$/i, "") : text);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const KR_PHONE = "+82-70-8095-2302";

/**
 * 영어 글(post·guide·notice·news)의 표기를 미국 독자 기준으로 맞춥니다(MHW 2026-12-24 A-3·A-7).
 *   · 한국 문의 메일 → 글로벌 창구 product@cubeberry.ai, 한국 전화만 적힌 목록 항목은 뺍니다.
 *   · 2026.10.07 → Oct 7, 2026
 * 회사 정보·문의처 Q&A는 한국 연락처가 사실 그 자체라 건드리지 않습니다.
 */
export function usReaderStyle(key, value) {
  if (key.startsWith("qna/")) return value;
  if (typeof value === "string") {
    return value
      .replaceAll("cubeberry@cuberry.kr", "product@cubeberry.ai")
      .replace(/\b(20\d\d)\.(0?[1-9]|1[0-2])\.(0?[1-9]|[12]\d|3[01])\b(?!\.\d)/g, (_, y, m, d) => `${MONTHS[m - 1]} ${Number(d)}, ${y}`);
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => !(typeof item === "string" && /^\W*(phone|tel)\b/i.test(item) && item.includes(KR_PHONE)))
      .map((item) => usReaderStyle(key, item));
  }
  if (value && typeof value === "object") {
    // 주소(url·src·href)는 글자가 아니라 경로이므로 그대로 둡니다.
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /^(url|src|href)$/i.test(k) ? v : usReaderStyle(key, v)]));
  }
  return value;
}

/**
 * 승인 글에 남은 어색한 영어를 바로잡습니다(MHW 2026-12-24 A-8: 인증 안내는 "verify your email or phone").
 * 노션 영어 글을 고치면 일치하는 곳이 없어 저절로 쉬게 됩니다.
 */
const EN_PHRASES = [
  [/New Members After Verify\b/g, "New Members After Verification"],
  [/complete Verify (?:by email or mobile phone|\(by email or mobile phone\))/g, "verify their email or phone"],
  [/Email or mobile phone Verify\b/g, "Email or phone"],
  [/(?:once|after) Verify is completed/g, "after you verify your email or phone"],
  [/500 welcome credits after Verify\b/g, "500 welcome credits after they verify their email or phone"],
  [/directed a drama PD for 20 years/g, "directed dramas for 20 years as a PD"],
];

export function fixEnglishPhrases(value) {
  if (typeof value === "string") return EN_PHRASES.reduce((text, [from, to]) => text.replace(from, to), value);
  if (Array.isArray(value)) return value.map(fixEnglishPhrases);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, /^(url|src|href)$/i.test(k) ? v : fixEnglishPhrases(v)]));
  }
  return value;
}

/** en.json 에 쓸 항목. 검사와 저장이 같은 값을 보게 한 곳에서 만듭니다. */
const entryOf = (r) => fixEnglishPhrases(usReaderStyle(r.key, {
  title: stripReviewNote(r.entry.title),
  summary: stripReviewNote(r.entry.summary),
  blocks: r.blocks,
  seoTitle: stripReviewNote(r.entry.seoTitle),
  seoDescription: stripReviewNote(r.entry.seoDescription),
  review: r.review,
}));

/* --------------------------- 메인 --------------------------- */

function arg(argv, name, fallback = "") {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] ?? "") : fallback;
}

async function main(argv) {
  const dryRun = !argv.includes("--write");
  const linksOnly = argv.includes("--links-only");
  const onlyPage = arg(argv, "--page");
  const onlySlug = arg(argv, "--slug");
  const log = (...a) => console.log(...a);

  const dbId = env("NOTION_EN_DATABASE_ID", DEFAULT_EN_DATABASE_ID);
  const token = env("NOTION_TOKEN");
  if (!token) throw new Error("NOTION_TOKEN 이 없습니다");
  if (!dbId) throw new Error("NOTION_EN_DATABASE_ID 가 없습니다");

  const P = {
    title: env("NOTION_EN_TITLE_PROP", "Title"),
    slug: env("NOTION_EN_SLUG_PROP", "Slug"),
    seoTitle: env("NOTION_EN_SEO_TITLE_PROP", "SEO Title"),
    seoDesc: env("NOTION_EN_SEO_DESC_PROP", "SEO Description"),
    summary: env("NOTION_EN_SUMMARY_PROP", "Summary"),
    approve: env("NOTION_EN_APPROVE_PROP", "승인"),
    hubUrl: env("NOTION_EN_HUB_URL_PROP", "Hub URL"),
  };

  const dsId = await resolveDataSource(dbId, { log });

  // 대시보드 승인 → 노션 `승인` 체크 (Cha, 2026-12-04): 대시보드에서 승인한
  // 글의 체크박스를 먼저 켜고, 아래 queryApproved가 그 글을 바로 잡습니다.
  // 같은 실행 안에서 체크→반영까지 끝나므로 대시보드 승인 후 최대 20분이면
  // 허브 게시가 됩니다. 체크 실패가 동기화 자체를 막지 않게 경고만 남기고
  // 계속합니다(이미 체크된 글은 그대로 반영됩니다).
  // links_only 실행에서는 체크박스를 건드리지 않습니다(본문 반영을 안 하는 실행).
  if (!linksOnly) {
    try {
      await syncApprovalsToNotion({
        token,
        approveProp: P.approve,
        approvalsUrl: env("APPROVALS_URL", APPROVALS_URL_DEFAULT),
        dryRun,
        log,
      });
    } catch (error) {
      log(`  ⚠️ 대시보드 승인 → 노션 체크 실패: ${error.message} — 이미 체크된 글만 반영합니다`);
    }
  }

  const { all, approved } = await queryApproved(dsId, P.approve);
  log(`영어 글 DB: 전체 ${all.length}건 · 승인(${P.approve}) ${approved.length}건`);
  // 이미 공개된 글의 링크만 보정할 때는 `--slug`/`--page` 로 콕 집어 승인 여부와 무관하게
  // 그 페이지 하나만 대상으로 합니다(발행 본문은 건드리지 않습니다).
  const linkScope = linksOnly && (onlyPage || onlySlug) ? all : approved;
  const targets = linkScope.filter(
    (p) => (!onlyPage || p.id === onlyPage) && (!onlySlug || slugOf(p, P) === onlySlug),
  );
  // 본문을 다시 쓰지 않고 노션 `Hub URL` 만 채웁니다.
  // (이미 공개된 글의 링크만 보정할 때, 본문 동기화와 분리해서 씁니다)
  if (linksOnly) {
    const out = await syncHubLinks({ pages: targets, P, dryRun, log });
    if (!dryRun) {
      writeLinksOnlyReport({
        results: out.results,
        all: all.length,
        approved: approved.length,
        slug: onlySlug,
      });
    }
    return;
  }
  if (!targets.length) {
    log("반영할 승인 글이 없습니다. (글 편집 화면에서 `승인` 체크박스를 켜면 잡힙니다)");
    return;
  }

  const translations = JSON.parse(fs.readFileSync(path.join(ROOT, "content/i18n/en.json"), "utf8"));
  const ko = koSlugs(ROOT);
  const koSec = koSections(ROOT);
  const live = liveEnSlugs(ROOT);
  const qc = {
    sources: koSources(JSON.parse(fs.readFileSync(path.join(ROOT, "notion-content.json"), "utf8"))),
    allow: loadAllowlist(ROOT),
  };
  const written = [];
  const held = [];

  for (const page of targets) {
    const slug = slugOf(page, P);
    try {
      log(`\n▶ ${textProp(page, P.title) || "(제목 없음)"} · ${slug || "(슬러그 없음)"}`);
      if (!slug) {
        held.push({ slug: "", reason: `슬러그 속성(${P.slug}) 이 비었습니다` });
        continue;
      }
      const pageId = page.id;
      const body = await readBody(pageId, { slug, dryRun, log });
      // 노션 블록을 게이트가 아는 원고 모양으로 바꿔 같은 규칙을 태웁니다.
      const article = {
        slug,
        status: "Published", // 게이트의 승인 조건은 `승인` 체크박스로 이미 확인했습니다.
        title: textProp(page, P.title),
        seoTitle: textProp(page, P.seoTitle) || textProp(page, P.title),
        seoDescription: textProp(page, P.seoDesc) || textProp(page, P.summary),
        body: "",
        hubUrl: urlProp(page, P.hubUrl),
      };
      const result = gateArticle(
        { ...article, body: bodyToGateText(body.blocks) },
        { koSlugs: ko, koSectionOf: koSec, liveEnPages: live, translations },
      );
      // 게이트는 이미지를 자리표시자로 만들므로, 실제로 받은 이미지 블록으로 교체합니다.
      result.blocks = body.blocks;
      result.imageCount = body.images.length;
      result.warnings = [...new Set([...result.warnings.filter((w) => !w.startsWith("이미지 ")), ...body.warnings])];
      result.review = translations.entries[result.key]?.review ?? "초안(자동 변환) — MHW 승인분; 사람 검수 필요";
      result.pageId = pageId;

      if (body.imageFailures) result.blocking.push(`이미지 ${body.imageFailures}장을 받지 못했습니다 — 깨진 이미지로 공개하지 않습니다`);
      if (result.entry) {
        const entry = entryOf(result);
        result.blocking.push(...retiredWording(result.key, entry), ...contactErrors(result.key, entry, qc));
      }
      if (result.blocking.length) {
        log("  ⛔ 보류:");
        for (const b of result.blocking) log(`     · ${b}`);
        held.push({ slug, reason: result.blocking.join(" / ") });
        continue;
      }
      for (const w of result.warnings) log(`  ⚠️ ${w}`);
      log(`  ✔ 블록 ${result.blocks.length}개 · 이미지 ${result.imageCount}장 · ${result.correctUrl}`);
      written.push(result);
    } catch (error) {
      // 한 글의 API·변환 오류가 전체 발행을 막지 않게 합니다. 보고서에 남기고 다음 글로 갑니다.
      log(`  ❌ ${slug || "(슬러그 없음)"} 처리 실패: ${error.message}`);
      held.push({ slug, reason: `처리 오류: ${error.message}` });
    }
  }

  if (!dryRun && written.length) {
    for (const r of written) {
      translations.entries[r.key] = entryOf(r);
    }
    translations.updated = new Date().toISOString().slice(0, 10);
    const file = path.join(ROOT, "content/i18n/en.json");
    fs.writeFileSync(file, `${JSON.stringify(translations, null, 2)}\n`);
    log(`\n✔ content/i18n/en.json — ${written.length}건 반영: ${written.map((r) => r.key).join(", ")}`);

    // 노션에는 `Hub URL` 속성 하나만 씁니다. 이미 같은 주소면 API 를 호출하지 않습니다.
    const normalizeUrl = (u) => String(u ?? "").trim().replace(/\/+$/, "");
    for (const r of written) {
      if (r.givenUrl && normalizeUrl(r.givenUrl) === normalizeUrl(r.correctUrl)) {
        r.hubUrlStatus = "same";
        continue;
      }
      try {
        await writeHubUrl(r.pageId, r.correctUrl, P.hubUrl);
        r.hubUrlStatus = "written";
        log(`  🔗 노션 ${P.hubUrl} 기록: ${r.correctUrl}`);
      } catch (error) {
        // 링크 기록 실패로 기사 발행까지 막지는 않습니다. 보고서·로그에 남깁니다.
        r.hubUrlStatus = "failed";
        r.hubUrlError = error.message;
        log(`  ⚠️ 노션 ${P.hubUrl} 기록 실패: ${error.message}`);
      }
    }
  }

  report({ all: all.length, approved: approved.length, written, held, dryRun });

  if (dryRun || !written.length) {
    log(dryRun ? "\n(dry-run — 파일을 쓰지 않았습니다. 반영하려면 --write)" : "\n반영된 글이 없습니다.");
    if (held.length) process.exitCode = 0;
  }
}

/**
 * `--links-only` 실행 결과를 저장소에 남깁니다.
 * 노션 화면을 직접 열지 않아도 쓰기 성공·실패를 확인할 수 있게 합니다.
 */
function writeLinksOnlyReport({ results, all, approved, slug, root = ROOT }) {
  const date = new Date().toISOString().slice(0, 10);
  const L = [`# 노션 Hub URL 단독 갱신 — ${date}`, ""];
  if (Number.isFinite(all)) {
    L.push(`영어 글 DB 전체 **${all}건** · 승인 **${approved}건**${slug ? ` · 요청 slug \`${slug}\`` : ""}`);
    L.push("");
  }
  L.push(`대상 **${results.length}건** · 기록 **${results.filter((r) => r.status === "written").length}건** · 실패 **${results.filter((r) => r.status === "failed").length}건**`);
  L.push("");
  L.push("| 글 | 상태 | 주소 | 오류 |");
  L.push("|---|---|---|---|");
  for (const r of results) {
    const status = { written: "기록", same: "이미 같음", failed: "실패", skipped: "건너뜀" }[r.status] ?? r.status;
    L.push(`| ${r.slug || "(슬러그 없음)"} | ${status} | ${r.url ?? ""} | ${r.error ?? ""} |`);
  }
  L.push("");
  L.push("본문·`en.json`·다른 노션 속성·`승인` 체크는 쓰지 않습니다.");
  L.push("");
  const file = path.join(root, "reports", `notion-en-links-${date}.md`);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${L.join("\n")}\n`);
  } catch {
    /* 보고서를 못 써도 링크 갱신 결과는 로그에 남습니다 */
  }
}

const slugOf = (page, P) => (textProp(page, P.slug) || "").trim().toLowerCase().replace(/^\/+|\/+$/g, "");

/**
 * 게이트가 요구하는 `body`(MHW HTML 원고) 문자열로 되돌립니다.
 * 이렇게 하면 게이트 규칙(한국어 원문·제목 길이 등)을 그대로 재사용할 수 있습니다.
 */
function bodyToGateText(blocks) {
  return blocks
    .map((b) => {
      if (b.type === "h2") return `### ${b.text}`;
      if (b.type === "h3") return `#### ${b.text}`;
      if (b.type === "quote") return `> ${b.text}`;
      if (b.type === "ul") return b.items.map((i) => `- ${i}`).join("\n");
      if (b.type === "ol") return b.items.map((i, n) => `${n + 1}. ${i}`).join("\n");
      if (b.type === "callout") return `<callout icon="${b.icon ?? "📌"}">${b.text}</callout>`;
      if (b.type === "img") return "";
      if (b.type === "code") return b.text;
      if (b.type === "table") return b.rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
      return b.text ?? "";
    })
    .filter(Boolean)
    .join("\n\n");
}

function report({ all, approved, written, held, dryRun }) {
  const L = [];
  L.push(`# 노션 영어 DB → 허브 (${dryRun ? "dry-run" : "반영"}) — ${new Date().toISOString().slice(0, 10)}`);
  L.push("");
  L.push(`영어 글 DB 전체 **${all}건** · 승인 **${approved}건** · 반영 **${written.length}건** · 보류 **${held.length}건**`);
  L.push("");
  if (written.length) {
    L.push("| 글 | 블록 | 이미지 | 주소 | 노션 Hub URL |");
    L.push("|---|---:|---:|---|---|");
    for (const r of written) {
      const hub =
        r.hubUrlStatus === "written"
          ? "기록"
          : r.hubUrlStatus === "same"
            ? "이미 같음"
            : r.hubUrlStatus === "failed"
              ? "실패"
              : dryRun
                ? "dry-run"
                : "—";
      L.push(`| ${r.slug} | ${r.blocks.length} | ${r.imageCount} | ${r.correctUrl} | ${hub} |`);
    }
    L.push("");
  }
  const hubFailed = written.filter((r) => r.hubUrlStatus === "failed");
  if (hubFailed.length) {
    L.push("## 노션 Hub URL 기록 실패");
    L.push("");
    for (const r of hubFailed) L.push(`- \`${r.slug}\` — ${r.hubUrlError}`);
    L.push("");
    L.push("노션 통합이 영어 DB에 **쓰기 권한**이 있는지 확인하세요. 본문·다른 속성·`승인` 체크는 건드리지 않습니다.");
    L.push("");
  }
  if (held.length) {
    L.push("## 보류");
    L.push("");
    for (const h of held) L.push(`- \`${h.slug || "(슬러그 없음)"}\` — ${h.reason}`);
    L.push("");
  }
  L.push("## 다음 단계");
  L.push("");
  L.push("1. `npm run build` — en.json 에 쓴 글이 `/en/post/<slug>/` 로 생성됩니다.");
  L.push("2. `npm run audit:en` — 영어 404 목록에서 빠졌는지 확인합니다.");
  L.push("3. 사람 검수 후 `content/i18n/en.json › entries[key].review` 를 직접 고칩니다(자동화는 이 값을 덮어쓰지 않습니다).");
  L.push("");
  const file = path.join(ROOT, "reports", `notion-en-sync-${new Date().toISOString().slice(0, 10)}.md`);
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${L.join("\n")}\n`);
  } catch {
    /* 보고서를 못 써도 동기화는 계속합니다 */
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  });
}

export { readBody, bodyToGateText, publicUrlForSlug, queryApproved, saveImage, syncHubLinks, writeHubUrl, writeLinksOnlyReport };
