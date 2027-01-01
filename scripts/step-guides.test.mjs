import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { scopePack } from "../src/content/stepPlayer.ts";
import { DEFAULT_SITE_URL } from "../src/content/seo.js";
import { STEP_PAGE_TOOLS } from "./build-seo.mjs";
import { addStepGuidePages, loadStepGuides, stepGuideImage } from "./step-guide-pages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "src/content", name), "utf8"));
const guides = read("stepGuides.data.json");
const packs = path.join(ROOT, "assets/guides/steps/packs");
const labelled = (clip) => clip.startsWith("in_") || ["id_0", "b1_in", "sa_5"].includes(clip);

test("툴사용법 25개와 첫걸음 1개, 썸네일과 화면 데이터가 모두 있다", () => {
  assert.equal(guides.filter((g) => !g.notice).length, 25);
  assert.equal(guides.filter((g) => g.notice).length, 1);
  for (const g of guides) {
    assert.ok(fs.existsSync(path.join(ROOT, `assets/guides/steps/thumbs/${g.slug}.webp`)), g.slug);
    for (const s of g.steps) {
      for (const pack of [s.pack, ...(labelled(s.clip) ? ["en", "ja", "zh"].map((l) => `${s.pack}-${l}`) : [])]) {
        const file = path.join(packs, `${pack}.json`);
        assert.ok(fs.existsSync(file), pack);
        assert.ok(s.clip in JSON.parse(fs.readFileSync(file, "utf8")).clips, `${pack}: ${s.clip}`);
      }
    }
  }
});

test("영어·일본어·중국어 글은 한국어와 단계 수가 같고 한글이 남아 있지 않다", () => {
  for (const lang of ["en", "ja", "zh"]) {
    const text = read(`stepGuides.${lang}.json`);
    assert.deepEqual(text.map((g) => [g.slug, g.steps.length]), guides.map((g) => [g.slug, g.steps.length]), lang);
    assert.doesNotMatch(JSON.stringify(text), /[가-힣]/, lang);
    text.forEach((g, i) => g.steps.forEach((s, k) => {
      for (const key of ["title", "where", "desc", "part", "partDesc"]) assert.equal(Boolean(s[key]), Boolean(guides[i].steps[k][key]), `${lang} ${g.slug} ${k + 1} ${key}`);
    }));
  }
});

test("같은 글의 묶음끼리 화면 이름이 겹쳐도 각자 자기 화면을 쓴다", () => {
  const load = (name) => JSON.parse(fs.readFileSync(path.join(packs, `${name}.json`), "utf8"));
  for (const g of guides) {
    const names = new Map();
    const screens = {};
    const clips = {};
    const open = (name) => {
      if (names.has(name)) return;
      const data = load(name);
      (data.needs ?? []).forEach(open);
      const scoped = scopePack(name, data, (data.needs ?? []).map((q) => names.get(q)));
      names.set(name, scoped.names);
      for (const key of Object.keys(scoped.screens)) assert.ok(!(key in screens), `${g.slug}: ${key}`);
      Object.assign(screens, scoped.screens);
      clips[name] = scoped.clips;
    };
    g.steps.forEach((s) => open(s.pack));
    for (const q of Object.values(screens)) if (q.b) assert.ok(q.b in screens, `${g.slug}: ${q.b}`);
    for (const s of g.steps) for (const [, q] of clips[s.pack][s.clip].s ?? []) {
      for (const key of [q.a, q.b, q.g?.[1]]) if (key) assert.ok(key in screens, `${g.slug} ${s.clip}: ${key}`);
    }
  }
});

test("글마다 네 언어의 자기 주소가 만들어지고, 서로와 사이트맵에 연결된다", () => {
  const template = '<!doctype html><html lang="ko"><head><script type="module" crossorigin src="https://hub.xconda.ai/assets/app.js"></script></head><body><div id="root"></div></body></html>';
  const map = "<urlset>\n</urlset>\n";
  const make = () => new Map([
    ["sitemap.xml", map], ["en/sitemap.xml", map], ["en/index.html", ""], ["ja/index.html", ""], ["zh/index.html", ""],
    ["guide/index.html", "<main></main>"], ["assets/i18n-paths.json", '{"en":[""],"ja":[""],"zh":[""]}'],
  ]);
  const files = make();
  assert.equal(addStepGuidePages({ files, siteUrl: DEFAULT_SITE_URL }, { template, tools: STEP_PAGE_TOOLS }), 26 * 4);
  const pages = loadStepGuides();
  for (const g of pages) {
    const route = `${g.type}/${g.slug}/`;
    const urls = { ko: `https://hub.xconda.ai/${route}`, en: `https://www.xconda.ai/hub/${route}`, ja: `https://hub.xconda.ai/ja/${route}`, zh: `https://hub.xconda.ai/zh/${route}` };
    for (const [code, url] of Object.entries(urls)) {
      const html = files.get(`${code === "ko" ? "" : `${code}/`}${route}index.html`);
      assert.ok(html.includes(`<link rel="canonical" href="${url}" />`), `${code} ${g.slug}: canonical`);
      for (const other of Object.values(urls)) assert.ok(html.includes(`rel="alternate" hreflang="`) && html.includes(`href="${other}" />`), `${code} ${g.slug}: ${other}`);
      for (const s of g.text[code].steps) assert.ok(html.includes(s.title.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")), `${code} ${g.slug}: ${s.title}`);
      assert.ok(files.get(code === "en" ? "en/sitemap.xml" : "sitemap.xml").includes(`<loc>${url}</loc>`), `${code} ${g.slug}: sitemap`);
      assert.ok(fs.existsSync(path.join(ROOT, stepGuideImage(g.slug, code))), `${code} ${g.slug}: 공유 그림`);
      // 한국어와 영어는 앱이 그 자리에서 열리고, 일본어와 중국어는 앱 주소로 보냅니다.
      assert.equal(html.includes("assets/app.js"), code === "ko" || code === "en", `${code} ${g.slug}: app`);
      assert.equal(html.includes("data-hub-entry"), code === "ja" || code === "zh", `${code} ${g.slug}: entry`);
      if (code !== "ko") assert.doesNotMatch(html.replace(/<nav class="seo-langs"[\s\S]*?<\/nav>/, "").replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, ""), /[가-힣]/, `${code} ${g.slug}: 한글`);
    }
    assert.ok(JSON.parse(files.get("assets/i18n-paths.json")).ja.includes(route));
  }
  assert.equal(files.get("guide/index.html").match(/<li>/g).length, 25);
  const taken = make().set("guide/flexboard/index.html", "");
  assert.throws(() => addStepGuidePages({ files: taken, siteUrl: DEFAULT_SITE_URL }, { template, tools: STEP_PAGE_TOOLS }), /주소가 겹칩니다: flexboard/);
});
