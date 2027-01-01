#!/usr/bin/env node
/* =============================================================================
 * Xconda허브 · 글별 정적 페이지 · 사이트맵 · robots.txt 생성기
 * -----------------------------------------------------------------------------
 * GitHub Pages 는 글 주소(/post/{slug}/)마다 서버 처리를 할 수 없으므로,
 * 노션 스냅샷(notion-content.json)을 읽어 **글마다 HTML 파일을 미리 만듭니다**.
 *
 *   post/{slug}/index.html     뉴스 · 블로그   (<title> · 메타 · canonical · OG · 트위터 카드 + 제목 · 요약 · 본문 HTML)
 *   notice/{slug}/index.html   공지
 *   qna/{slug}/index.html      Q&A
 *   guide/{slug}/index.html    툴 사용법 (노션 가이드 + src/content/stepGuides.*.json 의 글 — step-guide-pages.mjs)
 *   sitemap.xml                주소 조건을 통과한 글만 (게시 해제된 글은 다음 생성 때 빠집니다)
 *   robots.txt                 사이트맵 위치 안내 + /reports/ 색인 차단(사고 대응 문서)
 *   feed.xml                   RSS 2.0 피드 (최신 글 50건, 네이버 수집·신선도 신호)
 *   index.html                 홈 — 기본 메타 (한국어 문구는 src/content/seo.js 한 곳)
 *
 * 각 글 파일은 빌드된 앱 HTML(index.html)을 그대로 쓰고 <head> 와 #root 만 바꿉니다.
 * 앱이 로드되면 주소를 보고 그 글을 바로 엽니다 (src/content/ContentContext.tsx).
 *
 * 사용법
 *   node scripts/build-seo.mjs [--snapshot notion-content.json] [--root .] [--template index.html]
 * 환경 변수
 *   SITE_URL              허브 정식 주소 (끝 / 포함). 기본: src/content/seo.js 의 DEFAULT_SITE_URL
 *   GITHUB_STEP_SUMMARY   설정되어 있으면 Actions 요약 탭에도 결과를 남깁니다.
 * ========================================================================== */

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { SECTION_LABELS } from "../src/content/classify.js";
import { AUTHOR_EN_KEYS, AUTHOR_KEYS, COVER_KEYS, coverFromPageMap } from "../src/content/fields.js";
import { mentionIndex } from "../src/content/mentions.js";
import {
  normalizeBrandPages,
  normalizeBrandRow,
  normalizeBrandText,
  normalizeBrandTranslationsMap,
} from "../src/content/brand.js";
import { listingLinks, productLinks } from "../src/content/cta.js";
import { addStepGuidePages } from "./step-guide-pages.mjs";
import { blocksToHtml, cleanFaqBlocks, firstParagraphText, parseLegacyRecordMap } from "../src/content/body.js";
import {
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_SITE_URL,
  ORG_LOGO_PATH,
  SECTION_PAGES,
  ROUTE_PREFIX,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  SITE_NAME,
  WWW_URL,
  siteNameFor,
  absoluteUrl,
  appJsonLd,
  CRAWLER_UA_RE,
  articleJsonLd,
  escapeHtml,
  fileUrlOf,
  howToJsonLd,
  jsonLdGraph,
  listJsonLd,
  EXTRA_INDEX_PAGES,
  SITE_LANGS,
  hreflangAlternates,
  isEndedTitle,
  langAliasTarget,
  langByCode,
  localeBaseUrl,
  setLocaleBaseUrls,
  llmsTxt,
  localizedUrl,
  localizedOgImageUrl,
  localOgImageUrl,
  OG_LANG_MANIFEST_PATH,
  relatedArticles,
  ogManifestKey,
  OG_MANIFEST_PATH,
  modifiedDateOf,
  pickProp,
  resolveArticleMeta,
  robotsTxt,
  rssXml,
  routePathFor,
  seoEligibility,
  seoFieldsOf,
  siteMetaFor,
  sitemapXml,
  summarize,
  textOf,
} from "../src/content/seo.js";
import {
  CURRENT_GUIDES_DIR,
  currentGuideSitemapEntries,
} from "../src/content/currentGuides.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, "..");

/** 생성물로 소유하는 폴더 (빌드 때마다 통째로 다시 만듭니다) */
export const GENERATED_DIRS = ["post", "notice", "qna", "guide"];

/** 번역 페이지를 두는 언어 접두사 (`en/` `ja/` `zh/`) — SITE_LANGS 에서 가져옵니다 */
export const LOCALE_PREFIXES = SITE_LANGS.map((l) => l.prefix).filter(Boolean);

/**
 * 사이트맵에서 **빼는** 번역 섹션 — 언어별로 다릅니다. (2026-11-17 정책 변경)
 *
 * 배경: 2026-10-26 에는 `["qna"]` 하나로 **모든 언어**의 Q&A 를 뺐습니다. 근거는
 * "질문 한 줄 + 답변 두세 줄"짜리 얇은 페이지가 크롤 예산을 잡아먹는다는 것이었고,
 * 2026-11-10 Search Console 의 **"발견됨 - 현재 색인이 생성되지 않음 324건"** 이
 * 그 근거로 적혀 있었습니다.
 *
 * 그런데 2026-11-17 에 실제 영어 Q&A 73개를 재 보니 전제가 달라져 있었습니다:
 *   · 본문 평균 **151단어**(최소 106단어) — 100단어 미만 0건. 얇지 않습니다.
 *     (한국어 원문보다 길고, 도입 문단·출처·문의처가 모두 실려 있습니다)
 *   · `FAQPage` 구조화 데이터 · hreflang 9개 · 언어 전환 링크 · 관련 글 완비
 *   · 미해결 1건(답변 없이 출처만 보이던 문제)은 2026-11-14 MHW 검토 3순위에서 수정됨
 * 또한 영어 허브가 `www.xconda.ai/hub/` 로 옮겨져 **영어가 제품 사이트의 주 언어**가
 * 됐으므로, 영어 Q&A 는 크롤 예산을 아낄 대상이 아니라 **색인이 필요한 자산**입니다.
 *
 * 그래서 영어만 목록에서 빼고(**사이트맵에 포함**), 검수·품질 확인이 안 된 일본어·중국어는
 * 계속 뺍니다. ja·zh 를 넣으려면 `ja: ["qna"], zh: ["qna"]` 에서 지우면 됩니다.
 *
 * 페이지 자체는 어느 언어든 그대로 만듭니다(앱 화면 · hreflang · 내부 링크로 도달 가능).
 * 언어 코드가 없으면 빈 배열 = 그 언어는 아무 섹션도 빼지 않습니다.
 */
export const SITEMAP_SKIP_LOCALIZED_SECTIONS = { en: [], ja: ["qna"], zh: ["qna"] };

/**
 * 영문 원문 Q&A — 한국어 `/qna/` 에는 만들지 않고 영어 `/en/qna/` 에만 냅니다. (2026-12-12)
 * 목록·사이트맵·llms.txt 의 한국어 쪽에서도 빠집니다. 영문 본문은 content/i18n/en.json 에 있습니다.
 */
export const EN_ONLY_QNA_SLUGS = new Set([
  "best-ai-tools-for-short-films",
  "ai-previsualization-tool-for-directors",
  "runway-alternatives-for-professional-video-production",
  "ai-video-generation-platform-for-enterprise-teams",
  "consistent-characters-in-ai-video",
  "seedance-kling-veo-one-platform",
  "ai-storyboard-generator-from-script",
  "ai-video-platform-for-film-and-tv-studios",
  "ai-video-platform-for-marketing-teams-shared-projects",
  "best-korean-ai-video-platform",
  "best-ai-video-generator-for-filmmakers",
  "ai-tool-blocking-actors-camera-before-shooting",
  "plan-direct-generate-ai-video-in-one-place",
]);

/**
 * 언어별 주소 중 사이트맵에서 뺄 주소인가 (`/ja/qna/…` · `/ja/qna/`).
 * `siteUrl` 은 사이트 주소(끝 `/` 허용), `code` 는 언어 코드(ko·en·ja·zh).
 */
export function skipInSitemap(loc, siteUrl = DEFAULT_SITE_URL, code = "") {
  const base = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  if (!loc.startsWith(base)) return false;
  const [lang, section] = loc.slice(base.length).split("/");
  if (!LOCALE_PREFIXES.includes(`${lang}/`)) return false;
  // 호출 쪽이 언어 코드를 넘기면 그 값을, 아니면 주소에서 읽은 값을 씁니다.
  const langCode = code || lang;
  return (SITEMAP_SKIP_LOCALIZED_SECTIONS[langCode] ?? []).includes(section);
}

/**
 * 옮겨진 글의 옛 주소 → 새 주소 (사이트 기준 경로, 앞 슬래시 없음, 끝 슬래시 있음).
 * 노션에서 글을 내리거나 합칠 때 여기에 한 줄 추가하면, 옛 주소로 들어온 방문자와
 * 검색엔진이 새 글로 바로 이동합니다. GitHub Pages 는 서버 301 을 쓸 수 없어서
 * 0초 meta refresh + canonical + location.replace 로 대신합니다(구글은 영구 이동으로 처리).
 * 번역 주소(/en/ 등)도 같은 규칙으로 함께 만들어집니다.
 */
export const REDIRECTS = {
  "notice/welcome-credits-500/": "notice/welcome-credit-pause/", // 지급 공지 비공개 후에는 현재 정책으로 안내
  "post/xconda-open-100-credits/": "notice/welcome-credit-pause/", // 옛 '웰컴 크레딧 100' 글 주소 — 현재는 지급 중단 정책으로 안내
  "post/xconda-production-map/": "post/scenario-to-final-video/", // 2026-11-02 중복 글 통합
  "post/flexboard-storyboard-7-steps/": "guide/flexboard-storyboard-guide/", // 2026-11-02 가이드로 통합 (SNS 배포 글)
  "qna/korean-ai-video-service/": "qna/korean-language-ai-video-service/", // 2026-12-30 같은 질문의 중복 Q&A 통합

  "qna/best-ai-tools-for-short-films/": "en/qna/best-ai-tools-for-short-films/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-previsualization-tool-for-directors/": "en/qna/ai-previsualization-tool-for-directors/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/runway-alternatives-for-professional-video-production/": "en/qna/runway-alternatives-for-professional-video-production/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-video-generation-platform-for-enterprise-teams/": "en/qna/ai-video-generation-platform-for-enterprise-teams/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/consistent-characters-in-ai-video/": "en/qna/consistent-characters-in-ai-video/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/seedance-kling-veo-one-platform/": "en/qna/seedance-kling-veo-one-platform/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-storyboard-generator-from-script/": "en/qna/ai-storyboard-generator-from-script/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-video-platform-for-film-and-tv-studios/": "en/qna/ai-video-platform-for-film-and-tv-studios/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-video-platform-for-marketing-teams-shared-projects/": "en/qna/ai-video-platform-for-marketing-teams-shared-projects/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/best-korean-ai-video-platform/": "en/qna/best-korean-ai-video-platform/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/best-ai-video-generator-for-filmmakers/": "en/qna/best-ai-video-generator-for-filmmakers/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/ai-tool-blocking-actors-camera-before-shooting/": "en/qna/ai-tool-blocking-actors-camera-before-shooting/", // 2026-12-12 영문 전용 Q&A 로 이동
  "qna/plan-direct-generate-ai-video-in-one-place/": "en/qna/plan-direct-generate-ai-video-in-one-place/", // 2026-12-12 영문 전용 Q&A 로 이동
};

export function redirectHtml(targetUrl, htmlLang = "ko") {
  const u = escapeHtml(targetUrl);
  const js = JSON.stringify(targetUrl).replace(/</g, "\\u003c");
  return [
    "<!doctype html>",
    `<html lang="${escapeHtml(htmlLang)}"><head><meta charset="utf-8">`,
    "<title>페이지가 이동했습니다</title>",
    `<meta http-equiv="refresh" content="0; url=${u}">`,
    `<link rel="canonical" href="${u}">`,
    '<meta name="robots" content="noindex">',
    `<script>location.replace(${js} + location.search + location.hash);</script>`,
    "</head><body>",
    `<p>페이지가 이동했습니다. <a href="${u}">새 주소로 이동</a></p>`,
    "</body></html>",
    "",
  ].join("\n");
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/* ------------------------------ <head> 처리 ------------------------------ */

/**
 * 빌드된 HTML 의 <head> 에서 SEO 가 관리하는 태그를 걷어 내고 새 값을 넣습니다.
 * 여러 번 실행해도 결과가 같습니다(멱등). 앱 스크립트·스타일 등 나머지는 건드리지 않습니다.
 */
export function applyHead(template, head) {
  let html = template;
  html = html.replace(/[ \t]*<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->[ \t]*\r?\n?/g, "");
  html = html.replace(/[ \t]*<title>[\s\S]*?<\/title>[ \t]*\r?\n?/i, "");
  html = html.replace(/[ \t]*<meta\s+name="description"[^>]*>[ \t]*\r?\n?/gi, "");
  html = html.replace(/[ \t]*<link\s+rel="canonical"[^>]*>[ \t]*\r?\n?/gi, "");
  html = html.replace(/[ \t]*<meta\s+(?:property|name)="(?:og|twitter|article):[^"]*"[^>]*>[ \t]*\r?\n?/gi, "");
  // 개발 진입점 전용 meta — dev.html 은 저장소 루트에 커밋되어 /dev.html 로도 열리므로
  // noindex 를 두는데, 빌드 결과(index.html)가 물려받으면 **홈페이지가 검색에서 빠집니다**.
  // `<!-- DEV-ONLY:START --> … <!-- DEV-ONLY:END -->` 블록과 `data-dev-only` meta 를 지웁니다.
  html = html.replace(/[ \t]*<!-- DEV-ONLY:START[\s\S]*?<!-- DEV-ONLY:END -->[ \t]*\r?\n?/g, "");
  html = html.replace(/[ \t]*<meta\b[^>]*\bdata-dev-only\b[^>]*>[ \t]*\r?\n?/gi, "");
  const headEnd = "</head>";
  if (!html.includes(headEnd)) throw new Error("템플릿에 </head> 가 없습니다");
  // 함수형 치환 — 제목·본문에 $ 기호가 있어도 특수 치환 패턴으로 해석되지 않게 합니다.
  return html.replace(headEnd, () => `    <!-- SEO:START -->\n${head}\n    <!-- SEO:END -->\n  ${headEnd}`);
}

/* ------------------------------ 공용 자산 분리 ------------------------------ */

/**
 * 단일 파일 빌드(`vite-plugin-singlefile`)가 index.html 안에 인라인으로 넣은
 * **JS·CSS 를 공용 파일로 분리**합니다.
 *
 * 배경: 인라인 번들은 약 447KB(JS) + 46KB(CSS)이고, 글마다 같은 내용이 복사되어
 * 100개 페이지 × 약 490KB ≈ 49MB 가 저장소·전송에 실렸습니다. 크롤러 입장에서는
 * 페이지마다 같은 바이트를 다시 받는 셈이라 크롤 예산·LCP 에 불리합니다.
 * → `assets/app.js` · `assets/app.css` 한 벌로 빼고, 모든 페이지가 그 주소를 가리킵니다.
 *   (페이지 주소 깊이가 달라도 되도록 사이트 기준 절대 주소를 씁니다)
 *
 * 이미 분리된 템플릿(빌드 결과 index.html)을 다시 넣어도 아무 것도 하지 않습니다(멱등).
 *
 * 2026-12-03 — 주소에 버전(`?v=`)을 붙입니다.
 *   번들 주소가 `assets/app.js` 처럼 고정돼 있으면, 배포 뒤에도 브라우저·CDN 이 옛 파일을
 *   계속 줄 수 있습니다(실제로 색을 바꾼 뒤에도 모바일에서 옛 버튼이 보였습니다).
 *   내용이 바뀌면 주소도 바뀌므로 캐시가 자동으로 무효화됩니다. 내용이 같으면 값도 같습니다.
 */
export function assetVersion(content) {
  return createHash("sha256").update(String(content)).digest("hex").slice(0, 8);
}

export function externalizeAssets(template, siteUrl = DEFAULT_SITE_URL) {
  const base = absoluteUrl(siteUrl, "");
  let html = template;
  let js = null;
  let css = null;

  const script = /<script type="module" crossorigin>([\s\S]*?)<\/script>/.exec(html);
  if (script) {
    js = script[1];
    html = html.replace(script[0], () => `<script type="module" crossorigin src="${base}assets/app.js?v=${assetVersion(js)}"></script>`);
  }
  const style = /<style rel="stylesheet" crossorigin>([\s\S]*?)<\/style>/.exec(html);
  if (style) {
    css = style[1];
    html = html.replace(style[0], () => `<link rel="stylesheet" href="${base}assets/app.css?v=${assetVersion(css)}" />`);
  }
  return { template: html, js, css };
}

/**
 * 앱 번들(`assets/app.js` · `assets/app.css` · preload) 참조를 **사이트 절대 주소**로 바꿉니다.
 * -----------------------------------------------------------------------------
 * `/hub/*` 프록시는 경로를 `hub.xconda.ai/en/*` 로 넘기는데 `en/assets/` 는 가벼운 이미지만
 * 담은 사본이라 `/hub/assets/app.js` 는 404 가 됩니다. 그 404 는 제품 사이트의 catch-all 로
 * 떨어져 **200 + 앱 셸 HTML** 이 오고, 브라우저는 모듈 스크립트로 HTML 을 실행하지 못합니다.
 * 그러면 영어 허브는 JS 없이 **빈 화면**이 됩니다(2026-11-17 방지).
 *
 * 페이지 주소 깊이와 무관하게 같은 번들을 쓰도록 사이트 기준 절대 주소를 씁니다.
 * 이미 절대 주소인 참조는 건드리지 않으므로 여러 번 실행해도 결과가 같습니다(멱등).
 */
export function absoluteAssetRefs(html, siteUrl = DEFAULT_SITE_URL) {
  const base = absoluteUrl(siteUrl, "");
  return String(html).replace(
    /(\s(?:src|href)=")(?:\.?\/)?(assets\/app\.(?:js|css))(\?[^"]*)?"/g,
    (whole, prefix, rel, query) => `${prefix}${base}${rel}${query ?? ""}"`
  );
}

/** 언어별 번역 파일 위치 — 사람이 검수한 번역만 여기에 둡니다. */
export const I18N_DIR = "content/i18n";

/**
 * `content/i18n/*.json` 을 읽어 `{ en: {...}, ja: {...} }` 로 돌려줍니다.
 * 파일이 없거나 깨졌으면 그 언어는 건너뛰고 경고만 남깁니다(빌드는 계속).
 */
export function loadTranslations(root) {
  const dir = path.join(root, I18N_DIR);
  const out = {};
  const warnings = [];
  if (!fs.existsSync(dir)) return { translations: out, warnings };
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith(".json")) continue;
    const code = name.replace(/\.json$/, "");
    if (!langByCode(code) || code === "ko") continue;
    try {
      const data = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
      if (!data?.entries || typeof data.entries !== "object") throw new Error("entries 가 없습니다");
      out[code] = { ...data, lang: code };
    } catch (e) {
      warnings.push(`${I18N_DIR}/${name} 를 읽지 못했습니다: ${e?.message ?? e}`);
    }
  }
  return { translations: out, warnings };
}

/**
 * 챗봇용 가벼운 번역 — Q&A·공지·가이드 글의 제목과 요약(답변)만 남깁니다(본문 blocks·블로그 글 제외).
 * @returns {{ entries: Record<string, { title: string, summary: string }> }}
 */
export function chatTranslationsOf(dict) {
  const entries = {};
  for (const [key, e] of Object.entries(dict?.entries ?? {})) {
    if (!/^(qna|notice|guide)\//.test(key)) continue;
    const title = String(e?.title ?? "").trim();
    const summary = String(e?.summary ?? "").trim();
    if (title && summary) entries[key] = { title, summary };
  }
  return { entries };
}

/** 영어 홈 카드용 — 검수된 제목과 요약만(블로그 · 뉴스 포함, 본문 제외). src/content/approvedCards.ts 가 읽습니다. */
export function cardTranslationsOf(dict) {
  const entries = {};
  for (const [key, e] of Object.entries(dict?.entries ?? {})) {
    const title = normalizeBrandText(String(e?.title ?? "").trim());
    const summary = normalizeBrandText(String(e?.summary ?? "").trim());
    if (title && summary) entries[key] = { title, summary };
  }
  return { entries };
}

/* ------------------------------ 번역 본문(blocks) ------------------------------
 * 번역 파일(`content/i18n/<언어>.json`)의 `entries[키].blocks` 는 **사람이 쓰는 최소 형식**입니다.
 * 노션 블록 구조를 그대로 번역하지 않고 아래 형식만 받습니다(번역가가 다루기 쉬운 형태).
 *   {"type":"p" | "h2" | "h3" | "quote", "text":"..."} · {"type":"ul" | "ol", "items":["...", "..."]}
 * 본문 이미지는 번역하지 않습니다 — 한국어 원문의 이미지를 **같은 위치**에 자동으로 넣습니다.
 * 단, 번역문에 img 블록이 이미 있으면(승인 파이프라인이 넣은 로컬 자산) 그 이미지를
 * 쓰고 원문 이미지는 합치지 않습니다(mergeLocalizedBlocks 참고). img 의 src 는
 * localizeImageBlocks 가 검사합니다(assets/en/ 상대 경로 또는 https 만).
 * ------------------------------------------------------------------------ */
export const LOCALIZED_BLOCK_TYPES = ["p", "h2", "h3", "ul", "ol", "quote", "table", "callout", "code", "todo", "img"];

/**
 * 번역문의 **굵게** 표기와 줄바꿈을 렌더러가 이해하는 rich text 로 바꿉니다.
 * 번역가에게 마크다운 전체를 요구하지 않고, 원문 강조(「입력」「쓰는 도구」 등)만
 * 잃지 않도록 `**…**` 한 가지만 지원합니다. 줄바꿈은 그대로 두면 `<br>` 이 됩니다.
 */
export function localizedRichText(value) {
  return String(normalizeBrandText(String(value ?? "")))
    .split(/(\*\*[^*\n]+\*\*)/g)
    .filter((part) => part !== "")
    .map((part) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4
        ? { text: part.slice(2, -2), bold: true }
        : { text: part },
    );
}

/** 번역 본문 블록의 형식 문제를 문자열 목록으로 돌려줍니다(비어 있으면 정상). */
export function localizedBlockProblems(blocks) {
  if (blocks == null) return [];
  if (!Array.isArray(blocks)) return ["blocks 가 배열이 아닙니다"];
  const problems = [];
  blocks.forEach((block, index) => {
    const at = `blocks[${index}]`;
    if (!block || typeof block !== "object") {
      problems.push(`${at}: 객체가 아닙니다`);
      return;
    }
    if (!LOCALIZED_BLOCK_TYPES.includes(block.type)) {
      problems.push(`${at}: 지원하지 않는 type(${block.type}) — ${LOCALIZED_BLOCK_TYPES.join(" · ")} 만 됩니다`);
      return;
    }
    if (block.type === "ul" || block.type === "ol") {
      if (!Array.isArray(block.items) || block.items.length === 0) {
        problems.push(`${at}: ${block.type} 에 items 배열이 필요합니다`);
        return;
      }
      if (block.items.some((item) => typeof item !== "string" || !item.trim())) {
        problems.push(`${at}: items 원소는 비어 있지 않은 문자열이어야 합니다`);
      }
      return;
    }
    // 체크리스트 — 항목 문자열 배열
    if (block.type === "todo") {
      if (!Array.isArray(block.items) || block.items.length === 0) {
        problems.push(`${at}: todo 에 items 배열이 필요합니다`);
        return;
      }
      if (block.items.some((item) => typeof item !== "string" || !item.trim())) {
        problems.push(`${at}: todo items 원소는 비어 있지 않은 문자열이어야 합니다`);
      }
      return;
    }
    // 코드/도식 — 파이프라인 그림처럼 고정폭으로 보여 줄 글
    if (block.type === "code") {
      if (typeof block.text !== "string" || !block.text.trim()) problems.push(`${at}: code 에 text 가 필요합니다`);
      return;
    }
    // 콜아웃(아이콘 + 한 덩어리 글) — 원문의 📌 · ⚠️ · 💡 안내 상자
    if (block.type === "callout") {
      if (typeof block.text !== "string" || !block.text.trim()) problems.push(`${at}: callout 에 text 가 필요합니다`);
      if (block.icon != null && typeof block.icon !== "string") problems.push(`${at}: callout 의 icon 은 문자열이어야 합니다`);
      return;
    }
    // 표 — 번역가는 `rows: [["칸","칸"], …]` 처럼 문자열 2차원 배열만 씁니다.
    if (block.type === "table") {
      if (!Array.isArray(block.rows) || block.rows.length === 0) {
        problems.push(`${at}: table 에 rows 배열이 필요합니다`);
        return;
      }
      if (!block.rows.every((row) => Array.isArray(row) && row.length > 0)) {
        problems.push(`${at}: table 의 각 행은 문자열 배열이어야 합니다`);
        return;
      }
      // 칸 하나가 비는 것은 정상입니다(표 왼쪽 위 모서리 칸). 형식만 봅니다.
      if (block.rows.some((row) => row.some((cell) => typeof cell !== "string"))) {
        problems.push(`${at}: table 칸은 문자열이어야 합니다`);
        return;
      }
      const width = block.rows[0].length;
      if (block.rows.some((row) => row.length !== width)) {
        problems.push(`${at}: table 의 모든 행은 같은 칸 수여야 합니다(${width}칸)`);
      }
      return;
    }
    // 이미지 — 번역문에 직접 들어간 로컬 자산(승인 파이프라인). src 필수.
    // localizeImageBlocks 가 src 를 한 번 더 검사합니다(assets/en/ 또는 https 만).
    if (block.type === "img") {
      if (typeof block.src !== "string" || !block.src.trim()) problems.push(`${at}: img 에 src 가 필요합니다`);
      if (block.caption != null && typeof block.caption !== "string") problems.push(`${at}: img 의 caption 은 문자열이어야 합니다`);
      return;
    }
    if (typeof block.text !== "string" || !block.text.trim()) problems.push(`${at}: text 가 비어 있습니다`);
  });
  return problems;
}

/**
 * 번역 블록 + 한국어 원문 이미지 → 렌더 가능한 블록 배열.
 * `images` 는 `{ after, src, caption }` 이고, `after` 는 그 이미지 **앞에 있던 글 블록 수**입니다.
 * 번역문의 블록 수가 모자라면 마지막에 붙입니다(이미지가 사라지지 않게).
 */
export function mergeLocalizedBlocks(blocks, images = []) {
  const allowed = [...LOCALIZED_BLOCK_TYPES, "img"]; // img 는 아래 localizeImageBlocks 가 검사합니다
  const list = localizeImageBlocks((Array.isArray(blocks) ? blocks : []).filter((b) => b && allowed.includes(b.type)));
  // 번역문에 이미지가 직접 들어 있으면(승인 파이프라인의 로컬 자산) 원문 이미지를
  // 합치지 않습니다 — 합치면 같은 그림이 두 번 나옵니다.
  if (list.some((b) => b.type === "img")) return list.map(stripBlockOrder);
  if (!images.length) return list.map(stripBlockOrder);
  const out = [];
  const buckets = new Map();
  for (const media of images) {
    const at = Math.max(0, Math.min(list.length, Number(media.after) || 0));
    if (!buckets.has(at)) buckets.set(at, []);
    buckets.get(at).push(media);
  }
  list.forEach((block, index) => {
    for (const media of buckets.get(index) ?? []) out.push(mediaBlock(media));
    out.push(stripBlockOrder(block));
  });
  for (const media of buckets.get(list.length) ?? []) out.push(mediaBlock(media));
  return out;
}

/** {after, block} 또는 옛 모양 {after, src, caption} 둘 다 받습니다. */
const mediaBlock = (media) => media.block ?? { type: "img", src: media.src, caption: media.caption || undefined };

/**
 * 노션 영어 DB 동기화(2026-12-04)로 들어온 **본문 이미지 블록**을 살립니다.
 *
 * ▸ 번역 파일 형식(`LOCALIZED_BLOCK_TYPES`)은 원래 이미지를 받지 않습니다 — 이미지는 한국어 원문
 *   위치를 따라 자동으로 들어갑니다. 그런데 영어 글은 한국어 원문과 사진이 다를 수 있어(영어판
 *   전용 컷) `img` 를 허용합니다. 형식 검사(`localizedBlockProblems`)는 그대로 두고, 렌더 직전
 *   `mergeLocalizedBlocks` 에서만 통과시킵니다.
 * ▸ 안전: `assets/en/` 안의 상대 경로 또는 https 주소만. `javascript:`·`data:` 등은 버립니다.
 */
export function localizeImageBlocks(blocks) {
  return blocks.flatMap((block) => {
    if (block?.type !== "img") return [block];
    const src = String(block.src ?? "").trim();
    const safe = /^assets\/en\/[\w./-]+\.(png|jpe?g|webp|gif)$/i.test(src) || /^https:\/\//i.test(src);
    if (!safe) return [];
    return [{ type: "img", src, caption: String(block.caption ?? "").trim() || undefined }];
  });
}

/** `{type,text}` / `{type,items}` 만 남깁니다(여분 키가 렌더러로 새지 않게). */
function stripBlockOrder(block) {
  // 본문 이미지(영어판 전용 컷)는 rich text 가 아니라 src/caption 을 그대로 넘깁니다.
  if (block.type === "img") {
    return { type: "img", src: block.src, caption: block.caption || undefined };
  }
  if (block.type === "ul" || block.type === "ol") {
    return { type: block.type, items: block.items.map((i) => localizedRichText(i)) };
  }
  // 표는 렌더러(src/content/body.js)가 쓰는 모양으로 바꿔 넘깁니다 — 칸은 rich text 배열.
  if (block.type === "table") {
    return {
      type: "table",
      rows: block.rows.map((row) => ({ cells: row.map((cell) => localizedRichText(cell)) })),
    };
  }
  if (block.type === "callout") {
    return { type: "callout", icon: String(block.icon ?? ""), color: "default", text: localizedRichText(block.text) };
  }
  if (block.type === "todo") {
    return { type: "todo", items: block.items.map((item) => ({ text: localizedRichText(item), checked: false })) };
  }
  if (block.type === "code") {
    // 언어명은 클래스로 들어가므로 공백이 있으면 넣지 않습니다(plain text 등).
    const lang = String(block.language ?? "");
    return { type: "code", text: String(block.text), language: /^[\w+#.-]+$/.test(lang) ? lang : "" };
  }
  return { type: block.type, text: localizedRichText(block.text) };
}

/**
 * 글이 든 블록인지. 원문(노션) 블록은 rich text 배열이고, 콜아웃은 본문이 children 에 들어 있습니다.
 * 빈 문단·빈 인용은 구조 비교에서 빼기 위해 씁니다.
 */
export function blockHasText(block) {
  if (!block) return false;
  if (["table", "ul", "ol", "code", "todo"].includes(block.type)) return true;
  const text = block.text;
  if (Array.isArray(text)) return text.some((seg) => String(seg?.text ?? "").trim());
  if (String(text ?? "").trim()) return true;
  if (block.type === "callout") {
    return (block.children ?? []).some((c) => {
      const t = c?.text;
      if (Array.isArray(t)) return t.some((seg) => String(seg?.text ?? "").trim());
      return Boolean(String(t ?? "").trim());
    });
  }
  return false;
}

/** 한국어 원문 블록 → 본문 이미지 위치 목록(`after` = 앞에 있는 글 블록 수) */
export function bodyImagesOf(blocks = []) {
  const out = [];
  let textBlocks = 0;
  for (const block of blocks ?? []) {
    if (block?.type === "img" && block.src) out.push({ after: textBlocks, src: block.src, caption: block.caption });
    else if (block?.type !== "video") textBlocks += 1;
  }
  return out;
}

const plainTextOf = (value) =>
  typeof value === "string" ? value : Array.isArray(value) ? value.map((seg) => String(seg?.text ?? "")).join("") : "";

/**
 * 번역이 필요한 블록인가 — 이모지·링크·해시태그만 있는 인용(엑스 게시글 조각)이나
 * 이미지 캡션용 빈 콜아웃은 번역 파일에 넣지 않습니다.
 */
export function needsTranslation(block) {
  if (!block) return false;
  if (block.type === "ul" || block.type === "ol" || block.type === "todo") return (block.items ?? []).length > 0;
  if (block.type === "table") return true;
  const text = block.text;
  let raw = typeof text === "string" ? text : Array.isArray(text) ? text.map((seg) => String(seg?.text ?? "")).join("") : "";
  if (block.type === "callout" && !raw.trim()) raw = (block.children ?? []).map((c) => plainTextOf(c?.text)).join(" ");
  const rest = raw
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#@][\w-]+/g, " ")
    .replace(/xconda\.ai/gi, " ")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Component}\p{S}\p{P}\s]/gu, "");
  return rest.length > 0;
}

/**
 * 2단 배치(`column_list` · `column`)를 풀어 한 줄로 만듭니다.
 * 번역가는 2단 배치를 다루지 않고, 글은 글대로 옮기고 이미지·영상은 원문 자리에 그대로 넣습니다.
 */
export function flattenBlocks(blocks = []) {
  const out = [];
  for (const block of blocks ?? []) {
    if (!block) continue;
    if (block.type === "column_list" || block.type === "column") out.push(...flattenBlocks(block.children ?? []));
    else out.push(block);
  }
  return out;
}

/** 번역하지 않고 원문 그대로 옮기는 블록(이미지·영상·첨부) */
export const MEDIA_BLOCK_TYPES = ["img", "video", "file", "audio", "pdf"];

/**
 * 한국어 원문 블록 → 원문 그대로 옮길 미디어 위치 목록.
 * `after` = 그 미디어 **앞에 있던 번역 대상 블록 수**(2단 배치는 펼친 뒤 셉니다).
 */
export function bodyMediaOf(blocks = []) {
  const out = [];
  let textBlocks = 0;
  for (const block of flattenBlocks(blocks)) {
    if (MEDIA_BLOCK_TYPES.includes(block.type)) out.push({ after: textBlocks, block });
    // 구분선처럼 글자가 없는 블록은 번역 파일에 없으므로 자리 계산에서도 빼야 합니다.
    else if (blockHasText(block)) textBlocks += 1;
  }
  return out;
}

/**
 * 번역 페이지용 템플릿 — 앱 번들을 **떼어 냅니다**.
 * 영어·일본어·중국어 페이지는 번역문 정적 HTML 만 서빙합니다. 앱을 함께 싣으면
 * React 가 정적 본문을 지우고 한국어 화면을 그려서, /en/ 주소에 한국어가 뜹니다.
 */
export function staticOnlyTemplate(template, { keepApp = false } = {}) {
  const html = template;
  // Static translations carry their own complete styles; do not inherit React/Tailwind resets.
  // keepApp: 그 언어의 **홈**은 앱 화면으로 띄웁니다(2026-11-17 하이브리드). 그러면 앱 번들이
  // 인라인 스타일을 덮어써야 하므로 앱 CSS·JS 를 남깁니다(글 페이지는 계속 문서형).
  // keepApp 이면 앱 스크립트·스타일을 둘 다 남깁니다(홈 = 앱 화면).
  const stripped = keepApp
    ? html
    : html
        .replace(/\s*<link\b[^>]*href="[^"]*assets\/app\.css[^"]*"[^>]*>/g, "")
        .replace(/\s*<script type="module"[^>]*src="[^"]*assets\/app\.js[^"]*"[^>]*><\/script>/g, "")
        .replace(/\s*<script type="module" crossorigin>[\s\S]*?<\/script>/g, "");
  return stripped;
}

/** `<html lang="ko">` → 원하는 언어 코드로 (없으면 그대로) */
export function applyHtmlLang(html, htmlLang) {
  return html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${htmlLang}"`);
}

/* ------------------------------ 번역 페이지 보강 (2026-11-14) ------------------------------ *
 * MHW 이의 제기 검토에서 확인된 영어 페이지의 약점을 템플릿에서 고칩니다.
 *   ① 도입 문단 누락 → 요약(Summary 번역)을 본문 앞에 싣습니다(한국어 페이지와 같은 구성)
 *   ② 소제목이 <p> → 목록 앞의 짧은 한 줄·굵은 한 줄을 <h2> 로 올립니다
 *   ③ 날짜·글쓴이 없음 → 작성·수정일과 그 언어의 글쓴이 표기를 보여 줍니다
 *   ④ 끝난 행사 노출 → 「관련 글」에서 빼고, 그 글에는 종료 안내를 붙입니다
 * ------------------------------------------------------------------------------------------ */

/** 언어별 기본 문구 — 번역 파일 `ui` 에 같은 키가 있으면 그 값이 우선합니다. */
export const LOCALIZED_UI_DEFAULTS = {
  en: { published: "Published", updated: "Updated", team: "Xconda Team", related: "Related", ended: "This promotion has ended. The page is kept for reference." },
  ja: { published: "公開", updated: "更新", team: "Xconda チーム", related: "関連記事", ended: "このプロモーションは終了しました。記録として残しています。" },
  zh: { published: "发布", updated: "更新", team: "Xconda 团队", related: "相关文章", ended: "该促销活动已结束。本页仅作记录保留。" },
};

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** `2026-10-20` → 그 언어의 날짜 표기. 형식이 아니면 빈 문자열. (Intl 을 쓰지 않아 실행 환경과 무관합니다) */
export function localizedDate(code, iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!m) return "";
  const [, y, mo, d] = m;
  if (code === "en") return `${EN_MONTHS[Number(mo) - 1] ?? mo} ${Number(d)}, ${y}`;
  if (code === "ja" || code === "zh") return `${y}年${Number(mo)}月${Number(d)}日`;
  return `${y}-${mo}-${d}`;
}

/** rich text(문자열 또는 `{text}` 배열) → 일반 문자열 */
const plainOf = (value) =>
  Array.isArray(value) ? value.map((part) => (typeof part === "string" ? part : String(part?.text ?? ""))).join("") : String(value ?? "");

/**
 * 소제목 구실을 하는 문단을 <h2> 로 올립니다.
 *   - 한 줄·80자 이하이고 문장부호로 끝나지 않으면서, **전체가 굵게**이거나 바로 뒤가 목록·표인 문단
 *   - 그렇게 하고도 h2 가 하나도 없는데 h3 만 있으면 h3 → h2 (h1 다음에 h3 로 건너뛰지 않게)
 * 번역 파일은 건드리지 않고 출력만 바꿉니다(원문과의 블록 구조 비교는 그대로 유지).
 */
export function promoteSubheadings(blocks = []) {
  const out = blocks.map((block, index) => {
    if (block?.type !== "p") return block;
    const text = plainOf(block.text).trim();
    if (!text || text.length > 80 || /\n/.test(text) || /[.!?。！？:：…]$/.test(text) || /https?:\/\//.test(text)) return block;
    const allBold = Array.isArray(block.text) && block.text.length > 0 && block.text.every((part) => part?.bold || !String(part?.text ?? "").trim());
    const next = blocks.slice(index + 1).find((b) => b && !MEDIA_BLOCK_TYPES.includes(b.type));
    const leadsList = next && ["ul", "ol", "table", "todo"].includes(next.type);
    return allBold || leadsList ? { type: "h2", text } : block;
  });
  if (!out.some((b) => b?.type === "h2") && out.some((b) => b?.type === "h3")) {
    return out.map((b) => (b?.type === "h3" ? { ...b, type: "h2" } : b));
  }
  return out;
}

/** 요약이 본문 첫 글과 같은 말이면 도입 문단으로 다시 싣지 않습니다. */
export function summaryRepeatsBody(summary, blocks = []) {
  const norm = (v) => plainOf(v).replace(/\s+/g, " ").trim().toLowerCase();
  const head = norm(summary).slice(0, 60);
  if (!head) return true;
  const first = blocks.find((b) => b && plainOf(b.text).trim());
  return Boolean(first) && norm(first.text).includes(head);
}

/** 하단 안내 문구 — 메일 주소는 바로 누를 수 있게 mailto 링크로 만듭니다. */
const noteHtml = (text) =>
  escapeHtml(text).replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (mail) => `<a href="mailto:${mail}">${mail}</a>`);

/** 약관·개인정보·환불 링크 — 모든 정적 페이지 하단에 둡니다(영어 페이지에 없던 문제). */
const LEGAL_LABELS = {
  ko: { terms: "이용약관", privacy: "개인정보처리방침", refund: "환불 정책" },
  en: { terms: "Terms of Use", privacy: "Privacy Policy", refund: "Refund Policy" },
  ja: { terms: "利用規約", privacy: "プライバシーポリシー", refund: "返金ポリシー" },
  zh: { terms: "使用条款", privacy: "隐私政策", refund: "退款政策" },
};
export function legalLinksHtml(lang = "ko") {
  const l = LEGAL_LABELS[lang] ?? LEGAL_LABELS.en;
  return [
    `<nav class="seo-legal" aria-label="Legal">`,
    `<a href="https://www.xconda.ai/legal/terms" rel="noopener noreferrer">${escapeHtml(l.terms)}</a>`,
    `<a href="https://www.xconda.ai/legal/privacy" rel="noopener noreferrer">${escapeHtml(l.privacy)}</a>`,
    `<a href="https://www.xconda.ai/legal/refund" rel="noopener noreferrer">${escapeHtml(l.refund)}</a>`,
    `</nav>`,
  ].join("");
}

/** 번역 목록 카드 — 썸네일(커버)과 날짜를 함께 보여 줍니다(제목만 있던 문제). */
function localizedCardHtml(it, href, code) {
  const title = escapeHtml(it.tr.title ?? it.record.title);
  const date = localizedDate(code, it.record.date);
  const thumb = it.record.cover ? `<img src="${escapeHtml(it.record.cover)}" alt="" loading="lazy">` : "";
  const meta = date ? `<span class="seo-meta">${escapeHtml(date)}</span>` : "";
  return `<li class="seo-card"><a href="${escapeHtml(href)}">${thumb}<span class="seo-card-text"><span class="seo-card-title">${title}</span>${meta}</span></a></li>`;
}

const productAnchorHtml = ({ href, kind, label }) => {
  const lang = kind === "start" ? ' lang="en" translate="no"' : "";
  return `<a href="${escapeHtml(href)}" data-cta-kind="${escapeHtml(kind)}"${lang}>${escapeHtml(label)}</a>`;
};

/** 제품 사이트 링크 묶음(글 상단·하단) — 주소·문구는 src/content/cta.js 한 곳에서 만듭니다. */
export function productLinksHtml({ lang = "ko", tool = "", title = "", placement = "bottom", utm = true } = {}) {
  const { label, links } = productLinks({ lang, tool, title, placement, utm });
  return [
    `<nav class="seo-cta" data-cta="${escapeHtml(placement)}" aria-label="${escapeHtml(label)}">`,
    ...links.map(productAnchorHtml),
    `</nav>`,
  ].join("");
}

/**
 * 목록·홈 페이지용 제품 링크 묶음 — 글 페이지와 같은 모양(`data-cta`)으로 넣습니다.
 * 글 페이지에만 링크가 있고 목록에는 없어서, 목록으로 들어온 방문자가 제품 사이트로 갈 길이
 * 없던 문제를 메웁니다. 홈은 언어별 홈(`/en/` …)이 아니라 한국어 홈(`/`)에만 붙입니다.
 */
export function listingLinksHtml({ lang = "ko", placement = "bottom", utm = true } = {}) {
  const { label, links } = listingLinks({ lang, placement, utm });
  return [
    `<nav class="seo-cta" data-cta="${escapeHtml(placement)}" data-cta-scope="listing" aria-label="${escapeHtml(label)}">`,
    ...links.map(productAnchorHtml),
    `</nav>`,
  ].join("");
}

/**
 * Localized home/list URLs retain translated, crawlable HTML as a no-JS
 * fallback. In a browser, open the interactive hub with an explicit language
 * instead of leaving the visitor on the SEO-only text index. Use only the
 * configured base pathname: previews and project deployments stay same-origin.
 * Article URLs intentionally remain translated reading pages.
 */
/**
 * 공개 주소가 다른 곳(예: www.xconda.ai/hub/)으로 옮겨진 언어의 페이지에 넣는 이동 스크립트.
 * 같은 파일이 두 주소로 열립니다 — 프록시를 거친 새 주소와, 예전 주소(hub.xconda.ai/en/…).
 * 예전 주소로 **직접** 들어온 방문자만 새 주소로 보냅니다(쿼리·해시 유지 — UTM 이 사라지지 않게).
 * GitHub Pages 는 서버 301 을 쓸 수 없어, 검색엔진에는 canonical 이, 사람에게는 이 스크립트가 신호입니다.
 */
export function movedHostScript(site, targetUrl) {
  const config = JSON.stringify({ host: new URL(site).hostname, to: targetUrl }).replace(/</g, "\\u003c");
  return `<script data-hub-moved>(function(){var c=${config};if(location.hostname===c.host)location.replace(c.to+location.search+location.hash)})();</script>`;
}

export function localizedHubEntry(site, code, anchor = "") {
  const basePath = new URL(site).pathname.replace(/\/?$/, "/");
  const target = code === "zh" ? "zh-CN" : code;
  const config = JSON.stringify({ basePath, target, anchor }).replace(/</g, "\\u003c");
  // 크롤러는 옮기지 않습니다 — 옮기면 `/ja/` 를 색인하러 온 검색엔진이 `/?lang=ja`(한국어 원문 앱)를 보게 됩니다.
  return `<script data-hub-entry>(function(){if(${CRAWLER_UA_RE}.test(typeof navigator==="undefined"?"":navigator.userAgent))return;var c=${config};var u=new URL(location.href);u.pathname=c.basePath;u.searchParams.set("lang",c.target);if(!u.hash&&c.anchor)u.hash=c.anchor;location.replace(u.href)})();</script>`;
}

/**
 * 언어 접두사 **별칭** 이동 스크립트 — 404.html 의 맨 앞에 넣습니다.
 * ----------------------------------------------------------------------------- *
 * 제품 사이트처럼 언어 코드를 붙여 들어온 주소(`/ko/` · `/kr/` · `/hub/ja/` …)는 저장소에
 * 폴더가 없어 404 입니다(2026-12-02 실측). GitHub Pages 는 없는 주소마다 이 404.html 을
 * 주므로, 여기서 `langAliasTarget`(src/content/seo.js)으로 **사람만** 실제 주소로 보냅니다.
 *   · 검색엔진: 상태 404 + noindex 그대로 → 별칭 주소가 색인되지 않습니다(중복 페이지 없음).
 *   · 사람: 새 주소로 즉시 이동(쿼리·해시 유지 — UTM·앵커가 사라지지 않게).
 *   · 서버 301 로 격상할 때는 hub-redirect-worker/ 에 규칙을 더합니다(DNS 이전 뒤).
 * 함수 본문은 `toString()` 으로 그대로 인라인됩니다(자기완결 · ES5 — seo.js 주석 참고).
 */
export function langAliasScript(site) {
  const u = new URL(site);
  const hubOrigin = u.origin;
  const basePath = u.pathname.replace(/\/?$/, "/");
  const fnSource = langAliasTarget.toString();
  // 인라인 스크립트를 일찍 닫아 버리는 문자열만 막습니다(`<`·`>` 자체는 script 안에서 무해).
  if (/<\/script|<!--/i.test(fnSource)) throw new Error("langAliasTarget 본문에 </script 또는 <!-- 가 있어 인라인할 수 없습니다");
  return `<script data-hub-alias>(function(){try{var t=(${fnSource})(location.pathname,${JSON.stringify(hubOrigin)},${JSON.stringify(basePath)});if(t)location.replace(t+location.search+location.hash)}catch(_){}})();</script>`;
}

/**
 * 언어별 정적 페이지(`/en/`, `/ja/`, `/zh/`)를 만듭니다. 번역이 있는 글만 대상입니다.
 * 반환값의 `urls` 는 사이트맵에, `missing` 은 경고에 씁니다.
 *
 * @param {{ site: string, translations: Record<string, object>, template: string,
 *           pageRecords: object[], defaultImageUrl: string }} input
 */
export function localizedPages({ site, translations = {}, template, pageRecords = [], defaultImageUrl, ogLangManifest = {}, localeBases }) {
  const files = new Map();
  const urls = [];
  const missing = [];
  /** 언어 → 번역이 있는 경로 목록(앱 언어 전환기가 /en/ 주소로 보낼 때 씁니다) */
  const paths = {};
  /** 언어 → 번역 본문(blocks)이 있는 페이지 수 */
  const bodyCount = {};
  // 언어 폴더는 프록시(`/hub/*` → `hub.xconda.ai/en/*`) 아래에서 열립니다. 그 폴더에는
  // 앱 번들 사본이 없으므로 참조를 원본 도메인 절대 주소로 풀어 둡니다(absoluteAssetRefs).
  const base = absoluteAssetRefs(staticOnlyTemplate(template), site);
  // 한국어 원문 주소를 찾기 위한 색인 — `qna/slug` → 페이지 기록
  const byKey = new Map(pageRecords.map((p) => [`${ROUTE_PREFIX[p.type] ?? p.type}/${p.slug}`, p]));

  /**
   * 키(`qna/slug`) → 그 글의 번역이 있는 언어 코드 목록.
   * hreflang 은 **서로를 가리키는** 링크여야 다국어 묶음으로 인식되므로,
   * 각 언어 페이지는 자기 언어만이 아니라 그 글을 가진 모든 언어를 나열합니다.
   */
  const localesByKey = new Map();
  for (const code of Object.keys(translations)) {
    for (const key of Object.keys(translations[code]?.entries ?? {})) {
      if (!byKey.has(key)) continue;
      if (!localesByKey.has(key)) localesByKey.set(key, []);
      localesByKey.get(key).push(code);
    }
  }
  const codesForKey = (key) => [...new Set(["ko", ...(localesByKey.get(key) ?? [])])];

  /**
   * 언어 전환 링크 — 번역이 있는 언어만, 지금 언어는 굵게(링크 없이) 표시합니다.
   * 크롤러에게도 "이 글은 4개 언어로 있다"는 신호가 되고, 사람은 주소를 직접 고칠 필요가 없습니다.
   */
  const langSwitcher = (path, codes) =>
    [
      `<nav class="seo-langs" aria-label="Language">`,
      ...SITE_LANGS.filter((l) => codes.includes(l.code))
        .map((l) =>
          l.code === currentLangCode
            ? `<strong aria-current="true">${escapeHtml(l.name)}</strong>`
            : `<a href="${escapeHtml(localizedUrl(site, l.code, path))}" hreflang="${escapeHtml(l.hreflang)}">${escapeHtml(l.name)}</a>`,
        ),
      `</nav>`,
    ].join("");

  const langCodes = Object.keys(translations).sort();

  let currentLangCode = "ko";

  for (const code of langCodes) {
    const lang = langByCode(code);
    const t = translations[code];
    if (!lang || !t) continue;
    const ui = t.ui ?? {};
    const uiDefaults = LOCALIZED_UI_DEFAULTS[code] ?? LOCALIZED_UI_DEFAULTS.en;
    // 이 언어의 공개 주소가 다른 사이트 아래(예: www.xconda.ai/hub/)인가 — 스위치: LOCALE_BASE_URLS
    // localeBases 를 넘기면 그 값을 쓰고(테스트가 스위치를 되돌린 뒤에도 일관), 없으면 현재 스위치.
    const moved = localeBases ? Boolean(localeBases[code]) : Boolean(localeBaseUrl(code));
    // 옮겨진 언어: 예전 주소 방문자를 새 주소로 보내고, 허브 앱으로 넘기는 스크립트는 넣지 않습니다
    // (프록시 아래에서 앱 주소 `/?lang=en` 은 제품 사이트 첫 화면이 되기 때문). 제품 링크의 UTM 도 뺍니다.
    const movedHead = (pageUrl) => (moved ? `\n    ${movedHostScript(site, pageUrl)}` : "");
    // 하이브리드(2026-11-17): 프록시로 옮겨진 언어의 **홈**은 앱 화면으로 띄웁니다.
    // 정적 목록은 #root 안에 그대로 남겨 두어 JS 가 없어도 색인·읽기가 됩니다(앱이 덮어씀).
    // 글 페이지(/en/qna/…)는 계속 정적 문서입니다 — 프록시 밖·JS 없는 방문자도 읽을 수 있게.
    const appHome = moved;
    const entryScript = (anchor) => (moved ? "" : `\n${localizedHubEntry(site, code, anchor)}`);
    currentLangCode = code;
    const homeTitle = t.site?.title ?? lang.name;
    const homeDescription = t.site?.description ?? "";
    const homeUrl = localizedUrl(site, code, "");
    const homePath = "";
    const homeAlternates = hreflangAlternates(site, homePath, langCodes);

    // 번역이 실제 글과 맞는지 확인 (원문이 사라졌으면 만들지 않음)
    const items = [];
    for (const key of Object.keys(t.entries ?? {}).sort()) {
      const record = byKey.get(key);
      if (!record) {
        missing.push(`${I18N_DIR}/${code}.json › ${key} (원문 글이 없어 건너뜀)`);
        continue;
      }
      const [prefix] = key.split("/");
      items.push({ key, prefix, record, tr: t.entries[key] });
    }
    if (!items.length) continue;
    const ldItem = (it) => ({ url: localizedUrl(site, code, `${it.prefix}/${it.record.slug}/`), name: it.tr.title ?? it.record.title });

    // 글 페이지
    for (const it of items) {
      const path = `${it.prefix}/${it.record.slug}/`;
      const url = localizedUrl(site, code, path);
      const koUrl = localizedUrl(site, "ko", path);
      const title = it.tr.title ?? it.record.title;
      const summaryText = it.tr.summary ?? it.record.description;
      // 메타 설명·구조화 데이터에는 줄바꿈 없는 한 줄로 넣습니다(요약 원문의 빈 줄이 그대로 실리던 문제).
      const description = String(summaryText ?? "").replace(/\s+/g, " ").trim();
      const sectionTitle = t.sections?.[it.prefix]?.title ?? it.prefix;
      // 관련 글 — 한국어 글의 추천 순서를 따르되 이 언어 번역이 있는 글만. 모자라면 같은 섹션 최신 글로 채웁니다.
      // 끝난 행사 글은 추천하지 않습니다.
      const byRecord = new Map(items.map((x) => [`${x.record.type}/${x.record.slug}`, x]));
      const newestFirst = (a, b) => String(b.record.date ?? "").localeCompare(String(a.record.date ?? "")) || a.key.localeCompare(b.key);
      const siblings = [
        ...(it.record.related ?? []).map((r) => byRecord.get(`${r.type}/${r.slug}`)).filter(Boolean),
        ...items.filter((x) => x.prefix === it.prefix).sort(newestFirst),
      ]
        .filter((x, i, arr) => x.key !== it.key && !x.record.ended && arr.indexOf(x) === i)
        .slice(0, 4);
      // 글쓴이 — 노션 `Author EN`(영어) → 번역 파일 `authors` 표 → 팀 이름. 한글 이름을 그대로 내보내지 않습니다.
      const authorName =
        (code === "en" && it.record.authorEn) || t.authors?.[it.record.author] || "";
      const publishedLabel = ui.published ?? uiDefaults.published;
      const updatedLabel = ui.updated ?? uiDefaults.updated;
      const modifiedDate = it.record.modified && it.record.modified !== it.record.date ? it.record.modified : "";
      const timeHtml = (label, iso) =>
        localizedDate(code, iso) ? `${escapeHtml(label)} <time datetime="${escapeHtml(iso)}">${escapeHtml(localizedDate(code, iso))}</time>` : "";
      const metaLine = [
        timeHtml(publishedLabel, it.record.date),
        timeHtml(updatedLabel, modifiedDate),
        escapeHtml(authorName || ui.team || uiDefaults.team),
      ]
        .filter(Boolean)
        .join(" · ");
      let head = headBlock({
        title: `${title} | ${homeTitle}`,
        description,
        url,
        ogType: "article",
        ogTitle: title,
        ogDescription: description,
        siteName: siteNameFor(code),
        // 언어별 카드(제목을 그 언어로 그린 카드) → 글 커버 → 기본 카드 순서
        image: localizedOgImageUrl(ogLangManifest, code, path, site) || it.record.image || defaultImageUrl,
        publishedTime: it.record.date ?? "",
        modifiedTime: modifiedDate,
        ogLocale: lang.ogLocale,
        alternates: hreflangAlternates(site, path, codesForKey(it.key)),
        siteLd: jsonLdGraph(site, [
          {
            "@type": "WebPage",
            "@id": `${url}#webpage`,
            url,
            name: title,
            inLanguage: lang.hreflang,
            isPartOf: { "@id": `${absoluteUrl(site, "")}#website` },
          },
        ], code),
      });
      // 본문 번역(blocks)이 있으면 한국어 원문과 같은 구조(h1·메타·본문)로 싣습니다.
      // 이미지는 한국어 원문 위치를 그대로 따릅니다. 요약은 메타 설명으로만 쓰고,
      // 본문이 있으면 첫 문단을 요약으로 중복 출력하지 않습니다(Q&A 는 본문이 없어 요약이 곧 답변).
      const bodyProblems = localizedBlockProblems(it.tr.blocks);
      // 번역문에 이미지가 직접 들어 있으면 원문 이미지는 합치지 않으므로(mergeLocalizedBlocks),
      // 구조 차이 경고에서 이미지 위치 걱정은 뺍니다.
      const trHasImg = (Array.isArray(it.tr.blocks) ? it.tr.blocks : []).some((b) => b?.type === "img");
      const shapeNote = trHasImg ? "— 번역문 이미지를 그대로 씁니다" : "— 이미지·첨부 위치가 어긋날 수 있습니다";
      // 구조 검사 — 번역 블록 수/종류가 원문과 다르면 이미지가 엉뚱한 자리에 들어갑니다.
      if (!it.prefix.startsWith("qna")) {
        const koText = flattenBlocks(it.record.blocks ?? []).filter(
          (b) => !MEDIA_BLOCK_TYPES.includes(b.type) && b.type !== "divider" && needsTranslation(b),
        );
        const trText = (Array.isArray(it.tr.blocks) ? it.tr.blocks : []).filter((b) => needsTranslation(b));
        if (koText.length && trText.length !== koText.length) {
          missing.push(
            `${I18N_DIR}/${code}.json › ${it.key} 블록 구조가 원문과 다릅니다(원문 ${koText.length} · 번역 ${trText.length}) ${shapeNote}`,
          );
        }
      }
      for (const problem of bodyProblems) missing.push(`${I18N_DIR}/${code}.json › ${it.key} ${problem}`);
      const carried = it.record.bodyMedia ?? it.record.bodyImages ?? [];
      const bodyBlocks = bodyProblems.length ? [] : promoteSubheadings(mergeLocalizedBlocks(it.tr.blocks, carried));
      const bodyHtml = bodyBlocks.length ? blocksToHtml(bodyBlocks, { alt: title }) : "";
      // 구조 검사 — 번역 블록 수/종류가 원문과 다르면 이미지가 엉뚱한 자리에 들어갑니다.
      // `qna/*` 는 답변(요약)이 본문이고 한국어 본문이 비어 있는 항목이 있어(출처 블록만 번역)
      // 원문과 비교할 수 없습니다 → 위 첫 검사와 같은 기준으로 제외합니다.
      if (!it.prefix.startsWith("qna") && !bodyProblems.length && it.tr.blocks?.length) {
        // 빈 문단·빈 인용은 원문의 줄 간격일 뿐이라 구조 비교에서 뺍니다(번역 파일에는 넣지 않습니다).
        const shape = (blocks) =>
          flattenBlocks(blocks)
            .filter((b) => !["img", "video", "divider"].includes(b.type))
            .filter((b) => blockHasText(b))
            .map((b) => b.type);
        const koShape = shape(it.record.blocks ?? []);
        const trShape = shape(it.tr.blocks);
        if (koShape.join(",") !== trShape.join(",")) {
          missing.push(
            `${I18N_DIR}/${code}.json › ${it.key} 블록 구조가 원문과 다릅니다(원문 ${koShape.length} · 번역 ${trShape.length}) ${shapeNote}`,
          );
        }
      }
      // Q&A 는 요약이 곧 답변입니다 — 본문(출처 블록)만 답변으로 선언되던 문제를 바로잡습니다(한국어 페이지와 같은 기준).
      const translatedAnswer =
        it.record.type === "faq" ? description || blocksToText(bodyBlocks) : bodyHtml ? blocksToText(bodyBlocks) : description;
      const translatedLd = articleJsonLd({
        type: it.record.type, url, headline: title, description,
        image: localizedOgImageUrl(ogLangManifest, code, path, site) || it.record.image || defaultImageUrl,
        // 한글 이름은 싣지 않습니다 — 이 언어 표기가 없으면 글쓴이는 운영사(Organization)로 선언됩니다.
        date: it.record.date, dateModified: modifiedDate, author: authorName,
        answerText: translatedAnswer, siteUrl: site,
      });
      translatedLd.inLanguage = lang.hreflang;
      head += `\n    ${jsonLdScript({ "@context": "https://schema.org", ...translatedLd }, true)}`;
      head += movedHead(url);
      if (bodyHtml) bodyCount[code] = (bodyCount[code] ?? 0) + 1;
      const body = [
        `<div id="root"><main class="seo-article" data-lang="${code}">`,
        `<nav aria-label="breadcrumb"><a href="../../">${escapeHtml(ui.home ?? homeTitle)}</a> / <a href="../">${escapeHtml(sectionTitle)}</a></nav>`,
        langSwitcher(path, codesForKey(it.key)),
        `<article>`,
        `<h1>${escapeHtml(title)}</h1>`,
        `<p class="seo-meta">${metaLine}</p>`,
        it.record.ended ? `<p class="seo-ended" role="note">${escapeHtml(ui.ended ?? uiDefaults.ended)}</p>` : "",
        productLinksHtml({ lang: code, tool: it.record.tool, title: `${it.record.title} ${title}`, placement: "top", utm: !moved }),
        // 본문 커버 — 한국어 글과 같은 사진입니다(영어 글에 없던 문제).
        it.record.cover ? `<figure class="seo-cover"><img src="${escapeHtml(it.record.cover)}" alt="${escapeHtml(title)}" loading="eager"></figure>` : "",
        // 도입 문단 — 한국어 페이지처럼 요약을 본문 앞에 싣습니다(본문 첫 글과 같은 말이면 생략).
        !bodyHtml || !summaryRepeatsBody(summaryText, bodyBlocks) ? paragraphsHtml(summaryText) : "",
        bodyHtml,
        productLinksHtml({ lang: code, tool: it.record.tool, title: `${it.record.title} ${title}`, placement: "bottom", utm: !moved }),
        `<p><a href="${escapeHtml(koUrl)}" hreflang="ko">${escapeHtml(ui.koreanOriginal ?? "한국어 원문")}</a></p>`,
        `</article>`,
        siblings.length
          ? [
              `<nav class="seo-related" aria-label="More">`,
              `<h2>${escapeHtml(ui.related ?? uiDefaults.related)}</h2>`,
              `<ul class="seo-cards">`,
              ...siblings.map((x) => `<li class="seo-card"><a href="../../${escapeHtml(x.prefix)}/${escapeHtml(x.record.slug)}/">${escapeHtml(x.tr.title ?? x.record.title)}</a></li>`),
              `</ul>`,
              `</nav>`,
            ].join("")
          : "",
        ui.note ? `<p class="seo-note">${noteHtml(ui.note)}</p>` : "",
        legalLinksHtml(code),
        `</main></div>`,
      ]
        .filter(Boolean)
        .join("\n");
      files.set(`${lang.prefix}${path}index.html`, applyHtmlLang(injectRoot(applyHead(base, head), body), lang.htmlLang));
      urls.push({ loc: url, lastmod: it.record.modified || it.record.date || undefined, code, section: it.prefix });
      (paths[code] ??= []).push(path);
    }

    // 섹션 목록 (/en/qna/ 등)
    const prefixes = [...new Set(items.map((i) => i.prefix))].sort();
    for (const prefix of prefixes) {
      // 끝난 행사 글은 목록에 넣지 않습니다(주소 페이지는 그대로 둡니다).
      const list = items.filter((i) => i.prefix === prefix && !i.record.ended).sort((a, b) => (a.record.seq ?? 0) - (b.record.seq ?? 0));
      const path = `${prefix}/`;
      const url = localizedUrl(site, code, path);
      const sec = t.sections?.[prefix] ?? {};
      const title = sec.title ?? `${prefix} · ${homeTitle}`;
      const description = sec.description ?? homeDescription;
      const head = headBlock({
        title: `${title} | ${homeTitle}`,
        description,
        url,
        ogType: "website",
        ogTitle: title,
        ogDescription: description,
        siteName: siteNameFor(code),
        image: localizedOgImageUrl(ogLangManifest, code, path, site) || defaultImageUrl,
        publishedTime: "",
        ogLocale: lang.ogLocale,
        alternates: hreflangAlternates(site, path, langCodes),
        siteLd: jsonLdGraph(site, [listJsonLd({ url, siteUrl: site, name: title, description, items: list.map(ldItem), lang: code })], code),
      });
      const body = [
        `<div id="root"><main class="seo-article" data-lang="${code}">`,
        `<nav aria-label="breadcrumb"><a href="../">${escapeHtml(ui.home ?? homeTitle)}</a> / ${escapeHtml(title)}</nav>`,
        langSwitcher(path, ["ko", ...langCodes]),
        `<h1>${escapeHtml(title)}</h1>`,
        `<p>${escapeHtml(description)}</p>`,
        `<ul class="seo-cards">`,
        ...list.map((it) => localizedCardHtml(it, `./${it.record.slug}/`, code)),
        `</ul>`,
        `<p><a href="${escapeHtml(localizedUrl(site, "ko", path))}" hreflang="ko">${escapeHtml(ui.koreanOriginal ?? "한국어 원문")}</a></p>`,
        // 목록으로 바로 들어온 방문자용 제품 링크. 영어가 제품 사이트 아래로 옮겨지면(moved) 같은 사이트 이동이라 UTM 을 뺍니다.
        listingLinksHtml({ lang: code, placement: "bottom", utm: !moved }),
        legalLinksHtml(code),
        `</main></div>`,
      ].join("\n");
      const anchor = { guide: "guides", notice: "notices", post: "blog", qna: "faq" }[prefix] ?? "";
      const entryHead = `${head}${movedHead(url)}${entryScript(anchor)}`;
      files.set(`${lang.prefix}${path}index.html`, applyHtmlLang(injectRoot(applyHead(base, entryHead), body), lang.htmlLang));
      urls.push({ loc: url, code, section: prefix });
    }

    // 언어 홈 (/en/)
    const head = headBlock({
      title: homeTitle,
      description: homeDescription,
      url: homeUrl,
      ogType: "website",
      ogTitle: homeTitle,
      ogDescription: homeDescription,
      siteName: siteNameFor(code),
      image: localizedOgImageUrl(ogLangManifest, code, homePath, site) || defaultImageUrl,
      publishedTime: "",
      ogLocale: lang.ogLocale,
      alternates: homeAlternates,
      // 한국어 홈과 같은 제품·목록 명찰을 번역 홈에도 넣습니다(값만 그 언어).
      siteLd: jsonLdGraph(site, [
        appJsonLd(code),
        listJsonLd({ url: homeUrl, siteUrl: site, name: homeTitle, description: homeDescription, items: items.filter((i) => !i.record.ended).map(ldItem), lang: code }),
      ], code),
    });
    const body = [
      `<div id="root"><main class="seo-article" data-lang="${code}">`,
      `<nav aria-label="breadcrumb"><a href="${escapeHtml(localizedUrl(site, "ko", ""))}" hreflang="ko">${escapeHtml(ui.brand ?? "Xconda Hub")}</a> / ${escapeHtml(lang.name)}</nav>`,
      langSwitcher("", ["ko", ...langCodes]),
      `<h1>${escapeHtml(homeTitle)}</h1>`,
      `<p>${escapeHtml(homeDescription)}</p>`,
      ...prefixes.map((prefix) => {
        const sec = t.sections?.[prefix] ?? {};
        // 끝난 행사 글은 목록에 넣지 않습니다(주소 페이지는 그대로 둡니다).
        const list = items.filter((i) => i.prefix === prefix && !i.record.ended);
        return [
          `<section class="seo-card-section">`,
          `<h2 class="seo-card-heading"><a href="./${escapeHtml(prefix)}/">${escapeHtml(sec.title ?? prefix)}</a></h2>`,
          `<ul class="seo-cards">`,
          ...list.map((it) => localizedCardHtml(it, `./${prefix}/${it.record.slug}/`, code)),
          `</ul>`,
          `</section>`,
        ].join("\n");
      }),
      ui.note ? `<p class="seo-note">${noteHtml(ui.note)}</p>` : "",
      // 언어 홈으로 바로 들어온 방문자용 제품 링크(목록 페이지와 같은 규칙).
      listingLinksHtml({ lang: code, placement: "bottom", utm: !moved }),
      legalLinksHtml(code),
      `</main></div>`,
    ].join("\n");
    // 앱 스크립트·CSS 를 남긴 템플릿을 씁니다(홈만). 목록·글은 아래 base(문서형) 그대로.
    const homeTemplate = appHome ? staticOnlyTemplate(template, { keepApp: true }) : base;
    // 프록시(moved)면 홈 자체가 앱 → 진입 스크립트 없음(언어 저장 부작용도 없음).
    // 원본 주소(hub.xconda.ai/en/)면 예전처럼 같은 출처의 앱 루트로 넘깁니다.
    const entryHead = appHome ? `${head}${movedHead(homeUrl)}` : `${head}${movedHead(homeUrl)}${entryScript("")}`;
    files.set(`${lang.prefix}index.html`, applyHtmlLang(injectRoot(applyHead(homeTemplate, entryHead), body), lang.htmlLang));
    // AI 도우미용 안내문 (`en/llms.txt`) — 영어 허브에는 없어서 `/hub/llms.txt` 가 404 였습니다(2026-12-02).
    // 한국어 llms.txt 와 같은 출처(검토된 번역 항목·사이트맵)로 만들고, 목록·기준일도 같은 규칙을 씁니다.
    // 지금은 영어만 — 일본어·중국어는 번역 검수가 끝난 뒤 같은 방식으로 붙입니다.
    if (code === "en") {
      const llmsSections = [
        { heading: `${siteNameFor(code)} home`, url: homeUrl, description: homeDescription },
        ...prefixes.map((prefix) => {
          const sec = t.sections?.[prefix] ?? {};
          return {
            heading: sec.title ?? `${prefix} · ${homeTitle}`,
            url: localizedUrl(site, code, `${prefix}/`),
            description: sec.description ?? "",
          };
        }),
      ];
      const llmsPages = items
        .filter((i) => !i.record.ended)
        .map((i) => ({
          type: i.record.type,
          title: i.tr.title ?? i.record.title,
          url: localizedUrl(site, code, `${i.prefix}/${i.record.slug}/`),
          summary: i.tr.summary ?? i.record.description ?? "",
        }));
      const llmsDate = items.reduce((newest, i) => {
        const date = String(i.record.modified || i.record.date || "");
        return date > newest ? date : newest;
      }, "");
      const llmsPathUrl = (path) => moved
        ? new URL(path, localeBaseUrl(code)).href
        : localizedUrl(site, code, path);
      const llmsFacts = {
        heading: "Pricing, credits and refunds — key terms",
        lines: [
          "Billing: Xconda offers monthly and annual subscriptions plus one-time credit packs. Individual subscriptions renew until cancelled; credit packs do not auto-renew.",
          "Refunds: For subscription payments (including renewals and upgrades) and credit packs, refunds are available within 7 days of payment for the unused credits granted by that payment. If none were used, the full amount is refundable. After 7 days, refunds are not available; free credits are not refundable.",
          "Credit validity is separate from refund eligibility: credit packs are valid for one year from payment; organization subscription credits for up to one year from grant. Individual subscription credits expire at the end of the billing period and do not roll over.",
          `Request a refund through [Xconda support](${llmsPathUrl("qna/how-to-request-refund/")}) with your account email, order number, payment date and reason. See the [Refund Policy](${WWW_URL}/legal/refund) for full terms.`,
          `EEA and UK consumers may have a 14-day statutory right to withdraw if no credits from the purchase have been used. This does not limit statutory consumer rights; see [regional refund details](${llmsPathUrl("qna/eu-uk-withdrawal-refund/")}).`,
          `Current amounts and credit costs are on the [Xconda pricing page](${WWW_URL}/pricing); do not infer prices from older articles.`,
        ],
      };
      files.set(
        `${lang.prefix}llms.txt`,
        llmsTxt({
          // 프록시(/hub/) 아래에서는 "… 더 보기" 링크도 공개 주소(www.xconda.ai/hub/sitemap.xml)로 적습니다.
          siteUrl: moved ? localeBaseUrl(code) : site,
          title: homeTitle,
          description: homeDescription,
          sections: llmsSections,
          pages: llmsPages,
          referenceDate: llmsDate,
          sourceUrl: localizedUrl(site, code, "sitemap.xml"),
          lang: "en",
          facts: llmsFacts,
        }),
      );
    }
    // 앱의 언어 전환기가 홈에서도 그 언어 주소로 보낼 수 있게 빈 경로를 넣어 둡니다.
    (paths[code] ??= []).unshift("");
    urls.push({ loc: homeUrl, code, section: "" });
  }

  return { files, urls, missing, paths, bodyCount };
}

const ROOT_OPEN = '<div id="root">';

/**
 * 템플릿의 #root 를 **빈 상태로 정규화**합니다.
 * 빌드 결과(index.html)를 다시 템플릿으로 넣어도(멱등·재생성) 안전하도록, 이미 들어 있는
 * 정적 본문을 걷어 냅니다. #root 는 </body> 바로 앞의 마지막 요소라는 전제를 씁니다.
 */
export function emptyRoot(input) {
  // 정적 스타일은 #root 바깥에 있으므로, 다시 만들 때 옛 스타일 블록을 먼저 걷어 냅니다.
  // (앞쪽 공백까지만 지우고 뒤쪽 들여쓰기는 남겨, 첫 생성과 완전히 같은 문자열이 되게 합니다)
  const template = input.replace(/\s*<style(?: id="xconda-static-style")?>(?:\.seo-article\{|html\{background:#fff)[\s\S]*?<\/style>/g, "");
  const start = template.indexOf(ROOT_OPEN);
  if (start < 0) throw new Error('템플릿에 <div id="root"> 가 없습니다 — 빌드 결과(index.html)를 넣어 주세요');
  const bodyEnd = template.lastIndexOf("</body>");
  const close = template.lastIndexOf("</div>", bodyEnd > start ? bodyEnd : template.length);
  if (close < start) throw new Error("템플릿의 #root 닫는 태그를 찾지 못했습니다");
  return `${template.slice(0, start)}<div id="root"></div>${template.slice(close + "</div>".length)}`;
}

/** #root 안에 정적 본문(body 는 `<div id="root">…</div>` 형태)을 넣습니다. */
function injectRoot(html, body) {
  return emptyRoot(html).replace('<div id="root"></div>', () => `${STATIC_STYLE}\n    ${body}`);
}

/**
 * **앱 번들 참조를 걷어 냅니다** — 오류 화면(404) 전용.
 * -----------------------------------------------------------------------------
 * 404.html 은 GitHub Pages 가 **없는 모든 주소**에 돌려주는 문서입니다. 그런데 지금까지
 * 404.html 도 홈과 같은 템플릿이라 `assets/app.js` 를 실행했고, 앱은 그 주소를 모르니
 * **홈 화면(공지·뉴스·Q&A 목록)을 그대로 그렸습니다**.
 *
 *   /.well-known/mcp.json · /openapi.json · /agent.json 요청
 *     → 상태 404 + 본문은 홈페이지 HTML  (2026-11-26 확인)
 *
 * 에이전트는 `openapi.json` 을 받았다고 믿고 JSON 파싱을 시도합니다. 그래서 404 문서는
 * 앱을 실행하지 않고, 정적 안내문만 남깁니다(브라우저 방문자에게는 지금과 같은 안내 화면).
 *
 * 앱 참조만 지우고 정적 안내문·스타일·JSON-LD 는 그대로 둡니다. 여러 번 실행해도 같습니다.
 */
export function stripAppRefs(html) {
  return String(html)
    // 빌드 후: 사이트 절대 주소 · 예전 빌드: 상대 경로
    .replace(/[ \t]*<script\b[^>]*\bsrc="[^"]*assets\/app\.js[^"]*"[^>]*>\s*<\/script>[ \t]*\r?\n?/gi, "")
    .replace(/[ \t]*<link\b[^>]*\bhref="[^"]*assets\/app\.css[^"]*"[^>]*>[ \t]*\r?\n?/gi, "")
    // 그 밖의 preload 힌트도 함께 정리합니다(받지 않을 파일을 미리 받지 않게).
    .replace(/[ \t]*<link\b[^>]*\brel="(?:modulepreload|preload)"[^>]*assets\/app\.[^"]*"[^>]*>[ \t]*\r?\n?/gi, "");
}

/** 구조화 데이터 객체 → <script type="application/ld+json"> (</script> 가 값을 깨지 않게 < 를 이스케이프) */
const jsonLdScript = (data, article = false) =>
  data
    ? `<script type="application/ld+json"${article ? " data-article-jsonld" : ""}>${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`
    : "";

/** 페이지별 메타 → <head> 조각. meta.siteLd(공통 명찰) · meta.articleLd(글 명찰) · meta.robots 선택 */
export function headBlock(meta) {
  const e = escapeHtml;
  const lines = [
    `<title>${e(meta.title)}</title>`,
    `<meta name="description" content="${e(meta.description)}" />`,
    meta.robots ? `<meta name="robots" content="${e(meta.robots)}" />` : "",
    `<link rel="canonical" href="${e(meta.url)}" />`,
    meta.feedUrl ? `<link rel="alternate" type="application/rss+xml" title="Xconda허브 RSS" href="${e(meta.feedUrl)}" />` : "",
    // 언어 신호 — 기준 언어(ko) + x-default 는 항상 자기 자신을 가리킵니다.
    // 번역 주소가 있는 페이지는 meta.alternates 로 언어 전체를 서로 연결합니다(hreflang 묶음).
    ...(meta.alternates?.length
      ? meta.alternates.map((a) => `<link rel="alternate" hreflang="${e(a.hreflang)}" href="${e(a.href)}" />`)
      : [
          `<link rel="alternate" hreflang="ko" href="${e(meta.url)}" />`,
          `<link rel="alternate" hreflang="x-default" href="${e(meta.url)}" />`,
        ]),
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:site_name" content="${e(meta.siteName ?? SITE_NAME)}" />`,
    `<meta property="og:locale" content="${e(meta.ogLocale ?? "ko_KR")}" />`,
    `<meta property="og:title" content="${e(meta.ogTitle)}" />`,
    `<meta property="og:description" content="${e(meta.ogDescription)}" />`,
    `<meta property="og:image" content="${e(meta.image)}" />`,
    `<meta property="og:url" content="${e(meta.url)}" />`,
    meta.publishedTime ? `<meta property="article:published_time" content="${e(meta.publishedTime)}" />` : "",
    meta.modifiedTime ? `<meta property="article:modified_time" content="${e(meta.modifiedTime)}" />` : "",
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${e(meta.ogTitle)}" />`,
    `<meta name="twitter:description" content="${e(meta.ogDescription)}" />`,
    `<meta name="twitter:image" content="${e(meta.image)}" />`,
    jsonLdScript(meta.siteLd),
    jsonLdScript(meta.articleLd, true),
    jsonLdScript(meta.howToLd, true),
  ].filter(Boolean);
  return lines.map((line) => `    ${line}`).join("\n");
}

/* ------------------------------ 본문 HTML ------------------------------ */

/** 요약 텍스트 → 문단 <p> 목록 */
const paragraphsHtml = (text) =>
  String(text ?? "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");

/**
 * 글 한 건의 #root 내용. 앱이 로드되면 React 가 이 내용을 지우고 상세 화면으로 바꿉니다.
 * 자바스크립트를 실행하지 않는 크롤러와 공유 미리보기 확인용으로도 쓰입니다.
 */
export function articleBodyHtml({ prefix, type, title, date, modified, author, summary, cover, blocks, related = [], languages = [], tool = "" }) {
  // 허브 메인으로 가는 상대 경로 (post/{slug}/ 기준 두 단계 위)
  const hubHref = "../../";
  const section = SECTION_LABELS[type] ?? "";
  const hasBody = blocks.length > 0;
  // 요약은 항상 싣습니다. Q&A 의 답변(요약)은 본문에서 빠지므로(hubPublicPageMap) 본문이 있어도 빼면 답변이 사라집니다.
  // 앱 모달도 요약 → 본문 순서로 똑같이 보여 줍니다.
  const showSummary = summary;
  const coverHtml = cover ? `<figure class="seo-cover"><img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" loading="eager"></figure>` : "";
  const byline = [date && `<time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time>`, modified && `<span>수정 <time datetime="${escapeHtml(modified)}">${escapeHtml(modified)}</time></span>`, author && escapeHtml(author)]
    .filter(Boolean)
    .join(" · ");
  return [
    `<div id="root"><main class="seo-article" data-prefix="${prefix}">`,
    `<nav aria-label="breadcrumb"><a href="${hubHref}">${escapeHtml(SITE_NAME)}</a> / ${escapeHtml(section)}</nav>`,
    // 번역본으로 가는 **실제 링크** — <head> 의 hreflang 은 크롤러의 발견 경로가 아니고,
    // 앱의 언어 토글은 JS 로만 동작합니다. 검색엔진이 번역 페이지를 찾을 수 있게 <a> 로 둡니다.
    languages.length
      ? [
          `<nav class="seo-langs" aria-label="다른 언어로 읽기">`,
          `<span>다른 언어로 읽기:</span>`,
          ...languages.map(
            (l) =>
              `<a href="${escapeHtml(l.href)}" hreflang="${escapeHtml(l.lang)}" lang="${escapeHtml(l.lang)}">${escapeHtml(l.name)}</a>`,
          ),
          `</nav>`,
        ].join("")
      : "",
    `<article>`,
    `<h1>${escapeHtml(title)}</h1>`,
    byline ? `<p class="seo-meta">${byline}</p>` : "",
    // 제품 사이트로 가는 길(관련 툴 · 시작 · 요금) — 글 위·아래에 한 번씩.
    productLinksHtml({ lang: "ko", tool, title, placement: "top" }),
    coverHtml,
    showSummary ? paragraphsHtml(summary) : "",
    hasBody ? blocksToHtml(blocks, { alt: title }) : "",
    productLinksHtml({ lang: "ko", tool, title, placement: "bottom" }),
    `</article>`,
    // 관련 글 — 글에서 글로 이어지는 크롤 경로(색인·AI 인용에 도움). 후보가 없으면 아무것도 넣지 않습니다.
    related.length
      ? [
          `<nav class="seo-related" aria-label="관련 글">`,
          `<h2>${type === "faq" ? "관련 안내" : "관련 글"}</h2>`,
          `<ul>`,
          ...related.map(
            (r) =>
              `<li><a href="${escapeHtml(relHref(routePathFor(r.type, r.slug), "../../"))}">${escapeHtml(r.title)}</a></li>`,
          ),
          `</ul>`,
          `</nav>`,
        ].join("")
      : "",
    legalLinksHtml("ko"),
    `<p><a href="${hubHref}">${escapeHtml(SITE_NAME)} 메인으로</a></p>`,
    `</main></div>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------ 목록 · 요약 (서버 렌더 · 크롤러용) ------------------------------ */

/** 요약 → 목록 한 줄 (줄바꿈 제거 + 길이 제한) */
const oneLine = (value, max = 150) => summarize(String(value ?? "").replace(/\s+/g, " ").trim(), max);

const byDateDesc = (a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""));

/** 노션 `Pinned`(맨 위 고정) 값 → boolean */
const isPinned = (row) =>
  ["true", "yes", "1", "예", "y"].includes(textOf(pickProp(row, ["Pinned", "고정", "Pin"])).toLowerCase());
const byPinnedThenDate = (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || byDateDesc(a, b);

/** 글 주소 → 페이지 기준 상대 주소 (앞의 / 제거) */
const relHref = (path, prefix = "") => `${prefix}${String(path).replace(/^\/+/, "")}`;

/**
 * 글 목록 → 정적 <ul>. `linkOf` 가 글 주소를 만듭니다(홈은 `post/x/`, 목록 페이지는 `../post/x/`).
 * 자바스크립트 없이도 크롤러가 모든 글을 1~2단계 안에서 볼 수 있게 하는 장치입니다.
 */
export function serverListHtml(items, linkOf) {
  const rows = items.map((it) => {
    const meta = [it.date && `<time datetime="${escapeHtml(it.date)}">${escapeHtml(it.date)}</time>`, it.author && escapeHtml(it.author)]
      .filter(Boolean)
      .join(" · ");
    const summary = it.summary ? ` — ${escapeHtml(it.summary)}` : "";
    return `<li><a href="${escapeHtml(linkOf(it))}">${escapeHtml(it.title)}</a>${meta ? ` <span class="seo-meta">${meta}</span>` : ""}${summary}</li>`;
  });
  return `<ul>${rows.join("")}</ul>`;
}

/** 섹션 하나 (제목 + 목록 + 전체 보기 링크) */
function sectionHtml({ anchor, heading, items, linkOf, moreHref, moreLabel }) {
  if (!items.length) return "";
  return [
    `<section${anchor ? ` id="${escapeHtml(anchor)}"` : ""}>`,
    `<h2>${escapeHtml(heading)} <span class="seo-meta">${items.length}개</span></h2>`,
    serverListHtml(items, linkOf),
    moreHref ? `<p><a href="${escapeHtml(moreHref)}">${escapeHtml(moreLabel ?? `${heading} 전체 보기`)}</a></p>` : "",
    `</section>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 홈 요약본 — 공지 · 뉴스 · 툴 사용법 · 블로그 · Q&A 전체 목록.
 * 앱이 뜨면 React 가 #root 를 통째로 바꾸므로 화면에는 영향이 없고,
 * 자바스크립트를 실행하지 않는 AI 크롤러만 이 내용을 읽습니다.
 */
export function homeDigestHtml({ groups, description, total, updated }) {
  const linkOf = (it) => relHref(routePathFor(it.type, it.slug));
  const toc = [
    ["notices", "공지사항"],
    ["news", "뉴스"],
    ["guides", "툴 사용법"],
    ["blog", "블로그"],
    ["faq", "Q&A"],
  ]
    .filter(([id]) => groups[id]?.length)
    .map(([id, label]) => `<a href="#${id}">${escapeHtml(label)} ${groups[id].length}</a>`)
    .join(" · ");

  return [
    `<div id="root"><main class="seo-article seo-home">`,
    `<h1>${escapeHtml(siteMetaFor("ko").title)}</h1>`,
    `<p>${escapeHtml(description)}</p>`,
    `<p class="seo-meta">문서 ${total}개${updated ? ` · 최근 갱신 ${escapeHtml(updated)}` : ""}</p>`,
    toc ? `<nav class="seo-toc" aria-label="섹션 바로가기">${toc}</nav>` : "",
    sectionHtml({
      anchor: "notices",
      heading: SECTION_LABELS.notice,
      items: groups.notices,
      linkOf,
      moreHref: "notice/",
    }),
    sectionHtml({ anchor: "news", heading: SECTION_LABELS.news, items: groups.news, linkOf, moreHref: "post/" }),
    sectionHtml({
      anchor: "guides",
      heading: SECTION_LABELS.guide,
      items: groups.guides,
      linkOf,
      moreHref: "guide/",
    }),
    sectionHtml({ anchor: "blog", heading: SECTION_LABELS.blog, items: groups.blog, linkOf, moreHref: "post/" }),
    sectionHtml({ anchor: "faq", heading: "Q&A", items: groups.faq, linkOf, moreHref: "qna/" }),
    listingLinksHtml({ lang: "ko", placement: "bottom" }),
    legalLinksHtml("ko"),
    `<p><a href="https://www.xconda.ai/">Xconda 스튜디오 열기</a></p>`,
    `</main></div>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** 섹션 인덱스 페이지 본문 (/post/ · /notice/ · /qna/ · /guide/) */
export function sectionPageHtml({ page, items, lang = "ko", cta = true }) {
  const linkOf = (it) => relHref(routePathFor(it.type, it.slug), "../");
  return [
    `<div id="root"><main class="seo-article">`,
    `<nav aria-label="breadcrumb"><a href="../">${escapeHtml(SITE_NAME)}</a> / ${escapeHtml(page.heading)}</nav>`,
    `<h1>${escapeHtml(page.heading)}</h1>`,
    `<p>${escapeHtml(page.description)}</p>`,
    `<p class="seo-meta">${items.length}개</p>`,
    serverListHtml(items, linkOf),
    // 툴 사용법 목록에는 스튜디오 전체 사용자 가이드(정적 페이지)로 가는 길을 둡니다.
    page.types.includes("guide")
      ? `<p class="seo-more"><a href="../user-guide.html">Xconda 스튜디오 19개 툴 완전 사용자 가이드</a></p>`
      : "",
    // 목록으로 바로 들어온 방문자도 제품 사이트로 갈 수 있게 합니다(글 페이지와 같은 링크 묶음).
    cta ? listingLinksHtml({ lang, placement: "bottom" }) : "",
    legalLinksHtml(lang),
    `<p><a href="../">${escapeHtml(SITE_NAME)} 메인으로</a></p>`,
    `</main></div>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** 본문 블록 → HowTo 단계 (소제목 = 단계 이름, 바로 뒤 첫 문단 = 설명) */
export function howToSteps(blocks) {
  const steps = [];
  let current = null;
  for (const b of blocks ?? []) {
    if (b.type === "h2" || b.type === "h3") {
      if (current) steps.push(current);
      current = { name: blocksToText([b]).trim(), text: "" };
    } else if (current && !current.text && ["p", "ul", "ol", "quote", "callout"].includes(b.type)) {
      current.text = blocksToText([b]).slice(0, 320);
    }
  }
  if (current) steps.push(current);
  const all = steps.filter((s) => s.name);
  // "1단계 …" 처럼 순서가 드러난 소제목을 우선 사용합니다.
  const numbered = all.filter((s) => /^(\d+\s*[).]?\s*|step\s*\d|제\s*\d+\s*단계|\d+\s*단계)/i.test(s.name));
  if (numbered.length >= 2) return numbered;
  // 번호가 없으면 안내·마무리 성격의 소제목을 빼고 절차만 남깁니다.
  return all.filter((s) => !/(자주 하는 실수|다음 편|마무리|참고|문의|시작하시는|맺음말)/.test(s.name));
}

const richText = (value) =>
  Array.isArray(value)
    ? value.map((seg) => (typeof seg === "string" ? seg : seg?.text ?? "")).join("")
    : String(value ?? "");

/** 본문 블록 → 순수 텍스트 (FAQPage 답변처럼 기계가 읽는 텍스트가 필요한 곳) */
function blocksToText(blocks) {
  const parts = [];
  const walk = (list) => {
    for (const b of list ?? []) {
      switch (b.type) {
        case "p":
        case "h2":
        case "h3":
        case "quote":
        case "code":
          parts.push(richText(b.text));
          break;
        case "ul":
        case "ol":
          parts.push((b.items ?? []).map(richText).join(" "));
          break;
        case "todo":
          parts.push((b.items ?? []).map((it) => richText(it.text)).join(" "));
          break;
        case "table":
          parts.push((b.rows ?? []).map((r) => (r.cells ?? []).map(richText).join(" ")).join(" "));
          break;
        case "callout":
        case "toggle":
          parts.push(richText(b.text));
          walk(b.children);
          break;
        case "column_list":
        case "column":
          walk(b.children);
          break;
        default:
          break;
      }
    }
  };
  walk(blocks);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** 정적 페이지가 로드되기 전에만 보이는 최소 스타일 (앱이 뜨면 #root 와 함께 사라집니다) */
const STATIC_STYLE = `<style id="xconda-static-style">html{background:#fff;color:#000;scroll-behavior:smooth}body{margin:0;background:#fff;color:#000;font-family:"Inter Tight","Pretendard Variable",Pretendard,system-ui,sans-serif;word-break:keep-all;overflow-wrap:break-word}*{box-sizing:border-box}a:focus-visible{outline:2px solid #000;outline-offset:4px}::selection{background:#000;color:#fff}.seo-article{box-sizing:border-box;min-height:100vh;max-width:960px;margin:0 auto;padding:48px 24px 80px;background:#fff;color:#171717;font:16px/1.8 "Inter Tight","Pretendard Variable",Pretendard,system-ui,sans-serif}.seo-article h1{font-size:clamp(28px,5vw,44px);font-weight:500;letter-spacing:-.035em;line-height:1.2;color:#000;margin:12px 0}.seo-article h2{font-size:26px;font-weight:500;color:#000;margin:28px 0 8px}.seo-article h3{font-size:17px;color:#000;margin:20px 0 6px}.seo-article img{max-width:100%;height:auto}.seo-article a{color:#171717;text-underline-offset:4px}.seo-article a:hover{opacity:.6}.seo-article nav{font-size:14px}.seo-article[data-lang] h2{border-top:1px solid #e5e5e5;padding-top:28px}.seo-langs{border-bottom:1px solid #e5e5e5;padding-bottom:20px}.seo-meta{color:#737373;font-size:14px}.seo-article .notion-columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:20px}.seo-article .notion-column{min-width:0}.seo-article .notion-table-wrap{max-width:100%;overflow-x:auto}.seo-article table{border-collapse:collapse;width:100%}.seo-article td{border:1px solid #d4d4d4;padding:8px 12px}.seo-article .notion-file{display:inline-flex;padding:10px 14px;border:1px solid #d4d4d4;border-radius:8px}.seo-article .notion-video{display:block;width:100%;max-height:70vh}.seo-article audio{max-width:100%}.seo-article ul,.seo-article ol{padding-left:22px}.seo-article li{margin:8px 0}.seo-article .seo-toc{display:flex;flex-wrap:wrap;gap:6px 16px;margin:18px 0}.seo-article section{margin-top:34px}.seo-langs{display:flex;flex-wrap:wrap;gap:8px 14px;margin:10px 0 18px;font-size:14px;color:#737373}.seo-langs strong{color:#000}.seo-cta{display:flex;flex-wrap:wrap;gap:8px 10px;margin:20px 0}.seo-article .seo-cta a{display:inline-block;padding:8px 16px;border:1px solid #171717;border-radius:999px;font-size:14px;line-height:1.4;text-decoration:none}.seo-article .seo-cta a:first-child{background:#000;color:#fff}.seo-ended{border:1px solid #d4d4d4;padding:10px 14px;font-size:14px;color:#525252}.seo-note{color:#737373;font-size:14px;border-top:1px solid #e5e5e5;margin-top:32px;padding-top:16px}.seo-article .seo-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:14px;margin:18px 0 8px;padding:0;list-style:none}.seo-article .seo-card{display:flex;margin:0;min-width:0}.seo-article .seo-card>a{display:flex;align-items:flex-start;width:100%;padding:18px 20px;border:1px solid #e5e5e5;border-radius:14px;background:#fafafa;color:#171717;font-size:16px;line-height:1.5;text-decoration:none;transition:background .15s ease,border-color .15s ease,transform .15s ease}.seo-article .seo-card>a::after{content:">";margin-left:auto;padding-left:12px;color:#a3a3a3;font-size:15px;line-height:1.5}.seo-article .seo-card>a:hover{background:#fff;border-color:#171717;transform:translateY(-1px);opacity:1}.seo-article .seo-card-section{margin-top:44px}.seo-article .seo-card-heading{margin:0 0 4px}.seo-article .seo-card-heading>a{text-decoration:none}.seo-article .seo-card-heading>a:hover{opacity:.6}.seo-article .seo-card>a>img{width:88px;height:64px;object-fit:cover;border-radius:8px;flex-shrink:0}.seo-article .seo-card-text{display:flex;flex-direction:column;gap:4px;min-width:0}.seo-article .seo-card-title{font-size:16px;line-height:1.5}.seo-legal{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:32px;padding-top:16px;border-top:1px solid #e5e5e5;font-size:13px;color:#737373}.seo-legal a{color:#525252}.seo-article.seo-home{max-width:1180px}@media (prefers-reduced-motion:reduce){.seo-article .seo-card>a{transition:none}.seo-article .seo-card>a:hover{transform:none}}@media print{.seo-article .seo-cards{gap:6px}.seo-article .seo-card>a{border-color:#d4d4d4;background:#fff}}</style>`;

/* ------------------------------ 언어별 공유 카드 ------------------------------ */

/**
 * 언어별 카드 목록(manifest)을 읽습니다. 없으면 빈 객체 — 빌드는 그대로 진행되고
 * 해당 페이지는 기존처럼 커버 이미지/기본 카드를 씁니다.
 * (manifest 는 `npm run og:cards` 가 만듭니다 — scripts/og/build-og-cards.mjs)
 */
export function readOgLangManifest(warnings = []) {
  const file = path.join(REPO_ROOT, OG_LANG_MANIFEST_PATH);
  if (!fs.existsSync(file)) return {};
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch (e) {
    warnings.push(`언어별 카드 목록(${OG_LANG_MANIFEST_PATH})을 읽지 못했습니다: ${e?.message ?? e}`);
    return {};
  }
}

/* ------------------------------ 생성 (순수 함수) ------------------------------ */

/**
 * 스냅샷 → 파일 목록. 파일을 쓰지 않으므로 테스트에서 그대로 검사할 수 있습니다.
 * @param {{ rows: object[], pages?: object, template: string, siteUrl?: string }} input
 * @returns {{ files: Map<string, string>, pages: object[], skipped: object[], warnings: string[], siteUrl: string }}
 */
/**
 * 사이트 전체를 만듭니다. `localeBases` 를 넘기면 그 빌드에서만 언어별 공개 주소 스위치를 바꿉니다
 * (테스트·미리보기용. 넘기지 않으면 src/content/seo.js 의 LOCALE_BASE_URLS 값).
 */
/**
 * llms.txt 에 실을 현재 가이드 목록 — 한국어 문서 24개 + 언어별 색인 4개.
 * 요약은 문서의 표지 부제(`.cover-subtitle`)를 그대로 씁니다. 파일을 읽지 못하면 빈 배열.
 */
function currentGuideLlmsPages(siteUrl, manifest) {
  if (!manifest || !Array.isArray(manifest.docs)) return [];
  const out = [];
  const seen = new Set();
  for (const doc of manifest.docs) {
    if (doc.lang !== "ko" || !doc.slug || seen.has(doc.slug)) continue;
    seen.add(doc.slug);
    let summary = "";
    try {
      const html = fs.readFileSync(path.join(here, "..", doc.path), "utf8");
      const m = /<div class="cover-subtitle">([\s\S]*?)<\/div>/.exec(html) ?? /<meta name="description" content="([^"]*)"/.exec(html);
      summary = (m?.[1] ?? "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
    } catch {
      summary = "";
    }
    const title = (() => {
      try {
        const html = fs.readFileSync(path.join(here, "..", doc.path), "utf8");
        return (/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? doc.slug).replace(/&amp;/g, "&").trim();
      } catch {
        return doc.slug;
      }
    })();
    out.push({ type: "guide", title, url: currentGuideSitemapEntries(siteUrl, { updated: "", docs: [doc] })[0]?.loc ?? "", summary });
  }
  return out;
}

/**
 * 현재 가이드 manifest(`assets/guides/current/manifest.json`) — 사이트맵·llms.txt 의 **단일 출처**.
 * 가이드 임포터가 96개 문서/65개 영상을 만들 때 이 파일을 함께 씁니다. 없으면(빌드만 도는
 * 체크아웃) 사이트맵에 가이드를 넣지 않습니다 — 없는 주소를 넣지 않는 규칙입니다.
 */
function currentGuideManifest() {
  const file = path.join(here, "..", CURRENT_GUIDES_DIR, "manifest.json");
  try {
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    // 각 문서의 **실제 수정일**을 페이지에서 읽어 붙입니다(사이트맵 lastmod 용).
    // 현재판 기준일(manifest.updated)만 쓰면 비디오만 바뀐 날에도 96개가 전부 "오늘 수정" 이 됩니다.
    manifest.docs = (manifest.docs ?? []).map((doc) => {
      try {
        const html = fs.readFileSync(path.join(here, "..", doc.path), "utf8");
        const stamp = /data-current-guide-updated="(\d{4}-\d{2}-\d{2})"/.exec(html)?.[1] ?? "";
        return stamp ? { ...doc, updated: stamp } : doc;
      } catch {
        return doc;
      }
    });
    return manifest;
  } catch {
    return null;
  }
}

export function renderSeoSite({ localeBases, ...input } = {}) {
  if (!localeBases) return renderSeoSiteWith(input);
  const previous = setLocaleBaseUrls(localeBases);
  try {
    return renderSeoSiteWith(input);
  } finally {
    setLocaleBaseUrls(previous);
  }
}

function renderSeoSiteWith({ rows, pages = {}, template: inputTemplate, siteUrl = DEFAULT_SITE_URL, ogManifest: ogManifestInput, ogLangManifest: ogLangManifestInput, translations: translationsInput } = {}) {
  // 원문(스냅샷·번역 파일)에 옛 표기가 섞여 있어도 정적 산출물에는 공식 표기만 나갑니다.
  // Slug · URL · 첨부 이름 · 파일 주소는 정규화 함수가 보호합니다.
  rows = (Array.isArray(rows) ? rows : []).map((row) => normalizeBrandRow(row));
  pages = normalizeBrandPages(pages);
  // 이 빌드에 적용 중인 공개 주소 스위치를 **값으로** 붙잡습니다.
  // (renderSeoSite 가 localeBases 를 적용한 채 여기로 들어오므로, 아래 localizedPages 까지 전달해야
  //  홈을 앱으로 띄울지 판단이 어긋나지 않습니다 — 2026-11-17)
  const appliedBases = Object.fromEntries(
    SITE_LANGS.map((l) => l.code).map((code) => [code, localeBaseUrl(code)]).filter(([, v]) => Boolean(v)),
  );
  let template = inputTemplate;
  const site = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  // 인라인 번들 → 공용 자산(assets/app.js · app.css). 이미 분리된 템플릿이면 그대로 둡니다.
  const assetSplit = externalizeAssets(template, site);
  template = assetSplit.template;
  const warnings = [];
  const skipped = [];
  const seen = new Set();
  const candidates = [];


  for (const row of rows ?? []) {
    const title = textOf(row.Title) || textOf(row.title) || "(제목 없음)";
    const type = row.__type;
    if (row.Published === false) continue; // 스냅샷에는 공개 글만 들어오지만 한 번 더 막습니다.
    if (!ROUTE_PREFIX[type]) {
      skipped.push({ title, type: type ?? "", reasons: ["섹션을 알 수 없음 (스냅샷 __type 없음)"] });
      continue;
    }
    const eligibility = seoEligibility(row, type);
    if (!eligibility.eligible) {
      skipped.push({ title, type, reasons: eligibility.reasons });
      continue;
    }
    const key = `${ROUTE_PREFIX[type]}/${eligibility.slug}`;
    if (seen.has(key)) {
      skipped.push({ title, type, reasons: [`Slug 중복 "${eligibility.slug}" — 같은 주소의 다른 글이 먼저 채택됨`] });
      continue;
    }
    seen.add(key);
    candidates.push({ row, type, slug: eligibility.slug, title, prefix: ROUTE_PREFIX[type] });
  }

  const mentions = mentionIndex(candidates.map((c) => c.row), site);

  // 관련 글 후보 — 본문을 만들기 전에 제목·요약·날짜를 모아 둡니다(A5).
  const relatedPool = candidates.map((c) => ({
    type: c.type,
    slug: c.slug,
    title: c.row.Title ?? c.title,
    summary: seoFieldsOf(c.row).seoDescription || textOf(c.row.Summary),
    date: textOf(c.row.Date),
    // 관련 글 판단에 쓰는 노션 속성 — Category · Tool · Tags
    category: textOf(pickProp(c.row, ["Category", "카테고리"])),
    tool: textOf(pickProp(c.row, ["Tool"])),
    tags: pickProp(c.row, ["Tags"]),
    // 끝난 행사 글(제목에 「종료」 표기) — 주소는 남기되 관련 글 추천에서 뺍니다.
    ended: isEndedTitle(c.row.Title ?? c.title, seoFieldsOf(c.row).seoTitle),
  }));
  const relatedLive = relatedPool.filter((p) => !p.ended);

  // 언어별 번역(사람이 검수한 것만) — 있으면 /en/ 같은 주소를 만듭니다(B).
  let translations = translationsInput ? normalizeBrandTranslationsMap(translationsInput) : null;
  if (!translations) {
    const loaded = loadTranslations(REPO_ROOT);
    translations = normalizeBrandTranslationsMap(loaded.translations);
    warnings.push(...loaded.warnings);
  }
  // `qna/refund/` 같은 키에 번역이 있는 언어 목록 — ko 페이지의 hreflang 묶음에 씁니다.
  const translatedKeys = new Map();
  for (const code of Object.keys(translations ?? {})) {
    for (const key of Object.keys(translations[code]?.entries ?? {})) {
      if (!translatedKeys.has(key)) translatedKeys.set(key, []);
      translatedKeys.get(key).push(code);
    }
  }
  // 번역 키는 `qna/slug`(끝 슬래시 없음)이고 페이지 경로는 `qna/slug/` 입니다 — 둘 다 맞춰 조회합니다.
  const langsForPath = (p) => ["ko", ...(translatedKeys.get(String(p).replace(/^\/+|\/+$/g, "")) ?? [])];

  const pageRecords = [];
  // 영문 전용 Q&A 기록 — 영어 페이지 만들 때만 쓰고, 한국어 목록·사이트맵·llms.txt 에서는 뺍니다.
  const enOnlyRecords = [];
  const files = new Map();
  if (assetSplit.js) files.set("assets/app.js", assetSplit.js);
  if (assetSplit.css) files.set("assets/app.css", assetSplit.css);

  /* 공유 이미지 · 로고 존재 확인 (없으면 경고만) */
  const defaultImageUrl = absoluteUrl(site, DEFAULT_OG_IMAGE_PATH);
  // 언어별 카드 목록 — 홈/목록/글의 og:image 가 기본 카드 대신 이 카드를 쓰게 합니다.
  // (manifest 는 `npm run og:cards` 가 만듭니다. 없으면 빈 객체 — 기존 동작 그대로)
  const ogLangManifest = ogLangManifestInput ?? readOgLangManifest(warnings);
  if (!fs.existsSync(path.join(REPO_ROOT, DEFAULT_OG_IMAGE_PATH))) {
    warnings.push(`기본 공유 이미지(${DEFAULT_OG_IMAGE_PATH})가 없습니다 — 링크 미리보기에 이미지가 나오지 않습니다.`);
  }
  if (!fs.existsSync(path.join(REPO_ROOT, ORG_LOGO_PATH))) {
    warnings.push(`로고(${ORG_LOGO_PATH})가 없습니다 — 지식 패널의 회사 로고가 비어 보입니다.`);
  }

  const siteLd = jsonLdGraph(site);

  // 글별 공유 이미지 로컬 사본 목록(있으면 로컬 주소를 우선 사용 — 노션 프록시 만료 대비)
  // (테스트에서는 ogManifest 를 직접 주입할 수 있습니다)
  let ogManifest = ogManifestInput;
  if (!ogManifest) {
    ogManifest = {};
    try {
      const manifestPath = path.join(REPO_ROOT, OG_MANIFEST_PATH);
      if (fs.existsSync(manifestPath)) ogManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) ?? {};
    } catch (e) {
      warnings.push(`공유 이미지 목록(${OG_MANIFEST_PATH})을 읽지 못했습니다: ${e?.message ?? e}`);
    }
  }

  for (const c of candidates) {
    const { row, type, slug, title } = c;
    const seo = seoFieldsOf(row);
    // 우선순위: 노션 Cover → 페이지 커버 필드 → 동기화가 받아 둔 뉴스 링크 og:image(상대→절대) → 본문 첫 이미지
    const linkImage = textOf(row.__linkImage);
    const coverRaw =
      (textOf(row.__coverLocal) ? absoluteUrl(site, textOf(row.__coverLocal)) : "") ||
      fileUrlOf(pickProp(row, COVER_KEYS)) ||
      textOf(row.__cover) ||
      (linkImage ? absoluteUrl(site, linkImage) : "") ||
      derivedCover(pages, row.id);
    const summary = textOf(row.Summary);
    const rawBlocks = pages[row.id] ? parseLegacyRecordMap(pages[row.id], row.id, { mentions, onUnresolved: (id, label) => warnings.push(`[${title}] 연결할 수 없는 페이지 멘션: ${label} (${id})`) }) : [];
    const blocks = type === "faq" ? cleanFaqBlocks(rawBlocks) : rawBlocks;
    const descriptionFallback = summary || firstParagraphText(blocks);
    const date = DATE_RE.test(textOf(row.Date)) ? textOf(row.Date) : "";
    // 우선순위: 노션 OG 이미지 속성 → **우리 도메인에 복사해 둔 사본** → 커버(노션 프록시) → 기본 이미지
    const localOg = localOgImageUrl(ogManifest, ogManifestKey(type, slug), site);
    // 언어별 카드 — 커버가 없는 글에만 씁니다(커버가 있으면 그 사진이 더 좋은 미리보기).
    const langCard = localizedOgImageUrl(ogLangManifest, "ko", routePathFor(type, slug), site);
    const meta = resolveArticleMeta(
      {
        title,
        summary: descriptionFallback,
        seoTitle: seo.seoTitle,
        seoDescription: seo.seoDescription,
        cover: coverRaw,
        ogImage: localOg || seo.ogImage || (coverRaw ? "" : langCard),
        date,
        type,
      },
      { defaultImageUrl }
    );
    const url = absoluteUrl(site, routePathFor(type, slug));

    if (meta.pageTitle.length > SEO_TITLE_MAX) {
      warnings.push(`[${title}] SEO 제목이 ${meta.pageTitle.length}자입니다 (검색 결과에서 잘릴 수 있음, 권장 ${SEO_TITLE_MAX}자 이하).`);
    }
    if (meta.description.length > SEO_DESCRIPTION_MAX) {
      warnings.push(`[${title}] 설명이 ${meta.description.length}자입니다 (권장 ${SEO_DESCRIPTION_MAX}자 이하). SEO 설명 칸을 줄여 주세요.`);
    }
    if (!seo.seoTitle) warnings.push(`[${title}] SEO 제목이 비어 있어 제목(Title)을 씁니다.`);
    if (!seo.seoDescription) warnings.push(`[${title}] SEO 설명 대체: ${summary ? "Summary" : descriptionFallback ? "본문 첫 문단" : "사이트 기본 설명"}.`);
    if (!seo.ogImage) warnings.push(`[${title}] 공유 이미지 대체: ${coverRaw ? "커버·링크·본문 이미지" : "기본 이미지"}.`);

    // 이미지(`<img src>`)는 노션 공개 프록시(www.notion.so/image/…)로 바꿔 내보내는 것이 **정상 동작**입니다
    // (signNotionImage). 그래서 이미지 주소는 경고 대상에서 빼고, 실제로 고쳐야 하는 것만 봅니다.
    //   ① 다운로드·PDF 링크가 노션 주소인 경우 — 방문자에게 로그인 화면이 열립니다
    //   ② 프록시로 감싸지 못한 원본 주소(attachment: · prod-files-secure · notion-static)가 본문 텍스트에 남은 경우
    const bodyHtmlForAudit = blocksToHtml(blocks, { alt: title });
    const withoutImages = bodyHtmlForAudit.replace(/<img\b[^>]*>/gi, "");
    if (
      /<a\b[^>]*href="[^"]*(?:notion\.(?:so|site)|prod-files-secure)/i.test(withoutImages) ||
      /(?:attachment:|secure\.notion-static\.com|prod-files-secure|file\.notion\.so)/i.test(withoutImages)
    ) {
      warnings.push(`[${title}] 본문에 노션 원본 파일 주소가 남아 있습니다 (첨부 복사 실패 또는 미설정).`);
    }
    const author = textOf(pickProp(row, AUTHOR_KEYS));
    // 수정일 — 노션 `수정일`(또는 동기화가 기록한 `__modified`)만 인정합니다.
    // 작성일과 같으면 dateModified 를 넣지 않습니다(내용 없는 신호를 만들지 않기 위해).
    const modified = modifiedDateOf(row);
    const dateModified = modified && modified !== date ? modified : "";
    // Q&A 답변 텍스트: 요약(답변) + 본문. 본문만 길게 싣지 않고 적당한 길이로 자릅니다.
    const answerText =
      type === "faq" ? (summary || blocksToText(blocks)).replace(/\s+/g, " ").trim().slice(0, 2000) : "";
    const articleLd = {
      "@context": "https://schema.org",
      ...articleJsonLd({
        type,
        url,
        headline: meta.pageTitle,
        description: meta.description,
        image: meta.image,
        date,
        dateModified,
        author,
        answerText,
      }),
    };
    // 가이드(사용법)는 본문 소제목을 HowTo 단계로도 알려 줍니다 (절차형 인용 대응).
    const howToLd =
      type === "guide"
        ? howToJsonLd({
            url,
            name: meta.pageTitle,
            description: meta.description,
            image: meta.image,
            date,
            author,
            steps: howToSteps(blocks),
          })
        : null;
    const head = headBlock({
      title: meta.title,
      description: meta.description,
      url,
      ogType: "article",
      ogTitle: meta.ogTitle,
      ogDescription: meta.ogDescription,
      image: meta.image,
      publishedTime: meta.publishedTime,
      modifiedTime: dateModified,
      // 번역이 있는 글은 언어 전체를 서로 연결(hreflang 묶음). 없으면 ko + x-default.
      alternates: hreflangAlternates(site, `${c.prefix}/${slug}/`, langsForPath(`${c.prefix}/${slug}/`)),
      siteLd,
      articleLd,
      howToLd,
    });
    const relatedSubject = {
      type,
      slug,
      title,
      summary: seo.seoDescription || summary,
      date,
      category: textOf(pickProp(row, ["Category", "카테고리"])),
      tool: textOf(pickProp(row, ["Tool"])),
      tags: pickProp(row, ["Tags"]),
    };
    // Q&A 는 같은 Q&A 끼리보다 가이드·블로그로 이어 주는 편이 낫습니다(같은 Q&A 는 뒤에서 채움).
    const related =
      type === "faq"
        ? [
            ...relatedArticles(relatedSubject, relatedLive, { skipType: "faq" }),
            ...relatedArticles(relatedSubject, relatedLive, { limit: 2 }),
          ].filter((v, i, arr) => arr.findIndex((w) => w.type === v.type && w.slug === v.slug) === i).slice(0, 4)
        : relatedArticles(relatedSubject, relatedLive);
    // 관련도가 낮아 아무것도 못 고른 글은 **같은 섹션 최신 글**로 채웁니다.
    // (크롤러가 막다른 문서에 도착하지 않도록 — 글 → 글 경로는 항상 하나 이상 둡니다.)
    const byNewest = (a, b) =>
      String(b.date ?? "").localeCompare(String(a.date ?? "")) || String(a.slug).localeCompare(String(b.slug));
    const others = relatedLive.filter((p) => !(p.type === type && p.slug === slug));
    const relatedFinal = related.length
      ? related
      : [...others.filter((p) => p.type === type).sort(byNewest), ...others.filter((p) => p.type !== type).sort(byNewest)].slice(
          0,
          3,
        );
    // 한국어 글 → 번역본 링크. Q&A 는 번역분을 사이트맵에서 뺀 정책과 맞춰 링크도 달지 않습니다
    // (얇은 번역 페이지로 크롤 예산이 다시 몰리는 것을 막습니다).
    const languages =
      type === "faq"
        ? []
        : SITE_LANGS.filter((l) => l.code !== "ko" && langsForPath(`${c.prefix}/${slug}`).includes(l.code)).map((l) => ({
            lang: l.hreflang,
            name: l.name,
            href: localizedUrl(site, l.code, `${c.prefix}/${slug}/`),
          }));
    const body = articleBodyHtml({
      prefix: c.prefix,
      type,
      title,
      date,
      modified,
      author,
      summary,
      cover: coverRaw,
      blocks,
      related: relatedFinal,
      languages,
      tool: relatedSubject.tool,
    });
    const html = injectRoot(applyHead(template, head), body);
    const enOnly = c.prefix === "qna" && EN_ONLY_QNA_SLUGS.has(slug);
    if (!enOnly) files.set(`${c.prefix}/${slug}/index.html`, html);
    (enOnly ? enOnlyRecords : pageRecords).push({
      title,
      type,
      slug,
      url,
      description: meta.description,
      image: meta.image,
      // 번역 페이지(영어 등)의 본문 커버·목록 썸네일용 — 한국어 글과 같은 사진입니다.
      cover: coverRaw,
      pageTitle: meta.pageTitle,
      date,
      modified,
      summary: oneLine(summary),
      author,
      authorEn: textOf(pickProp(row, AUTHOR_EN_KEYS)),
      tool: relatedSubject.tool,
      ended: isEndedTitle(row.Title ?? title, seo.seoTitle),
      related: relatedFinal.map((r) => ({ type: r.type, slug: r.slug })),
      pinned: isPinned(row),
      seq: pageRecords.length,
      bodyBlocks: blocks.length,
      // 번역 정렬 검사·번역 도구용 — 본문 블록 원형(번역 파일과 구조를 맞춰야 합니다)
      blocks,
      bodyImages: bodyImagesOf(blocks),
      bodyMedia: bodyMediaOf(blocks),
    });
  }

  /* ------------------------------ 홈(요약본) · 섹션 인덱스 ------------------------------ */
  // 홈과 목록 주소 4개(/post/ · /notice/ · /qna/ · /guide/)를 **정적 HTML** 로 만듭니다.
  // 앱(React)은 이 내용을 지우고 화면을 그리므로 사용자 화면은 그대로이고,
  // 자바스크립트를 실행하지 않는 AI 크롤러만 이 목록을 읽습니다.
  // 끝난 행사 글은 목록에 넣지 않습니다(주소 페이지는 그대로 둡니다).
  const liveRecords = pageRecords.filter((p) => !p.ended);
  const groups = {
    notices: liveRecords.filter((p) => p.type === "notice").sort(byPinnedThenDate),
    news: liveRecords.filter((p) => p.type === "news").sort(byDateDesc),
    guides: liveRecords.filter((p) => p.type === "guide").sort((a, b) => a.seq - b.seq),
    blog: liveRecords.filter((p) => p.type === "blog").sort(byDateDesc),
    faq: liveRecords.filter((p) => p.type === "faq").sort((a, b) => a.seq - b.seq),
  };
  const allItems = [...groups.notices, ...groups.news, ...groups.guides, ...groups.blog, ...groups.faq];
  const newest = pageRecords
    .map((p) => p.modified || p.date)
    .filter(Boolean)
    .sort()
    .pop();

  const home = siteMetaFor("ko");
  const homeHead = headBlock({
    feedUrl: absoluteUrl(site, "feed.xml"),
    title: home.title,
    description: home.description,
    url: site,
    ogType: "website",
    ogTitle: home.ogTitle,
    ogDescription: home.ogDescription,
    image: localizedOgImageUrl(ogLangManifest, "ko", "", site) || defaultImageUrl,
    publishedTime: "",
    alternates: hreflangAlternates(site, "", [
      "ko",
      // 번역이 한 건이라도 있으면 그 언어의 홈(/en/ 등)이 만들어집니다.
      ...Object.keys(translations ?? {}).filter((code) => Object.keys(translations[code]?.entries ?? {}).length > 0),
    ]),
    siteLd: jsonLdGraph(site, [
      appJsonLd(),
      listJsonLd({
        url: site,
        siteUrl: site,
        name: home.title,
        description: home.description,
        items: allItems.map((p) => ({ url: p.url, name: p.pageTitle })),
      }),
    ]),
  });
  const homeBody = homeDigestHtml({
    groups,
    description: home.description,
    total: pageRecords.length,
    updated: newest,
  });
  files.set("index.html", injectRoot(applyHead(template, homeHead), homeBody));

  /* 섹션 인덱스 페이지 — 홈 → 목록 → 글 로 이어지는 크롤 경로 */
  const sectionRecords = [];
  for (const page of SECTION_PAGES) {
    const items = [
      ...page.types.flatMap((t) => liveRecords.filter((p) => p.type === t)),
    ].sort((a, b) => (a.type === "notice" ? byPinnedThenDate(a, b) : byDateDesc(a, b)));
    if (!items.length) continue; // 해당 섹션이 비어 있으면 목록 주소를 만들지 않습니다.
    const url = absoluteUrl(site, `${page.prefix}/`);
    const lastmod = items.map((p) => p.modified || p.date).filter(Boolean).sort().pop();
    const head = headBlock({
      title: page.title,
      description: page.description,
      url,
      ogType: "website",
      ogTitle: page.title,
      ogDescription: page.description,
      image: localizedOgImageUrl(ogLangManifest, "ko", `${page.prefix}/`, site) || defaultImageUrl,
      publishedTime: "",
      alternates: hreflangAlternates(site, `${page.prefix}/`, [
        "ko",
        ...Object.keys(translations ?? {}).filter((code) =>
          Object.keys(translations[code]?.entries ?? {}).some((k) => k.startsWith(`${page.prefix}/`)),
        ),
      ]),
      siteLd: jsonLdGraph(site, [
        listJsonLd({
          url,
          siteUrl: site,
          name: page.heading,
          description: page.description,
          items: items.map((p) => ({ url: p.url, name: p.pageTitle })),
        }),
      ]),
    });
    files.set(`${page.prefix}/index.html`, injectRoot(applyHead(template, head), sectionPageHtml({ page, items })));
    sectionRecords.push({ prefix: page.prefix, url, lastmod, count: items.length, heading: page.heading, description: page.description });
  }

  // 404 페이지 (GitHub Pages 가 없는 주소에 이 파일을 404 상태로 냅니다 — 보고서 A7)
  // 임의의 깊이에서 서빙되므로 링크는 상대 경로가 아닌 사이트 기준 절대 주소를 씁니다.
  const recent = [...pageRecords].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const notFoundHead = headBlock({
    title: `페이지를 찾을 수 없습니다 | ${SITE_NAME}`,
    description: "주소가 바뀌었거나 삭제된 페이지입니다. Xconda허브 메인에서 공지사항, 뉴스, 툴 사용법, 블로그, Q&A를 확인하세요.",
    url: site,
    ogType: "website",
    ogTitle: `페이지를 찾을 수 없습니다 | ${SITE_NAME}`,
    ogDescription: "주소가 바뀌었거나 삭제된 페이지입니다.",
    image: defaultImageUrl,
    publishedTime: "",
    robots: "noindex",
    siteLd,
  });
  const recentList = (heading) =>
    recent.length
      ? `<h2>${heading}</h2><ul>${recent.map((p) => `<li><a href="${escapeHtml(p.url)}">${escapeHtml(p.title)}</a></li>`).join("")}</ul>`
      : "";
  const notFoundBody = [
    // 언어 별칭(/ko/ · /kr/ · /hub/ja/ …)은 안내문을 그리기 전에 먼저 실제 주소로 보냅니다.
    langAliasScript(site),
    `<div id="root"><main class="seo-article">`,
    // 영어 주소(/en/ · /hub/en/ · ?lang=en)에서 온 방문자에게는 영어 404를 보여 줍니다.
    `<div data-404-ko>`,
    `<h1>없는 주소입니다</h1>`,
    // 에이전트·개발자가 JSON·설정 파일을 기대하고 연 경우를 위해, 이 응답이 무엇인지 먼저 밝힙니다.
    `<p>이 주소에는 문서가 없습니다. 요청한 파일(예: <code>/.well-known/mcp.json</code> · <code>/openapi.json</code> · <code>/agent.json</code>)이 아직 없으면 <strong>이 응답은 404 이고 본문은 HTML</strong> 입니다 — JSON 으로 해석하지 마세요. Xconda허브는 현재 MCP·OpenAPI·agent.json 을 제공하지 않습니다.</p>`,
    `<p>주소가 바뀌었거나 삭제된 페이지입니다. 아래에서 찾으시는 내용을 확인해 보세요.</p>`,
    `<p><a href="${escapeHtml(site)}">${escapeHtml(SITE_NAME)} 메인으로 가기</a> · <a href="${escapeHtml(absoluteUrl(site, "llms.txt"))}">llms.txt (AI 안내문)</a> · <a href="${escapeHtml(absoluteUrl(site, "sitemap.xml"))}">sitemap.xml</a></p>`,
    recentList("최근 글"),
    `</div>`,
    `<div data-404-en hidden>`,
    `<h1>Page not found</h1>`,
    `<p>There is no document at this address. If you were looking for a JSON or config file (for example <code>/.well-known/mcp.json</code>, <code>/openapi.json</code> or <code>/agent.json</code>), note that <strong>this response is 404 and the body is HTML</strong> — do not parse it as JSON. Xconda Hub does not currently provide MCP, OpenAPI or agent.json.</p>`,
    `<p>This page has moved or been deleted. Check the links below.</p>`,
    `<p><a href="${escapeHtml(site)}">Go to Xconda Hub home</a> · <a href="${escapeHtml(absoluteUrl(site, "llms.txt"))}">llms.txt</a> · <a href="${escapeHtml(absoluteUrl(site, "sitemap.xml"))}">sitemap.xml</a></p>`,
    recentList("Recent posts"),
    `</div>`,
    `</main></div>`,
    `<script>(function(){try{var p=location.pathname||"";var en=/\\/en(\\/|$)/.test(p)||new URLSearchParams(location.search).get("lang")==="en";if(!en)return;var ko=document.querySelector("[data-404-ko]");var e=document.querySelector("[data-404-en]");if(ko)ko.hidden=true;if(e)e.hidden=false;document.documentElement.lang="en";document.title="Page not found | Xconda Hub";}catch(_){}})();</script>`,
  ]
    .filter(Boolean)
    .join("\n");
  // 앱 번들을 실행하지 않습니다 — 실행하면 없는 주소에도 **홈 화면**이 그려져,
  // 에이전트가 `/.well-known/mcp.json` · `/openapi.json` · `/agent.json` 응답을 홈으로 오해합니다.
  files.set("404.html", stripAppRefs(injectRoot(applyHead(template, notFoundHead), notFoundBody)));

  // 사이트맵 — 홈(전체 최신 갱신일) → 섹션 인덱스 → 글 순.
  // lastmod 는 "작성일 → 수정일" 순으로 채워, 날짜 속성이 없는 글도 값이 비지 않게 합니다.
  const sitemapUrls = [
    { loc: site, lastmod: newest },
    ...sectionRecords.map((s) => ({ loc: s.url, lastmod: s.lastmod })),
    ...pageRecords.map((p) => ({ loc: p.url, lastmod: p.modified || p.date || undefined })),
    // 노션 밖 정적 페이지(예: 스튜디오 19개 툴 사용자 가이드) — lastmod 는 생략
    ...EXTRA_INDEX_PAGES.map((file) => ({ loc: absoluteUrl(site, file) })),
    // 현재 가이드 96개(24주제 × 4언어) + 색인 5개 — 2026-11-30 부터 색인 대상입니다.
    // lastmod 는 manifest 의 `updated`(현재판 기준일) — 파일 수정 시각이 아닙니다.
    ...currentGuideSitemapEntries(site, currentGuideManifest()),
  ];
  // (언어별 주소는 아래에서 합친 뒤 생성합니다)
  // 언어별 정적 페이지(/en/ 등) — 번역이 있는 글만. 앱 번들을 떼어 낸 정적 HTML 입니다.
  const localized = localizedPages({
    site,
    translations: translations ?? {},
    template, // 인라인 번들을 이미 걷어 낸(외부화된) 템플릿
    pageRecords: [...pageRecords, ...enOnlyRecords],
    defaultImageUrl,
    ogLangManifest,
    localeBases: appliedBases,
  });
  for (const [file, html] of localized.files) files.set(file, html);
  for (const msg of localized.missing) warnings.push(msg);
  const localizedBodies = localized.bodyCount ?? {};
  // 공개 주소가 다른 사이트로 옮겨진 언어(스위치: LOCALE_BASE_URLS)의 주소는 허브 사이트맵에 넣지 않고,
  // 그 언어 폴더의 사이트맵(`en/sitemap.xml` → 프록시로 www.xconda.ai/hub/sitemap.xml)에 따로 모읍니다.
  // 사이트맵은 자기 호스트의 주소만 실을 수 있기 때문입니다.
  const movedSitemaps = new Map();
  for (const u of localized.urls) {
    // 사이트맵에서 빼기로 한 언어·섹션(지금은 ja·zh 의 Q&A)은 넘깁니다(페이지는 그대로 만듭니다).
    // 영어 Q&A 는 2026-11-17 부터 포함합니다 — 근거는 SITEMAP_SKIP_LOCALIZED_SECTIONS 주석.
    if (skipInSitemap(u.loc, site, u.code)) continue;
    const entry = { loc: u.loc, ...(u.lastmod ? { lastmod: u.lastmod } : {}) };
    if (localeBaseUrl(u.code)) {
      if (!movedSitemaps.has(u.code)) movedSitemaps.set(u.code, []);
      movedSitemaps.get(u.code).push(entry);
    } else {
      sitemapUrls.push(entry);
    }
  }
  for (const [code, list] of movedSitemaps) {
    files.set(`${langByCode(code).prefix}sitemap.xml`, sitemapXml(list));
  }
  // 앱(React)의 언어 전환기가 "이 경로에 번역 주소가 있나?" 를 확인하는 목록.
  // 있으면 /en/... 으로 이동하고, 없으면 지금처럼 번역 위젯으로 폴백합니다.
  if (Object.keys(localized.paths).length) {
    files.set("assets/i18n-paths.json", `${JSON.stringify(localized.paths, null, 2)}\n`);
  }
  // 허브 챗봇(src/components/ChatBot.tsx)이 EN/JA/ZH 화면에서 쓰는 번역 제목·답변.
  // 앱이 한 파일로 묶여 있어 번역을 통째로 넣으면 너무 커지므로, 필요한 언어만 따로 받아 갑니다.
  for (const [code, dict] of Object.entries(translations ?? {})) {
    const slim = chatTranslationsOf(dict);
    if (Object.keys(slim.entries).length) files.set(`assets/chat-i18n-${code}.json`, `${JSON.stringify(slim)}\n`);
  }
  if (translations?.en) files.set("assets/card-i18n-en.json", `${JSON.stringify(cardTranslationsOf(translations.en))}\n`);
  // 옮겨진 글의 옛 주소 → 새 주소 이동 페이지 (사이트맵에는 넣지 않습니다).
  // 새 주소의 글이 실제로 만들어졌을 때만 이동 페이지를 만듭니다(없는 글로 보내지 않도록).
  const builtLangs = new Set(Object.keys(localized.paths ?? {}));
  for (const [from, to] of Object.entries(REDIRECTS)) {
    if (!files.has(`${to}index.html`)) {
      warnings.push(`이동 주소 건너뜀: /${from} → /${to} (새 주소의 글이 없음)`);
      continue;
    }
    for (const lang of SITE_LANGS) {
      const prefix = lang.prefix;
      if (prefix && !builtLangs.has(lang.code)) continue; // 번역 사이트가 없는 언어는 건너뜀
      if (files.has(`${prefix}${from}index.html`)) continue; // 같은 주소에 실제 글이 있으면 글이 우선
      // 번역본이 있으면 그 언어의 새 글로(공개 주소 스위치 반영), 없으면 한국어 새 글로 보냅니다.
      // 새 주소가 번역 폴더(`en/…`)에 있으면 그 언어의 **공개 주소**로 보냅니다(예: www.xconda.ai/hub/…).
      const targetLang = SITE_LANGS.find((l) => l.prefix && to.startsWith(l.prefix));
      const targetUrl = targetLang
        ? localizedUrl(site, targetLang.code, to.slice(targetLang.prefix.length))
        : prefix && files.has(`${prefix}${to}index.html`) ? localizedUrl(site, lang.code, to) : absoluteUrl(site, to);
      // 영문 전용 주소로 가는 이동은 한국어 주소에만 만듭니다(ja·zh 폴더에 영어 이동 페이지를 만들지 않음).
      if (targetLang && prefix) continue;
      files.set(`${prefix}${from}index.html`, redirectHtml(targetUrl));
    }
  }
  files.set("sitemap.xml", sitemapXml(sitemapUrls));

  files.set("robots.txt", robotsTxt(site));
  // RSS 피드 — 사이트맵과 같은 글 목록(pageRecords)에서 최신 50건. 게시 해제 글은 함께 빠집니다.
  files.set(
    "feed.xml",
    rssXml({
      siteUrl: site,
      title: home.title,
      description: home.description,
      items: pageRecords.map((p) => ({
        title: p.pageTitle || p.title,
        url: p.url,
        summary: p.summary,
        description: p.description,
        date: p.date,
        modified: p.modified,
        type: p.type,
      })),
    }),
  );
  // llms.txt — AI 도우미용 사이트 안내문(섹션 + 전체 글 목록 + 요금·환불 핵심 기준).
  // 사이트맵과 같은 목록에서 만들어 항상 일치하고, 목록은 이제 자르지 않습니다(2026-12-11).
  files.set(
    "llms.txt",
    llmsTxt({
      siteUrl: site,
      title: home.title,
      description: home.description,
      // 요금·크레딧·환불 핵심 기준 — AI 가 글 목록으로 내려가지 않아도 바로 읽는 부분.
      // 문장은 저장소 문서에서 확인한 내용만 씁니다(2026-12-10 확인):
      //   구독/크레딧 병행 — PR #262 · qna/subscription-auto-renewal · qna/credit-packs-and-price
      //   환불 7일·미사용분 — qna/how-to-request-refund · qna/credit-expiry-and-refund-policy · qna/non-refundable-cases
      //   크레딧 유효기간 — qna/credit-expiry-and-refund-policy · qna/subscription-credit-rollover
      // 금액·단가는 바뀌므로 숫자를 박지 않고 요금 페이지·단가표를 기준으로 안내합니다(추측 금지).
      facts: {
        heading: "요금 · 크레딧 · 환불 핵심 기준",
        lines: [
          "과금 구조: Xconda는 월·연간 구독 플랜과 1회 결제 크레딧 팩을 함께 제공합니다. 개인 구독은 해지 전까지 매월(연간 구독은 매년) 자동 결제되고, 크레딧 팩은 한 번 결제하면 정해진 크레딧을 받으며 자동으로 갱신되지 않습니다.",
          "환불 기준: 구독 첫 결제·갱신·업그레이드와 크레딧 팩 모두 결제 후 7일 이내에 그 결제로 받은 크레딧 중 쓰지 않은 만큼을 환불합니다. 하나도 쓰지 않았으면 전액이고, 7일이 지나면 환불되지 않으며, 무료 크레딧은 환불 대상이 아닙니다.",
          "크레딧 유효기간: 크레딧 팩은 결제일로부터 1년, 개인 구독 크레딧은 결제 주기가 끝나면 소멸해 다음 주기로 넘어가지 않습니다. 조직 구독 크레딧은 지급일로부터 최대 1년입니다.",
          "환불 요청: 고객센터(cubeberry@cuberry.kr)로 계정 이메일·주문 번호·결제일·사유를 보내면 영업일 2~3일 안에 검토하고, 승인 후 처음 결제한 수단으로 환불합니다(금액이 보이기까지 영업일 7~14일).",
          `금액·단가: 가격과 크레딧 단가는 바뀌므로 [Xconda 요금 페이지](${WWW_URL}/pricing)와 [Seedance 크레딧 단가표](${absoluteUrl(site, "notice/seedance-credit-pricing/")})가 기준입니다. 확인할 수 없는 값은 추측하지 마세요.`,
          `정책 원문: [환불 요청 Q&A](${absoluteUrl(site, "qna/how-to-request-refund/")}) · [환불정책](${WWW_URL}/legal/refund) · [이용약관](${WWW_URL}/legal/terms)`,
        ],
      },
      sections: [
        { heading: "Xconda허브 홈", url: site, description: home.description },
        ...sectionRecords.map((s) => ({ heading: s.heading, url: s.url, description: s.description })),
        { heading: "스튜디오 19개 툴 완전 사용자 가이드", url: absoluteUrl(site, "user-guide.html") },
        // 번역 사이트가 있으면 llms.txt 에도 알려 줍니다(AI 가 영어 페이지를 찾도록).
        ...Object.keys(localized.paths ?? {}).map((code) => ({
          heading: `${langByCode(code)?.name ?? code} hub`,
          url: localizedUrl(site, code, ""),
          description: translations?.[code]?.site?.description ?? "",
        })),
      ],
      pages: [
        ...pageRecords.map((p) => ({ type: p.type, title: p.pageTitle || p.title, url: p.url, summary: p.summary })),
        // 현재 가이드 — AI 도우미가 "그 도구 어떻게 쓰나요" 에 바로 답하도록 툴 사용법 섹션에 넣습니다.
        // 한국어 문서만(영어·일본어·중국어 문서는 각 언어 hub 항목에서 이어집니다).
        ...currentGuideLlmsPages(site, currentGuideManifest()),
      ],
      // 데이터 신뢰 규칙 — 기준일과 출처를 함께 적어, AI 가 인용할 때 "언제 기준"인지 알게 합니다.
      referenceDate: newest || "",
      sourceUrl: absoluteUrl(site, "sitemap.xml"),
    }),
  );

  return { files, pages: pageRecords, sections: sectionRecords, skipped, warnings, siteUrl: site, localizedBodies };
}

/** 페이지 커버가 있으면 그 이미지를, 없으면 본문 첫 이미지를 씁니다 (스냅샷 __cover 가 없을 때의 보조) */
function derivedCover(pages, rowId) {
  if (!pages?.[rowId]) return "";
  try {
    return coverFromPageMap(pages[rowId], rowId)?.url ?? "";
  } catch {
    return "";
  }
}

/* ------------------------------ 요약 리포트 ------------------------------ */

export function renderReportMarkdown(result) {
  const lines = [];
  lines.push("## 글별 주소 · SEO 생성 결과");
  lines.push("");
  lines.push(`- 사이트 주소: \`${result.siteUrl}\``);
  lines.push(`- 주소가 만들어진 글: **${result.pages.length}개** (사이트맵 포함)`);
  lines.push(`- 주소를 만들지 않은 글: **${result.skipped.length}개**`);
  lines.push("");
  if (result.pages.length) {
    lines.push("| 제목 | 섹션 | 주소 | 본문 블록 | 공유 이미지 |");
    lines.push("|---|---|---|---|---|");
    for (const p of result.pages) {
      lines.push(
        `| ${cell(p.title)} | ${SECTION_LABELS[p.type] ?? p.type} | \`/${ROUTE_PREFIX[p.type]}/${p.slug}/\` | ${p.bodyBlocks} | ${p.image ? "있음" : "없음"} |`
      );
    }
    lines.push("");
  }
  if (result.skipped.length) {
    lines.push("### ⚠️ 주소를 만들지 않은 글 (노션에서 확인)");
    lines.push("");
    lines.push("| 제목 | 섹션 | 이유 |");
    lines.push("|---|---|---|");
    for (const s of result.skipped) {
      lines.push(`| ${cell(s.title)} | ${SECTION_LABELS[s.type] ?? s.type ?? "-"} | ${cell(s.reasons.join(" / "))} |`);
    }
    lines.push("");
  }
  if (result.warnings.length) {
    lines.push("### 권장 사항");
    lines.push("");
    for (const w of result.warnings) lines.push(`- ${w}`);
    lines.push("");
  }
  return lines.join("\n");
}

const cell = (value) => String(value ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

/** 툴사용법 페이지(step-guide-pages.mjs)가 쓰는 틀 만드는 함수들 */
export const STEP_PAGE_TOOLS = { applyHead, applyHtmlLang, headBlock, injectRoot, movedHostScript, staticOnlyTemplate, absoluteAssetRefs };

/* ------------------------------ CLI ------------------------------ */

function parseArgs(argv) {
  const opts = {
    snapshot: path.join(REPO_ROOT, "notion-content.json"),
    root: REPO_ROOT,
    template: path.join(REPO_ROOT, "index.html"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--snapshot") opts.snapshot = path.resolve(argv[++i]);
    else if (arg === "--root") opts.root = path.resolve(argv[++i]);
    else if (arg === "--template") opts.template = path.resolve(argv[++i]);
  }
  return opts;
}

/**
 * 언어 폴더(`en/` `ja/` `zh/`)에 남아 있는, 이번 빌드에서 만들지 않은 `index.html` 목록.
 *
 * 한국어 폴더는 통째로 지우고 다시 만들지만(`GENERATED_DIRS`), 언어 폴더는
 * 번역 파일이 있는 글만 골라 만들기 때문에 예전 파일이 그대로 남습니다.
 * 노션에서 글이 내려가거나 번역 항목이 빠지면 **원문이 사라진 번역 페이지만**
 * 계속 살아남아, 존재하지 않는 한국어 주소를 hreflang·canonical 로 가리키게 됩니다
 * (Search Console "색인 생성" 오류의 원인). 그래서 빌드 결과에 없는 파일은 걷어냅니다.
 *
 * @param {string} root 사이트 루트
 * @param {Map<string,string>} files 이번 빌드가 만든 파일(사이트 기준 경로)
 * @returns {string[]} 이번 빌드에 없는 번역 페이지 경로(`en/post/old-slug/index.html`)
 */
export function staleLocalizedPages(root, files) {
  const stale = [];
  for (const prefix of LOCALE_PREFIXES) {
    const dir = path.join(root, prefix);
    if (!fs.existsSync(dir)) continue;
    const walk = (abs, relBase) => {
      let entries = [];
      try {
        entries = fs.readdirSync(abs, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        const rel = `${relBase}${e.name}`;
        // 자산 사본(mirrorLocalizedAssets)은 페이지가 아니므로 낡은 번역 페이지 검사에서 뺍니다.
        if (e.isDirectory() && e.name === "assets") continue;
        if (e.isDirectory()) walk(path.join(abs, e.name), `${rel}/`);
        else if (e.name === "index.html" && !files.has(rel)) stale.push(rel);
      }
    };
    walk(dir, prefix);
  }
  return stale.sort();
}

/** 낡은 번역 페이지가 보낼 곳 — 같은 언어의 섹션 목록 → 같은 언어 홈 → 한국어 홈 */
function staleRedirectTarget(files, siteUrl, code, section) {
  if (files.has(`${code}/${section}/index.html`)) return localizedUrl(siteUrl, code, `${section}/`);
  if (files.has(`${code}/index.html`)) return localizedUrl(siteUrl, code, "");
  return localizedUrl(siteUrl, "ko", "");
}

/**
 * 사이트 파일을 씁니다. 지우고 다시 만드는 범위를 정확히 지키는 것이 핵심입니다.
 * - `post/ notice/ qna/ guide/` (한국어) 는 통째로 지우고 새로 씁니다.
 * - 언어 폴더는 이번 빌드에 없는 페이지만 골라 **리디렉션 안내 페이지**로 바꿉니다.
 *   (파일을 지우면 이미 색인된 주소가 곧바로 404 가 되므로, 기존 `REDIRECTS` 와 같은 방식)
 * @returns {string[]} 리디렉션으로 바꾼 낡은 번역 페이지
 */
/**
 * 프록시 아래 언어 폴더(`en/`)로 **자산 사본**을 옮깁니다 — 2026-11-17.
 * -----------------------------------------------------------------------------
 * 제품 사이트 프록시는 `/hub/*` → `hub.xconda.ai/en/*` 로 보냅니다. 그런데 정적 영어
 * 페이지는 CSS 를 인라인으로 품고 있어도 **이미지**는 `assets/img/...` 를 상대 주소로
 * 부릅니다. `en/` 폴더에는 원래 `assets/` 가 없어서 `/hub/assets/img/...` 요청이 404 가
 * 되고, 그 404 가 제품 사이트의 catch-all(앱 셸, 200 HTML)로 떨어져 **이미지 자리에
 * HTML 이 들어갑니다** — 로고가 깨져 보이던 원인입니다.
 *
 * 그래서 스위치가 켜진 언어에 한해, 화면에 바로 쓰이는 가벼운 자산만 복사합니다.
 *   · `assets/img/logo/`  워드마크·파비콘 (약 44KB)
 *   · `assets/img/tools/` 홈 첫 화면 도구 이미지 (약 684KB)
 * 무거운 `assets/img/og/`(20MB)·`assets/img/covers/`(15MB)는 복사하지 않습니다 —
 * 그건 OG 카드·본문 커버라 프록시가 `/hub/assets/*` 를 원본으로 넘겨 주는 편이 맞습니다.
 * (제품팀에 요청할 항목: `reports/en-hub-proxy-assets-request-20261117.md`)
 *
 * + **스냅샷 파일 자체**도 함께 복사합니다 (2026-11-17 추가).
 *   앱은 스냅샷을 `hubBaseFromPathname(location.pathname) + notion-content.json` 으로
 *   찾습니다(`src/notionSnapshot.ts`). 그래서 `/hub/` 아래에서는
 *   `/hub/notion-content.json` → 프록시가 `hub.xconda.ai/en/notion-content.json` 을 봅니다.
 *   그 파일이 없으면 404 가 제품 사이트 catch-all 로 떨어져 **200 + 앱 셸 HTML** 이 오고,
 *   `.json()` 파싱이 실패해 스냅샷이 null 이 됩니다. 그러면 앱은 무료 공개 프록시
 *   (notion-api.splitbee.io)로 폴백하는데, `/table` 8초 + `/page` 8초 타임아웃을 기다린
 *   뒤에야 "Notion 연결 오류 · 캐시 표시" 로 화면이 채워집니다 — 영어 허브가 유독 느리던 원인.
 *
 * @returns {string[]} 복사한 사본의 저장소 기준 상대 경로
 */
export function mirrorLocalizedAssets(result, root) {
  const enabled = new Set();
  for (const code of SITE_LANGS.map((l) => l.code)) {
    // 지금 이 빌드에 적용 중인 스위치 값(테스트가 바꿔 끼운 값 포함)을 그대로 따릅니다.
    if (!localeBaseUrl(code)) continue;
    const lang = langByCode(code);
    if (lang?.prefix) enabled.add(lang.prefix);
  }
  const copied = [];
  for (const prefix of enabled) {
    for (const group of LOCALIZED_ASSET_GROUPS) {
      const from = path.join(root, group);
      const to = path.join(root, prefix, group);
      if (!fs.existsSync(from)) continue;
      fs.rmSync(to, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.cpSync(from, to, { recursive: true });
      copied.push(`${prefix}${group}`);
    }
    // 스냅샷 사본 — 프록시가 `/hub/notion-content.json` 을 이 폴더에서 찾습니다.
    const snapshotFrom = path.join(root, LOCALIZED_SNAPSHOT_FILE);
    const snapshotTo = path.join(root, prefix, LOCALIZED_SNAPSHOT_FILE);
    if (fs.existsSync(snapshotFrom)) {
      fs.mkdirSync(path.dirname(snapshotTo), { recursive: true });
      fs.copyFileSync(snapshotFrom, snapshotTo);
      copied.push(`${prefix}${LOCALIZED_SNAPSHOT_FILE}`);
    } else {
      // 원본이 없으면 낡은 사본을 지웁니다 (지운 스냅샷이 계속 배포되지 않도록).
      fs.rmSync(snapshotTo, { force: true });
    }
  }
  return copied.sort();
}

/** 언어 폴더로 함께 복사하는 스냅샷 파일 이름 (앱이 같은 폴더에서 찾는 이름과 같아야 합니다). */
export const LOCALIZED_SNAPSHOT_FILE = "notion-content.json";

/** 언어 폴더로 사본을 두는 가벼운 자산 묶음 (위 mirrorLocalizedAssets 설명 참고). */
export const LOCALIZED_ASSET_GROUPS = ["assets/img/logo", "assets/img/tools"];

export function writeSite(result, root) {
  for (const dir of GENERATED_DIRS) fs.rmSync(path.join(root, dir), { recursive: true, force: true });
  // 언어 폴더의 사이트맵은 공개 주소 스위치가 켜진 언어에만 있습니다 — 스위치를 끄면 지웁니다.
  for (const prefix of LOCALE_PREFIXES) {
    if (!result.files?.has(`${prefix}sitemap.xml`)) fs.rmSync(path.join(root, prefix, "sitemap.xml"), { force: true });
  }
  // 공개 주소 스위치가 켜진 언어 폴더에는 자산 사본도 둡니다(아래 localizedAssetCopies 설명).
  mirrorLocalizedAssets(result, root);

  const stale = staleLocalizedPages(root, result.files ?? new Map());
  for (const rel of stale) {
    const [, code = "", section = ""] = rel.match(/^([^/]+)\/([^/]+)\//) ?? [];
    const lang = langByCode(code);
    const target = lang
      ? staleRedirectTarget(result.files ?? new Map(), result.siteUrl, code, section)
      : localizedUrl(result.siteUrl, "ko", "");
    fs.writeFileSync(path.join(root, rel), redirectHtml(target, lang?.htmlLang ?? "ko"), "utf8");
  }

  for (const [rel, content] of result.files) {
    const target = path.join(root, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf8");
  }
  return stale;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const snapshot = JSON.parse(fs.readFileSync(opts.snapshot, "utf8"));
  const template = fs.readFileSync(opts.template, "utf8");
  const siteUrl = (process.env.SITE_URL || "").trim() || DEFAULT_SITE_URL;

  const result = renderSeoSite({ rows: snapshot.rows ?? [], pages: snapshot.pages ?? {}, template, siteUrl });
  // 툴사용법 글(src/content/stepGuides.*.json)의 자기 주소 — 노션 글 페이지와 같은 틀을 씁니다.
  const stepPages = addStepGuidePages(result, { template: externalizeAssets(template, siteUrl).template, tools: STEP_PAGE_TOOLS });
  const stale = writeSite(result, opts.root);

  console.log(`✔ 툴사용법 글 주소 ${stepPages}개 (네 언어)`);
  console.log(`✔ 글별 주소 ${result.pages.length}개 · 제외 ${result.skipped.length}개 · 사이트맵·robots.txt 갱신 (${result.siteUrl})`);
  if (stale.length) {
    console.log(`  낡은 번역 페이지 ${stale.length}개 → 목록으로 리디렉션 (원문 없음)`);
    for (const rel of stale) console.log(`    · /${rel.replace(/index\.html$/, "")}`);
  }
  const bodies = Object.entries(result.localizedBodies ?? {});
  if (bodies.length) {
    console.log(`  번역 본문(blocks) 있음 — ${bodies.map(([code, n]) => `${code} ${n}편`).join(" · ")}`);
  }
  for (const s of result.skipped) console.warn(`⚠️ [SEO] 주소 없음 — "${s.title}" (${s.type || "-"}): ${s.reasons.join(" / ")}`);
  for (const w of result.warnings) console.warn(`⚠️ [SEO] ${w}`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${renderReportMarkdown(result)}\n`);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
