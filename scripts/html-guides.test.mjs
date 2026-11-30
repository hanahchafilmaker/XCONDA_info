import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import {
  CURRENT_GUIDE_LANGS,
  currentGuideAlternates,
  currentGuideSitemapEntries,
  currentGuideUrl,
} from "../src/content/currentGuides.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG = JSON.parse(fs.readFileSync(path.join(ROOT, "src/content/htmlGuides.json"), "utf8"));
const DRIVE = JSON.parse(fs.readFileSync(path.join(ROOT, "src/content/driveGuides.json"), "utf8"));
const CURRENT = path.join(ROOT, "assets/guides/current");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(CURRENT, "manifest.json"), "utf8"));
const HREFLANG_KEY = { ko: "ko", en: "en", ja: "ja", "zh-CN": "zh" };
const LANGS = { ko: "ko", en: "en", ja: "ja", zh: "zh-CN" };
const currentHref = (lang, slug) => `../../assets/guides/current/${lang}/${slug}.html`;
const currentRootHref = (lang, slug) => `assets/guides/current/${lang}/${slug}.html`;
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), "utf8");
const docOf = (...parts) => new JSDOM(read(...parts));

function assertNoExecutableSource(doc, page) {
  assert.equal(doc.querySelectorAll("iframe, object, embed, base, form").length, 0, page);
  for (const element of doc.querySelectorAll("*")) {
    for (const { name, value } of element.attributes) {
      assert.ok(!/^on/i.test(name) && name !== "srcdoc", `${page}: ${name}`);
      if (/^(href|src|action|formaction)$/i.test(name)) assert.doesNotMatch(value, /^\s*(?:javascript|vbscript):/i, page);
    }
  }
  const scripts = [...doc.querySelectorAll("script")];
  assert.ok(scripts.length <= 1, page);
  for (const script of scripts) assert.equal(script.getAttribute("src"), "../assets/zoom.js", page);
  const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? "";
  assert.match(csp, /default-src 'none'/, page);
  assert.match(csp, /script-src 'self'/, page);
  assert.match(csp, /frame-src 'none'/, page);
  // manuals/ 는 **날짜별 사본(보관)** 입니다. 2026-11-30 점검에서 noindex 는 "의도" 판정 —
  // 색인 대상은 현재판(assets/guides/current/) 하나뿐이라 canonical·hreflang 도 두지 않습니다.
  assert.match(doc.querySelector('meta[name="robots"]')?.content ?? "", /noindex/i, page);
  assert.equal(doc.querySelector('link[rel="canonical"], link[rel="alternate"]'), null, `${page}: archive pages must not claim canonical/hreflang`);
}

/**
 * 자기 참조 canonical + hreflang ko · en · ja · zh-Hans · x-default(ko).
 * 주소는 허브 자산 경로입니다 — `localizedUrl()` 은 영어를 www 프록시로 보내는데,
 * 그 프록시는 아직 `/hub/assets/*` 를 서빙하지 않습니다(2026-11-30).
 */
function assertCanonicalAndAlternates(doc, page, { folder, slug, folders }) {
  const site = "https://hub.xconda.ai/";
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href");
  assert.equal(canonical, currentGuideUrl(site, folder, slug), `${page}: canonical`);
  const actual = [...doc.querySelectorAll('link[rel="alternate"]')].map((a) => [a.getAttribute("hreflang"), a.getAttribute("href")]);
  assert.deepEqual(actual, currentGuideAlternates(site, slug, folders).map((a) => [a.hreflang, a.href]), `${page}: hreflang`);
}

function assertSanitizedCurrentGuide(html, page, { lang, slug }) {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  assert.equal(doc.documentElement.lang, LANGS[lang], page);
  assert.equal(doc.body?.getAttribute("data-current-guide-slug"), slug, page);
  assert.equal(doc.body?.getAttribute("data-current-guide-lang"), lang, page);
  assert.ok(doc.title.trim(), page);
  assert.ok(doc.body.textContent.trim().length > 200, page);
  assert.equal(doc.querySelectorAll("iframe, object, embed, base, form, video, source, audio, noscript, template").length, 0, page);
  // 인라인 스크립트는 JSON-LD 명찰 하나만 허용합니다(2026-11-30 — Article/HowTo 구조화 데이터).
  for (const script of doc.querySelectorAll("script:not([src])")) {
    assert.equal(script.getAttribute("type"), "application/ld+json", `${page}: inline script is not JSON-LD`);
    assert.doesNotThrow(() => JSON.parse(script.textContent), `${page}: JSON-LD 가 깨졌습니다`);
  }
  for (const script of doc.querySelectorAll("script[src]")) {
    assert.ok(["../embed.js", "../zoom.js"].includes(script.getAttribute("src")), `${page}: ${script.getAttribute("src")}`);
  }
  for (const element of doc.querySelectorAll("*")) {
    for (const { name, value } of element.attributes) {
      assert.ok(!/^on/i.test(name) && name !== "srcdoc", `${page}: ${name}`);
      if (/^(href|src|action|formaction)$/i.test(name)) {
        assert.doesNotMatch(value, /^\s*(?:javascript|vbscript|data:text\/html):/i, page);
        // 허용하는 절대 주소는 **자기 자신을 가리키는 canonical/hreflang** 뿐입니다(2026-11-30).
        // 본문의 외부 링크·이미지는 여전히 모두 제거되어 있어야 합니다.
        const rel = element.getAttribute("rel") ?? "";
        const selfRef = /canonical|alternate/.test(rel);
        if (!selfRef) assert.doesNotMatch(value, /^(?:https?:)?\/\//i, `${page}: ${name}=${value}`);
        else assert.match(value, /^https:\/\/hub\.xconda\.ai\//, `${page}: ${name}=${value}`);
      }
    }
  }
  for (const img of doc.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    assert.match(src, /^\.\.\/screens\/[a-f0-9]{64}\.(?:png|jpg|webp)$/, `${page}: ${src}`);
    assert.ok(img.hasAttribute("alt"), `${page}: image lacks alt`);
    const asset = path.join(CURRENT, "screens", path.basename(src));
    assert.ok(fs.existsSync(asset), `${page}: missing ${src}`);
    const hash = crypto.createHash("sha256").update(fs.readFileSync(asset)).digest("hex");
    assert.equal(path.basename(asset).split(".")[0], hash, page);
  }
  const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content ?? "";
  assert.match(csp, /default-src 'self'/, page);
  assert.match(csp, /script-src 'self'/, page);
  assert.match(csp, /frame-src 'none'/, page);
  assert.doesNotMatch(csp, /fonts\.googleapis|cdn\.jsdelivr|drive\.google/i, page);
  // 2026-11-30: 현재판은 색인 대상입니다(PR #150 의 noindex 를 되돌림). CSP 는 그대로.
  assert.equal(doc.querySelector('meta[name="robots"]'), null, `${page}: current guides must be indexable`);
  assertCanonicalAndAlternates(doc, page, {
    folder: lang, // 가이드 폴더 이름 = ko · en · ja · zh (zh-CN 아님)
    slug,
    // 24주제 중 일부는 4개 언어가 모두 있습니다 — 실제 파일이 있는 언어만 hreflang 으로 묶습니다.
    folders: CURRENT_GUIDE_LANGS.filter((l) => fs.existsSync(path.join(CURRENT, l.folder, `${slug}.html`))).map((l) => l.folder),
  });
  // 설명은 표지 부제나 본문 첫 문단에서 만듭니다. 중국어·일본어 문서는 20자 안팎이면 충분히
  // 구체적이라(한 문장에 "무엇을 할 때" 가 다 들어 있음) 최소 길이를 12자로 봅니다.
  assert.ok((doc.querySelector('meta[name="description"]')?.content ?? "").length >= 12, `${page}: description too short`);
  assert.match(html, /<script type="application\/ld\+json">/, `${page}: JSON-LD missing`);
  assert.doesNotMatch(html, /<!--/, `${page}: comment remains`);
  assert.doesNotMatch(html, /data:image\/|data:font\/|@import|drive\.google\.com|localhost:8010|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com/i, page);
  dom.window.close();
}

test("catalogue covers the 19 hub tools plus separate Turn Video and Asset Library", () => {
  assert.equal(CATALOG.length, 21);
  assert.equal(new Set(CATALOG.map((x) => x.slug)).size, 21);
  assert.equal(new Set(CATALOG.map((x) => x.source)).size, 21);
  const source = read("src/content/tools.ts");
  const hubSlugs = [...source.matchAll(/\bslug: "([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.equal(hubSlugs.length, 19);
  for (const slug of hubSlugs) assert.ok(CATALOG.some((guide) => guide.slug === slug), slug);
  assert.ok(CATALOG.some((guide) => guide.slug === "turn-video"));
  assert.ok(CATALOG.some((guide) => guide.slug === "asset-library"));
});

test("the 2026-11-30 current guides are sanitized same-origin HTML with deduplicated screenshots", () => {
  const expectedVideos = [...DRIVE.videos, ...DRIVE.extraVideos].reduce(
    (count, video) => count + (video.files.ko ? 1 : 0) + (video.files.en ? 1 : 0),
    0,
  );
  assert.equal(DRIVE.updated, "2026-11-30");
  assert.equal(expectedVideos, 65);
  assert.equal(MANIFEST.updated, DRIVE.updated);
  assert.equal(MANIFEST.docs.length, 96);
  assert.equal(MANIFEST.videos.length, expectedVideos);
  const checkedImages = new Set();
  let imageRefs = 0;
  for (const entry of MANIFEST.docs) {
    const page = entry.path;
    const file = path.join(ROOT, page);
    assert.ok(fs.existsSync(file), page);
    const html = fs.readFileSync(file, "utf8");
    assertSanitizedCurrentGuide(html, page, entry);
    const dom = new JSDOM(html);
    for (const img of dom.window.document.querySelectorAll("img[src]")) {
      const src = img.getAttribute("src");
      checkedImages.add(path.join(CURRENT, "screens", path.basename(src)));
      imageRefs++;
    }
    dom.window.close();
  }
  assert.equal(imageRefs, 1192);
  assert.equal(checkedImages.size, 284);
  assert.equal(fs.readdirSync(path.join(CURRENT, "screens")).length, 284);
  for (const entry of MANIFEST.videos) {
    const file = path.join(ROOT, entry.path);
    assert.ok(fs.existsSync(file), entry.path);
    const bytes = fs.readFileSync(file);
    assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp", entry.path);
  }
  assert.equal(fs.readdirSync(path.join(CURRENT, "video")).length, expectedVideos);
  // 20_Turn_Video was re-created in 1080p on Drive on 2026-11-30; the clips must ship now.
  assert.equal(fs.existsSync(path.join(CURRENT, "video/20_ko.mp4")), true);
  assert.equal(fs.existsSync(path.join(CURRENT, "video/20_en.mp4")), true);
  for (const lang of Object.keys(LANGS)) {
    const dom = docOf("assets/guides/current", lang, "index.html");
    const doc = dom.window.document;
    // 언어별 색인도 색인 대상 — 자기 참조 canonical + 4개 언어 색인 hreflang + x-default(ko)
    assert.equal(doc.querySelector('meta[name="robots"]'), null, `${lang}/index.html: must be indexable`);
    const site = "https://hub.xconda.ai/";
    const folder = lang; // 가이드 폴더 이름 = ko · en · ja · zh
    assert.equal(
      doc.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      currentGuideUrl(site, folder, ""),
      `${lang}/index.html: canonical`,
    );
    assert.deepEqual(
      [...doc.querySelectorAll('link[rel="alternate"]')].map((a) => [a.getAttribute("hreflang"), a.getAttribute("href")]),
      currentGuideAlternates(site, "", CURRENT_GUIDE_LANGS.map((l) => l.folder)).map((a) => [a.hreflang, a.href]),
      `${lang}/index.html: hreflang`,
    );
    assert.ok((doc.querySelector('meta[name="description"]')?.content ?? "").length >= 20, `${lang}/index.html: description`);
    assert.equal(doc.documentElement.lang, LANGS[lang]);
    assert.equal(doc.querySelector("main")?.getAttribute("data-current-guide-count"), "96");
    assert.equal(doc.querySelector("main")?.getAttribute("data-current-video-count"), String(expectedVideos));
    const docLinks = [...doc.querySelectorAll("main section:first-of-type li a")].map((a) => a.getAttribute("href"));
    assert.deepEqual(new Set(docLinks), new Set(DRIVE.docs.map((item) => `${item.slug}.html`)));
    assert.equal(doc.querySelectorAll("main section:last-of-type li a").length, expectedVideos);
    for (const a of doc.querySelectorAll("a[href]")) assert.doesNotMatch(a.getAttribute("href") ?? "", /^(?:https?:)?\/\//i);
    dom.window.close();
  }
  const root = docOf("assets/guides/current/index.html").window.document;
  assert.equal(root.querySelectorAll("main li a").length, 4);
  assert.equal(root.querySelector("main")?.getAttribute("data-current-guide-count"), "96");
  assert.equal(root.querySelector("main")?.getAttribute("data-current-video-count"), String(expectedVideos));
  // 2026-11-30: 인트로에 손으로 적힌 "영상 63편" 이 데이터 속성(65)과 어긋나 있었습니다.
  const intro = root.querySelector("main .intro")?.textContent ?? "";
  assert.match(intro, new RegExp(`영상 ${expectedVideos}편`), `root index intro count: ${intro}`);
  assert.match(intro, /문서 96개/);
  assert.equal(root.querySelector('meta[name="robots"]'), null);
  assert.equal(
    root.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    "https://hub.xconda.ai/assets/guides/current/index.html",
  );
  // 언어 **선택** 페이지는 번역본 묶음이 아니므로 hreflang 을 두지 않습니다(언어별 색인끼리 묶는 건
  // 같은 목록이 아니라 다른 목록이라 잘못된 신호가 됩니다).
  assert.equal(root.querySelectorAll('link[rel="alternate"]').length, 0);
});

test("every archived guide and index links locally and has safe scripts and intact screenshots", () => {
  const checkedImages = new Set();
  let images = 0;
  for (const [lang, htmlLang] of Object.entries(LANGS)) {
    const indexDom = docOf("manuals", lang, "index.html");
    const index = indexDom.window.document;
    assert.equal(index.documentElement.lang, htmlLang);
    assertNoExecutableSource(index, `${lang}/index.html`);
    const indexHrefs = [...index.querySelectorAll("main li a")].map((a) => a.getAttribute("href"));
    assert.deepEqual(new Set(indexHrefs), new Set(DRIVE.docs.map((doc) => currentHref(lang, doc.slug))));
    assert.equal(indexHrefs.length, 24);
    assert.equal(index.querySelectorAll(".xconda-manual-languages a").length, 4);
    assert.doesNotMatch(read("manuals", lang, "index.html"), /drive\.google\.com/i);
    indexDom.window.close();

    for (const guide of CATALOG) {
      const page = `${lang}/${guide.slug}.html`;
      const html = read("manuals", lang, `${guide.slug}.html`);
      const dom = new JSDOM(html);
      const doc = dom.window.document;
      assert.equal(doc.documentElement.lang, htmlLang, page);
      assert.ok(doc.title.trim(), page);
      assert.ok(doc.body.textContent.trim().length > 200, page);
      assertNoExecutableSource(doc, page);
      assert.equal(doc.querySelector('.xconda-manual-nav a[href="index.html"]')?.textContent.length > 0, true, page);
      for (const [target, targetHtml] of Object.entries(LANGS)) {
        const a = doc.querySelector(`.xconda-manual-languages a[hreflang="${targetHtml}"]`);
        assert.equal(a?.getAttribute("href"), currentHref(target, guide.slug), page);
        assert.equal(a?.getAttribute("aria-current") === "page", target === lang, page);
      }
      assert.equal(doc.querySelector("[data-drive-current] a")?.getAttribute("href"), currentHref(lang, guide.slug), page);
      assert.doesNotMatch(html, /drive\.google\.com/i, page);
      const imgs = [...doc.querySelectorAll("img[src]")];
      assert.ok(imgs.length > 0, page);
      for (const img of imgs) {
        assert.ok(img.hasAttribute("alt"), `${page}: image lacks alt`);
        const src = img.getAttribute("src");
        assert.match(src, /^\.\.\/assets\/screens\/[a-f0-9]{64}\.(?:png|jpg|webp)$/, page);
        const asset = path.resolve(ROOT, "manuals", lang, src);
        assert.ok(fs.existsSync(asset), `${page}: missing ${src}`);
        if (!checkedImages.has(asset)) {
          const hash = crypto.createHash("sha256").update(fs.readFileSync(asset)).digest("hex");
          assert.equal(path.basename(asset).split(".")[0], hash, `${page}: image hash mismatch`);
          checkedImages.add(asset);
        }
        images++;
      }
      dom.window.close();
    }
  }
  assert.ok(images >= 1000, `expected the supplied screenshots, got ${images}`);
  assert.ok(checkedImages.size > 200, `expected deduplicated source screenshots, got ${checkedImages.size}`);
});

test("the local screenshot viewer supports keyboard opening, focus and Escape", () => {
  const html = read("manuals/ko/flexboard.html");
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.test/manuals/ko/flexboard.html" });
  const { document: doc } = dom.window;
  dom.window.eval(read("manuals/assets/zoom.js"));
  const image = doc.querySelector(".image-plate img");
  const dialog = doc.querySelector('.zoom[role="dialog"]');
  const close = dialog.querySelector("button");
  assert.equal(image.getAttribute("role"), "button");
  image.focus();
  image.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  assert.equal(dialog.hidden, false);
  assert.equal(doc.activeElement, close);
  assert.equal(dialog.querySelector("img").src, image.src);
  const tab = new dom.window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
  doc.dispatchEvent(tab);
  assert.equal(tab.defaultPrevented, true);
  doc.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(dialog.hidden, true);
  assert.equal(doc.activeElement, image);
  dom.window.close();
});

test("the standalone user guide links 19 tools and the full 96-document / 65-video local library", () => {
  const html = read("user-guide.html");
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const links = [...doc.querySelectorAll("[data-html-guide]")];
  assert.equal(links.length, 19);
  assert.equal(new Set(links.map((a) => a.dataset.htmlGuide)).size, 19);
  for (const a of links) {
    const slug = a.dataset.htmlGuide;
    assert.ok(CATALOG.some((guide) => guide.slug === slug), slug);
    assert.equal(a.getAttribute("href"), currentRootHref("ko", slug));
    assert.equal(a.target, "_blank");
    assert.match(a.rel, /noopener/);
  }
  assert.ok(doc.querySelector('a[href="assets/guides/current/ko/index.html"]'));
  const library = doc.querySelector("#latest-guides");
  assert.equal(library?.querySelectorAll('a[href^="assets/guides/current/"][href$=".html"]').length >= 96, true);
  assert.equal(library?.querySelectorAll('a[href^="assets/guides/current/video/"][href$=".mp4"]').length, 65);
  assert.doesNotMatch(html, /drive\.google\.com|Google Drive/i);
  dom.window.close();
});

test("import stages all languages, deduplicates images and removes source scripts and unsafe attributes", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xconda-guide-test-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const input = path.join(tmp, "input");
  const output = path.join(tmp, "output");
  fs.mkdirSync(input, { recursive: true });
  fs.mkdirSync(path.join(output, "assets", "screens"), { recursive: true });
  fs.writeFileSync(path.join(output, "assets", "screens", "stale.png"), "old");
  fs.writeFileSync(path.join(output, "assets", "navigation.css"), "preserve source");
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a+ukAAAAASUVORK5CYII=";
  const raw = `<!doctype html><html lang="en"><head><title>Fixture</title><meta http-equiv="refresh" content="0;url=https://evil.test"><style>.example { \n color: red; \n}</style></head><body><h1>Guide fixture</h1><pre>keep${" ".repeat(2)}\nspaces</pre><script>window.BAD = true</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)" onclick="alert(1)">bad link</a><div class="image-plate"><img src="data:image/png;base64,${png}" alt="sample" onerror="alert(1)"></div><div class="zoom" role="dialog" hidden><button>close</button><img alt="zoom"></div></body></html>`;
  for (const guide of CATALOG) {
    for (const lang of ["KO", "EN", "JA", "ZH"]) {
      fs.writeFileSync(path.join(input, `${guide.source}_Guide_${lang}.html`), raw);
    }
  }
  const command = [path.join(ROOT, "scripts/import-html-guides.mjs"), input, output];
  const result = spawnSync(process.execPath, command, { encoding: "utf8", timeout: 60000 });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(fs.readFileSync(path.join(output, "assets", "navigation.css"), "utf8"), "preserve source");
  assert.equal(fs.readdirSync(path.join(output, "assets", "screens")).length, 1);
  for (const [lang, htmlLang] of Object.entries(LANGS)) {
    assert.equal(fs.readdirSync(path.join(output, lang)).length, 22);
    const dom = new JSDOM(fs.readFileSync(path.join(output, lang, "turn.html"), "utf8"));
    const doc = dom.window.document;
    assert.equal(doc.documentElement.lang, htmlLang);
    assert.equal(doc.querySelector('meta[http-equiv="refresh"]'), null);
    assert.equal(doc.querySelector('a[href^="javascript:"]'), null);
    assert.equal(doc.querySelector('[onerror], [onclick], iframe'), null);
    assert.equal(doc.querySelector("pre").textContent, "keep  \nspaces", "preformatted whitespace is preserved");
    assert.doesNotMatch(doc.querySelector("style").textContent, /[ \t]+\n/, "formatting whitespace is tidied");
    assert.equal(doc.querySelectorAll('script[src="../assets/zoom.js"]').length, 1);
    assert.equal(doc.querySelector("[data-drive-current] a")?.getAttribute("href"), currentHref(lang, "turn"));
    assertNoExecutableSource(doc, `${lang}/fixture`);
    dom.window.close();
    const index = new JSDOM(fs.readFileSync(path.join(output, lang, "index.html"), "utf8")).window.document;
    assert.deepEqual(new Set([...index.querySelectorAll("main li a")].map((a) => a.getAttribute("href"))), new Set(DRIVE.docs.map((guide) => currentHref(lang, guide.slug))));
  }
  const sentinel = path.join(output, "ko", "turn.html");
  const before = fs.readFileSync(sentinel, "utf8");
  fs.rmSync(path.join(input, `${CATALOG[0].source}_Guide_ZH.html`));
  const missing = spawnSync(process.execPath, command, { encoding: "utf8", timeout: 60000 });
  assert.notEqual(missing.status, 0, "an incomplete import must fail");
  assert.equal(fs.readFileSync(sentinel, "utf8"), before, "an incomplete import must not replace served files");
});

/* ---------------------------------------------------------------------------
 * 현재 가이드 색인 정책 (2026-11-30)
 *   PR #150 의 `noindex, follow` 를 되돌리고, canonical · hreflang · description ·
 *   JSON-LD · 사이트맵까지 **한 곳(currentGuides.js)** 규칙으로 묶었습니다.
 * ------------------------------------------------------------------------ */

test("현재 가이드 주소는 허브 자산 경로 하나이고, hreflang 은 ko · en · ja · zh-Hans · x-default(ko) 이다", () => {
  const site = "https://hub.xconda.ai/";
  // 언어 접두사를 붙이지 않습니다 — /en/assets/... 도, www 프록시(/hub/assets/*)도
  // 가이드를 서빙하지 않습니다(2026-11-30 실측). 앱이 여는 주소와 같은지도 확인합니다.
  assert.equal(currentGuideUrl(site, "ko", "image"), "https://hub.xconda.ai/assets/guides/current/ko/image.html");
  assert.equal(currentGuideUrl(site, "en", "image"), "https://hub.xconda.ai/assets/guides/current/en/image.html");
  assert.equal(currentGuideUrl(site, "zh", ""), "https://hub.xconda.ai/assets/guides/current/zh/index.html");
  assert.equal(currentGuideUrl(site, "", ""), "https://hub.xconda.ai/assets/guides/current/index.html");
  const alternate = currentGuideAlternates(site, "image");
  assert.deepEqual(alternate.map((a) => a.hreflang), ["ko", "en", "ja", "zh-Hans", "x-default"]);
  assert.equal(alternate.at(-1).href, "https://hub.xconda.ai/assets/guides/current/ko/image.html");
  // 없는 언어는 빼고, ko 가 없으면 x-default 도 없습니다(대표 언어 원칙).
  assert.deepEqual(currentGuideAlternates(site, "image", ["en", "ja"]).map((a) => a.hreflang), ["en", "ja"]);
});

test("현재 가이드 101개가 사이트맵 목록에 들어가고 lastmod 는 현재판 기준일이다", () => {
  const entries = currentGuideSitemapEntries("https://hub.xconda.ai/", MANIFEST);
  assert.equal(entries.length, 101); // 96 문서 + 언어별 색인 4 + 루트 색인 1
  // lastmod 는 **그 문서의 수정일** — 현재판 기준일을 전부에 찍지 않습니다(비디오만 바뀐 날 방지).
  const stamped = currentGuideSitemapEntries("https://hub.xconda.ai/", {
    ...MANIFEST,
    docs: MANIFEST.docs.map((doc) => ({ ...doc, updated: "2026-11-29" })),
  });
  assert.ok(stamped.slice(0, 96).every((e) => e.lastmod === "2026-11-29"));
  assert.ok(stamped.slice(96).every((e) => e.lastmod === MANIFEST.updated)); // 색인 5개 = 현재판 기준일
  assert.equal(new Set(entries.map((e) => e.loc)).size, entries.length, "중복 주소가 있습니다");
  // manifest 가 없으면 아무것도 넣지 않습니다 — 없는 주소를 사이트맵에 넣지 않는 규칙.
  assert.deepEqual(currentGuideSitemapEntries("https://hub.xconda.ai/", null), []);
});

test("refresh 스크립트는 이미 커밋된 자산을 다시 쓰지 않고 head 만 갱신하며, 두 번 돌려도 같은 결과다 (--check)", () => {
  const check = spawnSync(process.execPath, [path.join(ROOT, "scripts/refresh-current-guides.mjs"), "--check"], {
    encoding: "utf8",
    timeout: 120000,
  });
  assert.equal(check.status, 0, `--check 가 갱신 필요를 보고했습니다:\n${check.stdout}${check.stderr}`);
  // 다시 쓰지 않고 돌리면 0개 — 본문·이미지·CSP 는 건드리지 않는다는 뜻입니다.
  const run = spawnSync(process.execPath, [path.join(ROOT, "scripts/refresh-current-guides.mjs")], { encoding: "utf8", timeout: 120000 });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /갱신 0개/);
});

test("현재 가이드는 색인 대상이고, 보관용 manuals/ 는 계속 noindex 다", () => {
  // 화면에 보이는 문서(96개) 전부: noindex 없음 + robots.json 사이트맵 대상
  const docs = MANIFEST.docs.map((doc) => path.join(CURRENT, doc.lang, `${doc.slug}.html`));
  for (const file of docs) {
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(html, /<meta name="robots"/, path.relative(ROOT, file));
    assert.match(html, /<link rel="canonical" href="https:\/\/hub\.xconda\.ai\/assets\/guides\/current\//, path.relative(ROOT, file));
  }
  for (const lang of ["ko", "en", "ja", "zh"]) {
    const html = fs.readFileSync(path.join(ROOT, "manuals", lang, "flexboard.html"), "utf8");
    assert.match(html, /<meta name="robots" content="noindex, follow">/, `manuals/${lang} 은 보관용이라 noindex 입니다`);
    assert.doesNotMatch(html, /rel="canonical"/, `manuals/${lang} 은 자기 canonical 을 주장하지 않습니다`);
  }
});

/* ---------------------------------------------------------------------------
 * 스모크 하네스 회귀 방지 (2026-11-30 main 빌드 실패)
 *   jsdom 은 HTMLMediaElement 재생을 구현하지 않아 `video.play()` 가 undefined 를 돌려줍니다.
 *   배지 아바타가 `play().catch(...)` 로 그대로 받으면 TypeError 가 React 루트까지 올라가
 *   **앱이 마운트되지 않고** 사이트 빌드의 스모크 단계가 실패했습니다.
 *   앱 쪽은 방어하고(volt.tsx), 하네스는 실제 브라우저처럼 Promise 를 돌려주게 채웁니다.
 * ------------------------------------------------------------------------ */
test("jsdom 스모크 하네스는 미디어 재생을 채우고, 배지 아바타는 play() 반환값을 확인한 뒤에만 .catch 를 붙인다", () => {
  const harnesses = [
    "scripts/smoke.mjs",
    "scripts/smoke-html-guides.mjs",
    "scripts/smoke-sync.mjs",
    "scripts/smoke-lang.mjs",
    "scripts/smoke-seo.mjs",
    "scripts/smoke-social.mjs",
  ];
  for (const file of harnesses) {
    const source = read(file);
    assert.match(source, /HTMLMediaElement\.prototype\.play\s*=\s*function play\(\)\s*\{\s*return Promise\.resolve\(\)/, `${file}: play() 폴리필이 없습니다`);
  }
  const volt = read("src/components/volt.tsx");
  // `void v.play().catch(...)` 로 되돌아가면 이 테스트가 잡습니다.
  assert.doesNotMatch(volt, /\.play\(\)\.catch\(/, "volt.tsx: play() 반환값을 확인하지 않고 .catch 를 붙였습니다");
  assert.match(volt, /typeof started\?\.catch === "function"/, "volt.tsx: play() 가 Promise 를 안 돌려주는 환경을 방어해야 합니다");
});
