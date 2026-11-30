/* =============================================================================
 * 현재 가이드(assets/guides/current/) — 색인 정책 · 주소 · 메타 — 2026-11-30
 * -----------------------------------------------------------------------------
 * 배경: 2026-11-18 PR #150 이 현재판 가이드 96개를 `noindex, follow` 로 감췄습니다
 * ("기존 색인 가이드가 이미 있으니 검수 전까지는 방문용"). 그 뒤 2026-11-30 현재판이
 * 갱신됐지만 문서는 그대로 색인 밖에 있었고, 11-30 검색 색인 점검 보고서가 이 누락을
 * "의도 아님" 으로 지적했습니다.
 *
 * 결정(2026-11-30): 현재판을 **색인 대상**으로 되돌립니다.
 *   · robots: 태그 없음(= index, follow) — noindex 를 넣지 않습니다
 *   · canonical: 페이지마다 자기 자신 — 언어별 주소가 다르므로 자기 참조입니다
 *   · hreflang: ko · en · ja · zh-Hans · x-default(ko)
 *   · description: 문서 첫 문단(표지 부제/헤더 요약)에서 만들고 없으면 페이지 제목
 *   · 사이트맵: 24주제 × 4언어 + 언어별 색인 4 + 루트 색인 = 101개
 *
 * ⚠️ 주소는 **허브 자산 경로** 하나입니다 — 언어 접두사를 붙이지 않습니다.
 *    `https://hub.xconda.ai/assets/guides/current/<lang>/<slug>.html`
 *
 *    이유(2026-11-30 실측):
 *      · `localizedUrl()` 은 영어를 `https://www.xconda.ai/hub/...` 로 바꾸는데, 그 프록시는
 *        아직 `/hub/assets/*` 를 서빙하지 않습니다(앱 셸 HTML 200).
 *      · `/en/assets/...` 도 없습니다 — 저장소의 영어 폴더에는 `assets/img/{logo,tools}` 만
 *        복사되고 가이드는 `assets/guides/current/en/` 에만 있습니다.
 *      · 앱도 같은 주소를 씁니다(`siteAssetUrl()` → `hub.xconda.ai/assets/...`).
 *    언어 구분은 **경로 안의 `<lang>` 폴더 + hreflang** 이 합니다. 프록시가 열리면
 *    `currentGuideUrl()` 하나만 고치면 됩니다.
 *
 * 이 파일은 사이트(src/)와 빌드 스크립트(scripts/)가 함께 씁니다:
 *   · `scripts/import-current-guides.mjs` — 새 현재판을 가져올 때 head 를 조립
 *   · `scripts/refresh-current-guides.mjs` — 이미 커밋된 96개 자산을 다시 쓰지 않고 head 만 갱신
 *   · `scripts/build-seo.mjs` — 사이트맵(101개) · llms.txt
 *   · `scripts/html-guides.test.mjs` — 회귀 방지
 * ========================================================================== */

import {
  DEFAULT_SITE_URL,
  SEO_DESCRIPTION_MAX,
  absoluteUrl,
  articleJsonLd,
  escapeHtml,
  howToJsonLd,
  langByCode,
  siteNameFor,
} from "./seo.js";

/** 허브 안에서 현재 가이드가 놓인 폴더 (저장소 상대 경로와 같습니다). */
export const CURRENT_GUIDES_DIR = "assets/guides/current";

/** 가이드 언어 폴더 → 사이트 언어 코드 (zh 폴더의 html lang 은 zh-Hans). */
export const CURRENT_GUIDE_LANGS = [
  { folder: "ko", code: "ko" },
  { folder: "en", code: "en" },
  { folder: "ja", code: "ja" },
  { folder: "zh", code: "zh" },
];

/**
 * 현재 가이드 한 페이지의 **정식 주소**. `slug` 가 없으면 언어 색인 주소입니다.
 * @param {string} siteUrl 허브 주소(끝 / 허용)
 * @param {string} folder 가이드 언어 폴더(ko · en · ja · zh)
 * @param {string} [slug] 문서 슬러그 — 없으면 `index.html`
 */
export function currentGuideUrl(siteUrl, folder, slug = "") {
  const base = String(siteUrl || DEFAULT_SITE_URL);
  const root = base.endsWith("/") ? base : `${base}/`;
  // folder "" = 가이드 라이브러리 루트(언어 선택 페이지) — `/assets/guides/current/index.html`
  if (!folder) return `${root}${CURRENT_GUIDES_DIR}/index.html`;
  return `${root}${CURRENT_GUIDES_DIR}/${folder}/${slug ? `${slug}.html` : "index.html"}`;
}

/**
 * 현재 가이드 한 페이지의 hreflang 묶음(자기 자신 포함, x-default 포함). 없는 언어는 빼고,
 * `x-default` 는 대표 언어(ko)를 가리킵니다.
 * @param {string} siteUrl
 * @param {string} [slug] 문서 슬러그 — 없으면 언어 색인끼리 묶습니다
 * @param {string[]} [folders] 이 문서가 실제로 있는 언어 폴더 (기본: 4개 언어 전부)
 */
export function currentGuideAlternates(siteUrl, slug = "", folders = CURRENT_GUIDE_LANGS.map((l) => l.folder)) {
  const present = new Set(folders);
  // 루트(언어 선택) 페이지는 언어별 **색인**끼리 묶습니다 — 같은 문서의 번역본이 아닙니다.
  // (언어별 색인 4개가 모두 있을 때만 — 문서 페이지는 자기 문서끼리 묶습니다.)
  if (!slug && present.size === CURRENT_GUIDE_LANGS.length) {
    const out = [...CURRENT_GUIDE_LANGS].map((l) => ({
      hreflang: langByCode(l.code)?.hreflang ?? l.code,
      href: currentGuideUrl(siteUrl, l.folder),
    }));
    out.push({ hreflang: "x-default", href: currentGuideUrl(siteUrl, "ko") });
    return out;
  }
  const out = [...CURRENT_GUIDE_LANGS].filter((l) => present.has(l.folder)).map((l) => ({
    hreflang: langByCode(l.code)?.hreflang ?? l.code,
    href: currentGuideUrl(siteUrl, l.folder, slug),
  }));
  if (present.has("ko")) out.push({ hreflang: "x-default", href: currentGuideUrl(siteUrl, "ko", slug) });
  return out;
}

/**
 * 사이트맵에 넣을 현재 가이드 주소 목록. `manifest` 는
 * `assets/guides/current/manifest.json`(가이드 임포터가 만드는 산출물)입니다.
 * lastmod 는 manifest 의 `updated`(현재판 기준일)를 씁니다 — 파일 수정 시각이 아니라
 * **내용 기준일**이라 체크아웃마다 값이 흔들리지 않습니다.
 * @param {string} siteUrl
 * @param {{ updated?: string, docs?: { lang: string, slug: string }[] } | null} manifest
 * @returns {{ loc: string, lastmod?: string }[]}
 */
export function currentGuideSitemapEntries(siteUrl, manifest) {
  if (!manifest || !Array.isArray(manifest.docs)) return [];
  const dateOf = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? String(value) : "");
  const lastmod = dateOf(manifest.updated);
  const seen = new Set();
  const out = [];
  const add = (loc, stamp = lastmod) => {
    if (seen.has(loc)) return;
    seen.add(loc);
    const value = dateOf(stamp) || lastmod;
    out.push(value ? { loc, lastmod: value } : { loc });
  };
  for (const doc of manifest.docs) {
    if (!doc?.slug || !CURRENT_GUIDE_LANGS.some((l) => l.folder === doc.lang)) continue;
    // 문서는 **그 문서의 수정일**(`data-current-guide-updated`)을 씁니다.
    // 현재판 기준일을 모든 문서에 찍으면 실제로 바뀌지 않은 문서까지 "오늘 고쳤다" 가 되어
    // 크롤러의 재방문 신호가 무의미해집니다(2026-11-30 — 비디오만 갱신된 경우 등).
    add(currentGuideUrl(siteUrl, doc.lang, doc.slug), doc.updated || lastmod);
  }
  // 언어별 색인 4개 + 루트 색인(/assets/guides/current/index.html) 1개 — 문서 목록의 입구입니다.
  for (const lang of CURRENT_GUIDE_LANGS) add(currentGuideUrl(siteUrl, lang.folder));
  add(`${String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "")}/${CURRENT_GUIDES_DIR}/index.html`);
  return out;
}

/**
 * 설명 문장 다듬기 — 공백 정리 · 160자 제한 · 끝의 문장부호 정리.
 * 가이드 문서는 문단이 짧고 문장부호가 다양해서(· — 등) 사이트 공통 `summarize()` 대신
 * 가이드 전용 규칙을 씁니다. 빈 값이면 빈 문자열 — 호출 쪽이 제목으로 대신합니다.
 */
export function guideDescription(raw, max = SEO_DESCRIPTION_MAX) {
  const s = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const space = cut.lastIndexOf(" ");
  const head = space > max * 0.55 ? cut.slice(0, space) : cut;
  return `${head.replace(/[\s,.;:·\-—]+$/, "")}…`;
}

/**
 * 가이드 공유 카드 — 언어별 기본 카드(`assets/img/og/lang/<lang>-guide.png`).
 * 언어 폴더 이름과 파일 이름이 같습니다(ko/en/ja/zh). 실물이 없으면 기본 카드로 폴백합니다.
 * @param {string} siteUrl
 * @param {string} folder
 * @param {string} [override] 문서별 카드가 있으면 그 경로(절대 주소 허용)
 */
export function currentGuideImage(siteUrl, folder, override = "") {
  if (override) return /^https?:\/\//i.test(override) ? override : absoluteUrl(siteUrl, override);
  return absoluteUrl(siteUrl, `assets/img/og/lang/${folder}-guide.png`);
}

/**
 * 현재 가이드 한 페이지의 `<head>` 조각 — description · canonical · hreflang · 공유 카드.
 *
 * 임포터(`import-current-guides.mjs`)와 기존 자산 갱신 스크립트
 * (`refresh-current-guides.mjs`)가 **같은 함수**를 씁니다(두 경로가 어긋나지 않게).
 *
 * ⚠️ 공유 카드는 절대 주소입니다. 가이드는 원래 `og:image` 가 없어서 CSP
 *    (`img-src 'self' data:`)와 충돌하지 않습니다 — 브라우저가 og:image 를 로드하지 않습니다.
 *
 * @param {{ siteUrl: string, folder: string, slug?: string, title: string,
 *           description?: string, updated?: string, folders?: string[], image?: string }} input
 * @returns {string} 줄바꿈 없는 `<head>` 조각 (insertBefore 지점 앞에 그대로 넣습니다)
 */
export function currentGuideHeadTags({ siteUrl, folder, slug = "", title, description = "", updated = "", folders, image = "" }) {
  const canonical = currentGuideUrl(siteUrl, folder, slug);
  const alternates = currentGuideAlternates(siteUrl, slug, folders);
  const code = CURRENT_GUIDE_LANGS.find((l) => l.folder === folder)?.code ?? "ko";
  const siteLanguage = langByCode(code);
  const desc = guideDescription(description) || guideDescription(title);
  const siteName = siteNameFor(code);
  const imageUrl = currentGuideImage(siteUrl, folder, image);
  const tags = [
    `<meta name="description" content="${escapeHtml(desc)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    ...alternates.map((a) => `<link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}">`),
    `<meta property="og:type" content="article">`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(desc)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    `<meta property="og:locale" content="${escapeHtml(siteLanguage?.ogLocale ?? "ko_KR")}">`,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(desc)}">`,
    `<meta name="twitter:image" content="${escapeHtml(imageUrl)}">`,
    ...(updated ? [`<meta property="article:modified_time" content="${escapeHtml(updated)}">`] : []),
  ];
  return tags.join("");
}

/**
 * 현재 가이드 한 페이지의 JSON-LD — Article + (단계가 2개 이상이면) HowTo.
 * 사이트의 다른 글과 같은 방식으로 `<script type="application/ld+json">` 에 넣습니다.
 * @param {{ siteUrl?: string, folder?: string, url: string, name: string, description?: string,
 *           image?: string, updated?: string, steps?: { name: string, text?: string }[] }} input
 */
export function currentGuideJsonLd({ siteUrl = DEFAULT_SITE_URL, folder = "ko", url, name, description = "", image = "", updated = "", steps = [] }) {
  const code = CURRENT_GUIDE_LANGS.find((l) => l.folder === folder)?.code ?? "ko";
  const htmlLang = langByCode(code)?.htmlLang ?? "ko";
  const article = {
    ...articleJsonLd({ type: "guide", url, headline: name, description, image, dateModified: updated, siteUrl }),
    inLanguage: htmlLang,
  };
  // 게시일은 문서마다 확인할 수 없어 넣지 않습니다(수정일만 Article 에 둡니다) — 없는 값을 지어내지 않음.
  const howTo = steps?.length >= 2 ? howToJsonLd({ url, name, description, image, steps }) : null;
  if (howTo) {
    howTo.inLanguage = htmlLang;
    return { "@context": "https://schema.org", "@graph": [article, howTo] };
  }
  return { "@context": "https://schema.org", "@graph": [article] };
}
