/** 앱이 뜬 뒤에도 검색용 메타가 정적 HTML 과 어긋나지 않는지 (2026-12-26 점검 A13 · A15). */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { alternateBase, CRAWLER_UA_RE, localizedUrl, siteMetaFor } from "../src/content/seo.js";
import { localizedHubEntry } from "./build-seo.mjs";

test("앱의 언어별 홈 제목·설명은 정적 언어 홈과 같다", () => {
  for (const [target, code] of [["en", "en"], ["ja", "ja"], ["zh-CN", "zh"]]) {
    const { site } = JSON.parse(fs.readFileSync(new URL(`../content/i18n/${code}.json`, import.meta.url), "utf8"));
    const meta = siteMetaFor(target);
    assert.deepEqual({ title: meta.title, description: meta.description }, { title: site.title, description: site.description }, code);
  }
});

test("hreflang 기준: 프록시(/hub/)에서도 /hub/ja/ 같은 없는 주소를 만들지 않는다", () => {
  const www = "https://www.xconda.ai";
  const hub = "https://hub.xconda.ai";
  for (const [url, origin, pathname, path] of [
    [`${www}/hub/`, www, "/hub/", ""],
    [`${www}/hub/qna/x/`, www, "/hub/qna/x/", "qna/x/"],
    [`${hub}/post/x/`, www, "/hub/", "post/x/"],
    [`${hub}/ja/`, hub, "/", ""],
    [`${hub}/qna/x/`, hub, "/qna/x/", "qna/x/"],
  ]) {
    const alt = alternateBase(url, { origin, pathname });
    assert.deepEqual(alt, { site: `${hub}/`, path }, url);
    assert.equal(localizedUrl(alt.site, "ko", alt.path), `${hub}/${path}`);
    assert.equal(localizedUrl(alt.site, "ja", alt.path), `${hub}/ja/${path}`);
    assert.equal(localizedUrl(alt.site, "en", alt.path), `${www}/hub/${path}`);
  }
  assert.equal(alternateBase("https://other.example/", { origin: www, pathname: "/hub/" }), null);
});

test("번역 홈의 이동 스크립트는 사람만 앱으로 보내고 크롤러는 그대로 둔다", () => {
  const script = localizedHubEntry("https://hub.xconda.ai/", "ja").replace(/<\/?script[^>]*>/g, "");
  const go = (userAgent) => {
    let to = null;
    vm.runInNewContext(script, { URL, navigator: { userAgent }, location: { href: "https://hub.xconda.ai/ja/", replace: (u) => { to = u; } } });
    return to;
  };
  assert.equal(go("Mozilla/5.0 (X11; Linux x86_64) Chrome/153.0.0.0 Safari/537.36"), "https://hub.xconda.ai/?lang=ja");
  const googlebot = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  assert.ok(CRAWLER_UA_RE.test(googlebot));
  assert.equal(go(googlebot), null);
});
