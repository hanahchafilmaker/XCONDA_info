#!/usr/bin/env node
/**
 * 영어 글 발행·번역 점검 (english article audit) — 2026-12-04
 *
 *   node scripts/english-article-audit.mjs              # 표로 출력
 *   node scripts/english-article-audit.mjs --md         # Markdown (reports/ 에 붙이기)
 *   node scripts/english-article-audit.mjs --write      # reports/english-article-audit-<날짜>.md 갱신
 *   node scripts/english-article-audit.mjs --json       # 기계용 JSON
 *   node scripts/english-article-audit.mjs --snapshot x.json   # 다른 스냅샷
 *
 * 왜 필요한가 — 2026-12-04 MHW(외부 SEO 대행)가 "허브 글 주소가 404"라고 보고했습니다.
 * 확인해 보니 글이 죽은 것이 아니라 **영어 번역본이 아직 없는 한국어 글**을 영어 주소
 * (`/en/post/…` · `www.xconda.ai/hub/post/…`)로 열려 한 경우였습니다. 그런데 그 사실을
 * 한눈에 보여 주는 도구가 없어, 매번 저장소를 뒤져야 했습니다.
 *
 * 이 스크립트가 답하는 것
 *   1) 어느 글이 영어로 **실제 공개**됐나 (사이트맵·생성 폴더 기준)
 *   2) 어느 글이 영어 번역이 **없나** (= 영어 주소로 열면 404)
 *   3) 검색 결과에서 잘리는 **SEO 제목(60자 초과)**, H1을 그대로 쓴 **설명 중복**
 *   4) 영어 DB·리뷰 목록에 넣으면 안 되는 **이동 스텁(301 안내 페이지)**
 *
 * 원칙
 *   - **읽기 전용.** 노션·스냅샷·생성물을 고치지 않습니다.
 *   - 판정 기준은 빌드와 같은 곳(`src/content/seo.js` · `src/content/classify.js`)을 씁니다.
 *     그래야 "이 글이 영어로 있나?"를 이 도구와 사이트가 같은 답으로 말합니다.
 *   - 문턱값은 `SEO_TITLE_MAX` · `SEO_DESCRIPTION_MAX` 상수 하나만 봅니다.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_SITE_URL,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  isEndedTitle,
  localeBaseUrl,
  routePrefixFor,
} from "../src/content/seo.js";
import { classifyType } from "../src/content/classify.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");

/** 번역 대상 언어 — `content/i18n/<언어>.json` */
export const TARGET_LANGS = ["en", "ja", "zh"];

/**
 * 영어 글의 **공개 주소**는 `hub.xconda.ai/en/…` 가 아니라 `www.xconda.ai/hub/…` 입니다
 * (2026-11-14 결정 · Cloudflare Worker 301). 근거는 `src/content/seo.js` 의 `LOCALE_BASE_URLS`.
 */
export const EN_PUBLIC_BASE = (localeBaseUrl("en") || "https://www.xconda.ai/hub/").replace(/\/?$/, "/");

/** 한국어 허브 주소 — 스냅샷의 섹션 키를 주소로 바꿀 때 씁니다. */
export const KO_SITE = DEFAULT_SITE_URL;

const text = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());

/** 이동 안내(301 스텁) 페이지인가 — `scripts/build-seo.mjs` 의 `redirectHtml()` 이 넣는 제목. */
export const REDIRECT_STUB_TITLE = "페이지가 이동했습니다";

/**
 * 생성된 HTML 한 장에서 점검에 필요한 값만 뽑습니다.
 * (정규식으로 <head> 만 봅니다 — 본문은 크기가 커서 읽지 않습니다.)
 * @param {string} html
 */
export function readPageMeta(html) {
  const head = String(html ?? "").slice(0, 20000);
  const title = /<title>([\s\S]*?)<\/title>/i.exec(head)?.[1]?.trim() ?? "";
  const description =
    /<meta\s+name="description"\s+content="([^"]*)"/i.exec(head)?.[1]?.trim() ??
    /<meta\s+content="([^"]*)"\s+name="description"/i.exec(head)?.[1]?.trim() ??
    "";
  const canonical = /<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(head)?.[1]?.trim() ?? "";
  return {
    title,
    description,
    canonical,
    isRedirectStub: title === REDIRECT_STUB_TITLE || /http-equiv="refresh"/i.test(head),
  };
}

/** HTML 엔티티 최소 복원 — 제목 비교·자수 계산용(`&amp;` 가 섞이면 길이가 어긋납니다). */
export function decodeEntities(value) {
  return String(value ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/**
 * 페이지 제목에서 사이트 접미어를 떼어 냅니다.
 * 예: "What is Flex Board? | Xconda Hub — Q&A, Guides and Notices" → "What is Flex Board?"
 * (영어 제목은 한국어와 달리 ` | 사이트명` 이 붙어 나옵니다.)
 */
export function shortTitle(title) {
  return decodeEntities(title).split(/\s+\|\s+/)[0].trim();
}

/** 파일 한 장을 안전하게 읽습니다(없으면 빈 문자열). */
function readIfExists(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

/**
 * 디스크에서 섹션별 글 폴더를 모읍니다.
 * @param {string} root 저장소 루트
 * @param {string} prefix 언어 접두어 ("" | "en/" | "ja/" | "zh/")
 * @returns {Map<string, {file: string, meta: object}>} 키 = `post/slug`
 */
export function collectPages(root, prefix) {
  const out = new Map();
  for (const section of ["post", "notice", "guide", "qna"]) {
    const dir = path.join(root, `${prefix}${section}`);
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const file = path.join(dir, entry.name, "index.html");
      const html = readIfExists(file);
      if (!html) continue;
      out.set(`${section}/${entry.name}`, { file, meta: readPageMeta(html) });
    }
  }
  return out;
}

/**
 * 스냅샷 행 → 섹션 키.
 *
 * ⚠️ `Type` 이 아예 없는 행은 **Q&A 표**입니다(`scripts/content-audit.mjs` 와 같은 판정).
 *    `classifyType` 은 값이 없으면 안전한 기본값(공지)으로 떨어지므로, 그 기본값을 여기 쓰면
 *    Q&A 117건이 전부 "공지"로 잘못 잡히고 주소(`/qna/…`)도 틀립니다.
 * @param {object} row
 */
export function sectionOf(row) {
  if (!text(row?.Type)) return "faq";
  return classifyType({ type: row.Type, category: row?.Category, link: row?.Link, tool: row?.Tool })?.type ?? "";
}

/**
 * 글 한 건 점검. (순수 함수 — 테스트에서 그대로 씁니다)
 *
 * @param {object} input
 * @param {object} input.row 스냅샷의 글 한 건
 * @param {Map<string, object>} input.translations 언어 → `content/i18n/<언어>.json`
 * @param {Map<string, Map<string, object>>} input.pages 언어 접두어 → `collectPages()` 결과
 * @returns {object} 점검 결과
 */
export function auditArticle({ row, translations, pages }) {
  const slug = text(row?.Slug);
  const section = sectionOf(row);
  const prefix = routePrefixFor(section); // post · notice · guide · qna
  const key = slug && prefix ? `${prefix}/${slug}` : "";

  const seoTitle = text(row?.["SEO 제목"]);
  const seoDescription = text(row?.["SEO 설명"]);
  const summary = text(row?.Summary);
  const title = text(row?.Title);

  // 사이트가 실제로 쓰는 제목 = SEO 제목 → 없으면 Title (build-seo 와 같은 순서)
  const pageTitle = seoTitle || title;
  // 사이트가 실제로 쓰는 설명 = SEO 설명 → Summary (build-seo 와 같은 순서)
  const pageDescription = seoDescription || summary;

  const issues = [];
  const push = (level, code, message) => issues.push({ level, code, message });

  if (!slug) push("error", "slug-missing", "Slug 가 비어 있어 주소가 없습니다(목록에만 노출)");
  if (!prefix) push("error", "section-unknown", `Type "${text(row?.Type)}" 에 주소 규칙이 없습니다`);

  // ── 제목·설명 길이 ─────────────────────────────────────────────
  if (pageTitle.length > SEO_TITLE_MAX) {
    push("warn", "title-too-long", `SEO 제목 ${pageTitle.length}자 (권장 ${SEO_TITLE_MAX}자 이하 — 검색 결과에서 잘림)`);
  }
  if (pageDescription.length > SEO_DESCRIPTION_MAX) {
    push("info", "description-too-long", `설명 ${pageDescription.length}자 (권장 ${SEO_DESCRIPTION_MAX}자 이하)`);
  }
  // H1 을 설명에 그대로 복사하면 스니펫·AI 인용에서 쓸 정보가 없습니다.
  if (pageDescription && title && pageDescription === title) {
    push("warn", "description-equals-title", "설명이 제목(H1)과 똑같습니다 — 검색 결과에 같은 문장이 두 번 나옵니다");
  }
  if (seoDescription && title && seoDescription === title) {
    push("warn", "seo-description-equals-title", "SEO 설명 칸이 제목과 같습니다(노션 원본에서 고칠 자리)");
  }
  if (seoTitle && title && seoTitle.includes(title)) {
    push("info", "seo-title-contains-h1", "SEO 제목이 H1을 그대로 품고 있습니다(중복 표현)");
  }
  if (isEndedTitle(title, seoTitle)) {
    push("info", "ended-promotion", "끝난 프로모션 글입니다 — 관련 글 목록에 노출될 수 있습니다");
  }

  // ── 번역 상태 (언어별) ─────────────────────────────────────────
  const langs = {};
  for (const lang of TARGET_LANGS) {
    const dict = translations.get(lang);
    const dictHit = Boolean(key && dict?.entries?.[key]);
    const pageHit = Boolean(key && pages.get(lang)?.has(key));
    const page = key ? pages.get(lang)?.get(key) : null;
    const stub = Boolean(page?.meta?.isRedirectStub);
    langs[lang] = {
      /** 번역 원고가 `content/i18n/<언어>.json` 에 있나 */
      inDict: dictHit,
      /** 그 언어 주소에 실제 페이지가 생성됐나 */
      built: pageHit && !stub,
      /** 생성된 페이지가 이동 안내(301 스텁)뿐인가 */
      stub,
      title: page?.meta?.title ?? "",
      description: page?.meta?.description ?? "",
      review: text(dict?.entries?.[key]?.review),
    };
  }

  // 한국어 주소에 실제 페이지가 있나 (생성물 기준)
  const koPage = pages.get("")?.get(key);
  if (key && !koPage) push("warn", "ko-page-missing", "한국어 주소 페이지가 아직 생성되지 않았습니다(빌드 전이거나 이동 스텁)");
  if (koPage?.meta?.isRedirectStub) push("info", "ko-redirect-stub", "한국어 주소가 다른 글로 이동합니다(중복 글 통합)");

  // 영어 주소로 열면 404 인가 — 이번 MHW 이슈의 핵심 판정.
  const enMissing = Boolean(key) && !langs.en.inDict && !langs.en.built;

  return {
    id: text(row?.id),
    title,
    slug,
    section,
    key,
    type: text(row?.Type) || "(Q&A)",
    date: text(row?.Date),
    koUrl: key ? `${KO_SITE}${key}/` : "",
    enUrl: key ? `${EN_PUBLIC_BASE}${key}/` : "",
    pageTitle,
    pageDescription,
    titleLength: pageTitle.length,
    descriptionLength: pageDescription.length,
    langs,
    enMissing,
    issues,
  };
}

/**
 * 스냅샷 전체 점검.
 * @param {object} snapshot `notion-content.json`
 * @param {{ root?: string, translations?: Map<string, object> }} [options]
 */
export function auditSnapshot(snapshot, { root = ROOT, translations } = {}) {
  const rows = Array.isArray(snapshot?.rows) ? snapshot.rows : [];
  const dicts = translations ?? loadTranslations(root);
  const pages = new Map([["", collectPages(root, "")]]);
  for (const lang of TARGET_LANGS) pages.set(lang, collectPages(root, `${lang}/`));

  const items = rows.map((row) => auditArticle({ row, translations: dicts, pages }));
  const withSlug = items.filter((i) => i.key);

  const count = (level) => items.reduce((n, i) => n + i.issues.filter((x) => x.level === level).length, 0);
  const languageSummary = {};
  for (const lang of TARGET_LANGS) {
    languageSummary[lang] = {
      total: withSlug.length,
      built: withSlug.filter((i) => i.langs[lang].built).length,
      // 네 칸은 서로 겹치지 않습니다 — 이동 스텁이 있는 주소는 404 가 아니므로 "번역 없음"에 넣지 않습니다.
      stubOnly: withSlug.filter((i) => i.langs[lang].stub && !i.langs[lang].built).length,
      inDictOnly: withSlug.filter((i) => i.langs[lang].inDict && !i.langs[lang].built && !i.langs[lang].stub).length,
      missing: withSlug.filter((i) => !i.langs[lang].inDict && !i.langs[lang].built && !i.langs[lang].stub).length,
    };
  }

  return {
    total: items.length,
    articles: items,
    languageSummary,
    summary: { errors: count("error"), warnings: count("warn"), infos: count("info") },
    enPages: [...pages.get("en").entries()]
      .filter(([, p]) => !p.meta.isRedirectStub)
      .map(([k, p]) => ({ key: k, url: `${EN_PUBLIC_BASE}${k}/`, title: shortTitle(p.meta.title), redirectStub: false })),
    enStubs: [...pages.get("en").entries()]
      .filter(([, p]) => p.meta.isRedirectStub)
      .map(([k, p]) => ({ key: k, url: `${EN_PUBLIC_BASE}${k}/`, title: shortTitle(p.meta.title), redirectStub: true })),
  };
}

/** `content/i18n/<언어>.json` 을 읽습니다. 없으면 빈 객체. */
export function loadTranslations(root = ROOT) {
  const out = new Map();
  for (const lang of TARGET_LANGS) {
    try {
      out.set(lang, JSON.parse(fs.readFileSync(path.join(root, "content/i18n", `${lang}.json`), "utf8")));
    } catch {
      out.set(lang, { entries: {} });
    }
  }
  return out;
}

/* ------------------------------ 출력 ------------------------------ */

const LEVEL_MARK = { error: "❌", warn: "⚠️", info: "ℹ️" };
const mdCell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

/**
 * Markdown 보고서. `reports/` 에 그대로 저장할 수 있는 형태로 만듭니다.
 * @param {ReturnType<typeof auditSnapshot>} result
 * @param {{ date?: string }} [options]
 */
export function toMarkdown(result, { date = new Date().toISOString().slice(0, 10) } = {}) {
  const L = [];
  const push = (s = "") => L.push(s);
  // Q&A 117건은 대부분 정책·크레딧 답변이라 "영어 글로 번역할 대상"과 성격이 다릅니다.
  // 리뷰 목록은 `post`·`notice`·`guide`(본문 글)만 세우고, Q&A 는 표에서 따로 셉니다.
  const isContent = (a) => ["blog", "news", "notice", "guide"].includes(a.section);
  const contentArticles = result.articles.filter((a) => a.key && isContent(a));
  const bySection = (key) => result.enPages.filter((p) => p.key.startsWith(`${key}/`)).length;
  const countEn = (list) => list.filter((a) => a.langs.en.built).length;

  push(`# 영어 글 발행·번역 점검 — ${date}`);
  push();
  push(
    `**전체 ${result.total}건** · 오류 ${result.summary.errors} · 경고 ${result.summary.warnings} · 참고 ${result.summary.infos}`,
  );
  push();
  push(
    "`notion-content.json`(노션 스냅샷)과 생성된 페이지(`post/` · `en/` …)·번역 원고(`content/i18n/`)를 **읽기만** 해서 만든 표입니다. " +
      "문턱값은 빌드와 같은 상수(`SEO_TITLE_MAX` = " +
      SEO_TITLE_MAX +
      "자, `SEO_DESCRIPTION_MAX` = " +
      SEO_DESCRIPTION_MAX +
      "자)를 씁니다.",
  );
  push();

  // 1장 — 이번 이슈(404)의 정체
  const enMissing = result.articles.filter((a) => a.enMissing);
  push("## 1. 영어 주소로 열면 404 가 나는 글 — 번역본이 없는 글");
  push();
  push(
    `영어 글의 공개 주소는 \`${EN_PUBLIC_BASE}\` 아래입니다(\`hub.xconda.ai/en/…\` 아님). ` +
      "번역 원고도 없고 생성된 영어 페이지도 없으면 그 주소는 **정상적으로 404** 입니다 — " +
      "주소가 바뀐 것도, 삭제된 것도 아니므로 301 리다이렉트를 만들 필요가 없습니다.",
  );
  push();
  push(`- 본문 글(블로그·뉴스·공지·가이드) **${contentArticles.length}건** 중 영어 공개 **${countEn(contentArticles)}건** · 영어 없음 **${contentArticles.length - countEn(contentArticles)}건**`);
  push(
    `- 영어 공개 합계 **${result.enPages.length}건** = 본문 글 ${bySection("post") + bySection("notice") + bySection("guide")}건 + Q&A ${bySection("qna")}건`,
  );
  push(`- 영어 폴더에 있으나 **이동 스텁(301 안내)** 인 글: **${result.enStubs.length}건** (6장)`);
  push(`- 전체(한국어 기준) Slug 없는 글: **${result.articles.filter((a) => a.issues.some((i) => i.code === "slug-missing")).length}건**`);
  push();
  if (enMissing.length) {
    push("| 섹션 | 제목 | slug | 한국어 주소(정상) | 영어 주소(404) |");
    push("|---|---|---|---|---|");
    for (const a of enMissing.slice(0, 40)) {
      push(`| ${mdCell(a.section)} | ${mdCell(a.title)} | \`${mdCell(a.slug)}\` | ${mdCell(a.koUrl)} | ${mdCell(a.enUrl)} |`);
    }
    if (enMissing.length > 40) push(`| … | (${enMissing.length - 40}건 생략 — \`--json\` 으로 전체 확인) | | | |`);
    push();
  }

  // 2장 — 언어별 현황
  push("## 2. 언어별 번역 현황 (Slug 가 있는 글 기준)");
  push();
  push("| 언어 | 대상 | 공개됨 | 번역 원고만 있음 | 이동 스텁뿐 | 번역 없음(= 그 주소는 404) |");
  push("|---|---|---|---|---|---|");
  for (const [lang, s] of Object.entries(result.languageSummary)) {
    push(`| ${lang} | ${s.total} | ${s.built} | ${s.inDictOnly} | ${s.stubOnly} | ${s.missing} |`);
  }
  push();

  // 3장 — 제목 길이
  const longTitles = result.articles
    .filter((a) => a.issues.some((i) => i.code === "title-too-long"))
    .sort((a, b) => b.titleLength - a.titleLength);
  push(`## 3. SEO 제목이 ${SEO_TITLE_MAX}자를 넘는 글 — ${longTitles.length}건`);
  push();
  push("검색 결과·AI 인용 카드에서 제목이 잘립니다. 노션 `SEO 제목` 칸을 줄이면 다음 빌드에 반영됩니다.");
  push();
  if (longTitles.length) {
    push(`| 자수 | 제목 | slug |`);
    push("|---|---|---|");
    for (const a of longTitles) push(`| ${a.titleLength} | ${mdCell(a.pageTitle)} | \`${mdCell(a.slug)}\` |`);
    push();
  }

  // 4장 — 설명 = 제목
  const dupDesc = result.articles.filter((a) =>
    a.issues.some((i) => i.code === "seo-description-equals-title" || i.code === "description-equals-title"),
  );
  push(`## 4. 설명이 제목과 똑같은 글 — ${dupDesc.length}건`);
  push();
  push("스니펫에 쓸 정보가 없어 클릭률·인용률이 떨어집니다. `SEO 설명` 에 **본문 요약 한두 문장**을 넣어 주세요.");
  push();
  if (dupDesc.length) {
    push("| 섹션 | 제목(=설명) | slug |");
    push("|---|---|---|");
    for (const a of dupDesc) push(`| ${mdCell(a.section)} | ${mdCell(a.title)} | \`${mdCell(a.slug)}\` |`);
    push();
  }

  // 5장 — 영어 공개 목록 (Notion 영어 DB·리뷰 대상)
  push("## 5. 영어로 실제 공개된 글 — 리뷰·영어 DB 링크에 쓸 주소");
  push();
  push("이 목록만 영어 리뷰 대상입니다. 아래 6장의 스텁 주소를 목록에 넣으면 그 자체가 404 안내 페이지가 됩니다.");
  push();
  push("| # | 공개 주소 | 제목 |");
  push("|---|---|---|");
  result.enPages.forEach((p, i) => push(`| ${i + 1} | ${mdCell(p.url)} | ${mdCell(p.title)} |`));
  push();

  // 6장 — 이동 스텁
  push("## 6. 영어 폴더에 있으나 **이동 스텁** 인 글 — 목록에 넣지 마세요");
  push();
  if (result.enStubs.length) {
    push("| 주소 | 실제로 보이는 것 |");
    push("|---|---|");
    for (const p of result.enStubs) push(`| ${mdCell(p.url)} | ${mdCell(p.title)} (다른 글로 이동) |`);
    push();
  } else {
    push("없습니다.");
    push();
  }

  // 6-2 — 끝난 프로모션
  const ended = result.articles.filter((a) => a.issues.some((i) => i.code === "ended-promotion"));
  push("## 6-2. 끝난 프로모션 글 — 영어로도 공개돼 있어 관련 글에 노출됩니다");
  push();
  push("MHW 11-14 지적(\"관련 글에 끝난 프로모션 노출\")과 같은 항목입니다. 내리거나 `(종료)` 표기를 유지하세요.");
  push();
  if (ended.length) {
    push("| 제목 | slug | 영어 공개 |");
    push("|---|---|---|");
    for (const a of ended) push(`| ${mdCell(a.title)} | \`${mdCell(a.slug)}\` | ${a.langs.en.built ? "예" : "아니오"} |`);
    push();
  } else {
    push("없습니다.");
    push();
  }

  // 6-3 — 언어별 404 주소 (ja·zh 포함)
  const missingByLang = {};
  for (const lang of TARGET_LANGS) missingByLang[lang] = contentArticles.filter((a) => !a.langs[lang].built && !a.langs[lang].inDict);
  push("## 6-3. 그 언어 주소로 열면 404 인 본문 글 — 언어별");
  push();
  push("`/ja/…` · `/zh/…` 도 같은 원리입니다(번역본이 없으면 404). 리뷰·검수 목록을 만들 때 이 주소를 쓰지 마세요.");
  push();
  push("| 언어 | 404 인 본문 글 | 공개된 본문 글 |");
  push("|---|---|---|");
  for (const lang of TARGET_LANGS) {
    push(`| ${lang} | ${missingByLang[lang].length} | ${contentArticles.length - missingByLang[lang].length} |`);
  }
  push();
  push(`<details><summary>영어 404 목록 펼치기 (${missingByLang.en.length}건)</summary>`);
  push();
  for (const a of missingByLang.en) push(`- \`${a.enUrl}\` — ${a.title}`);
  push();
  push("</details>");
  push();

  // 7장 — 글별 체크리스트
  push("## 7. 글별 체크리스트");
  push();
  push("| 섹션 | 제목 | 제목 자수 | 설명 자수 | en | ja | zh | 점검 |");
  push("|---|---|---|---|---|---|---|---|");
  const mark = (l) => (l.built ? "✅" : l.stub ? "↩️" : l.inDict ? "📝" : "—");
  for (const a of result.articles) {
    const flags = a.issues.map((i) => `${LEVEL_MARK[i.level] ?? ""} ${i.code}`).join(" ");
    push(
      `| ${mdCell(a.section)} | ${mdCell(a.title).slice(0, 48)} | ${a.titleLength} | ${a.descriptionLength} | ${mark(a.langs.en)} | ${mark(a.langs.ja)} | ${mark(a.langs.zh)} | ${mdCell(flags)} |`,
    );
  }
  push();
  push("범례: ✅ 공개됨 · 📝 번역 원고만 있음(빌드 전) · ↩️ 이동 스텁 · — 번역 없음(= 그 언어 주소는 404)");
  push();

  push("## 8. 다시 실행하는 방법");
  push();
  push("```bash");
  push("node scripts/english-article-audit.mjs            # 표로 보기");
  push("node scripts/english-article-audit.mjs --write    # 이 보고서 갱신");
  push("node scripts/english-article-audit.mjs --json     # 기계용");
  push("```");
  push();
  push("> 이 문서는 자동 생성물입니다. 손으로 고치지 말고 스크립트를 고친 뒤 다시 실행하세요.");
  push();
  return `${L.join("\n")}`;
}

/** 터미널용 요약 표 */
export function toText(result) {
  const L = [];
  const pad = (v, n) => String(v ?? "").padEnd(n);
  L.push(`영어 글 발행·번역 점검 — 전체 ${result.total}건 · 오류 ${result.summary.errors} · 경고 ${result.summary.warnings}`);
  L.push("");
  L.push("언어  대상  공개  원고만  스텁  없음");
  for (const [lang, s] of Object.entries(result.languageSummary)) {
    L.push(`${pad(lang, 5)} ${pad(s.total, 5)} ${pad(s.built, 5)} ${pad(s.inDictOnly, 7)} ${pad(s.stubOnly, 5)} ${s.missing}`);
  }
  L.push("");
  const problems = result.articles.filter((a) => a.issues.some((i) => i.level !== "info"));
  if (!problems.length) {
    L.push("경고·오류 없음");
    return `${L.join("\n")}\n`;
  }
  for (const a of problems) {
    L.push(`${a.section || "?"} · ${a.title}`);
    for (const i of a.issues) if (i.level !== "info") L.push(`   ${LEVEL_MARK[i.level]} ${i.message}`);
  }
  return `${L.join("\n")}\n`;
}

/* ------------------------------ CLI ------------------------------ */

function argValue(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : "";
}

function main(argv) {
  const snapshotPath = argValue(argv, "--snapshot") || path.join(ROOT, "notion-content.json");
  let snapshot;
  try {
    snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  } catch (err) {
    console.error(`스냅샷을 읽지 못했습니다: ${snapshotPath}\n${err.message}`);
    process.exit(1);
  }
  const result = auditSnapshot(snapshot, { root: ROOT });

  if (argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  if (argv.includes("--md") || argv.includes("--write")) {
    const md = toMarkdown(result);
    if (argv.includes("--write")) {
      const out = path.join(ROOT, "reports", `english-article-audit-${new Date().toISOString().slice(0, 10)}.md`);
      fs.writeFileSync(out, md);
      console.log(`✔ ${path.relative(ROOT, out)}`);
    } else {
      process.stdout.write(md);
    }
    return;
  }
  process.stdout.write(toText(result));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2));
}
