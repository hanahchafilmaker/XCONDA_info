/**
 * Runtime smoke test: builds the real app as a classic IIFE bundle, executes it
 * in jsdom, and asserts the page mounts with every section rendered.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const here = path.dirname(fileURLToPath(import.meta.url));
const bundle = fs.readFileSync(path.join(here, "../dist-test/app.js"), "utf8");

const problems = [];
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => {
  // 언어 전환은 Google 번역 쿠키 + window.location.reload (jsdom 은 네비게이션 불가 — 기대되는 오류)
  if (/Not implemented: (window\.location\.reload|navigation to another Document)/.test(String(e?.message ?? e))) return;
  problems.push(`jsdomError: ${e.message}`);
});
vc.on("error", (...a) => problems.push(`console.error: ${a.join(" ")}`));

const dom = new JSDOM(
  `<!doctype html><html lang="ko" class="scroll-smooth"><head><meta charset="utf-8">
   <title>t</title><meta name="description" content=""><meta property="og:title" content="">
   <meta property="og:description" content=""></head><body><div id="root"></div></body></html>`,
  {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "http://localhost/dev.html",
    virtualConsole: vc,
    // jsdom 기본 UA 에는 `jsdom/` 이 들어가 앱이 **크롤러**로 판정하고 한국어 원문·정적 셸만
    // 그립니다(`isCrawlerUA`). 그러면 "사람에게 보이는 화면" 을 검사할 수 없으므로,
    // 실제 Chrome UA 로 고정합니다(2026-11-30).
    beforeParse(window) {
      Object.defineProperty(window.navigator, "userAgent", {
        value: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36",
        configurable: true,
      });
    },
  },
);

const { window } = dom;

// --- minimal polyfills the app expects from a real browser ---
class IO {
  constructor(cb) { this.cb = cb; }
  observe(el) { this.cb([{ isIntersecting: true, target: el }], this); }
  unobserve() {}
  disconnect() {}
}
window.IntersectionObserver = IO;
window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
window.scrollTo = () => {};
// jsdom 은 HTMLMediaElement 재생을 구현하지 않습니다. 그대로 두면 `video.play()` 가
// **undefined 를 돌려주고** `play().catch(...)` 가 TypeError 로 터져 앱이 마운트되지 않습니다
// (2026-11-30 main 빌드 실패의 원인 — 배지 아바타의 WebM 이 첫 렌더에 붙습니다).
// 실제 브라우저와 같이 Promise 를 돌려주도록 채웁니다.
window.HTMLMediaElement.prototype.play = function play() {
  return Promise.resolve();
};
window.HTMLMediaElement.prototype.pause = function pause() {};
window.HTMLMediaElement.prototype.load = function load() {};
Object.defineProperty(window.HTMLElement.prototype, "scrollIntoView", { value() {}, writable: true });
// jsdom has no Element.prototype.scrollTo — the article modal scrolls its body to the top on open.
Object.defineProperty(window.HTMLElement.prototype, "scrollTo", { value() {}, writable: true });

const script = window.document.createElement("script");
script.textContent = bundle;
window.document.body.appendChild(script);

await new Promise((r) => setTimeout(r, 1500));

const doc = window.document;
const q = (s) => doc.querySelector(s);
const qa = (s) => [...doc.querySelectorAll(s)];

/* ---------- interaction phase ---------- */
const click = (el) => el?.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

// 허브 개편 시안(2026-12-23) 히어로: 다크 질문 프롬프트 + 스티키 5탭.
if (!/무엇이 궁금하신가요|What can we help you find/.test(q('#top h1')?.textContent ?? '')) throw new Error('Hub final hero missing');
if (!q('#top[data-home-design="hub-final-20261223"]')) throw new Error('Hub final design marker missing');
if (q('#top textarea')?.placeholder.includes('hub.')) throw new Error('Untranslated hero placeholder');
const pillTabs = qa('[data-pill-nav] [data-pill-tab]');
const expectedTabs = ['notices', 'news', 'blog', 'guides', 'faq'];
if (JSON.stringify(pillTabs.map((el) => el.getAttribute('data-pill-tab'))) !== JSON.stringify(expectedTabs) ||
    pillTabs.some((el) => !doc.getElementById(el.getAttribute('data-pill-tab')))) {
  throw new Error(`Pill nav missing or invalid: ${pillTabs.map((el) => el.getAttribute('data-pill-tab')).join(', ')}`);
}
// 추천 질문 칩은 질문창에 글만 채우고, 화살표를 눌러야 패널이 열리며 전송됩니다.
// 기본 언어(EN/KO)에 따라 칩 문구가 다르므로 제목 키워드로 찾습니다.
if (qa('#top [data-hero-chip]').length !== 4) throw new Error('Hero quick chips missing');
click(qa('#top [data-hero-chip]').find((button) => /Flex ?Board|플렉스보드/.test(button.textContent ?? '')));
await new Promise((resolve) => setTimeout(resolve, 300));
if (!/How to use Flex Board|플렉스보드 사용법/.test(q('#top textarea')?.value ?? '')) throw new Error('Hero quick chip did not fill the prompt');
if (q('[data-testid="chat-user-msg"]')) throw new Error('Hero quick chip should not send by itself');
click(q('[data-testid="hero-ai-open"]'));
await new Promise((resolve) => setTimeout(resolve, 300));
if (!/How to use Flex Board|플렉스보드 사용법/.test(q('[data-testid="chat-user-msg"]')?.textContent ?? '')) throw new Error('Hero send button did not send the filled question');
if (q('#top textarea')?.value) throw new Error('Hero prompt should be empty after sending');
click(q('[data-testid="chat-close"]'));
await new Promise((resolve) => setTimeout(resolve, 150));

// 1) open the unified search overlay via the header trigger
const searchBtn = qa("header button").find((b) => /검색|Search/.test(b.textContent ?? ""));
click(searchBtn);
await new Promise((r) => setTimeout(r, 400));

const overlay = q("[data-search-dialog]");
const searchInput = overlay?.querySelector('input[type="text"], input:not([type])');
const hitsIdle = overlay ? overlay.querySelectorAll("[cmdk-item]").length : 0;

// 2) type a term that actually exists in the data and confirm it narrows results
const firstHitTitle = overlay?.querySelector("[data-search-title]")?.textContent?.trim() ?? "";
const term = firstHitTitle.slice(0, 4);
if (searchInput && term) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(searchInput, term);
  searchInput.dispatchEvent(new window.Event("input", { bubbles: true }));
}
await new Promise((r) => setTimeout(r, 400));
const hitsFiltered = overlay ? overlay.querySelectorAll("[cmdk-item]").length : 0;

// 3) close with Escape
window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
await new Promise((r) => setTimeout(r, 300));
const overlayClosed = !q("[data-search-dialog]");

// 4) switch language to Korean and confirm copy changes
const koBtn = qa("header button").find((b) => b.getAttribute("data-lang-target") === "ko");
click(koBtn);
await new Promise((r) => setTimeout(r, 400));
const h1AfterKo = q("h1")?.textContent?.trim().slice(0, 60) ?? null;
// 하단 안내 상자(CTA)는 시안에 없어 뺐습니다(2026-12-24) — 푸터 바로 앞은 본문(main)입니다.
const checkClosingCopy = () => {
  if (q("footer")?.previousElementSibling?.id !== "main") throw new Error("Nothing should sit between main and the footer");
};
checkClosingCopy();

// 4b) 글로벌(EN) 화면의 문의처는 cubeberry.ai 창구를 안내한다 — 도메인·메일 분리(2026-11-27).
//     확인 후 다시 한국어로 돌려 이후 검사(한국어 화면 기준)를 그대로 이어 갑니다.
const enBtn = qa("header button").find((b) => b.getAttribute("data-lang-target") === "en");
click(enBtn);
await new Promise((r) => setTimeout(r, 400));
checkClosingCopy();
const contactEmailsEn = qa('#faq a[href^="mailto:"], footer a[href^="mailto:"]').map((a) => a.getAttribute("href"));
click(koBtn);
await new Promise((r) => setTimeout(r, 400));

// 5) open a blog post and confirm the article modal shows the author byline
const blogCard = qa("#blog article a")[0];
click(blogCard);
await new Promise((r) => setTimeout(r, 500));
const modal = q('div[role="dialog"][aria-modal="true"]');
const modalByline = modal?.querySelector("[data-byline]")?.getAttribute("data-byline") ?? null;
const modalProductLink = modal?.querySelector('[data-cta="bottom"] a[href^="https://www.xconda.ai/"][href*="utm_source=hub"]')?.textContent?.trim() ?? null;
window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
await new Promise((r) => setTimeout(r, 300));

// 6) YouTube 링크가 있는 뉴스를 열면 상단에 바로 재생 플레이어(iframe) 가 뜬다
const ytNewsCard = qa("#news article a").find((b) => /Turn/.test(b.textContent ?? ""));
click(ytNewsCard);
await new Promise((r) => setTimeout(r, 500));
const ytFrame = q('div[role="dialog"][aria-modal="true"] iframe[src*="youtube.com/embed/"]');
const ytFrameSrc = ytFrame?.getAttribute("src") ?? null;
window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
await new Promise((r) => setTimeout(r, 300));

const interactions = {
  searchOpened: !!overlay,
  term,
  hitsIdle,
  hitsFiltered,
  overlayClosedOnEsc: overlayClosed,
  h1AfterKo,
  koreanActive: qa('header button[aria-pressed="true"]').some((b) => b.getAttribute("data-lang-target") === "ko"),
  ytFrameSrc,
};

const EXPECTED_ORDER = ["top", "notices", "news", "blog", "guides", "faq"];
// 툴사용법은 접지 않고 카드 25개를 모두 보여 줍니다(글 내용은 smoke-html-guides 가 검사).

const sections = EXPECTED_ORDER.map((id) => ({
  id,
  present: !!doc.getElementById(id),
}));

// 실제 DOM 순서가 요청된 섹션 순서(공지 → 뉴스 → 블로그 → 툴사용법 → Q&A)와 일치하는지 확인
const renderedOrder = qa("main section[id], footer section[id], section[id]")
  .map((el) => el.id)
  .filter((id) => EXPECTED_ORDER.includes(id));
const orderOk = JSON.stringify(renderedOrder.slice(0, EXPECTED_ORDER.length)) === JSON.stringify(EXPECTED_ORDER);

const result = {
  mounted: (q("#root")?.children.length ?? 0) > 0,
  h1: q("h1")?.textContent?.trim().slice(0, 70) ?? null,
  sections,
  renderedOrder,
  orderOk,
  counts: {
    guideCards: qa("#guides [data-guide-card]").length,
    noticeSlides: qa("#notices .hub-banner-slide").length,
    newsItems: qa("#news article").length,
    newsThumbnails: qa("#news article img").length,
    newsTiles: qa("#news article [data-news-tile]").length,
    blogCards: qa("#blog article").length,
    blogThumbnails: qa("#blog article img").length,
    blogBylines: qa("#blog article [data-byline]").length,
    modalByline,
    modalProductLink,
    faqItems: qa("#faq button[aria-expanded]").length,
  },
  voltPaletteActive: !!q("[class*='text-hub-accent'], [class*='text-volt-400']"),
  legacyPaletteLeft: qa("[class*='text-fuchsia-'], [class*='bg-brand'], [class*='gradient-border']").length,
  footer: !!q("footer"),
  closingProductLink: !!q('footer a[href^="https://www.xconda.ai"]'),
  langToggleButtons: qa("button[aria-pressed]").length,
  // 언어 코드(KO/EN/JA/ZH)는 Google 번역기 오역(WHO/IN/AND) 대상이므로
  // notranslate 스팬으로 보호된 상태여야 합니다.
  langCodeTexts: qa("header button[aria-pressed] > span.notranslate").map((s) => s.textContent?.trim()),
  syncStatus: !!q('footer [aria-live="polite"]'), // 동기화 문구는 12/31 부터 화면에서 뺐습니다(없어야 정상)
  // 문의 메일 — 한국어 화면은 한국(cuberry.kr), 영어(글로벌) 화면은 cubeberry.ai 창구
  contactEmails: qa('#faq a[href^="mailto:"], footer a[href^="mailto:"]').map((a) => a.getAttribute("href")),
  contactEmailsEn,
};

console.log(JSON.stringify({ result, interactions, problems: problems.slice(0, 20) }, null, 2));

const fail = [];
if (!result.mounted) fail.push("app did not mount");
if (!result.orderOk) fail.push(`section order wrong: ${result.renderedOrder.join(" → ")}`);
for (const s of sections) if (!s.present) fail.push(`missing section #${s.id}`);
if (result.counts.guideCards !== 16) fail.push(`guide cards: ${result.counts.guideCards} (expected 16 while folded)`);
if (result.counts.newsItems < 3) fail.push(`news items missing: ${result.counts.newsItems}`);
// 뉴스 강화: 썸네일(이미지) · 이미지 없는 행의 채널 타일이 모두 나와야 합니다
if (!result.counts.newsThumbnails) fail.push("news cards render no thumbnail <img>");
if (!result.counts.newsTiles) fail.push("news cards render no channel tile for image-less items");
if (result.counts.blogCards < 3) fail.push(`blog cards missing: ${result.counts.blogCards}`);
if (!result.counts.blogThumbnails) fail.push("blog cards render no thumbnail <img>");
if (result.counts.blogBylines < 3) fail.push(`blog cards missing author byline: ${result.counts.blogBylines}`);
if (!modalByline) fail.push("article modal did not show the author byline");
if (!modalProductLink) fail.push("article modal did not link back to Xconda");
if (ytFrameSrc !== "https://www.youtube.com/embed/xconda360cm") {
  fail.push(`news modal did not embed the YouTube player: ${ytFrameSrc}`);
}
if (!result.closingProductLink) fail.push("footer did not link to Xconda");
if (!result.voltPaletteActive) fail.push("volt palette not applied");
if (result.legacyPaletteLeft > 0) fail.push("legacy palette classes still present");
if (!result.footer) fail.push("footer missing");
if (result.syncStatus) fail.push("the removed Notion sync status is back in the footer");
if (!interactions.searchOpened) fail.push("search overlay did not open");
if (!interactions.hitsIdle) fail.push("search overlay returned no results");
if (interactions.hitsFiltered > interactions.hitsIdle) fail.push("search filter did not narrow results");
if (!interactions.overlayClosedOnEsc) fail.push("Escape did not close search overlay");
if (!interactions.koreanActive) fail.push("language toggle did not switch to KO");
if (JSON.stringify(result.langCodeTexts) !== JSON.stringify(["EN", "한글", "日本語", "中文"])) {
  fail.push(`language codes missing or not notranslate-protected: ${JSON.stringify(result.langCodeTexts)}`);
}
if (!/[가-힣]/.test(interactions.h1AfterKo ?? "")) fail.push("hero copy did not become Korean");
// 문의처는 시장을 따릅니다 — 도메인·메일 분리(2026-11-27). 스모크는 한국어 화면이라 cuberry.kr 입니다.
if (result.contactEmails.length < 2 || result.contactEmails.some((h) => h !== "mailto:cubeberry@cuberry.kr")) {
  fail.push(`contact email must be cubeberry@cuberry.kr on KO screen (Q&A + footer): ${JSON.stringify(result.contactEmails)}`);
}
// 영어 화면(글로벌) 은 product@cubeberry.ai 입니다.
if (result.contactEmailsEn.length < 2 || result.contactEmailsEn.some((h) => h !== "mailto:product@cubeberry.ai")) {
  fail.push(`contact email must be product@cubeberry.ai on EN screen (Q&A + footer): ${JSON.stringify(result.contactEmailsEn)}`);
}
// 랜딩 뉴스 섹션의 "Notion" 연결 카드는 숨김 (노션 원본 DB 링크를 랜딩에 노출하지 않음)
const notionCards = doc.querySelectorAll('#news a[href*="notion.site"], #news a[href*="notion.so"]').length;
if (notionCards > 0) fail.push(`Notion connect card still shown in #news (${notionCards})`);
if (problems.length) fail.push("runtime errors present");

window.close();
if (fail.length) {
  console.error("\nFAIL:\n - " + fail.join("\n - "));
  process.exit(1);
}
console.log("\nPASS — app mounts, all sections render, no runtime errors.");
