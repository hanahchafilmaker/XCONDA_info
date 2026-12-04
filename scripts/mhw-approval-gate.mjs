#!/usr/bin/env node
/**
 * MHW 영어 승인 → 허브 반영 준비 (approval bridge) — 2026-12-04
 *
 *   node scripts/mhw-approval-gate.mjs --file mhw-articles.json
 *   node scripts/mhw-approval-gate.mjs --file mhw-articles.json --write --allow-undeclared
 *   node scripts/mhw-approval-gate.mjs --file mhw-articles.json --json
 *
 * 무엇을 하나 — 대시보드(`xconda-planning/marketing/mhw-articles.json`)에서 MHW가 `Published` 로
 * 표시한 글을 허브가 실제로 받아들일 수 있는지 **게이트**하고, 통과한 글만
 * `content/i18n/en.json` 항목으로 바꿔 끼울 수 있는 조각을 만듭니다.
 *
 * 왜 필요한가 (2026-12-04)
 *   ① 대시보드의 `status: Published` 는 **영어 사이트 게시와 무관**합니다. 시나리오 글은 실제로
 *      영어 페이지가 있는데도 대시보드 `hubUrl` 이 `hub.xconda.ai/en/…`(현재 404 로 가는 옛 주소)이고,
 *      초보자 가이드는 `Published` 인데 영어 페이지가 **아예 없습니다**. 승인 버튼을 그대로 믿으면
 *      404 주소를 홍보하게 됩니다.
 *   ② 허브가 쓰는 영어 본문은 `content/i18n/en.json` 의 **구조화 블록**(`p`·`h2`·`ul`·`table` …)입니다.
 *      MHW 원고는 HTML(`<b>`·`<callout>`·`<image>`)·마크다운(`###`·`|표|`) 혼합이라 그대로 넣을 수 없습니다.
 *   ③ 노션에서 `Published` 를 체크하는 것만으로는 **영어 글이 사이트에 나타나지 않습니다.**
 *      영어 사이트는 `notion-content.json`(한국어) → `content/i18n/en.json` 경로로만 만들어집니다.
 *
 * 안전 원칙 — 기본은 **dry-run**. `--write` 를 줘야 파일을 씁니다.
 *   · 한국어 원문이 없는 항목은 **덮어쓰지 않습니다**(`--allow-undeclared` 없이는 게이트 실패).
 *   · 화면(image)은 노션 파일 블록이라 URL 이 없습니다 → **자동 반영 불가**, 사람이 넣어야 합니다.
 *   · 검수 표시(`review`)는 이 스크립트가 **절대 쓰지 않습니다**(사람이 검수한 뒤에만).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTE_PREFIX, SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "../src/content/seo.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");

/** 영어 글이 공개되는 실제 주소(대시보드 `hubUrl` 의 옛 표기 `hub.xconda.ai/en/` 를 대체). */
export const EN_PUBLIC_BASE = "https://www.xconda.ai/hub/";

/**
 * MHW 원고 본문 → 허브 블록.
 * 허브가 아는 블록은 `src/content/body.js` 기준 8종(p·h2·h3·ul·ol·quote·callout·table) + img.
 * 그 밖의 태그(column 등)는 **버리지 않고** 문단으로 풀어 넣은 뒤 경고를 남깁니다.
 *
 * @param {string} raw MHW `body` 문자열
 * @returns {{ blocks: object[], warnings: string[], imageCount: number }}
 */
export function convertBody(raw) {
  const warnings = [];
  const blocks = [];
  let s = String(raw ?? "").replace(/\r\n/g, "\n").trim();
  if (!s) return { blocks, warnings: ["본문이 비어 있습니다"], imageCount: 0 };

  // 노션 파일 블록 → 이미지 자리(URL 없음). 실제 업로드는 사람이 해야 합니다.
  const images = [...s.matchAll(/<image\s+([^>]*?)\/?>/g)].map((m) => m[1]);
  let imageCount = 0;
  s = s.replace(/<image\s+([^>]*?)\/?>/g, (_all, attrs) => {
    imageCount += 1;
    const name = /name=([^\s&>"]+)/.exec(attrs)?.[1] ?? "";
    return `\n\n@@IMAGE:${decodeURIComponent(name)}@@\n\n`;
  });
  if (imageCount) {
    warnings.push(
      `이미지 ${imageCount}개는 노션 파일 블록이라 URL 이 없습니다 — 자동 반영 불가(사람이 업로드해야 함)`,
    );
  }
  if (images.length) {
    const unnamed = images.filter((a) => !/name=/.test(a)).length;
    if (unnamed) warnings.push(`이름 없는 이미지 블록 ${unnamed}개`);
  }

  // 콜아웃은 **먼저** 뽑아 둡니다(아이콘 포함). 태그를 걷어 낸 뒤 뽑으면 굵게 표기가 날아갑니다.
  const callouts = [...s.matchAll(/<callout([^>]*)>([\s\S]*?)<\/callout>/g)].map((m) => ({
    icon: /icon="([^"]*)"/.exec(m[1])?.[1] ?? "📌",
    raw: m[2].trim(),
  }));
  s = s.replace(/<\/?callout[^>]*>/g, "\n");
  if (/<(columns?|br|div|span|figure)\b/i.test(s)) {
    const tags = [...new Set([...s.matchAll(/<\/?([a-zA-Z0-9]+)/g)].map((m) => m[1].toLowerCase()))]
      .filter((t) => !["b", "strong", "i", "em", "a"].includes(t))
      .filter((t) => ["columns", "column", "br", "div", "span", "figure", "table", "tr", "td"].includes(t));
    if (tags.length) warnings.push(`허브가 모르는 태그를 문단으로 풀었습니다: <${tags.join("> <")}>`);
  }
  s = s.replace(/<\/?(columns?|br|div|span|figure)\b[^>]*>/g, "\n");

  // 굵게 → 허브 표기 `**굵게**`
  s = s.replace(/<(b|strong)>([\s\S]*?)<\/\1>/g, (_a, _t, inner) => `**${inner.trim()}**`);

  // 표 — 마크다운 표를 table 블록으로.
  const tableBuffers = [];
  s = s.replace(/(?:^\|.*\|\s*$\n?)+/gm, (chunk) => {
    const rows = chunk
      .trim()
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("|"))
      .map((line) =>
        line
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((cell) => cell.trim()),
      )
      .filter((cells) => !cells.every((c) => /^:?-{2,}:?$/.test(c) || c === ""));
    if (!rows.length) return "";
    tableBuffers.push({ type: "table", rows: rows.map((cells) => ({ cells })) });
    return `\n\n@@TABLE:${tableBuffers.length - 1}@@\n\n`;
  });

  const lines = s.split("\n");
  let buffer = [];
  const flush = () => {
    const text = buffer.join("\n").trim();
    buffer = [];
    if (!text) return;
    blocks.push({ type: "p", text });
  };

  for (const line of lines) {
    const t = line.trim();
    if (!t) {
      flush();
      continue;
    }
    const tableRef = /^@@TABLE:(\d+)@@$/.exec(t);
    if (tableRef) {
      flush();
      blocks.push(tableBuffers[Number(tableRef[1])]);
      continue;
    }
    if (t.startsWith("@@IMAGE:")) {
      flush();
      const name = t.slice("@@IMAGE:".length, -2);
      blocks.push({ type: "img", src: "", caption: name ? `노션 원문 이미지: ${name}` : "노션 원문 이미지" });
      continue;
    }
    // 제목
    const heading = /^(#{2,6})\s+(.+)$/.exec(t);
    if (heading) {
      flush();
      blocks.push({ type: heading[1].length <= 3 ? "h2" : "h3", text: heading[2].trim() });
      continue;
    }
    // 인용
    if (t.startsWith("> ")) {
      flush();
      blocks.push({ type: "quote", text: t.slice(2).trim() });
      continue;
    }
    // 목록
    const bullet = /^[-*]\s+(.+)$/.exec(t);
    if (bullet) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(bullet[1].trim());
      else blocks.push({ type: "ul", items: [bullet[1].trim()] });
      continue;
    }
    const num = /^\d+[.)]\s+(.+)$/.exec(t);
    if (num) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") last.items.push(num[1].trim());
      else blocks.push({ type: "ol", items: [num[1].trim()] });
      continue;
    }
    buffer.push(t);
  }
  flush();

  // 콜아웃은 callout 블록으로 살립니다(내용 손실 방지). 본문에 이미 같은 문장이 들어갔으면 건너뜁니다.
  for (const callout of callouts) {
    const text = callout.raw
      .replace(/<(b|strong)>([\s\S]*?)<\/\1>/g, (_a, _t, inner) => `**${inner.trim()}**`)
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    if (blocks.some((b) => (b.text ?? "").includes(text.slice(0, 40)))) continue;
    blocks.push({ type: "callout", icon: callout.icon, text });
  }

  return { blocks, warnings, imageCount };
}

/**
 * 게이트 판정 — 대시보드 글 한 건.
 * @param {object} article `mhw-articles.json` 의 글 한 건
 * @param {{ koSlugs?: Set<string>, liveEnPages?: Set<string>, translations?: object }} ctx
 */
export function gateArticle(
  article,
  { koSlugs = new Set(), koSectionOf = new Map(), liveEnPages = new Map(), translations = {} } = {},
) {
  const blocking = [];
  const warnings = [];
  const slug = String(article?.slug ?? "").trim();
  const approved = String(article?.status ?? "").toLowerCase() === "published";
  const { blocks, warnings: bodyWarnings, imageCount } = convertBody(article?.body ?? "");
  const seoTitle = String(article?.seoTitle ?? "").trim();
  const seoDescription = String(article?.seoDescription ?? "").trim();

  if (!slug) blocking.push("slug 가 없습니다");
  if (!approved) blocking.push(`status 가 "${article?.status}" 입니다 — 승인(Published) 상태가 아닙니다`);
  if (!seoTitle) blocking.push("seoTitle 이 비어 있습니다");
  if (!seoDescription) blocking.push("seoDescription 이 비어 있습니다");

  // 한국어 원문이 있어야 영어 글을 붙일 수 있습니다(허브 구조: 한국어 글 → 번역).
  // 키 접두사는 **한국어 원문의 섹션**을 따릅니다 — 가이드는 `/en/guide/`, 공지는 `/en/notice/`.
  // (2026-12-04: 대시보드가 전부 post 로 안내해 flexboard 가이드가 404 로 연결됐습니다)
  const koSection = koSectionOf.get(slug) ?? "";
  const key = `${koSection || "post"}/${slug}`;
  if (slug && !koSlugs.has(slug)) {
    blocking.push(
      `한국어 원문 글이 이 저장소에 없습니다(slug "${slug}") — 영어만 먼저 올리면 허브 구조(한국어 원문 + 번역)가 깨집니다`,
    );
  }
  if (translations?.entries?.[key]) {
    warnings.push(`이미 영어 항목이 있습니다(content/i18n/en.json → ${key}) — --write 시 교체됩니다`);
  }

  if (seoTitle.length > SEO_TITLE_MAX) {
    warnings.push(`seoTitle ${seoTitle.length}자 (권장 ${SEO_TITLE_MAX}자) — 검색 결과에서 잘릴 수 있음`);
  }
  if (seoDescription.length > SEO_DESCRIPTION_MAX) {
    warnings.push(`seoDescription ${seoDescription.length}자 (권장 ${SEO_DESCRIPTION_MAX}자)`);
  }

  // 섹션 결정 순서: ①이미 영어 페이지가 있는 곳 ②한국어 원문 섹션 ③post
  const liveSections = liveEnPages instanceof Map ? liveEnPages.get(slug) : undefined;
  const liveSection = liveSections ? [...liveSections][0] : koSection;
  const givenUrl = String(article?.hubUrl ?? "").trim();
  const correctUrl = slug ? `${EN_PUBLIC_BASE}${liveSection || "post"}/${slug}/` : "";
  const normalize = (u) => String(u ?? "").replace(/\/+$/, "");
  if (givenUrl && normalize(givenUrl) !== normalize(correctUrl)) {
    warnings.push(`hubUrl 이 공개 주소가 아닙니다(옛 표기): ${givenUrl} → ${correctUrl}`);
  }

  const live = Boolean(liveSections?.size);
  if (live) warnings.push("이미 영어 페이지가 있습니다 — 반영하면 내용만 교체됩니다");
  else warnings.push("영어 페이지가 아직 없습니다 — 승인만으로는 사이트에 나타나지 않습니다");

  warnings.push(...bodyWarnings);

  // 영어 검수 표시는 이 도구가 쓰지 않습니다.
  const review = "초안(자동 변환) — MHW 승인분; 사람 검수 필요";

  const dedupedWarnings = [...new Set(warnings)];
  return {
    slug,
    key,
    liveSection,
    title: String(article?.title ?? "").trim(),
    approved,
    live,
    correctUrl,
    givenUrl,
    blocks,
    imageCount,
    blocking,
    warnings: dedupedWarnings,
    /** `content/i18n/en.json` 에 넣을 수 있는 조각 */
    entry: {
      title: String(article?.title ?? "").trim(),
      summary: seoDescription,
      seoTitle,
      seoDescription,
      blocks,
      review,
    },
    review,
  };
}

/** 저장소의 한국어 Slug 목록 */
export function koSlugs(root = ROOT) {
  const snap = JSON.parse(fs.readFileSync(path.join(root, "notion-content.json"), "utf8"));
  return new Set((snap.rows ?? []).map((r) => String(r.Slug ?? "").trim()).filter(Boolean));
}

/**
 * 한국어 원문의 섹션(`__type` → 주소 접두사) — 영어 글을 **같은 섹션**에 만들어야 하기 때문입니다.
 * 예: `flexboard-storyboard-guide` 의 한국어 원문이 가이드라면 영어도 `/en/guide/` 입니다.
 * (대시보드는 이 구분이 없어 전부 `post` 로 안내해 404 를 만들었습니다)
 * @returns {Map<string, string>} slug → `post` | `notice` | `guide` | `qna`
 */
export function koSections(root = ROOT) {
  const snap = JSON.parse(fs.readFileSync(path.join(root, "notion-content.json"), "utf8"));
  const out = new Map();
  for (const row of snap.rows ?? []) {
    const slug = String(row.Slug ?? "").trim();
    const prefix = ROUTE_PREFIX[row.__type];
    if (slug && prefix && !out.has(slug)) out.set(slug, prefix);
  }
  return out;
}

/**
 * 영어 페이지가 실제로 만들어진 Slug — `slug` → 그 글이 있는 섹션들(`Set`).
 * 같은 slug 가 `post/` 가 아니라 `guide/` 에 살 수 있어서 섹션까지 봅니다
 * (예: `flexboard-storyboard-guide` 는 영어에서 `guide/` 입니다).
 */
export function liveEnSlugs(root = ROOT) {
  const out = new Map();
  for (const section of ["post", "notice", "guide", "qna"]) {
    const dir = path.join(root, "en", section);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!out.has(entry.name)) out.set(entry.name, new Set());
      out.get(entry.name).add(section);
    }
  }
  return out;
}

/** 게이트 결과 → Markdown 보고 */
export function toMarkdown(results, { date = new Date().toISOString().slice(0, 10) } = {}) {
  const L = [];
  const push = (s = "") => L.push(s);
  const pass = results.filter((r) => r.blocking.length === 0);
  push(`# MHW 영어 승인 → 허브 반영 게이트 — ${date}`);
  push();
  push(`승인 글 **${results.length}건** · 통과 **${pass.length}** · 보류 **${results.length - pass.length}**`);
  push();
  push("대시보드(`xconda-planning/marketing/mhw-articles.json`)의 `status: Published` 를 그대로 믿지 않고,");
  push("허브가 실제로 받아들일 수 있는지 확인한 결과입니다. **이 결과는 아무것도 게시하지 않습니다.**");
  push();
  push("| # | 글 | 승인 | 영어 페이지 | 게이트 |");
  push("|---|---|---|---|---|");
  results.forEach((r, i) => {
    push(`| ${i + 1} | ${r.title || r.slug} | ${r.approved ? "✅" : "—"} | ${r.live ? "있음" : "없음"} | ${r.blocking.length ? "❌ 보류" : "✅ 통과"} |`);
  });
  push();
  for (const r of results) {
    push(`## ${r.slug || "(slug 없음)"}`);
    push();
    push(`- 제목: ${r.title}`);
    push(`- 지금 공개 주소: ${r.correctUrl}`);
    if (r.givenUrl && r.givenUrl !== r.correctUrl) push(`- 대시보드 hubUrl: ${r.givenUrl} **(옛 표기)**`);
    push(`- 영어 페이지: ${r.live ? `있음(교체) — en/${r.liveSection}/` : "없음(신규)"}`);
    push(`- 변환된 블록: ${r.blocks.length}개 · 이미지 ${r.imageCount}개`);
    if (r.blocking.length) {
      push();
      push("**막는 이유**");
      push();
      for (const b of r.blocking) push(`- ❌ ${b}`);
    }
    if (r.warnings.length) {
      push();
      push("**경고**");
      push();
      for (const w of r.warnings) push(`- ⚠️ ${w}`);
    }
    push();
  }
  push("## 반영 순서 (사람이 하는 일)");
  push();
  push("1. `content/i18n/en.json › entries[\"post/<slug>\"]` 에 게이트 통과분을 넣습니다(`--write` 로 조각 생성).");
  push("2. 이미지 33장 등 노션 파일 블록은 **사람이 업로드**해야 합니다(현재 자동 반영 불가).");
  push("3. `npm run build` → 생성 페이지·사이트맵에 영어 주소가 생깁니다.");
  push("4. `npm run audit:en` 으로 404 목록에서 빠졌는지 확인합니다.");
  push("5. 노션 `Published` 체크·대시보드 승인과 **무관**하게, 영어는 위 1~3을 거쳐야 사이트에 나옵니다.");
  push();
  return `${L.join("\n")}`;
}

/* ------------------------------ CLI ------------------------------ */

function arg(argv, name, fallback = "") {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] ?? "") : fallback;
}

function main(argv) {
  const file = arg(argv, "--file");
  if (!file) {
    console.error("--file <mhw-articles.json> 이 필요합니다.");
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(path.resolve(file), "utf8"));
  const articles = Array.isArray(data?.articles) ? data.articles : [];
  const translations = JSON.parse(fs.readFileSync(path.join(ROOT, "content/i18n/en.json"), "utf8"));
  const ctx = { koSlugs: koSlugs(), koSectionOf: koSections(), liveEnPages: liveEnSlugs(), translations };
  const results = articles.map((a) => gateArticle(a, ctx));

  if (argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify({ results }, null, 2)}\n`);
    return;
  }
  if (argv.includes("--write")) {
    const allowUndeclared = argv.includes("--allow-undeclared");
    const blocked = results.filter((r) => r.blocking.length);
    if (blocked.length && !allowUndeclared) {
      console.error("게이트를 통과하지 못한 글이 있어 쓰지 않았습니다:\n" + blocked.map((r) => ` - ${r.slug}: ${r.blocking[0]}`).join("\n"));
      console.error("(그래도 쓰려면 --allow-undeclared)");
      process.exit(1);
    }
    const out = path.join(ROOT, "reports", `mhw-approval-gate-${new Date().toISOString().slice(0, 10)}.md`);
    fs.writeFileSync(out, toMarkdown(results));
    const patchFile = path.join(ROOT, "reports", `mhw-approval-patch-${new Date().toISOString().slice(0, 10)}.json`);
    const patch = {};
    for (const r of results) if (r.key) patch[r.key] = r.entry;
    fs.writeFileSync(patchFile, `${JSON.stringify(patch, null, 2)}\n`);
    console.log(`✔ ${path.relative(ROOT, out)}`);
    console.log(`✔ ${path.relative(ROOT, patchFile)} (content/i18n/en.json › entries 에 합칠 조각)`);
    return;
  }
  process.stdout.write(toMarkdown(results));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2));
}
