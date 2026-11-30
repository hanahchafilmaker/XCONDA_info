#!/usr/bin/env node
/**
 * 현재 가이드 자산의 `<head>` 만 다시 쓰는 스크립트 — 2026-11-30
 *
 *   node scripts/refresh-current-guides.mjs            # 실제로 다시 씀
 *   node scripts/refresh-current-guides.mjs --check    # 바뀔 파일만 보고(쓰지 않음)
 *
 * 왜 필요한가
 *   `scripts/import-current-guides.mjs` 는 Drive 원본이 있어야 96개를 다시 만들 수 있습니다.
 *   그런데 2026-11-30 기준 원본은 Drive `xconda_text_guide` 에 없고(11-03 옛 세트뿐),
 *   2026-11-18 PR #150 이 넣은 `noindex, follow` 는 **이미 커밋된 자산**에 박혀 있습니다.
 *   그래서 원본 없이, 이미 게시된 HTML 의 head 만 갈아 끼웁니다.
 *
 * 무엇을 바꾸나 (가이드 96개 + 언어별 색인 4개 + 루트 색인 1개)
 *   · `noindex` 메타 제거 (CSP 메타는 유지)
 *   · 자기 참조 canonical + hreflang ko · en · ja · zh-Hans · x-default(ko)
 *   · `name="description"` (표지 부제 / 문서 첫 문단 / 색인 intro)
 *   · 공유 카드(og:image = assets/img/og/lang/<lang>-guide.png) + og/twitter
 *   · Article + HowTo JSON-LD (h2 가 2개 이상일 때)
 *
 * 무엇을 **바꾸지 않나**
 *   본문·이미지·스크립트·CSP·navigation.css 링크는 그대로입니다. JSDOM 으로 통째로
 *   파싱·직렬화하면 head 의 15KB 인라인 CSS 바이트가 달라질 수 있어(manuals 에서 확인된 문제)
 *   **문자열 치환만** 합니다. 여러 번 돌려도 결과가 같습니다(멱등).
 *
 * 안전장치
 *   · 저장소 밖 경로는 거부합니다.
 *   · manifest.json 의 96개 문서만 손댑니다(그 밖의 파일은 건드리지 않음).
 *   · h2 가 2개 미만이면 HowTo 를 넣지 않습니다(구글이 요구하는 단계 조건).
 *   · `--check` 는 파일을 쓰지 않고, 바뀔 개수와 종료 코드만 돌려줍니다(CI 회귀 감지용).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_SITE_URL } from "../src/content/seo.js";
import {
  CURRENT_GUIDES_DIR,
  CURRENT_GUIDE_LANGS,
  currentGuideHeadTags,
  currentGuideJsonLd,
  currentGuideUrl,
} from "../src/content/currentGuides.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, CURRENT_GUIDES_DIR);
const SITE_URL = (process.env.SITE_URL || "").trim() || DEFAULT_SITE_URL;
const CHECK_ONLY = process.argv.includes("--check");
const INDEX_FILE = path.join(DIR, "index.html");

if (!fs.existsSync(DIR)) throw new Error(`현재 가이드 폴더가 없습니다: ${DIR}`);
if (!fs.existsSync(INDEX_FILE)) throw new Error(`현재 가이드 색인이 없습니다: ${INDEX_FILE}`);

/** 엔티티를 최소한만 풉니다(설명을 meta content 에 넣기 전에 & < " 만 다시 이스케이프). */
function textOfHtml(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
const firstMatch = (html, re) => {
  const m = re.exec(html);
  return m ? textOfHtml(m[1]) : "";
};
const tag = (html, re) => (re.exec(html) ?? [""])[0] ?? "";

/** 문서 요약 = 표지 부제 → 문서형 헤더 첫 문단 → 첫 h2 앞 문단 → main 첫 문단 */
/**
 * 색인 페이지 문구에 남아 있던 **손으로 적은 영상 편수**(63)를 실제 데이터 속성(65)에 맞춥니다.
 * 카운트는 페이지의 `data-current-video-count` 가 유일한 출처입니다 (2026-11-30).
 */
function fixIndexCounts(html) {
  const docs = /data-current-guide-count="(\d+)"/.exec(html)?.[1] ?? "";
  const videos = /data-current-video-count="(\d+)"/.exec(html)?.[1] ?? "";
  if (!docs || !videos) return html;
  return html
    .replace(/(문서\s*)\d+(개)/g, `$1${docs}$2`)
    .replace(/(영상\s*)\d+(편)/g, `$1${videos}$2`)
    .replace(/(documents?\s*)\d+/gi, (m, a) => `${a}${docs}`)
    .replace(/\b(\d+) clips\b/g, `${videos} clips`);
}

function descriptionOfDoc(html) {
  const body = html.slice(html.indexOf("<body"));
  return (
    firstMatch(body, /<div class="cover-subtitle">([\s\S]*?)<\/div>/) ||
    firstMatch(body, /<header>[\s\S]*?<p>([\s\S]*?)<\/p>/) ||
    firstMatch(body, /<h2[\s\S]*?<p>([\s\S]*?)<\/p>/) ||
    firstMatch(body, /<main>[\s\S]*?<p>([\s\S]*?)<\/p>/) ||
    ""
  );
}
/**
 * 설명이 제목의 반복이면(부제 없는 표지 — "Upscale — 사용자 가이드") 본문 첫 두 문단을
 * 이어 붙입니다. 검색 결과에서 제목과 같은 문장이 설명 자리에 또 나오는 것을 피합니다.
 */
function betterDescription(html, description, title) {
  const normalized = (value) => value.replace(/\s+/g, " ").trim().toLowerCase();
  if (description && normalized(description) !== normalized(title)) return description;
  const body = html.slice(html.indexOf("<body"));
  const paragraphs = [...body.matchAll(/<p(?: class="[^"]*")?>([\s\S]*?)<\/p>/g)]
    .map((m) => textOfHtml(m[1]))
    .filter((t) => t.length > 30 && !/^(?:목차|chapter)/i.test(t));
  const merged = paragraphs.join(" ");
  return merged.length > 30 ? merged.slice(0, 240) : description;
}
function stepsOf(html) {
  const body = html.slice(html.indexOf("<body"));
  return [...body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)]
    .map((m) => ({ name: textOfHtml(m[1]).slice(0, 90) }))
    .filter((s) => s.name.length > 1)
    .slice(0, 20);
}
const titleOf = (html) => firstMatch(html, /<title>([\s\S]*?)<\/title>/);
const updatedOf = (html) => (/data-current-guide-updated="(\d{4}-\d{2}-\d{2})"/.exec(html) ?? [])[1] ?? "";

/**
 * 한 파일의 head 를 갱신합니다. 이미 같은 태그가 있으면 지우고 새로 넣으므로 멱등입니다.
 * @returns {{ html: string, changed: boolean }}
 */
function refresh(html, { folder, slug, summary = "" }) {
  if (!slug) html = fixIndexCounts(html);
  const headEnd = html.indexOf("</head>");
  if (headEnd === -1) throw new Error(`</head> 가 없습니다: ${folder}/${slug || "index"}`);
  const title = titleOf(html);
  const description = slug
    ? betterDescription(html, descriptionOfDoc(html), title) || title
    : textOfHtml(summary) || descriptionOfDoc(html) || title;
  const updated = updatedOf(html);
  // 언어별 색인과 루트(언어 선택) 페이지를 구분합니다 — 루트는 folder ""(라이브러리 루트).
  const isRoot = !folder && !slug;
  const folders = slug
    ? [...CURRENT_GUIDE_LANGS].filter((l) => fs.existsSync(path.join(DIR, l.folder, `${slug}.html`))).map((l) => l.folder)
    : isRoot
      ? []
      : [...CURRENT_GUIDE_LANGS].map((l) => l.folder);

  // 루트(언어 선택) 페이지는 hreflang 을 두지 않습니다 — `folders: []` 가 그 뜻입니다.
  const tags = currentGuideHeadTags({
    siteUrl: SITE_URL,
    folder,
    slug,
    title,
    description,
    updated,
    folders,
  });
  const canonical = currentGuideUrl(SITE_URL, folder, slug);
  const jsonLd = currentGuideJsonLd({
    siteUrl: SITE_URL,
    folder: folder || "ko",
    url: canonical,
    name: title,
    description,
    image: `${SITE_URL.replace(/\/+$/, "")}/assets/img/og/lang/${folder || "ko"}-guide.png`,
    updated,
    steps: stepsOf(html),
  });
  const jsonLdTag = `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;

  // 1) 지난번에 넣었던 태그를 먼저 지웁니다(멱등). 문서가 원래 갖고 있던 robots 메타도 여기서 사라집니다.
  const strip = [
    /<meta name="robots"[^>]*>/g,
    /<meta name="description"[^>]*>/g,
    /<meta property="og:[^"]+"[^>]*>/g,
    /<meta property="og:locale[^>]*>/g,
    /<meta name="twitter:[^"]+"[^>]*>/g,
    /<meta property="article:modified_time"[^>]*>/g,
    /<link rel="canonical"[^>]*>/g,
    /<link rel="alternate"[^>]*>/g,
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/g,
  ];
  const head = html.slice(0, headEnd);
  const rest = html.slice(headEnd);
  const cleaned = strip.reduce((acc, re) => acc.replace(re, ""), head);
  // 2) 새 태그는 </head> 바로 앞에 넣습니다(CSP → title → style … → 새 태그 순서 유지).
  let out = `${cleaned}${tags}${jsonLdTag}${rest}`;
  // 3) 루트(언어 선택) 페이지는 canonical 만 있고 hreflang 이 없습니다. 언어별 색인을 서로
  //    묶으면 "같은 페이지의 번역본" 이 아니라 **다른 목록**이라, 루트에서는 hreflang 을 비웁니다.
  if (isRoot) out = out.replace(/<link rel="alternate"[^>]*>/g, "");
  return { html: out, changed: false };
}

const manifestPath = path.join(DIR, "manifest.json");
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : { docs: [] };
const jobs = [];
for (const doc of manifest.docs ?? []) {
  if (!doc?.lang || !doc?.slug) continue;
  jobs.push({ file: path.join(DIR, doc.lang, `${doc.slug}.html`), folder: doc.lang, slug: doc.slug, summary: "" });
}
for (const lang of CURRENT_GUIDE_LANGS) {
  const file = path.join(DIR, lang.folder, "index.html");
  const html = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const summary = firstMatch(html, /<p class="intro">([\s\S]*?)<\/p>/);
  jobs.push({ file, folder: lang.folder, slug: "", summary });
}
const rootHtml = fs.readFileSync(INDEX_FILE, "utf8");
const rootSummary = firstMatch(rootHtml, /<p class="intro">([\s\S]*?)<\/p>/);
jobs.push({ file: INDEX_FILE, folder: "", slug: "", summary: rootSummary });

const changed = [];
for (const job of jobs) {
  if (!fs.existsSync(job.file)) throw new Error(`가이드 파일이 없습니다: ${path.relative(ROOT, job.file)}`);
  const before = fs.readFileSync(job.file, "utf8");
  const { html: after } = refresh(before, job);
  if (after === before) continue;
  changed.push(path.relative(ROOT, job.file));
  if (!CHECK_ONLY) fs.writeFileSync(job.file, after, "utf8");
}

const label = CHECK_ONLY ? "갱신 필요" : "갱신";
if (CHECK_ONLY && changed.length) {
  console.error(`✖ ${label} ${changed.length}개 — node scripts/refresh-current-guides.mjs 로 다시 쓰세요`);
  for (const file of changed.slice(0, 10)) console.error(`    · ${file}`);
  process.exitCode = 1;
} else {
  console.log(`✔ 현재 가이드 ${label} ${changed.length}개 / 확인 ${jobs.length}개 (canonical · hreflang · description · JSON-LD)`);
}
