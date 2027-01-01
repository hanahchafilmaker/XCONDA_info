/* =============================================================================
 * 툴사용법 글의 자기 주소 — /guide/{slug}/ (첫걸음 글은 /notice/first-steps/)
 * -----------------------------------------------------------------------------
 * 글은 노션이 아니라 src/content/stepGuides.*.json 에 있습니다. build-seo.mjs 가 노션 글 페이지를
 * 만든 다음 이 함수를 불러, 같은 틀로 네 언어 페이지를 더하고 사이트맵과 언어별 주소 목록에 넣습니다.
 *
 *   /guide/flexboard/                     한국어. 앱이 열리면 글 창이 바로 뜹니다.
 *   /ja/guide/flexboard/ · /zh/guide/…    검색엔진은 글 전체를 읽고, 사람은 /guide/flexboard/?lang=ja 로 갑니다.
 *   /en/guide/flexboard/                  www.xconda.ai/hub/guide/flexboard/ 로 보이는 영어 페이지. 앱이 그 자리에서 열립니다.
 * ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CRAWLER_UA_RE, DEFAULT_SITE_URL, SITE_LANGS, absoluteUrl, articleJsonLd, escapeHtml, escapeXml, howToJsonLd,
  hreflangAlternates, jsonLdGraph, localeBaseUrl, localizedUrl, routePathFor,
} from "../src/content/seo.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CODES = ["ko", "en", "ja", "zh"];
const LABEL = {
  ko: { home: "Xconda허브", list: "툴 사용법", notices: "공지사항", langs: "다른 언어로 읽기", more: "이전 글, 다음 글", open: "Xconda에서 써 보기", all: "툴사용법 글" },
  en: { home: "Xconda Hub", list: "Guides", notices: "Notices", langs: "Read in another language", more: "Previous and next guides", open: "Try it in Xconda", all: "Step-by-step guides" },
  ja: { home: "Xconda Hub", list: "ツールの使い方", notices: "お知らせ", langs: "ほかの言語で読む", more: "前の記事、次の記事", open: "Xcondaで使ってみる", all: "ツールの使い方の記事" },
  zh: { home: "Xconda Hub", list: "工具指南", notices: "公告", langs: "用其他语言阅读", more: "上一篇、下一篇", open: "去 Xconda 试试", all: "工具指南文章" },
};

/** 네 언어의 글. 화면(clip, pack)은 뺍니다. */
export function loadStepGuides(root = ROOT) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, "src/content", name), "utf8"));
  const base = read("stepGuides.data.json");
  const text = { en: read("stepGuides.en.json"), ja: read("stepGuides.ja.json"), zh: read("stepGuides.zh.json") };
  // 고친 날짜는 앱과 같은 값을 씁니다(src/content/stepGuides.ts).
  const updated = /const UPDATED = "(\d{4}-\d{2}-\d{2})"/.exec(fs.readFileSync(path.join(root, "src/content/stepGuides.ts"), "utf8"))?.[1] ?? "";
  return base.map((g) => ({
    slug: g.slug, type: g.notice ? "notice" : "guide", url: g.url, date: updated,
    text: Object.fromEntries(CODES.map((code) => {
      const t = code === "ko" ? {} : text[code].find((o) => o.slug === g.slug) ?? {};
      return [code, { title: t.title ?? g.title, lead: t.lead ?? g.lead, steps: g.steps.map((s, i) => ({ ...s, ...t.steps?.[i] })) }];
    })),
  }));
}

/** 공유할 때 보이는 그림. 그림에 글자가 있는 것은 언어별 파일을 씁니다. */
export function stepGuideImage(slug, code, root = ROOT) {
  const local = `assets/guides/steps/og/${slug}-${code}.jpg`;
  return code !== "ko" && fs.existsSync(path.join(root, local)) ? local : `assets/guides/steps/og/${slug}.jpg`;
}

const paragraphs = (text) => String(text).split("\n").filter((q) => q.trim()).map((q) => `<p>${escapeHtml(q.trim())}</p>`).join("");
const oneLine = (text) => String(text).replace(/\s+/g, " ").trim();

function bodyHtml({ guide, guides, code, site, route }) {
  const t = guide.text[code];
  const ui = LABEL[code];
  const at = guides.indexOf(guide);
  const near = [guides[at - 1], guides[at + 1]].filter(Boolean);
  return [
    `<div id="root"><main class="seo-article" data-lang="${code}" data-step-guide-page="${guide.slug}">`,
    `<nav aria-label="breadcrumb"><a href="../../">${escapeHtml(ui.home)}</a> / <a href="../">${escapeHtml(guide.type === "notice" ? ui.notices : ui.list)}</a></nav>`,
    `<nav class="seo-langs" aria-label="${escapeHtml(ui.langs)}">`,
    ...SITE_LANGS.filter((l) => CODES.includes(l.code)).map((l) => l.code === code
      ? `<strong aria-current="true">${escapeHtml(l.name)}</strong>`
      : `<a href="${escapeHtml(localizedUrl(site, l.code, route))}" hreflang="${escapeHtml(l.hreflang)}">${escapeHtml(l.name)}</a>`),
    `</nav>`,
    `<article>`,
    `<h1>${escapeHtml(t.title)}</h1>`,
    `<p class="seo-meta"><time datetime="${guide.date}">${guide.date}</time></p>`,
    `<figure class="seo-cover"><img src="${escapeHtml(absoluteUrl(site, stepGuideImage(guide.slug, code)))}" alt="${escapeHtml(t.title)}" width="1200" height="630"></figure>`,
    paragraphs(t.lead),
    ...t.steps.map((s) => [
      s.part ? `<h2>${escapeHtml(s.part)}</h2>${paragraphs(s.partDesc ?? "")}` : "",
      `<h3>${escapeHtml(/^\d+$/.test(s.num) ? `${Number(s.num)}. ${s.title}` : s.title)}</h3>`,
      s.where ? `<p class="seo-meta">${escapeHtml(s.where)}</p>` : "",
      paragraphs(s.desc),
    ].join("")),
    guide.url ? `<p class="seo-cta"><a href="${escapeHtml(guide.url)}">${escapeHtml(ui.open)}</a></p>` : "",
    `</article>`,
    `<nav class="seo-related" aria-label="${escapeHtml(ui.more)}"><h2>${escapeHtml(ui.more)}</h2><ul>`,
    ...near.map((g) => `<li><a href="../../${routePathFor(g.type, g.slug)}">${escapeHtml(g.text[code].title)}</a></li>`),
    `</ul></nav>`,
    `</main></div>`,
  ].filter(Boolean).join("\n");
}

/** 일본어, 중국어 페이지: 사람은 움직이는 화면이 나오는 앱 주소로 보냅니다. 검색엔진은 그대로 둡니다. */
function appEntryScript(site, code, route) {
  const to = JSON.stringify({ path: new URL(absoluteUrl(site, route)).pathname, lang: code === "zh" ? "zh-CN" : code }).replace(/</g, "\\u003c");
  return `    <script data-hub-entry>(function(){if(${CRAWLER_UA_RE}.test(typeof navigator==="undefined"?"":navigator.userAgent))return;var c=${to};var u=new URL(location.href);u.pathname=c.path;u.searchParams.set("lang",c.lang);location.replace(u.href)})();</script>`;
}

/**
 * build-seo.mjs 의 결과(파일 목록)에 툴사용법 페이지를 더합니다.
 * `tools` 는 build-seo.mjs 의 틀 만드는 함수들입니다(서로 불러오지 않게 넘겨받습니다).
 * @returns {number} 만든 페이지 수
 */
export function addStepGuidePages(result, { template, guides = loadStepGuides(), tools }) {
  const { files } = result;
  const site = result.siteUrl ?? DEFAULT_SITE_URL;
  const { applyHead, applyHtmlLang, headBlock, injectRoot, movedHostScript, staticOnlyTemplate, absoluteAssetRefs } = tools;
  const taken = guides.filter((g) => files.has(`${routePathFor(g.type, g.slug)}index.html`));
  if (taken.length) throw new Error(`노션 글과 주소가 겹칩니다: ${taken.map((g) => g.slug).join(", ")}`);

  const plain = absoluteAssetRefs(staticOnlyTemplate(template), site);
  // 홈이 만들어진 언어만 만듭니다(번역 파일이 없는 언어의 페이지를 혼자 만들지 않게).
  const codes = CODES.filter((code) => code === "ko" || files.has(`${code}/index.html`));
  const mapUrls = new Map([["sitemap.xml", []]]);
  let count = 0;
  for (const guide of guides) {
    const route = routePathFor(guide.type, guide.slug);
    for (const code of codes) {
      const lang = SITE_LANGS.find((l) => l.code === code);
      const t = guide.text[code];
      const url = localizedUrl(site, code, route);
      const image = absoluteUrl(site, stepGuideImage(guide.slug, code));
      const description = oneLine(t.lead);
      const moved = code !== "ko" && Boolean(localeBaseUrl(code));
      const articleLd = { "@context": "https://schema.org", ...articleJsonLd({ type: guide.type, url, headline: t.title, description, image, date: guide.date, dateModified: "", author: "", answerText: "", siteUrl: site }), inLanguage: lang.hreflang };
      const howToLd = howToJsonLd({ url, name: t.title, description, image, date: guide.date, author: "", steps: t.steps.slice(1).map((s) => ({ name: s.title, text: oneLine(s.desc) })) });
      if (howToLd) howToLd.inLanguage = lang.hreflang;
      const head = [
        headBlock({
          title: `${t.title} | ${LABEL[code].home}`, description, url, ogType: "article", ogTitle: t.title, ogDescription: description,
          siteName: LABEL[code].home, image, publishedTime: guide.date, ogLocale: lang.ogLocale,
          alternates: hreflangAlternates(site, route, codes), siteLd: jsonLdGraph(site, [], code), articleLd, howToLd,
        }),
        moved ? `    ${movedHostScript(site, url)}` : code === "ko" ? "" : appEntryScript(site, code, route),
      ].filter(Boolean).join("\n");
      const page = code === "ko" ? template : moved ? staticOnlyTemplate(template, { keepApp: true }) : plain;
      files.set(`${lang.prefix}${route}index.html`, applyHtmlLang(injectRoot(applyHead(page, head), bodyHtml({ guide, guides, code, site, route })), lang.htmlLang));
      const map = moved ? `${lang.prefix}sitemap.xml` : "sitemap.xml";
      if (!mapUrls.has(map)) mapUrls.set(map, []);
      mapUrls.get(map).push(`  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${guide.date}</lastmod>\n  </url>`);
      count += 1;
    }
  }

  for (const [file, urls] of mapUrls) {
    if (urls.length && files.has(file)) files.set(file, files.get(file).replace("</urlset>", () => `${urls.join("\n")}\n</urlset>`));
  }
  // 앱이 "이 언어 주소가 있나"를 확인하는 목록
  const list = files.has("assets/i18n-paths.json") ? JSON.parse(files.get("assets/i18n-paths.json")) : null;
  if (list) {
    for (const code of codes) if (list[code]) list[code] = [...new Set([...list[code], ...guides.map((g) => routePathFor(g.type, g.slug))])];
    files.set("assets/i18n-paths.json", `${JSON.stringify(list, null, 2)}\n`);
  }
  // 목록 페이지(/guide/)에서 글로 가는 링크 — 검색엔진이 찾아올 길입니다.
  for (const code of codes) {
    const file = `${code === "ko" ? "" : `${code}/`}guide/index.html`;
    const html = files.get(file);
    if (!html) continue;
    const items = guides.filter((g) => g.type === "guide").map((g) => `<li><a href="./${g.slug}/">${escapeHtml(g.text[code].title)}</a></li>`).join("");
    const at = html.lastIndexOf("</main>");
    files.set(file, `${html.slice(0, at)}<section data-step-guide-list><h2>${escapeHtml(LABEL[code].all)}</h2><ul>${items}</ul></section>\n${html.slice(at)}`);
  }
  // AI 도우미용 안내문
  for (const code of codes) {
    const file = `${code === "ko" ? "" : `${code}/`}llms.txt`;
    if (!files.has(file)) continue;
    const lines = guides.map((g) => `- [${g.text[code].title.replace(/\[|\]/g, (m) => `\\${m}`)}](${localizedUrl(site, code, routePathFor(g.type, g.slug))}): ${oneLine(g.text[code].lead)}`);
    files.set(file, `${files.get(file).trimEnd()}\n\n## ${LABEL[code].all}\n\n${lines.join("\n")}\n`);
  }
  return count;
}
