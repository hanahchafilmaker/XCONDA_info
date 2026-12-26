/* =============================================================================
 * 앱 런타임 · 페이지 메타(title · description · canonical · OG · 트위터) 갱신
 * -----------------------------------------------------------------------------
 * 글을 열면 그 글의 값으로, 홈에서는 언어별 사이트 기본값으로 맞춥니다.
 * 처음 받는 HTML 의 값은 빌드 스크립트(scripts/build-seo.mjs)가 이미 글마다 넣어 두므로,
 * 여기서는 "사용자가 목록에서 글을 연" 뒤의 값만 같은 규칙으로 맞춥니다.
 * 규칙 자체(우선순위 · 주소 · 기본 이미지)는 src/content/seo.js 에 있습니다.
 * ========================================================================== */

import { alternateBase, DEFAULT_OG_IMAGE_PATH, HUB_MANUALS_BASE_URL, hubBaseFromPathname, i18nPathsUrl, isProxiedLocalePath, localeEntryUrlMode, localizedUrl, resolveArticleMeta, routePathFor, sectionPageFromPathname, siteAssetBaseFromPathname, siteMetaFor } from "./content/seo";
import type { Entry } from "./content/types";

/** 자산 절대 주소 해석은 순수 로직이라 `content/seo.js` 에 두고 여기서 다시 내보냅니다(테스트용). */
export { hubAssetUrl, pathLanguage } from "./content/seo";

/** 허브가 놓인 기본 경로 (예: "/XCONDA_info/"). 글 주소 부분은 떼어 냅니다. */
export function hubBase(): string {
  return hubBaseFromPathname(window.location.pathname);
}

/** 허브 기준 상대 주소를 현재 출처의 절대 주소로 */
export function hubAbsolute(relative: string): string {
  return new URL(relative, `${window.location.origin}${hubBase()}`).href;
}



/** 번역 페이지 목록(`assets/i18n-paths.json`) 캐시 — 언어별 보기에서 번역 없는 글의
 *  404 주소를 만들지 않게 하는 판정에 씁니다. 부트스트랩에서 미리 받아 둡니다. */
let i18nPathsCache: Record<string, string[]> | null = null;
let i18nPathsLoading = false;

export function prefetchI18nPaths(): void {
  if (i18nPathsCache || i18nPathsLoading || typeof fetch !== "function") return;
  i18nPathsLoading = true;
  try {
    fetch(i18nPathsUrl(), { cache: "force-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data === "object") i18nPathsCache = data as Record<string, string[]>;
      })
      .catch(() => {})
      .finally(() => {
        i18nPathsLoading = false;
      });
  } catch {
    /* noop — 목록이 없어도 현재 출처 주소로 동작합니다 */
  }
}

/** 글의 정식 주소 (주소가 없는 글은 null) */
export function entryUrl(entry: Pick<Entry, "type" | "slug">): string | null {
  const path = routePathFor(entry.type, entry.slug ?? "");
  if (!path) return null;
  // 언어별 보기(/en/ · 프록시 /hub/*)에서 번역이 없는 글은 그 언어 주소에
  // 페이지가 없어 404 가 됩니다 — 원본(한국어) 주소로 보냅니다.
  // 목록을 아직 못 받았으면(캐시 없음) 현재 출처 주소를 유지합니다.
  return localeEntryUrlMode(window.location.pathname, path, i18nPathsCache) === "origin"
    ? new URL(path, HUB_MANUALS_BASE_URL).href
    : hubAbsolute(path);
}

/** 글 공유 주소 — 주소가 있으면 새 주소, 없으면 기존 #post=ID 형식 */
export function shareUrlFor(entry: Pick<Entry, "id" | "type" | "slug">): string {
  const url = entryUrl(entry);
  return url ?? `${hubAbsolute("")}#post=${encodeURIComponent(entry.id)}`;
}

/** 홈 주소 */
export const homeUrl = (): string => hubAbsolute("");

const defaultImage = (): string => hubAbsolute(DEFAULT_OG_IMAGE_PATH);

function upsert(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

type HeadValues = {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogType: "website" | "article";
  image: string;
  url: string;
};

function applyHead(v: HeadValues) {
  document.title = v.title;
  upsert("name", "description", v.description);
  upsert("property", "og:type", v.ogType);
  upsert("property", "og:title", v.ogTitle);
  upsert("property", "og:description", v.ogDescription);
  upsert("property", "og:image", v.image);
  upsert("property", "og:url", v.url);
  upsert("name", "twitter:title", v.ogTitle);
  upsert("name", "twitter:description", v.ogDescription);
  upsert("name", "twitter:image", v.image);
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = v.url;
  // 정적 HTML의 번역 링크를 다른 글에 남기지 않도록 경로별 매니페스트로 갱신합니다.
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
  const addAlternate = (language: string, href: string) => {
    document.head.querySelectorAll(`link[rel="alternate"][hreflang="${language}"]`).forEach((el) => el.remove());
    const el = document.createElement("link");
    el.rel = "alternate";
    el.hreflang = language;
    el.href = href;
    document.head.appendChild(el);
  };
  // 기준은 언어 조각을 뗀 실제 사이트 주소 — 프록시(/hub/) 주소로 만들면 /hub/ja/ 같은 404 가 됩니다.
  const alt = alternateBase(v.url, window.location);
  const base = alt?.site ?? hubAbsolute("");
  const path = alt?.path ?? null;
  const koUrl = path === null ? v.url : localizedUrl(base, "ko", path);
  addAlternate("ko", koUrl);
  addAlternate("x-default", koUrl);
  if (path !== null && typeof fetch === "function") {
    // 프록시(`/hub/*`) 아래에서는 `/hub/assets/*` 가 404 → 앱 셸 HTML 이라 JSON 이 아닙니다.
    // 같은 저장소 자산은 원본 도메인 절대 주소로 읽습니다(hubAssetUrl 과 같은 규칙).
    fetch(i18nPathsUrl())
      .then((response) => response.ok ? response.json() : {})
      .then((paths: Record<string, string[]>) => {
        // 이전 요청이 늦게 도착해 현재 페이지를 덮어쓰지 않도록 합니다.
        if (document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href !== v.url) return;
        for (const [code, hreflang] of [["en", "en"], ["ja", "ja"], ["zh", "zh-Hans"]]) {
          if (Array.isArray(paths[code]) && paths[code].includes(path)) addAlternate(hreflang, localizedUrl(base, code, path));
        }
      }).catch(() => {});
  }
}

/**
 * 홈의 정식 주소. 번역 홈(`/ja/` 등)은 사람을 `/?lang=ja` 앱으로 넘기므로, 그 화면의 정식 주소는
 * 한국어 루트가 아니라 원래의 언어 홈입니다. 프록시(`/hub/`)는 그 자체가 영어 홈입니다.
 */
function homeCanonical(addressLang: string | null): string {
  if (!addressLang || addressLang === "ko" || isProxiedLocalePath(window.location.pathname)) return homeUrl();
  const site = `${window.location.origin}${siteAssetBaseFromPathname(window.location.pathname)}`;
  return localizedUrl(site, addressLang === "zh-CN" ? "zh" : addressLang, "");
}

/** 홈 화면 — 언어별 사이트 기본 메타. `addressLang` 은 주소가 정해 준 언어(없으면 null). */
export function applySiteMeta(target: string, options: { dropArticleLd?: boolean; addressLang?: string | null } = {}): void {
  if (typeof document === "undefined") return;
  // 글별 구조화 데이터(JSON-LD)는 정적 페이지가 기준입니다. 홈으로 돌아오면 이전 글의
  // 명찰이 남지 않게 걷어 냅니다(사이트 공통 명찰은 data-article-jsonld 가 없어 유지됨).
  if (options.dropArticleLd ?? true) document.head.querySelectorAll("script[data-article-jsonld]").forEach((el) => el.remove());
  const m = siteMetaFor(target);
  // `/post/` 같은 섹션 목록 주소에서는 그 목록 자신이 정식 주소입니다.
  // (홈 주소로 덮어쓰면 정적 페이지의 canonical 과 어긋납니다 — 빌드와 같은 규칙 유지)
  const section = sectionPageFromPathname(window.location.pathname);
  applyHead({
    title: m.title,
    description: m.description,
    ogTitle: m.ogTitle,
    ogDescription: m.ogDescription,
    ogType: "website",
    image: defaultImage(),
    url: section ? hubAbsolute(`${section.prefix}/`) : homeCanonical(options.addressLang ?? null),
  });
}

/** 글 상세 — 글별 제목 · 설명 · 이미지 · 주소 */
export function applyArticleMeta(entry: Entry): void {
  if (typeof document === "undefined") return;
  const meta = resolveArticleMeta(
    {
      title: entry.title,
      summary: entry.summary,
      seoTitle: entry.seoTitle,
      seoDescription: entry.seoDescription,
      cover: entry.cover,
      ogImage: entry.ogImage,
      date: entry.date,
      type: entry.type,
    },
    { defaultImageUrl: defaultImage() }
  );
  // 서버 JSON-LD의 @id 경로로 일치 여부를 확인합니다. 도메인과 프록시 접두사는 다를 수 있습니다.
  // 본문에 우연히 다른 글 URL이 등장해도 잘못된 명찰이 남지 않도록 JSON을 파싱합니다.
  const route = entry.slug ? routePathFor(entry.type, entry.slug) : null;
  document.head.querySelectorAll("script[data-article-jsonld]").forEach((el) => {
    try {
      const id = JSON.parse(el.textContent ?? "")["@id"];
      const pathname = new URL(id).pathname;
      if (!route || !pathname.endsWith(`/${route}`)) el.remove();
    } catch {
      el.remove();
    }
  });
  applyHead({
    title: meta.title,
    description: meta.description,
    ogTitle: meta.ogTitle,
    ogDescription: meta.ogDescription,
    ogType: "article",
    // 루트 상대 커버(동기가 받아 둔 뉴스 링크 og:image 등)는 공유 메타에 쓰기 전에 절대 주소로
    image: meta.image.startsWith("/") ? hubAbsolute(meta.image.slice(1)) : meta.image,
    url: entryUrl(entry) ?? homeUrl(),
  });
}
