/* 빌드한 앱으로 툴사용법을 확인합니다 — 카드 25개, 네 언어의 글, 이전 글·다음 글, 공유 링크, 화면 데이터 주소. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundle = fs.readFileSync(path.join(ROOT, "dist-test/app.js"), "utf8");
const guides = JSON.parse(fs.readFileSync(path.join(ROOT, "src/content/stepGuides.data.json"), "utf8"));
const tools = guides.filter((guide) => !guide.notice);
const HUB_ASSET_BASE = "https://hub.xconda.ai/";
const guideLang = { ko: "ko", en: "en", ja: "ja", "zh-CN": "zh" };
const textOf = (lang) => (lang === "ko" ? guides : JSON.parse(fs.readFileSync(path.join(ROOT, `src/content/stepGuides.${lang}.json`), "utf8")));
const flat = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const expect = (condition, message) => { if (!condition) throw new Error(message); };
async function eventually(condition, message) {
  const deadline = Date.now() + 1500;
  while (!condition() && Date.now() < deadline) await wait(25);
  expect(condition(), message);
}

async function openApp(url, snapshot) {
  const errors = [];
  const packs = [];
  const copies = [];
  const popups = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (error) => errors.push(error.message));
  vc.on("error", (...args) => errors.push(args.join(" ")));
  const dom = new JSDOM('<!doctype html><html><head><title>test</title></head><body><div id="root"></div></body></html>', {
    url,
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      Object.defineProperty(window.navigator, "userAgent", { value: "Mozilla/5.0 Chrome/130.0 Safari/537.36", configurable: true });
      Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async (text) => copies.push(text) }, configurable: true });
      window.open = (...args) => { popups.push(args); return null; };
      window.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe(el) { this.cb([{ isIntersecting: true, target: el }], this); } unobserve() {} disconnect() {} };
      window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      window.scrollTo = () => {};
      Object.defineProperty(window.HTMLElement.prototype, "scrollIntoView", { value() {}, writable: true });
      Object.defineProperty(window.HTMLElement.prototype, "scrollTo", { value() {}, writable: true });
      // jsdom 은 미디어 재생을 구현하지 않습니다 — `play()` 가 undefined 를 돌려줘
      // `play().catch` 가 터지고 런타임 오류로 잡힙니다(2026-11-30). 실제 브라우저처럼 Promise.
      window.HTMLMediaElement.prototype.play = function play() { return Promise.resolve(); };
      window.HTMLMediaElement.prototype.pause = function pause() {};
      // jsdom 은 그림을 그리지 못합니다. 화면 데이터는 주소만 모으고, 그리기는 실제 브라우저 검사(test:ui)가 봅니다.
      window.HTMLCanvasElement.prototype.getContext = () => null;
      window.fetch = async (input) => {
        const target = String(input);
        if (target.includes("/assets/guides/steps/packs/")) packs.push(target);
        if (!snapshot || !target.includes("notion-content.json")) return { ok: false, status: 404, json: async () => ({}) };
        return { ok: true, status: 200, json: async () => snapshot };
      };
    },
  });
  const { window } = dom;
  const script = window.document.createElement("script");
  script.textContent = bundle;
  window.document.body.append(script);
  await wait(600);
  return { window, doc: window.document, errors, copies, popups, packs };
}

const click = (window, element) => {
  expect(!!element, "missing click target");
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
};
const noDrive = (doc, where) => {
  const urls = [...doc.querySelectorAll("[src], [href]")].flatMap((el) => [el.getAttribute("src"), el.getAttribute("href")]).filter(Boolean);
  expect(!urls.some((url) => /drive\.google\.com|\/preview\//i.test(url)), `${where}: Drive /view or /preview URL remains`);
};
const dialogOf = (doc) => doc.querySelector('[role="dialog"][aria-modal="true"]');

expect(tools.length === 25 && guides.length === 26, `expected 25 tool guides and 1 notice guide, got ${tools.length} / ${guides.length}`);

// 공유 주소에는 보고 있는 언어가 담깁니다(페이지는 scripts/step-guide-pages.mjs 가 만듭니다).
const SHARE_BASE = { ko: "https://hub.xconda.ai/", en: "https://www.xconda.ai/hub/", ja: "https://hub.xconda.ai/ja/", "zh-CN": "https://hub.xconda.ai/zh/" };

for (const target of ["ko", "en", "ja", "zh-CN"]) {
  const base = "https://example.test/XCONDA_info/";
  const text = textOf(guideLang[target]);
  const htmlLang = target;
  const { window, doc, errors, copies, popups } = await openApp(`${base}?notion=off&lang=${target}`);
  const q = (selector) => doc.querySelector(selector);

  // 처음에는 16개만 보이고, 카드 아래 줄로 그 자리에서 펼치고 접습니다.
  const count = () => doc.querySelectorAll("#guides [data-guide-card]").length;
  const toggle = q("#guides [data-guides-more]");
  expect(count() === 16 && toggle?.getAttribute("aria-expanded") === "false", `${target}: guides must start folded (${count()})`);
  for (const [open, n] of [["true", 25], ["false", 16], ["true", 25]]) {
    click(window, toggle);
    await eventually(() => count() === n && toggle.getAttribute("aria-expanded") === open, `${target}: guides did not unfold or fold (${count()})`);
  }
  const cards = [...doc.querySelectorAll("#guides [data-guide-card]")];
  expect(cards.map((card) => card.getAttribute("data-guide-card")).join() === tools.map((guide) => guide.slug).join(), `${target}: guide cards are missing or out of order (${cards.length})`);
  cards.forEach((card, i) => {
    const title = text.find((guide) => guide.slug === tools[i].slug).title;
    expect(flat(card.textContent).includes(flat(title)), `${target}: card title of ${tools[i].slug} is not in the page language: ${flat(card.textContent)}`);
    expect(card.classList.contains("notranslate") && card.getAttribute("lang") === htmlLang, `${target}: card ${tools[i].slug} would be translated again`);
    if (target !== "ko") expect(!/[가-힣]/.test(card.textContent), `${target}: Korean remains on card ${tools[i].slug}`);
  });
  noDrive(doc, target);

  // 첫 카드를 열고, 맨 아래 「다음 글」로 25개를 모두 지나갑니다.
  click(window, cards[0]);
  for (const guide of tools) {
    const translated = text.find((item) => item.slug === guide.slug);
    await eventually(() => dialogOf(doc)?.querySelector(`[data-step-guide='${guide.slug}']`), `${target}: ${guide.slug} did not open`);
    const modal = dialogOf(doc);
    const titles = [...modal.querySelectorAll(".step-guide-title")].map((el) => flat(el.textContent));
    expect(titles.join("|") === translated.steps.map((step) => flat(step.title)).join("|"), `${target}: ${guide.slug} steps are wrong: ${titles.join("|")}`);
    expect(modal.querySelectorAll(".step-guide-item canvas").length === guide.steps.length, `${target}: ${guide.slug} screens are missing`);
    expect([...modal.querySelectorAll("a[href]")].some((a) => a.getAttribute("href") === guide.url), `${target}: ${guide.slug} does not link to the tool`);
    if (target !== "ko") expect(!/[가-힣]/.test(modal.querySelector("article").textContent), `${target}: Korean remains in ${guide.slug}`);
    expect(window.location.pathname === `/XCONDA_info/guide/${guide.slug}/` && !window.location.hash, `${target}: ${guide.slug} has no address of its own: ${window.location.href}`);
    expect(!modal.querySelector("iframe, video"), `${target}: ${guide.slug} still shows the old guide`);
    const next = modal.querySelector(".step-guide-nav-button.is-next");
    if (guide !== tools.at(-1)) click(window, next);
    else expect(!next, `${target}: the last guide must not have a next button`);
  }
  expect(doc.body.style.overflow === "hidden", `${target}: background scrolling not locked`);
  click(window, dialogOf(doc).querySelector("[data-modal-share]"));
  await wait(10);
  expect(copies.at(-1) === `${SHARE_BASE[target]}guide/${tools.at(-1).slug}/`, `${target}: sharing does not reopen the selected guide and language: ${copies.at(-1)}`);
  click(window, dialogOf(doc).querySelector("[data-modal-close]"));
  await eventually(() => !dialogOf(doc) && doc.body.style.overflow === "", `${target}: dialog did not close or restore background scrolling`);
  expect(popups.length === 0, `${target}: a guide unexpectedly opened a new window`);
  expect(errors.length === 0, `${target}: runtime error: ${errors.join("; ")}`);
  window.close();

  const reopened = await openApp(`${base}notice/first-steps/?notion=off&lang=${target}`);
  const first = dialogOf(reopened.doc);
  expect(first?.querySelectorAll(".step-guide-item").length === guides.find((guide) => guide.notice).steps.length, `${target}: shared/reloaded guide does not reopen`);
  expect(first.querySelectorAll(".step-guide-part").length === 4, `${target}: first-steps parts are missing`);
  expect(reopened.packs.length > 0 && reopened.packs.every((url) => url.startsWith(`${base}assets/guides/steps/packs/`)), `${target}: screens are not loaded from the same origin: ${reopened.packs[0]}`);
  expect(reopened.errors.length === 0, `${target}: shared guide runtime error: ${reopened.errors.join("; ")}`);
  reopened.window.close();
  console.log(`✔ ${target}: 25 guide cards, every guide opens in the page language, previous/next, share and reload`);
}

// 노션 글 주소로 바로 들어오면 그 글이 그대로 열리고, 툴사용법으로 바뀌지 않습니다.
const row = {
  id: "3ed2ebc0-17ad-810d-9a48-e1f3860cfccf", __type: "guide", Title: "Existing FLEXBOARD article",
  Tool: "FlexBoard (플렉스보드)", Published: true, Date: "2026-11-02", Slug: "existing-flexboard", "SEO 준비됨": true,
};
const snapshot = {
  generatedAt: new Date().toISOString(),
  source: { pageId: "3e72ebc017ad8024a3f5ef8fb9f8c6dd" }, rows: [row], pages: {},
};
const article = await openApp("https://example.test/XCONDA_info/guide/existing-flexboard/?lang=ko", snapshot);
expect(article.doc.querySelector('[role="dialog"] #article-title')?.textContent.includes("Existing FLEXBOARD article"), "direct Notion article did not open");
expect(!article.doc.querySelector('[role="dialog"] [data-step-guide]'), "direct Notion article was replaced by a tool guide");
expect(article.errors.length === 0, `Notion article runtime error: ${article.errors.join("; ")}`);
article.window.close();
const loaded = await openApp("https://example.test/XCONDA_info/?lang=ko#post=tool-flexboard", snapshot);
expect(!!loaded.doc.querySelector("[data-step-guide='flexboard']"), "a loaded Notion guide replaced the tool guide");
expect(loaded.window.location.pathname === "/XCONDA_info/guide/flexboard/" && !loaded.window.location.hash, `an old #post=tool- link must move to the new address: ${loaded.window.location.href}`);
expect(loaded.errors.length === 0, `tool guide with Notion content runtime error: ${loaded.errors.join("; ")}`);
loaded.window.close();
console.log("✔ direct Notion articles remain intact; tool guide links always open the tool guide");

// 제품 사이트 /hub/* 프록시: 화면 데이터와 썸네일은 허브 원래 주소에서 받습니다.
const proxy = await openApp("https://example.test/hub/guide/flexboard/?notion=off&lang=ja");
expect(!!proxy.doc.querySelector("[data-step-guide='flexboard']"), "proxied /hub/ guide did not open");
expect(proxy.packs.length > 0 && proxy.packs.every((url) => url.startsWith(`${HUB_ASSET_BASE}assets/guides/steps/packs/`)), `proxied /hub/ screens must use the canonical hub asset URL: ${proxy.packs[0]}`);
expect([...proxy.doc.querySelectorAll("#guides [data-guide-card] img")].every((img) => img.getAttribute("src").startsWith(`${HUB_ASSET_BASE}assets/guides/steps/thumbs/`)), "proxied /hub/ thumbnails must use the canonical hub asset URL");
expect(proxy.errors.length === 0, `proxied /hub/ runtime error: ${proxy.errors.join("; ")}`);
proxy.window.close();
console.log("✔ proxied /hub/* paths load guide screens and thumbnails from the canonical assets");
