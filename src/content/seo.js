/* =============================================================================
 * 글별 주소 · 메타 태그 · 사이트맵 규칙 — **사이트(src/)와 빌드 스크립트(scripts/)가 함께** 사용
 * -----------------------------------------------------------------------------
 * ▸ 글 주소(정식 URL)
 *     news · blog  → /post/{slug}/
 *     notice       → /notice/{slug}/
 *     faq (Q&A)    → /qna/{slug}/
 *     guide        → /guide/{slug}/
 *   {slug} 는 노션 `Slug` 속성(영문 소문자 · 숫자 · 하이픈). 비어 있거나 형식이 틀리면 주소를 만들지 않습니다.
 *
 * ▸ 주소를 만들 수 있는 글(= 정적 페이지 · 사이트맵 · 앱 딥링크 대상)의 조건
 *     1) Slug 가 있고 형식이 맞음
 *     2) `SEO 준비됨` 속성이 있는 글이면 켜져 있어야 함 — 속성 자체가 행에 없으면(뉴스 DB 에
 *        그 칸이 없거나, 있어도 공개 수집(recordMap)으로 수식 값이 오지 않으면) Slug 만 봅니다.
 *        2026-10-22 GEO 진단 A0: 실제로 이 칸이 스냅샷 전 행에 없어 블로그·공지·뉴스·가이드
 *        전부가 주소 없이 막혀 있던 것을 확인하고 규칙을 바꿈. 검수 게이트를 다시 쓰려면
 *        노션에 `SEO 준비됨` 체크박스(수식보다 수집이 확실)를 만들고 준비된 글만 체크하세요.
 *     3) 게시 여부(Published · 허브 게시)는 스냅샷 생성 단계에서 이미 걸러져 있음
 *   조건을 못 채운 글은 사이트 목록에는 그대로 나오지만, 주소 페이지 · 사이트맵에서는 빠지고
 *   빌드 로그와 Actions 요약에 이유가 남습니다.
 *
 * ▸ 메타 값 우선순위 (값이 없으면 다음 칸)
 *     title        : SEO 제목 → Title → 사이트 기본 제목
 *     description  : SEO 설명 → Summary(120자 안팎으로 자름) → 사이트 기본 설명
 *     og:image     : OG 이미지 → Cover(썸네일 규칙) → 사이트 기본 이미지
 *     글 주소      : Slug → (없으면 주소 없음)
 *
 * ⚠️ 이 파일을 고치면 빌드 스크립트와 앱이 동시에 바뀝니다. 수정 후 `npm run test:unit` 을 실행하세요.
 * ========================================================================== */

import { OFFICIAL_SOCIAL_URLS } from "./socialAccounts.js";
import { normalizeBrandText } from "./brand.js";

/** 사이트 이름 (페이지 제목 접미사 · og:site_name) */
export const SITE_NAME = "Xconda허브";

/**
 * 언어 코드 → 사이트 이름(og:site_name · WebSite 명찰).
 * 영어 페이지는 "Xconda Hub"를 씁니다(2026-11-19 점검 A3).
 */
export function siteNameFor(lang) {
  return String(lang ?? "").slice(0, 2) === "en" ? "Xconda Hub" : SITE_NAME;
}

/**
 * 허브의 정식 주소(끝에 / 포함). 허브 전용 도메인입니다 (DNS 설정 요청 중).
 * 빌드 환경 변수 `SITE_URL`(GitHub Actions Variables) 로 덮어쓸 수 있습니다.
 */
export const DEFAULT_SITE_URL = "https://hub.xconda.ai/";

/** 저장소 루트 기준 기본 공유 이미지 (1200×630). 글별 이미지가 없을 때 씁니다. */
export const DEFAULT_OG_IMAGE_PATH = "assets/img/og/xconda-hub-1200x630.png";

/**
 * 글별 공유 이미지를 **우리 도메인에 복사해 두는 폴더**와 그 목록(manifest) 파일.
 *
 * 배경: 노션 커버는 `www.notion.so/image/...` 프록시 주소입니다. 서명 파라미터가 만료되거나
 * 노션이 정책을 바꾸면 **모든 글의 og:image · JSON-LD image 가 한꺼번에 깨집니다**
 * (링크 미리보기·AI 인용 카드가 빈칸이 됨). 그래서 빌드가 아니라 별도 스크립트
 * (`scripts/localize-og-images.mjs`)가 이미지를 내려받아 이 폴더에 두고,
 * manifest 에 있는 글은 **로컬 파일 주소를 우선** 씁니다.
 */
/* ---------------------------------------------------------------------------
 * 관련 글 연결 (2026-10-25 A5)
 *   크롤러가 "글 → 글"로 이동할 길이 없으면 각 글은 막다른 문서가 됩니다.
 *   제목·요약의 글자 2-gram 이 겹치는 정도로 관련도를 재고, 같은 섹션이면 가산합니다.
 *   입력이 같으면 결과도 항상 같도록(멱등) 정렬 기준을 고정합니다.
 * ------------------------------------------------------------------------ */

/** 비교용 토큰 — 공백·문장부호를 지우고 소문자로 만든 뒤 2글자씩 쪼갭니다(한국어 조사 변화에 강함). */
export function linkTokens(text) {
  const s = String(text ?? "")
    .toLowerCase()
    .replace(/[^0-9a-z가-힣]+/g, "");
  const out = new Set();
  if (s.length < 2) {
    if (s) out.add(s);
    return out;
  }
  for (let i = 0; i < s.length - 1; i += 1) out.add(s.slice(i, i + 2));
  return out;
}

/** `Tags` 값(문자열·배열·"['#A #B']" 형태)에서 해시태그만 뽑아 소문자 집합으로 만듭니다. */
export function tagSetOf(value) {
  const raw = Array.isArray(value) ? value.flat().join(" ") : String(value ?? "");
  const out = new Set();
  for (const m of raw.matchAll(/#([0-9a-z가-힣]+)/gi)) out.add(m[1].toLowerCase());
  return out;
}

/**
 * 관련 글 고르기 — 노션의 `Category` · `Tool` · `Tags` 를 1순위 신호로 쓰고,
 * 제목·요약의 2-gram 겹침을 보조로 씁니다.
 *   같은 카테고리 +6 · 같은 툴 +4 · 같은 해시태그 +4 · 제목 2-gram +1(개당, 최대 4)
 * 점수가 같으면 최신 글 → slug 순으로 고정해, 같은 입력이면 항상 같은 결과가 나옵니다.
 *
 * @param {{ type: string, slug: string, title: string, summary?: string, date?: string,
 *           category?: string, tool?: string, tags?: unknown }} current
 * @param {Array<object>} pool 같은 모양의 후보 전체
 * @param {{ limit?: number, minScore?: number, skipType?: string }} [opts]
 *   `skipType` 은 그 섹션 글을 후보에서 뺍니다 — Q&A 에서는 같은 Q&A 보다
 *   가이드·블로그로 보내는 편이 읽는 사람과 크롤러 모두에게 낫습니다.
 */
export function relatedArticles(current, pool, { limit = 4, minScore = 4, skipType = "" } = {}) {
  if (!current || !Array.isArray(pool)) return [];
  const baseTokens = linkTokens(current.title);
  const baseTags = tagSetOf(current.tags);
  const baseCategory = String(current.category ?? "").trim().toLowerCase();
  const baseTool = String(current.tool ?? "").trim().toLowerCase();
  const scored = [];
  for (const item of pool) {
    if (!item) continue;
    if (item.type === current.type && item.slug === current.slug) continue; // 자기 자신 제외
    if (skipType && item.type === skipType) continue;

    let score = 0;
    const category = String(item.category ?? "").trim().toLowerCase();
    if (baseCategory && category && category === baseCategory) score += 6;
    const tool = String(item.tool ?? "").trim().toLowerCase();
    if (baseTool && tool && tool === baseTool) score += 4;
    const tags = tagSetOf(item.tags);
    for (const t of tags) if (baseTags.has(t)) score += 4;
    if (score === 0) {
      let grams = 0;
      for (const t of linkTokens(item.title)) if (baseTokens.has(t)) grams += 1;
      score += Math.min(grams, 4);
    }
    if (score < minScore) continue;
    if (item.type === current.type) score += 1; // 그래도 같은 섹션이 조금 유리
    scored.push({ item, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      String(b.item.date ?? "").localeCompare(String(a.item.date ?? "")) ||
      String(a.item.slug ?? "").localeCompare(String(b.item.slug ?? "")),
  );
  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * 노션 글이 아니지만 검색에 노출할 정적 페이지(저장소 루트의 html 파일).
 *  - `user-guide.html`: Xconda 스튜디오 19개 툴 완전 가이드 — 공개용이라 색인 대상입니다.
 *  - `admin-guide.html`: 노션 운영 매뉴얼 — 내부용이라 색인하지 않습니다(noindex). 그래서 여기 없습니다.
 * 사이트맵 lastmod 는 넣지 않습니다: 파일 수정 시각은 체크아웃마다 달라져 빌드가 흔들립니다.
 */
export const EXTRA_INDEX_PAGES = ["user-guide.html"];

export const OG_LOCAL_DIR = "assets/img/og/posts";
export const OG_MANIFEST_PATH = `${OG_LOCAL_DIR}/manifest.json`;

/** manifest 키 — 주소 규칙(`post/…`)과 1:1로 맞춥니다. */
export function ogManifestKey(type, slug) {
  const prefix = routePrefixFor(type);
  return prefix && slug ? `${prefix}/${slug}` : "";
}

/**
 * manifest 에 있으면 로컬(우리 도메인) 이미지 주소를, 없으면 빈 문자열을 돌려줍니다.
 * @param {Record<string, string>} manifest `{ "post/slug": "file.png" }`
 * @param {string} key `ogManifestKey()` 결과
 * @param {string} siteUrl 사이트 주소 (끝 / 허용)
 */
export function localOgImageUrl(manifest, key, siteUrl = DEFAULT_SITE_URL) {
  const file = isRecord(manifest) ? manifest[key] : "";
  if (typeof file !== "string" || !file.trim()) return "";
  return absoluteUrl(siteUrl, `${OG_LOCAL_DIR}/${file.trim()}`);
}

/**
 * **언어별 공유 카드** 폴더와 그 목록(manifest).
 *
 * 배경: 커버 이미지가 없는 글 · 언어 홈 · 목록 페이지는 모두 같은 기본 카드
 * (`xconda-hub-1200x630.png`)를 씁니다. 그래서 일본어 링크를 공유해도 미리보기에
 * 언어도 제목도 없었습니다. `scripts/og/build-og-cards.mjs` 가 **그 언어의 제목으로**
 * 1200×630 카드를 그려 이 폴더에 두고 manifest 를 갱신하면, 빌드가 기본 카드보다
 * 먼저 이 카드를 씁니다.
 */
export const OG_LANG_DIR = "assets/img/og/lang";
export const OG_LANG_MANIFEST_PATH = `${OG_LANG_DIR}/manifest.json`;

/**
 * 언어별 카드 manifest 키 — `{언어}/{경로}`. 홈은 경로 없이 언어 코드만 씁니다.
 * 목록은 `en/qna`, 글은 `ja/post/some-slug` 처럼 **앞뒤 슬래시를 뺀** 모양입니다.
 * @param {string} code 언어 코드(ko·en·ja·zh)
 * @param {string} [path] 사이트 안 경로
 */
export function ogLangManifestKey(code, path = "") {
  const lang = String(code ?? "").trim();
  if (!lang) return "";
  const clean = String(path ?? "").replace(/^\/+|\/+$/g, "");
  return clean ? `${lang}/${clean}` : lang;
}

/**
 * 언어별 카드가 있으면 그 주소를, 없으면 빈 문자열을 돌려줍니다
 * (빈 문자열이면 호출한 쪽이 커버 이미지 → 기본 카드 순서로 넘어갑니다).
 * @param {Record<string, string>} manifest `{ "ja/qna": "ja-qna.png" }`
 * @param {string} code 언어 코드
 * @param {string} [path] 사이트 안 경로
 * @param {string} siteUrl 사이트 주소 (끝 / 허용)
 */
export function localizedOgImageUrl(manifest, code, path = "", siteUrl = DEFAULT_SITE_URL) {
  const key = ogLangManifestKey(code, path);
  const file = key && isRecord(manifest) ? manifest[key] : "";
  if (typeof file !== "string" || !file.trim()) return "";
  return absoluteUrl(siteUrl, `${OG_LANG_DIR}/${file.trim()}`);
}

/**
 * 언어별 사이트 제목 · 설명. 한국어 값은 이 한 곳에서만 관리합니다
 * (index.html 의 빌드 결과 · 앱 런타임 `META` 가 모두 여기서 가져옵니다).
 */
export const SITE_META = {
  ko: {
    title: "Xconda허브 — 공지사항 · 뉴스 · 툴 사용법 · 블로그 · Q&A",
    description: "Xconda허브에서 공지사항, 타 SNS 뉴스, 툴 사용법, 블로그, Q&A를 한곳에 확인하세요.",
  },
  // 번역 언어는 정적 언어 홈(`content/i18n/<언어>.json` › site)과 **같은 문구**여야 합니다.
  // 다르면 앱이 뜨는 순간 검색용 제목·설명이 바뀝니다(scripts/hub-meta.test.mjs 가 막음).
  en: {
    title: "Xconda Hub — Q&A, Guides and Notices",
    description: "Xconda is an AI video and image production platform developed by Cubeberry. English answers about pricing and refunds, privacy and payments, and FLEXBOARD, Turn and Blocking Board.",
  },
  ja: {
    title: "Xconda ハブ — Q&A・ガイド・お知らせ",
    description: "Xconda についての日本語での回答。料金と返金、プライバシーと決済、FLEXBOARD・Turn・Blocking Board の使い方まで。Cubeberry 提供。",
  },
  "zh-CN": {
    title: "Xconda Hub — 问答、指南与公告",
    description: "关于 Xconda 的中文解答：价格与退款、隐私与支付，以及 FLEXBOARD、Turn、Blocking Board 工具的使用方法。由 Cubeberry 发布。",
  },
};

/* ---------------------------------------------------------------------------
 * 언어별 주소 (2026-10-25 B)
 *   전에는 한 주소에서 번역 위젯으로 언어만 바꿔서, 영어 화면을 공유해도 주소가
 *   한국어 그대로였습니다("URL 이 안 찢어짐"). 이제 언어마다 주소를 나눕니다.
 *     ko(기준)  https://hub.xconda.ai/qna/refund/
 *     en        https://hub.xconda.ai/en/qna/refund/
 *     ja        https://hub.xconda.ai/ja/qna/refund/
 *     zh        https://hub.xconda.ai/zh/qna/refund/
 *   ⚠️ 번역이 **없는** 글에는 다른 언어 주소를 만들지 않습니다(같은 내용 중복 방지).
 *      번역은 `content/i18n/<언어>.json` 에 사람이 검수해 넣습니다.
 * ------------------------------------------------------------------------ */
/*
 * **배열 순서 = 화면의 언어 목록 순서**입니다(정적 페이지 `nav.seo-langs` · 앱 토글).
 * 2026-11-15 대표 결정: 제품 사이트(xconda.ai)처럼 **영어를 기본(첫 번째), 한국어를 두 번째**로.
 * ⚠️ 순서만 바꾼 것입니다. 콘텐츠 원문·대표 주소(canonical)·`x-default`(기준 언어)는 여전히
 *    한국어(`prefix: ""`)이고, 번역본이 있는 글만 `/en/`·`/ja/`·`/zh/` 주소를 갖습니다.
 *    대표 언어를 영어로 옮기는 절차(영어 원문 발행)는 `reports/language-policy-20261115.md` 참고.
 */
export const SITE_LANGS = [
  { code: "en", htmlLang: "en", prefix: "en/", hreflang: "en", ogLocale: "en_US", name: "English" },
  { code: "ko", htmlLang: "ko", prefix: "", hreflang: "ko", ogLocale: "ko_KR", name: "한국어" },
  { code: "ja", htmlLang: "ja", prefix: "ja/", hreflang: "ja", ogLocale: "ja_JP", name: "日本語" },
  { code: "zh", htmlLang: "zh-Hans", prefix: "zh/", hreflang: "zh-Hans", ogLocale: "zh_CN", name: "中文" },
];

/** 언어 코드 → 언어 정보 (모르는 코드면 null) */
export const langByCode = (code) => SITE_LANGS.find((l) => l.code === code) ?? null;

/**
 * 언어별 **공개 주소** 스위치 (2026-11-14 · MHW 검토 의견서 B안).
 * -----------------------------------------------------------------------------
 * 값을 넣으면 그 언어의 페이지는 이 주소 아래에 있는 것으로 선언됩니다
 * (canonical · og:url · hreflang · 구조화 데이터 · 사이트맵 · 언어 전환 링크 전부).
 *
 *   en: "https://www.xconda.ai/hub/"   ← 영어 허브를 제품 사이트 하위 폴더로
 *   en: ""                             ← 끔(기본). 지금처럼 hub.xconda.ai/en/
 *
 * ⚠️ 파일은 계속 이 저장소의 `en/` 폴더에 만들어집니다. 제품 사이트 쪽에
 *    `www.xconda.ai/hub/*` → `hub.xconda.ai/en/*` 리버스 프록시가 **먼저** 열려 있어야 합니다.
 *    프록시 없이 켜면 영어 페이지의 대표 주소가 없는 주소를 가리키고, hub.xconda.ai/en/ 방문자는
 *    없는 주소로 넘어갑니다. 순서와 프록시 조건: reports/en-hub-subdirectory-handoff-20261114.md
 * 켜고 끄는 방법: 아래 값 한 줄만 바꿔 커밋 → 빌드가 나머지를 다시 만듭니다.
 */
export const LOCALE_BASE_URLS = { en: "https://www.xconda.ai/hub/" };

let activeLocaleBases = { ...LOCALE_BASE_URLS };

/** 빌드·테스트가 스위치 값을 바꿔 끼울 때 씁니다. 이전 값을 돌려줍니다(끝나면 되돌리세요). */
export function setLocaleBaseUrls(map) {
  const previous = activeLocaleBases;
  activeLocaleBases = { ...(map ?? LOCALE_BASE_URLS) };
  return previous;
}

/** 그 언어의 공개 주소(끝 `/` 포함). 스위치가 꺼져 있으면 빈 문자열. */
export function localeBaseUrl(code) {
  const base = String(activeLocaleBases?.[code] ?? "").trim();
  if (!/^https?:\/\//.test(base)) return "";
  return base.endsWith("/") ? base : `${base}/`;
}

/**
 * 언어 + 사이트 안 경로 → 절대 주소. 기준 언어(ko)는 접두사를 붙이지 않습니다.
 * 공개 주소 스위치(LOCALE_BASE_URLS)가 켜진 언어는 그 주소 아래로 만듭니다.
 * @param {string} siteUrl 사이트 주소(끝 / 허용)
 * @param {string} code 언어 코드(ko·en·ja·zh)
 * @param {string} [path] `qna/refund/` 같은 사이트 안 경로
 */
export function localizedUrl(siteUrl, code, path = "") {
  const lang = langByCode(code);
  const rel = String(path ?? "").replace(/^\/+/, "");
  const external = lang ? localeBaseUrl(lang.code) : "";
  if (external) return `${external}${rel}`;
  return absoluteUrl(siteUrl, `${lang ? lang.prefix : ""}${rel}`);
}

/**
 * **대표 언어(기본 언어) 스위치** — 2026-11-15 대표 결정.
 * -----------------------------------------------------------------------------
 * 화면의 언어 목록은 영어가 먼저, 한국어가 두 번째입니다(`SITE_LANGS` 배열 순서,
 * 제품 사이트 xconda.ai 와 같은 순서). 대표 언어(`x-default`)는 **콘텐츠 원문**을 따릅니다.
 *
 *   PRIMARY_LANG = "ko"   ← 지금. 허브 글은 계속 한국어로 먼저 씁니다(2026-11-15 결정).
 *   PRIMARY_LANG = "en"   ← 내년 정식버전에서 영어 원문을 먼저 올리기 시작할 때 이 한 줄만.
 *
 * ⚠️ 영어 번역이 **없는** 글은 스위치를 켜도 계속 한국어를 `x-default` 로 씁니다
 *    (없는 주소를 대표 주소로 선언하지 않기 위해서입니다). 그래서 스위치를 미리 켜 두어도
 *    지금 색인·검색 결과가 흔들리지 않고, 영어 원문이 쌓이면서 자연스럽게 넘어갑니다.
 *    검증: `scripts/seo.test.mjs` › 「대표 언어 스위치」
 */
export let PRIMARY_LANG = "ko";

/** 테스트·빌드가 대표 언어를 바꿔 끼울 때 씁니다. 이전 값을 돌려줍니다(끝나면 되돌리세요). */
export function setPrimaryLang(code) {
  const previous = PRIMARY_LANG;
  PRIMARY_LANG = langByCode(code) ? code : "ko";
  return previous;
}

/**
 * hreflang 목록 — 넘긴 언어들 + `x-default`(대표 언어, 없으면 한국어 원문).
 * 검색엔진은 서로를 가리키는 링크가 있어야 다국어 묶음으로 인식합니다.
 * @param {string} siteUrl
 * @param {string} path 사이트 안 경로
 * @param {string[]} codes 이 경로에 실제로 존재하는 언어들
 */
export function hreflangAlternates(siteUrl, path, codes = ["ko"]) {
  const uniq = [...new Set(["ko", ...codes])].filter((c) => langByCode(c));
  const out = uniq.map((code) => ({
    hreflang: langByCode(code).hreflang,
    href: localizedUrl(siteUrl, code, path),
  }));
  // 대표 언어가 이 글에 실제로 있을 때만 그 언어를, 없으면 한국어 원문을 가리킵니다.
  const xDefault = uniq.includes(PRIMARY_LANG) ? PRIMARY_LANG : "ko";
  out.push({ hreflang: "x-default", href: localizedUrl(siteUrl, xDefault, path) });
  return out;
}

/** /en/ · /ja/ · /zh/ 로 시작하는 주소에서 언어 코드를 읽습니다(앱 부트스트랩용). */
export function langFromPathname(pathname) {
  const m = /^\/(en|ja|zh)(\/|$)/.exec(String(pathname ?? ""));
  return m ? m[1] : "ko";
}

/**
 * 검색엔진·AI 크롤러 User-Agent — 앱(`isCrawlerUA`)과 번역 홈의 이동 스크립트가 같이 씁니다.
 * `bot` 은 뒤에 `/`·`;`·`)` 가 올 때만 봅니다(`CUBOT X19` 같은 기기 이름 제외).
 */
export const CRAWLER_UA_RE =
  /bot[/;)]|crawler|crawling|spider|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-web|anthropic-ai|perplexity|google-extended|googlebot|bingbot|yandex|baiduspider|yeti|duckduck|applebot|facebookexternalhit|slackbot|telegrambot|discordbot|linkedinbot|twitterbot|embedly|iframely|headlesschrome|lighthouse|python-requests|python-urllib|curl\/|wget\//i;

/** 섹션 유형 → 주소 앞부분 (route prefix) */
export const ROUTE_PREFIX = {
  news: "post",
  blog: "post",
  notice: "notice",
  faq: "qna",
  guide: "guide",
};

/** 주소 앞부분 → 그 주소에 들어갈 수 있는 섹션 유형 */
export const ROUTE_TYPES = {
  post: ["news", "blog"],
  notice: ["notice"],
  qna: ["faq"],
  guide: ["guide"],
};

/**
 * 섹션 인덱스 페이지 — `/post/` 처럼 **목록 주소**를 정적으로 만듭니다.
 * -----------------------------------------------------------------------------
 * 전에는 글 95개가 사이트맵에만 있고 서로를 가리키지 않아, 크롤러가 홈에서 1단계 더
 * 들어갈 곳이 없었습니다. 이 4개 페이지가 그 다리 역할을 합니다(홈 → 목록 → 글).
 * `anchor` 는 앱에서 같은 주소로 들어왔을 때 스크롤할 섹션 id 입니다.
 */
export const SECTION_PAGES = [
  {
    prefix: "post",
    anchor: "news",
    types: ["news", "blog"],
    heading: "뉴스 · 블로그",
    title: "뉴스 · 블로그 | Xconda허브",
    description:
      "Xconda(엑스콘다)의 새 AI 모델 소식, 영상 제작 워크플로우, 컷 연결·캐릭터 일관성 같은 제작 심화 글을 모았습니다.",
  },
  {
    prefix: "notice",
    anchor: "notices",
    types: ["notice"],
    heading: "공지사항",
    title: "공지사항 | Xconda허브",
    description: "Xconda(엑스콘다)의 서비스 변경, 점검, 요금·정책 업데이트와 프로모션 소식을 모았습니다.",
  },
  {
    prefix: "qna",
    anchor: "faq",
    types: ["faq"],
    heading: "Q&A",
    title: "Q&A | Xconda허브",
    description:
      "Xconda(엑스콘다) 사용 중 자주 묻는 질문과 답변 — 요금·크레딧·환불, FLEXBOARD·Turn·블로킹 보드 사용법, 저작권·개인정보까지 정리했습니다.",
  },
  {
    prefix: "guide",
    anchor: "guides",
    types: ["guide"],
    heading: "툴 사용법",
    title: "툴 사용법 | Xconda허브",
    description: "Xconda(엑스콘다)의 FLEXBOARD·Turn·블로킹 보드를 실제 화면 순서대로 따라 하는 사용 가이드입니다.",
  },
];

/** 주소 앞부분으로 섹션 인덱스 정보 찾기 (없으면 null) */
export function sectionPageForPrefix(prefix) {
  return SECTION_PAGES.find((page) => page.prefix === prefix) ?? null;
}

/**
 * 현재 주소가 섹션 인덱스(`/post/` 등, 하위 경로 포함)면 그 정보를 돌려줍니다.
 * 글 주소(`/post/{slug}/`)는 해당되지 않습니다.
 */
export function sectionPageFromPathname(pathname) {
  const m = /(?:^|\/)(post|notice|qna|guide)\/?$/.exec(String(pathname ?? ""));
  return m ? sectionPageForPrefix(m[1]) : null;
}

/** 영문 소문자 · 숫자 · 하이픈 (예: flexboard-storyboard) */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SUMMARY_MAX = 120;
/** 검색 결과에서 잘리지 않는 권장 길이 (경고 기준) */
export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;

/** 노션 속성 이름 (대소문자 · 앞뒤 공백 무시). 이름을 바꾸면 여기만 고칩니다. */
export const SLUG_KEYS = ["Slug"];
export const SEO_TITLE_KEYS = ["SEO 제목"];
export const SEO_DESCRIPTION_KEYS = ["SEO 설명"];
export const OG_IMAGE_KEYS = ["OG 이미지", "OG Image", "OG Image URL"];
export const SEO_READY_KEYS = ["SEO 준비됨"];
/**
 * 수정일 속성 이름. 우선순위: `수정일` → `Modified` → 스냅샷이 기록한 `__modified`(노션
 * last_edited_time) → 작성일(`Date`). 값이 없으면 dateModified 자체를 넣지 않습니다.
 */
export const MODIFIED_KEYS = ["수정일", "Modified", "최종 수정일"];

/** 행에서 "마지막으로 고친 날짜"를 고릅니다 (YYYY-MM-DD). 없으면 빈 문자열. */
export function modifiedDateOf(row, fallback = "") {
  const raw = [textOf(pickProp(row, MODIFIED_KEYS)), textOf(row?.__modified), textOf(fallback)].find((v) =>
    /^\d{4}-\d{2}-\d{2}/.test(v)
  );
  return raw ? raw.slice(0, 10) : "";
}

const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

/** 값 → 한 줄 문자열 (배열은 이어 붙이고, 파일 목록 등은 빈 값으로 둡니다) */
export function textOf(value) {
  if (Array.isArray(value)) return value.map((part) => (typeof part === "string" ? part : "")).join("").trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/** 속성 이름 목록 중 행에 있는 첫 값 (대소문자 · 공백 무시) */
export function pickProp(row, names) {
  if (!isRecord(row)) return undefined;
  const keys = Object.keys(row);
  for (const name of names) {
    const hit = keys.find((k) => k.trim().toLowerCase() === name.toLowerCase());
    if (hit !== undefined) return row[hit];
  }
  return undefined;
}

/** 파일 속성 → 이미지 주소 (스냅샷은 `[{ name, url }]`, 공개 프록시는 문자열일 수 있음) */
export function fileUrlOf(value) {
  if (Array.isArray(value)) {
    const first = value[0];
    if (isRecord(first)) return textOf(first.url ?? first.rawUrl ?? "");
    return textOf(first);
  }
  return textOf(value);
}

/**
 * 입력한 Slug 를 정리합니다. 공백 · 밑줄은 하이픈으로, 대문자는 소문자로 바꿉니다.
 * 한글 등 허용되지 않는 문자는 그대로 남기므로 `isValidSlug` 에서 걸립니다.
 */
export function normalizeSlug(raw) {
  return textOf(raw)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const isValidSlug = (slug) => SLUG_PATTERN.test(String(slug ?? ""));

/** `SEO 준비됨` 값 해석 — 체크박스(true) 또는 수식이 낸 문자열(Yes/✅ 등) */
export function isSeoReady(value) {
  if (value === true) return true;
  const v = textOf(value).toLowerCase();
  return ["yes", "true", "y", "1", "✓", "✔", "✅", "☑", "준비됨", "체크", "완료"].includes(v);
}

/** 섹션 유형 → 주소 앞부분 (없으면 주소 규칙이 없는 유형) */
export const routePrefixFor = (type) => ROUTE_PREFIX[type] ?? null;

/** 사이트 기준 상대 주소. 예: ("news", "flexboard-storyboard") → "post/flexboard-storyboard/" */
export function routePathFor(type, slug) {
  const prefix = routePrefixFor(type);
  return prefix && slug && isValidSlug(slug) ? `${prefix}/${slug}/` : null;
}

/**
 * 현재 주소(pathname)에서 글 주소를 읽습니다. 하위 경로(예: /XCONDA_info/post/abc/)도 인식합니다.
 * @returns {{ prefix: string, slug: string } | null}
 */
export function parseRoute(pathname) {
  const m = /(?:^|\/)(post|notice|qna|guide)\/([^/?#]+)\/?$/.exec(String(pathname ?? ""));
  if (!m) return null;
  let slug = m[2];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    /* 잘못된 인코딩은 그대로 둡니다 */
  }
  return { prefix: m[1], slug };
}

/**
 * 허브 앱이 스스로를 가리키는 **원본 주소**(끝 `/`). 매뉴얼 폴더(`manuals/…`)처럼
 * 사이트 안에서만 있는 파일은 이 주소로 엽니다.
 *
 * 왜 필요한가: 영어 페이지는 `www.xconda.ai/hub/` 프록시로도 열립니다. GitHub Pages 는
 * `/hub/` 아래에서 **언어 폴더(`en/`)만** 프록시되도록 맞춰져 있어, 앱이 `manuals/en/…` 같은
 * 상대 주소를 `/hub/manuals/…` 로 열면 404 가 납니다(2026-11-17 확인). 그래서 앱 안의
 * 매뉴얼 링크는 페이지 위치와 무관하게 항상 이 원본 주소로 엽니다.
 */
export const HUB_MANUALS_BASE_URL = "https://hub.xconda.ai/";

/** 이 저장소에 함께 배포되는 자산 폴더 — 프록시 아래에서는 원본 도메인에만 있습니다. */
const LOCAL_ASSET_PREFIXES = ["assets/", "./assets/", "/assets/"];

/**
 * 이 앱이 **제품 사이트 프록시 아래**(`www.xconda.ai/hub/`)에서 돌고 있는지.
 * -----------------------------------------------------------------------------
 * 프록시는 `/hub/*` → `hub.xconda.ai/en/*` 로 보내지만 **`/hub/assets/*` 는 넘겨주지
 * 않습니다**(2026-11-17 확인 — 404 가 제품 사이트 catch-all 로 떨어져 이미지 자리에
 * 앱 셸 HTML 이 옵니다). 그래서 그 아래에서만 같은 저장소 자산을 원본 도메인 절대
 * 주소로 풀어야 합니다.
 *
 * 원본(`hub.xconda.ai/…`)과 GitHub Pages 프로젝트 경로(`/XCONDA_info/…`)에서는
 * **상대 주소가 정상 동작**하므로 손대지 않습니다 — 불필요하게 외부 도메인을 부르지
 * 않고, 로컬 개발·UI 테스트(외부 요청 차단)도 그대로 돌아갑니다.
 *
 * @param {string} [pathname] 확인할 경로(기본: 브라우저 현재 경로)
 */
export function isProxiedLocalePath(pathname) {
  const p = String(pathname ?? (typeof window !== "undefined" ? window.location?.pathname : "") ?? "");
  const segments = p.split("/").filter(Boolean);
  if (segments[0] !== "hub") return false;
  // /hub/ · /hub/qna/… 는 영어(기본), /hub/en/… 처럼 언어가 붙는 경우도 함께 봅니다.
  // 앱은 글 주소에서도 열리므로 섹션 이름도 같은 사이트로 봅니다.
  if (segments.length === 1) return true;
  return ["en", "post", "notice", "qna", "guide"].includes(segments[1]);
}

/**
 * 사이트 자산(`assets/...`) 주소를 **원본 도메인 절대 주소**로 풀어 줍니다.
 * -----------------------------------------------------------------------------
 * 위 `isProxiedLocalePath` 가 참일 때만 바꿉니다(프록시는 `/hub/*` 만 넘겨줌).
 *
 * `assets/` 로 시작하는 **같은 저장소 자산만** 대상입니다.
 *   · 이미 절대 주소(http·https·data·blob)는 그대로 — 노션·미디어 서버 이미지
 *   · `manuals/` 처럼 다른 정적 경로도 그대로(별도 규칙: HUB_MANUALS_BASE_URL)
 * @param {string | undefined} src 원본 이미지 주소(상대·절대 모두 가능)
 * @param {string} [base] 그 사이트의 원본 기준 주소(기본 `https://hub.xconda.ai/`)
 * @param {string} [pathname] 판단에 쓸 경로(기본: 브라우저 현재 경로)
 * @returns {string | undefined}
 */
export function hubAssetUrl(src, base = HUB_MANUALS_BASE_URL, pathname) {
  if (!src) return src;
  const value = String(src).trim();
  if (!value) return src;
  if (!isProxiedLocalePath(pathname)) return src;
  if (/^(?:[a-z]+:)?\/\//i.test(value) || value.startsWith("data:") || value.startsWith("blob:") || value.startsWith("#")) {
    return src;
  }
  if (!LOCAL_ASSET_PREFIXES.some((prefix) => value.startsWith(prefix))) return src;
  const rel = value.replace(/^\.?\//, "");
  const root = base.endsWith("/") ? base : `${base}/`;
  return new URL(rel, root).href;
}

/**
 * `assets/i18n-paths.json` 을 **지금 주소에서 실제로 읽히는 절대 경로**로 풀어 줍니다.
 *
 * 2026-12-01 실측(Cloudflare HTTP 로그): 글 주소(`/qna/<슬러그>/`)에서 상대 경로를 쓰면
 * 글 폴더 기준으로 풀려 `/qna/<슬러그>/assets/i18n-paths.json` 이 404 가 됩니다.
 * 파일은 `/assets/i18n-paths.json` 에 멀쩡히 있습니다 — 경로 계산 문제입니다.
 *
 * 두 경우를 모두 처리합니다.
 *   /hub/* 프록시       → 원본 도메인 절대 주소 (프록시 아래 `/hub/assets/*` 는 앱 셸 404)
 *   그 외(글 주소 포함) → 문서 루트 기준 (`/assets/i18n-paths.json`)
 */
export function i18nPathsUrl(pathname) {
  const p = String(pathname ?? (typeof window !== "undefined" ? window.location?.pathname : "/") ?? "/");
  if (isProxiedLocalePath(p)) return new URL("assets/i18n-paths.json", HUB_MANUALS_BASE_URL).href;
  // `hubBaseFromPathname` 은 글 폴더만 벗겨 내고 **언어 조각은 남깁니다**(`/en/` → `/en/`).
  // 그대로 쓰면 `/en/assets/i18n-paths.json` 이 되어 또 404 입니다 — 번역 홈도 여기로 옵니다.
  // 자산은 언어 폴더 안에 있지 않으므로 언어 조각까지 벗겨 냅니다.
  //   /en/  /ja/post/<슬러그>/  /XCONDA_info/en/  →  루트(또는 저장소 접두사) 기준
  const base = hubBaseFromPathname(p).replace(/\/(?:en|ja|zh)\/$/, "/");
  return `${base}assets/i18n-paths.json`;
}

/**
 * 주소 첫 조각이 언어 코드인가 — 정적으로 만든 **번역 홈**(`/en/`, `/ja/`, `/zh/`)을
 * 그 언어로 띄우기 위한 판정입니다.
 *
 *   "/en/"              → "en"
 *   "/hub/en/"          → "en"     (Worker 프록시가 붙이는 접두사는 무시)
 *   "/XCONDA_info/en/"  → "en"     (GitHub Pages 미리보기)
 *   "/zh/"              → "zh-CN"  (앱의 목표 언어 표기)
 *   "/", "/hub/", "/hub/qna/en/" → null
 *
 * 앱 언어를 **저장하지 않습니다** — 주소가 언어를 말해 주는 동안만 적용됩니다.
 */
const PATH_LANG_ALIASES = { en: "en", ja: "ja", zh: "zh-CN", "zh-CN": "zh-CN", "zh-Hans": "zh-CN" };

export function pathLanguage(pathname) {
  const parts = String(pathname ?? "/").split("/").filter(Boolean);
  // 앞쪽 접두사(hub · 저장소 이름)는 건너뜁니다 — 첫 '언어처럼 생긴' 조각만 봅니다.
  for (const part of parts.slice(0, 2)) {
    if (PATH_LANG_ALIASES[part]) return PATH_LANG_ALIASES[part];
  }
  return null;
}

/**
 * 언어별 보기에서 글 주소를 어느 출처로 만들지 정합니다(공유 링크 · canonical · og:url).
 * -------------------------------------------------------------------------------
 * 언어별 보기(`/en/` · `/ja/` · `/zh/` · 제품 사이트 프록시 `/hub/*`)에서 번역이
 * **없는** 글을 현재 출처 주소로 만들면 그 언어 폴더에 페이지가 없어 404 가 됩니다
 * (프록시는 `/hub/*` → `hub.xconda.ai/en/*` 를 가져오므로, 영어 번역 없는 글은
 * 프록시 아래에서도 404). 그런 글은 원본(한국어) 도메인 주소로 보냅니다.
 *
 * @param {string} pathname 현재 주소의 경로
 * @param {string} path 글의 사이트 안 경로(`post/<slug>/` · 끝 `/` 포함)
 * @param {Record<string, string[]> | null} i18nPaths `assets/i18n-paths.json` 내용(아직 못 받았으면 null)
 * @returns {"current" | "origin"} 현재 출처 주소 / 원본 도메인(`https://hub.xconda.ai/`) 주소
 */
export function localeEntryUrlMode(pathname, path, i18nPaths) {
  const lang = pathLanguage(pathname);
  const code = lang ? (lang === "zh-CN" ? "zh" : lang) : isProxiedLocalePath(pathname) ? "en" : null;
  if (!code || !i18nPaths) return "current";
  return Array.isArray(i18nPaths[code]) && i18nPaths[code].includes(path) ? "current" : "origin";
}

/**
 * 앱이 실행 중에 hreflang 을 다시 쓸 때의 기준 — 언어 조각을 뗀 사이트 주소와 경로.
 * -------------------------------------------------------------------------------
 * 제품 사이트 프록시(`/hub/`)나 번역 홈(`/en/`)의 현재 주소를 그대로 기준으로 삼으면
 * `www.xconda.ai/hub/ja/` · `/hub/zh/` 처럼 **없는 주소**가 만들어집니다(2026-12-24 D6).
 * 한국어·일본어·중국어 허브는 원본 도메인에만 있으므로 그쪽을 기준으로 돌려줍니다.
 *
 * @param {string} pageUrl 이 페이지의 정식 주소(절대 주소)
 * @param {{ origin: string, pathname: string }} location 현재 주소
 * @returns {{ site: string, path: string } | null} 사이트 밖 주소면 null
 */
export function alternateBase(pageUrl, { origin, pathname }) {
  const proxied = isProxiedLocalePath(pathname);
  const site = proxied ? HUB_MANUALS_BASE_URL : `${origin}${siteAssetBaseFromPathname(pathname)}`;
  const roots = [
    localeBaseUrl("en"),
    proxied ? `${origin}/hub/` : "",
    ...SITE_LANGS.filter((l) => l.prefix).map((l) => `${site}${l.prefix}`),
    site,
  ].filter(Boolean);
  const root = roots.find((r) => pageUrl.startsWith(r));
  return root ? { site, path: pageUrl.slice(root.length) } : null;
}

/**
 * 허브가 놓인 기본 경로(항상 / 로 끝남). 글 주소에서 `post/abc/` 같은 부분을 떼어 냅니다.
 *   "/XCONDA_info/post/abc/" → "/XCONDA_info/"   "/XCONDA_info/dev.html" → "/XCONDA_info/"
 */
export function hubBaseFromPathname(pathname) {
  const p = String(pathname ?? "/");
  const dir = p.endsWith("/") ? p : p.replace(/[^/]*$/, "");
  const base = dir.replace(/(?:^|\/)(?:post|notice|qna|guide)\/[^/]+\/$/, "/");
  return base.startsWith("/") ? base : `/${base}`;
}

/**
 * Base directory for static files shared by all locale pages.
 * Locale HTML lives in /en/, /ja/, and /zh/, but the shared assets remain at
 * the site root (or below the GitHub Pages repository prefix). Keeping the
 * locale segment here makes those pages request /en/assets/... and returns
 * the site's 404 HTML in embeds instead of the requested guide/media.
 */
export function siteAssetBaseFromPathname(pathname) {
  return hubBaseFromPathname(pathname).replace(/\/(?:en|ja|zh)\/$/, "/");
}

/**
 * 언어 접두사 **별칭** — 제품 사이트처럼 언어 코드를 붙여 들어온 주소를 실제 허브 주소로.
 * ----------------------------------------------------------------------------- *
 * 아래 주소들은 저장소에 폴더가 없어 GitHub Pages 가 404 를 돌려줍니다
 * (2026-12-02 실측 · "언어별 주소 확인 시 404" 제기). 한국어 허브는 접두사 없는 루트이고,
 * 영어 허브 프록시(`/hub/*`)는 `en/` 폴더만 넘기기 때문입니다.
 *
 *   hub.xconda.ai/ko/… · /kr/…            →  /…                 한국어 허브(접두사 없음)
 *   www.xconda.ai/hub/ko/… · /hub/kr/…    →  {hubOrigin}/…       영어 허브 프록시 아래의 한국어
 *   www.xconda.ai/hub/en/…                →  /hub/…             영어 허브는 /hub/ 자체
 *   www.xconda.ai/hub/ja/… · /hub/zh/…    →  {hubOrigin}/ja/…    프록시는 영어 폴더만 넘김
 *
 * `build-seo.mjs` › `notFoundBody` 가 이 함수를 **인라인**으로 넣어 404.html 이 **사람만**
 * 바로 보냅니다. 검색엔진은 계속 404(+noindex)를 받으므로 별칭 주소가 색인되지 않습니다.
 * 번역이 **없는** 글의 `/ja/…` 주소는 여기서 다루지 않습니다 — 그건 "번역 페이지가 없다"는
 * 의도된 404 입니다(번역 사전에 넣고 빌드하면 페이지가 생깁니다).
 *
 * ⚠️ 본문은 `Function.prototype.toString()` 으로 404.html 에 들어갑니다 —
 *    모듈 범위 상수·다른 함수를 참조하지 말고(자기완결) ES5 문법만 쓰세요.
 *    `scripts/seo.test.mjs` › 「언어 별칭」이 두 조건을 함께 검사합니다.
 *
 * @param {string} pathname  현재 주소의 경로(`location.pathname`)
 * @param {string} hubOrigin 허브 원본 origin(`https://hub.xconda.ai`) — 교차 origin 이동용
 * @param {string} basePath  허브가 놓인 기본 경로(운영 `/` · Pages 미리보기 `/XCONDA_info/`)
 * @returns {string | null} 이동할 주소(같은 origin 상대 경로 또는 절대 주소). 별칭이 아니면 null
 */
export function langAliasTarget(pathname, hubOrigin, basePath) {
  var p = String(pathname || "/");
  var bp = String(basePath || "/");
  if (bp.charAt(bp.length - 1) !== "/") bp += "/";
  var origin = String(hubOrigin || "").replace(/\/+$/, "");
  var m;
  // 제품 사이트 프록시 아래 — /hub/{코드}/…  (프록시 host 에서만 생기는 모양)
  if ((m = /^\/hub\/(en|ja|zh|ko|kr)(\/.*)?$/.exec(p))) {
    var rest = m[2] && m[2] !== "/" ? m[2] : "/";
    if (m[1] === "en") return "/hub" + rest;
    if (m[1] === "ko" || m[1] === "kr") return origin + rest;
    return origin + "/" + m[1] + rest;
  }
  // 허브 루트(또는 저장소 접두사) 바로 아래의 한국어 별칭 — /ko/… · /kr/…
  var esc = bp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if ((m = new RegExp("^" + esc + "(ko|kr)(/.*)?$").exec(p))) {
    return m[2] && m[2] !== "/" ? bp + m[2].slice(1) : bp;
  }
  return null;
}

/** 사이트 주소 + 상대 경로 → 절대 주소 */
export function absoluteUrl(siteUrl, relativePath = "") {
  const base = String(siteUrl || DEFAULT_SITE_URL);
  const withSlash = base.endsWith("/") ? base : `${base}/`;
  return new URL(String(relativePath).replace(/^\//, ""), withSlash).href;
}

/**
 * 본문 요약을 검색 설명용 길이로 자릅니다. 단어 경계에서 끊고 말줄임표(…)를 붙입니다.
 */
export function summarize(raw, max = SUMMARY_MAX) {
  const s = normalizeBrandText(String(raw ?? "").replace(/\s+/g, " ").trim());
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const space = cut.lastIndexOf(" ");
  const head = space > max * 0.6 ? cut.slice(0, space) : cut;
  return `${head.replace(/[\s,.;:·\-]+$/, "")}…`;
}

/**
 * 글 한 건의 주소 가능 여부 판정.
 * @param {object} row 스냅샷 행 (노션 속성 이름이 키)
 * @param {string} type 섹션 유형 (news · blog · notice · faq · guide)
 * @returns {{ eligible: boolean, slug: string, reasons: string[] }}
 */
export function seoEligibility(row, type) {
  const reasons = [];
  const slug = normalizeSlug(textOf(pickProp(row, SLUG_KEYS)));
  if (!slug) reasons.push("Slug 없음");
  else if (!isValidSlug(slug)) reasons.push(`Slug 형식 오류 "${slug}" (영문 소문자 · 숫자 · 하이픈만 사용)`);
  if (!routePrefixFor(type)) reasons.push(`섹션 ${type ?? "(없음)"} 은 주소 규칙이 없음`);
  // `SEO 준비됨` 검수 게이트 — 속성이 "있는데 꺼져 있을 때만" 주소를 막습니다.
  // 속성 자체가 없으면 칸이 없는 것으로 보고 Slug 만 확인합니다 (Q&A 표가 원래 이 경우).
  const readyRaw = pickProp(row, SEO_READY_KEYS);
  if (readyRaw !== undefined && !isSeoReady(readyRaw)) {
    reasons.push("SEO 준비됨 꺼짐");
  }
  return { eligible: reasons.length === 0, slug, reasons };
}

/** 행에서 SEO 관련 값만 꺼냅니다. (없는 값은 빈 문자열) */
export function seoFieldsOf(row) {
  return {
    // SEO 문구는 화면·메타·구조화 데이터에 그대로 나가므로 표기를 한 번 맞춥니다.
    // OG 이미지는 파일 주소이므로 건드리지 않습니다.
    seoTitle: normalizeBrandText(textOf(pickProp(row, SEO_TITLE_KEYS))),
    seoDescription: normalizeBrandText(textOf(pickProp(row, SEO_DESCRIPTION_KEYS))),
    ogImage: fileUrlOf(pickProp(row, OG_IMAGE_KEYS)),
  };
}

/**
 * 글 한 건의 메타 값을 우선순위대로 정합니다. (사이트 빌드 · 앱 공용)
 * @param {{ title?: string, summary?: string, seoTitle?: string, seoDescription?: string,
 *           cover?: string, ogImage?: string, date?: string, type?: string }} entry
 * @param {{ defaultImageUrl?: string }} [options] 기본 공유 이미지 주소(절대)
 */
export function resolveArticleMeta(entry, { defaultImageUrl = "" } = {}) {
  const pageTitle = normalizeBrandText(textOf(entry.seoTitle)) || normalizeBrandText(textOf(entry.title)) || SITE_NAME;
  const description =
    normalizeBrandText(textOf(entry.seoDescription)) || summarize(entry.summary) || SITE_META.ko.description;
  const image = textOf(entry.ogImage) || textOf(entry.cover) || defaultImageUrl;
  const published = /^\d{4}-\d{2}-\d{2}/.test(textOf(entry.date)) ? textOf(entry.date).slice(0, 10) : "";
  return {
    pageTitle,
    /** <title> — 검색 결과 제목 (사이트 이름을 뒤에 붙입니다) */
    title: `${pageTitle} | ${SITE_NAME}`,
    description,
    ogTitle: pageTitle,
    ogDescription: description,
    image,
    publishedTime: published,
  };
}

/** 사이트 홈 메타 (언어별). 글이 없을 때 쓰는 기본값입니다. */
export function siteMetaFor(lang = "ko") {
  const meta = SITE_META[lang] ?? SITE_META.ko;
  return { title: meta.title, description: meta.description, ogTitle: meta.title, ogDescription: meta.description };
}

/** 사이트맵 XML 생성. urls: [{ loc, lastmod? }] */
export function sitemapXml(urls) {
  const body = urls
    .map(({ loc, lastmod }) => `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ""}\n  </url>`)
    .join("\n");
  // 표준 네임스페이스는 `http://www.sitemaps.org/schemas/sitemap/0.9` 입니다(복수형).
  // 한동안 `sitemap.org`(단수)로 나가 있었습니다 — Google 은 너그럽게 넘기지만
  // 일부 검증 도구 · AI 크롤러는 스키마 불일치로 사이트맵을 통째로 무시합니다.
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/**
 * RSS 2.0 피드(feed.xml) 생성 — 2026-12-28 네이버 점검에서 추가.
 *
 * 네이버 수집·신선도 신호와 피드 구독용입니다. 글 목록은 빌드(scripts/build-seo.mjs)가
 * 사이트맵과 같은 pageRecords 에서 넘기므로, 게시 해제된 글은 다음 생성 때 함께 빠집니다.
 * 날짜는 글의 작성일(date)을 쓰고, 형식이 맞지 않으면 pubDate 를 생략합니다(가짜 날짜 금지).
 * items: [{ title, url, summary?, description?, date?, modified?, type? }]
 */
export function rssXml({ siteUrl, title, description, items = [], limit = 50 }) {
  const site = String(siteUrl || DEFAULT_SITE_URL);
  const feedUrl = absoluteUrl(site, "feed.xml");
  const LABEL = { guide: "툴 사용법", notice: "공지사항", news: "뉴스", blog: "블로그", faq: "Q&A" };
  const pubDate = (value) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
    if (!m) return "";
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return Number.isNaN(d.getTime()) ? "" : d.toUTCString();
  };
  const sorted = [...items]
    .filter((i) => i?.url && i?.title)
    .sort((a, b) => String(b.date || b.modified || "").localeCompare(String(a.date || a.modified || "")))
    .slice(0, limit);
  const body = sorted
    .map((i) => {
      const date = pubDate(i.date || i.modified);
      const desc = String(i.summary || i.description || "").replace(/\s+/g, " ").trim();
      return [
        "    <item>",
        `      <title>${escapeXml(i.title)}</title>`,
        `      <link>${escapeXml(i.url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(i.url)}</guid>`,
        desc ? `      <description>${escapeXml(desc)}</description>` : "",
        LABEL[i.type] ? `      <category>${escapeXml(LABEL[i.type])}</category>` : "",
        date ? `      <pubDate>${date}</pubDate>` : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");
  const lastBuild = pubDate(sorted[0]?.modified || sorted[0]?.date);
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `  <channel>`,
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(site)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <language>ko</language>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    lastBuild ? `    <lastBuildDate>${lastBuild}</lastBuildDate>` : "",
    body,
    `  </channel>`,
    `</rss>`,
    ``,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

/**
 * 이름으로 명시하는 AI 크롤러 — 2026-11-26.
 *
 * 정책: **검색용은 허용, 학습용은 차단.** (2026-11-26 대표 결정 — 학습 이용은 허용하지 않습니다.)
 *   · search   → `Allow: /` 그룹. AI 검색 결과에 **인용**하려고 읽는 크롤러입니다.
 *   · training → `Disallow: /` 그룹. **모델 학습**에 쓰는 크롤러입니다.
 *
 * ⚠️ 검색용과 학습용을 겸하는 크롤러(예: `Googlebot`)는 막지 않습니다 — 검색 노출이 함께
 *    사라집니다. 학습 목적만 밝힌 이름(`Google-Extended` · `Applebot-Extended` 등)만 막습니다.
 * ⚠️ robots.txt 는 **요청**을 거절하는 신호일 뿐 기술적 차단이 아닙니다. 이름을 바꾸거나
 *    무시하는 수집기에는 효력이 없으므로, 꼭 지켜야 하는 콘텐츠는 접근 제어·약관으로 다룹니다.
 * 목록은 새 크롤러가 생기면 늘립니다(목록에 없는 이름은 아래 `User-agent: *` 규칙을 따릅니다).
 */
export const AI_CRAWLERS = {
  /** AI 검색 결과에 인용하려고 읽는 크롤러 — 허용 */
  search: ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"],
  /** 모델 학습에 쓰는 크롤러 — 차단 (2026-11-26: 학습 이용 불허) */
  training: ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "Amazonbot", "meta-externalagent"],
};

/**
 * robots.txt — 모든 크롤러 허용 + AI 크롤러 이름 명시 + 사이트맵 위치
 *
 * `/reports/` 만 예외로 막습니다. 이 폴더에는 SEO 감사 문서와 함께 **사고 대응·피해액·
 * 수사 관련 문서**가 Markdown/Word 로 들어 있고, GitHub Pages 는 저장소 루트를 그대로
 * 서빙하므로 아무 설정이 없으면 그대로 공개됩니다. 문서에 적힌 계정·금액·대응 상태가
 * 검색 결과에 노출되지 않도록 색인만이라도 차단합니다.
 * ⚠️ robots.txt 는 **색인 요청 차단**일 뿐 접근 제어가 아닙니다. 주소를 아는 사람은
 *    여전히 내려받을 수 있으므로, 민감한 문서는 비공개 저장소로 옮기는 것이 원칙입니다.
 *
 * AI 크롤러 그룹을 `User-agent: *` **앞에** 둡니다 — 같은 이름이 양쪽에 걸리면
 * 크롤러마다 해석이 갈리므로, 이름은 한 번만 나오게 만듭니다.
 */
export function robotsTxt(siteUrl) {
  return [
    "# AI 검색 크롤러 — 허용 (AI 검색 결과에 인용하기 위해 읽는 크롤러)",
    ...AI_CRAWLERS.search.map((name) => `User-agent: ${name}`),
    "Allow: /",
    "Disallow: /reports/",
    "",
    // 네이버 검색 크롤러 — 이름으로 명시해 허용합니다(2026-12-28 네이버 점검).
    // 전역 `User-agent: *` 로도 허용되지만, 서치어드바이저 robots 검사에서
    // Yeti 규칙이 바로 읽히도록 따로 적습니다. 학습 차단 목록에는 넣지 않습니다.
    "# 네이버 검색 크롤러 — 허용 (네이버 검색·AI 브리핑 수집)",
    "User-agent: Yeti",
    "Allow: /",
    "Disallow: /reports/",
    "",
    "# AI 학습 크롤러 — 차단 (2026-11-26: 모델 학습 이용 불허)",
    "# 검색용과 학습용을 겸하는 크롤러(Googlebot 등)는 검색 노출을 위해 막지 않습니다.",
    ...AI_CRAWLERS.training.map((name) => `User-agent: ${name}`),
    "Disallow: /",
    "",
    // 나머지 크롤러·브라우저. 학습 크롤러는 위에서 이름으로 이미 막혔으므로 여기서는 허용합니다.
    "# 그 밖의 크롤러 · 브라우저",
    "User-agent: *",
    "Allow: /",
    "Disallow: /reports/",
    "",
    `Sitemap: ${absoluteUrl(siteUrl, "sitemap.xml")}`,
    `# AI 도우미용 안내문: ${absoluteUrl(siteUrl, "llms.txt")}`,
    "",
  ].join("\n");
}

/**
 * llms.txt — AI 도우미가 사이트 구조를 한 번에 파악하도록 만드는 짧은 안내문.
 * 형식: llmstxt.org (H1 제목 · 인용 요약 · 섹션별 링크 목록).
 *   - 링크는 **절대 주소**로 적습니다(AI 가 인용할 때 그대로 쓰기 때문).
 *   - 순서는 입력 순서를 고정(섹션 정의 순 → 최신순)해 같은 입력이면 같은 파일이 됩니다.
 *   - 섹션별 목록은 기본값으로 **자르지 않습니다**(perSection 상한 없음, 2026-12-11).
 *     예전에는 20건만 싣고 `… 외 N건은 sitemap.xml 참고`로 줄여, AI 가 목록에 없는 글을
 *     없는 것으로 읽었습니다. 필요하면 호출부에서 perSection 을 숫자로 넘겨 다시 제한할 수 있습니다.
 *   - `facts` 는 AI 가 본문으로 들어가지 않아도 알아야 하는 핵심 기준(요금·크레딧·환불)을
 *     링크 목록 앞에 그대로 읽히게 넣습니다. 값은 **저장소 문서에서 확인한 문장만** 넘깁니다.
 * @param {{ siteUrl: string, title: string, description: string,
 *           sections: Array<{heading: string, url: string, description?: string}>,
 *           pages: Array<{type: string, title: string, url: string, summary?: string}>,
 *           perSection?: number, referenceDate?: string, sourceUrl?: string,
 *           facts?: {heading: string, lines: string[]} | null }} input
 *
 * 데이터 신뢰 규칙(2026-11-26): AI 가 이 파일을 인용할 때 **언제 기준인지**를 함께 읽도록
 * 기준일(`referenceDate`)과 출처(`sourceUrl`)를 머리말에 적습니다. 확정되지 않은 숫자는
 * 애초에 넣지 않고, 모르는 값은 0 으로 채우지 않습니다(요금·크레딧은 확정 전까지 대외 문구 금지).
 */
export function llmsTxt({
  siteUrl,
  title,
  description,
  sections = [],
  pages = [],
  perSection = Number.POSITIVE_INFINITY,
  referenceDate = "",
  sourceUrl = "",
  lang = "ko",
  facts = null,
}) {
  const bySection = new Map();
  for (const p of pages) {
    if (!bySection.has(p.type)) bySection.set(p.type, []);
    bySection.get(p.type).push(p);
  }
  // 언어별 머리말·섹션 이름. 기본값(ko)은 기존 출력과 같아야 합니다 — 한국어 허브 llms.txt 회귀 방지.
  const TEXT = LLMS_TEXT[lang] ?? LLMS_TEXT.ko;
  const LABEL = TEXT.labels;
  const ORDER = ["guide", "notice", "news", "blog", "faq"];
  const lines = [`# ${title}`, "", `> ${description}`, ""];
  const meta = [
    referenceDate ? `${TEXT.reference}: ${referenceDate}` : "",
    sourceUrl ? `${TEXT.source}: ${sourceUrl}` : "",
  ].filter(Boolean);
  if (meta.length) {
    lines.push(meta.join(" · "));
    lines.push(TEXT.note, "");
  }
  // 핵심 기준(요금·크레딧·환불) — AI 가 링크를 따라가지 않아도 첫 화면에서 바로 읽도록
  // 섹션 목록보다 앞에 둡니다. 문장은 호출부(scripts/build-seo.mjs)가 확인된 근거로만 만듭니다.
  if (facts?.lines?.length) {
    lines.push(`## ${facts.heading}`, "");
    for (const line of facts.lines) lines.push(`- ${line}`);
    lines.push("");
  }
  if (sections.length) {
    lines.push(`## ${TEXT.sectionHeading}`, "");
    for (const s of sections) {
      lines.push(`- [${s.heading}](${s.url})${s.description ? `: ${s.description}` : ""}`);
    }
    lines.push("");
  }
  for (const type of ORDER) {
    const items = bySection.get(type);
    if (!items?.length) continue;
    lines.push(`## ${LABEL[type] ?? type}`, "");
    // 기본값(무한)이면 전체를 싣습니다 — 목록이 잘리면 AI 가 없는 글로 오해합니다.
    const shown = Number.isFinite(perSection) ? items.slice(0, perSection) : items;
    for (const p of shown) {
      // 한 줄 160자 안팎 — AI 가 통째로 읽기 좋은 길이로 자릅니다.
      const full = String(p.summary ?? "").replace(/\s+/g, " ").trim();
      const desc = full.length > 160 ? `${full.slice(0, 158).trimEnd()}…` : full;
      lines.push(`- [${p.title}](${p.url})${desc ? `: ${desc}` : ""}`);
    }
    if (Number.isFinite(perSection) && items.length > perSection) {
      lines.push(TEXT.more(items.length - perSection, absoluteUrl(siteUrl, "sitemap.xml")));
    }
    lines.push("");
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

/** llms.txt 문구 — 언어별. `ko` 는 기존 한국어 허브 출력을 그대로 유지합니다. */
const LLMS_TEXT = {
  ko: {
    labels: { guide: "툴 사용법", notice: "공지사항", news: "뉴스", blog: "블로그", faq: "Q&A" },
    sectionHeading: "섹션",
    reference: "기준일",
    source: "출처",
    note: "이 파일의 목록은 위 기준일 빌드 결과입니다. 목록에 없는 글도 사이트맵에 있을 수 있고, 숫자·요금·크레딧처럼 바뀌는 값은 각 글의 본문과 요금 페이지가 기준입니다 — 확인할 수 없는 값은 0 이 아니라 \"확인 불가\" 로 다루세요.",
    more: (count, url) => `- … 외 ${count}건은 ${url} 참고`,
  },
  en: {
    labels: { guide: "Guides", notice: "Notices", news: "News", blog: "Blog", faq: "Q&A" },
    sectionHeading: "Sections",
    reference: "Reference date",
    source: "Source",
    note: "The list below is the build as of the reference date. A post not listed here may still be in the sitemap, and values that change — numbers, prices, credits — follow each article and the pricing page. Treat anything you cannot confirm as \"not available\", not 0.",
    more: (count, url) => `- … ${count} more: see ${url}`,
  },
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/* ------------------------------ 구조화 데이터(JSON-LD) ------------------------------ *
 * AI·검색엔진에 "이 사이트·글이 무엇인지"를 기계가 읽는 명찰로 알려줍니다 (보고서 B1·B3).
 * 빌드(scripts/build-seo.mjs)가 홈·글별 페이지의 <head> 에 넣습니다. 앱 런타임은 건드리지
 * 않으므로, 목록에서 연 글(모달)에는 정적 페이지의 명찰이 그대로 기준이 됩니다.
 * 명찰 내용은 화면에 보이는 값과 같아야 합니다 — 아래 함수들은 메타와 같은 값을 받습니다.
 * ----------------------------------------------------------------------------------- */

/** 운영사(큐브베리)의 전역 식별자 — www 에도 같은 @id 를 써서 두 사이트를 한 회사로 묶습니다. */
export const ORG_ID = "https://www.cuberry.kr/#organization";
/** 메인 사이트(제품) 주소 */
export const WWW_URL = "https://www.xconda.ai";
/**
 * 저장소에 실제로 있는 로고 파일 (Organization logo).
 * 구글 로고 규격은 **래스터(PNG·JPG) 112×112 이상**입니다 — SVG 는 지식 패널·리치 결과에서
 * 표시되지 않아, 같은 도안을 512×512 PNG 로 렌더해 둔 파일을 씁니다
 * (`assets/img/logo/xconda-logo-512.png`, 원본 SVG 는 `xconda-mark.svg`).
 */
export const ORG_LOGO_PATH = "assets/img/logo/xconda-logo-512.png";
/** 제품(서비스) 이름 — 회사(큐브베리)와 구분해 Brand 로 선언합니다. */
export const BRAND_NAME = "Xconda";
/** 제품(SoftwareApplication)의 전역 식별자 — www 에서 같은 @id 를 쓰면 하나로 합쳐집니다. */
export const APP_ID = "https://www.xconda.ai/#app";

/** Confirmed English/Korean social profiles, shared with the UI. */
export const OFFICIAL_SAME_AS = OFFICIAL_SOCIAL_URLS;

/**
 * 미국 법인(공인 리셀러)의 식별자. cubeberry.ai 는 정보가 갱신되기 전이라 공식 회사 주소로
 * 연결하지 않습니다(2026-11-14 대표 결정) — 그래서 @id 도 한국 법인 주소 아래에 두고 `url` 은 넣지 않습니다.
 * cubeberry.ai 가 개선되면 이 노드에 `url` 을 추가하세요(@id 는 그대로).
 */
export const RESELLER_ID = "https://www.cuberry.kr/#reseller-us";
/**
 * 문의처 — **도메인·메일 분리 정책**(2026-11-27 대표 승인 · Slack #all-cuberry-mhw).
 *
 *   글로벌·미국 (cubeberry.ai) → product@cubeberry.ai   제품 문의
 *                                info@cubeberry.ai      결제·계약
 *   한국 (cuberry.kr)          → cubeberry@cuberry.kr   한국 고객 문의
 *
 * 화면 언어를 따라 시장을 고릅니다: ko → 한국(cuberry.kr), en·ja·zh → 글로벌(cubeberry.ai).
 * 결제·계약 창구(info@cubeberry.ai)는 푸터·구조화 데이터의 미국 법인(공인 리셀러) 노드에도 남깁니다.
 * 한국 도메인은 cuberry.kr 이고, 비슷한 다른 표기는 오타이므로 쓰지 않습니다(2026-11-27 태윤 님 정정).
 * 정적 페이지 하단 문구(content/i18n/{en,ja,zh}.json `ui.note`), 앱 Q&A·푸터,
 * 구조화 데이터 contactPoint 가 모두 이 함수를 씁니다.
 */
export const SUPPORT_EMAIL_GLOBAL = "product@cubeberry.ai";
export const SUPPORT_EMAIL_US = "info@cubeberry.ai";
export const SUPPORT_EMAIL_KR = "cubeberry@cuberry.kr";

/** 언어 코드(ko·en·ja·zh) → 문의 메일. 한국어는 cuberry.kr, 그 밖의 언어는 cubeberry.ai(글로벌). */
export function supportEmailFor(lang = "ko") {
  const code = String(lang ?? "").toLowerCase();
  return code && !code.startsWith("ko") ? SUPPORT_EMAIL_GLOBAL : SUPPORT_EMAIL_KR;
}

/** 한국어(기본값) 문의처. */
export const SUPPORT_EMAIL = SUPPORT_EMAIL_KR;

/**
 * 전 페이지 공통 명찰: 운영사(Organization) + 공인 리셀러(Organization) + 이 사이트(WebSite)
 *
 * 두 법인의 역할은 사이트 푸터와 같게 적습니다.
 *   - 주식회사 큐브베리(한국) = Xconda 개발·운영사 → 허브·제품의 publisher, 문의처
 *   - Cubeberry Co., Ltd(Delaware) = Stripe 결제를 자기 명의로 판매·청구하는 공인 리셀러
 * 회사 번호(@id)는 cuberry.kr 것을 유지합니다 — cuberry.kr · www 와 같은 값이어야 한 회사로 묶입니다.
 */
export function siteJsonLd(siteUrl = DEFAULT_SITE_URL, lang = "ko") {
  const site = absoluteUrl(siteUrl, "");
  return [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      // 표기는 Cubeberry 로 통일합니다(전부 대문자 CUBEBERRY 는 쓰지 않습니다).
      name: "Cubeberry",
      alternateName: "큐브베리",
      legalName: "주식회사 큐브베리",
      description: "Xconda is an AI video and image production platform developed by Cubeberry.",
      url: "https://www.cuberry.kr/",
      logo: "https://www.cuberry.kr/images/logo-512.png",
      foundingDate: "2023-08",
      // 한국 법인의 공개 메일은 한국 도메인(cuberry.kr) 주소입니다(2026-11-27 도메인 분리).
      email: SUPPORT_EMAIL_KR,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: supportEmailFor(lang),
        availableLanguage: ["ko", "en", "ja", "zh"],
      },
      // 회사(큐브베리)와 제품(Xconda)을 분리해 선언합니다. 이게 없으면 AI 는
      // "Xconda" 라는 이름을 회사 별칭으로만 보고, 제품 엔터티로 인식하지 못합니다.
      brand: { "@type": "Brand", name: BRAND_NAME, alternateName: ["엑스콘다"] },
      sameAs: [WWW_URL, site.replace(/\/$/, ""), ...OFFICIAL_SAME_AS],
    },
    {
      "@type": "Organization",
      "@id": RESELLER_ID,
      name: "Cubeberry Co., Ltd",
      description:
        "Authorized reseller of Xconda. Sells and bills Xconda purchases paid through Stripe under its own name; payments and contracts: info@cubeberry.ai. Xconda is developed and operated by Cubeberry Co., Ltd. (Korea).",
      email: SUPPORT_EMAIL_US,
      address: { "@type": "PostalAddress", addressRegion: "DE", addressCountry: "US" },
    },
    {
      "@type": "WebSite",
      "@id": `${site}#website`,
      url: site,
      name: siteNameFor(lang),
      publisher: { "@id": ORG_ID },
      // 페이지 언어를 그대로 선언합니다 — 영어·일본어·중국어 페이지가 계속 "ko-KR" 로 나가던 문제 수정(2026-12-02).
      // 한국어(기본) 표기는 기존과 같게 "ko-KR" 을 유지합니다.
      inLanguage: langByCode(lang) && lang !== "ko" ? langByCode(lang).hreflang : "ko-KR",
    },
  ];
}

/**
 * 끝난 행사 글인지 — 제목(또는 SEO 제목)에 `(종료)` · `(10/7~11/6, 종료)` · `(ended)` 표기가 있으면 끝난 것으로 봅니다.
 * 날짜를 계산하지 않고 **노션 제목의 표기**만 믿습니다(빌드 시점에 따라 결과가 바뀌지 않게).
 * 끝난 글은 주소는 그대로 두되 「관련 글」 추천과 목록에서 뺍니다.
 */
export function isEndedTitle(...titles) {
  return titles.some((t) => /\((?:[^()]*[,·\s–—]*)?(?:종료|ended)\)/i.test(String(t ?? "")));
}

const APP_DESCRIPTION = {
  ko: "광고·드라마용 AI 스토리보드와 영상을 만드는 SaaS 플랫폼. 시나리오 한 편으로 컷별 스토리보드(FLEXBOARD)를 만들고, 360도 가상 세트(Turn)와 블로킹 보드로 인물·공간·구도를 고정한 뒤 영상으로 넘깁니다.",
  en: "A SaaS platform for making AI storyboards and videos for ads and dramas. Turn one scenario into a shot-by-shot storyboard (FLEXBOARD), lock characters, space and framing with 360-degree virtual sets (Turn) and Blocking Board, then move on to video.",
  ja: "広告・ドラマ向けのAIストーリーボードと映像を制作するSaaSプラットフォーム。シナリオ1本からカットごとのストーリーボード（FLEXBOARD）を作り、360度バーチャルセット（Turn）とBlocking Boardで人物・空間・構図を固定してから映像化します。",
  zh: "用于制作广告与剧集 AI 分镜和视频的 SaaS 平台。用一份剧本生成逐镜头分镜（FLEXBOARD），再用 360 度虚拟场景（Turn）和 Blocking Board 固定人物、空间与构图，然后生成视频。",
};

/** 구조화 데이터의 페이지 언어 표기 — 한국어(기본)는 기존과 같게 "ko-KR" */
const ldLanguage = (lang) => (langByCode(lang) && lang !== "ko" ? langByCode(lang).hreflang : "ko-KR");

/**
 * 제품 명찰 (SoftwareApplication). 가격(Offer)은 **가격이 실제로 적힌 페이지**(www 요금·패키지)에
 * 선언해야 합니다 — 허브에서 숫자를 따로 적으면 화면 값과 어긋나 검색엔진이 불일치로 봅니다.
 * 그래서 여기서는 제품 정체성만 선언하고 `offers` 는 넣지 않습니다.
 */
export function appJsonLd(lang = "ko") {
  return {
    "@type": "SoftwareApplication",
    "@id": APP_ID,
    name: BRAND_NAME,
    alternateName: ["엑스콘다"],
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    url: WWW_URL,
    inLanguage: ldLanguage(lang),
    publisher: { "@id": ORG_ID },
    creator: { "@id": ORG_ID },
    sameAs: OFFICIAL_SAME_AS,
    description: APP_DESCRIPTION[lang] ?? APP_DESCRIPTION.ko,
  };
}

/**
 * 목록형 페이지 명찰 (홈·섹션 인덱스). `ItemList` 로 "이 페이지에 어떤 글이 있는지"를
 * 기계가 순서대로 읽게 합니다 — AI 가 "Xconda 허브에 무슨 자료가 있나"를 한 번에 파악합니다.
 */
export function listJsonLd({ url, name, description, items = [], siteUrl = DEFAULT_SITE_URL, lang = "ko" }) {
  return {
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: normalizeBrandText(textOf(name)),
    description: normalizeBrandText(textOf(description)),
    inLanguage: ldLanguage(lang),
    isPartOf: { "@id": `${absoluteUrl(siteUrl, "")}#website` },
    publisher: { "@id": ORG_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: item.url,
        name: normalizeBrandText(textOf(item.name)),
      })),
    },
  };
}


/**
 * 글 한 건의 명찰. 블로그 → BlogPosting, 뉴스 → NewsArticle, 공지·가이드 → Article,
 * Q&A → FAQPage(질문=제목, 답변=answerText). 값은 resolveArticleMeta 와 같은 재료로 만듭니다.
 */
export function articleJsonLd({ type, url, headline, description, image, date, dateModified, author, answerText, siteUrl = DEFAULT_SITE_URL }) {
  const base = { publisher: { "@id": ORG_ID }, inLanguage: "ko-KR" };
  if (type === "faq") {
    // Q&A 페이지 명찰 — 질문·답변(FAQPage)에 더해 **작성일·수정일**을 싣습니다(2026-12-11).
    // 예전에는 FAQPage 에 날짜가 없어, AI·검색엔진이 이 답변이 언제 기준인지 알 수 없었습니다.
    // 값 규칙은 Article 과 같습니다 — 수정일이 작성일과 같으면 dateModified 를 넣지 않습니다.
    const faq = {
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      url,
      ...base,
      isPartOf: { "@id": `${absoluteUrl(siteUrl, "")}#website` },
      mainEntity: [
        {
          "@type": "Question",
          name: normalizeBrandText(textOf(headline)),
          acceptedAnswer: {
            "@type": "Answer",
            text: normalizeBrandText(textOf(answerText)) || normalizeBrandText(textOf(description)),
          },
        },
      ],
    };
    if (textOf(image)) faq.image = [textOf(image)];
    if (/^\d{4}-\d{2}-\d{2}/.test(textOf(date))) faq.datePublished = textOf(date).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}/.test(textOf(dateModified))) faq.dateModified = textOf(dateModified).slice(0, 10);
    return faq;
  }
  const article = {
    "@type": type === "blog" ? "BlogPosting" : type === "news" ? "NewsArticle" : "Article",
    "@id": `${url}#article`,
    ...base,
    headline: normalizeBrandText(textOf(headline)),
    description: normalizeBrandText(textOf(description)),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    // 사이트(@graph)와 글을 같은 개체 묶음으로 연결 — 다른 스크립트에 있어도 @id 로 이어집니다.
    isPartOf: { "@id": `${absoluteUrl(siteUrl, "")}#website` },
  };
  if (textOf(image)) article.image = [textOf(image)];
  if (/^\d{4}-\d{2}-\d{2}/.test(textOf(date))) article.datePublished = textOf(date).slice(0, 10);
  // 최신성 신호 — 없으면 AI 가 "이 글이 언제 고쳐졌는지" 판단하지 못합니다.
  if (/^\d{4}-\d{2}-\d{2}/.test(textOf(dateModified))) article.dateModified = textOf(dateModified).slice(0, 10);
  article.author = textOf(author) ? { "@type": "Person", name: normalizeBrandText(textOf(author)) } : { "@id": ORG_ID };
  return article;
}

/**
 * 사용법(가이드) 글의 절차 명찰. 본문 소제목을 단계로 삼아 "무엇을 어떤 순서로 하는지"를
 * 기계가 읽게 합니다. Article 명찰과 나란히 넣습니다(같은 페이지에 둘 다 두는 구성은 허용됩니다).
 * @param {{ url: string, name: string, description?: string, image?: string, date?: string,
 *           author?: string, steps: {name: string, text?: string}[] }} input
 */
export function howToJsonLd({ url, name, description, image, date, author, steps = [] }) {
  const clean = steps
    .map((s) => ({ name: textOf(s.name), text: textOf(s.text) }))
    .filter((s) => s.name);
  if (clean.length < 2) return null; // 단계가 2개 미만이면 HowTo 로 보기 어렵습니다.
  const howTo = {
    "@type": "HowTo",
    "@id": `${url}#howto`,
    name: textOf(name),
    inLanguage: "ko-KR",
    isPartOf: { "@id": `${url}#article` },
    publisher: { "@id": ORG_ID },
    step: clean.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.name,
      ...(s.text ? { text: s.text } : {}),
    })),
  };
  if (textOf(description)) howTo.description = normalizeBrandText(textOf(description));
  if (textOf(image)) howTo.image = textOf(image);
  if (/^\d{4}-\d{2}-\d{2}/.test(textOf(date))) howTo.datePublished = textOf(date).slice(0, 10);
  if (textOf(author)) howTo.author = { "@type": "Person", name: normalizeBrandText(textOf(author)) };
  return howTo;
}


/** 사이트 공통 + 페이지별 명찰을 하나의 @graph 스크립트로 묶습니다. */
export function jsonLdGraph(siteUrl = DEFAULT_SITE_URL, extra = [], lang = "ko") {
  return { "@context": "https://schema.org", "@graph": [...siteJsonLd(siteUrl, lang), ...extra.filter(Boolean)] };
}
