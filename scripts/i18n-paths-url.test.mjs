/**
 * `assets/i18n-paths.json` 주소 해석 — 2026-12-01 실측 회귀 테스트.
 *
 * Cloudflare HTTP 로그(2026-12-01 09:23, hub.xconda.ai):
 *   GET /qna/subscription-credit-rollover/assets/i18n-paths.json → 404 (origin 도 404)
 *
 * 원인: `prefetchLocalizedPaths()` 가 상대 경로(`assets/i18n-paths.json`)로 fetch 해서
 * 글 주소(`/qna/<슬러그>/`)에서 **글 폴더 기준**으로 풀렸습니다.
 * 파일은 `/assets/i18n-paths.json` 에 멀쩡히 있습니다 — 경로 계산 문제입니다.
 *
 * 실패하면 `localizedPaths` 가 null 로 남아 **번역 페이지가 있어도 언어 토글이
 * 그 주소로 이동하지 못하고 위젯 폴백**으로 떨어집니다. 조용한 기능 손실입니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { i18nPathsUrl, hubAssetUrl, siteAssetBaseFromPathname } from "../src/content/seo.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/* --------------------------- 1) 주소 해석 --------------------------- */

const SITE_ROOT = "/assets/i18n-paths.json";
const PROXIED = "https://hub.xconda.ai/assets/i18n-paths.json";

test("글·공지·가이드 주소에서도 사이트 루트의 파일을 가리킨다", () => {
  // 로그에 실제로 나온 404 경로입니다.
  for (const p of [
    "/qna/subscription-credit-rollover/",
    "/qna/mixing-with-live-footage/",
    "/qna/why-puppet-video/",
    "/qna/company-business-info/",
    "/notice/kling-40-xconda/",
    "/notice/seedance-2-5-update/",
    "/guide/xconda-image-generator-input-guide/",
    "/guide/xconda-video-generator-input-guide/",
    "/post/deepseek-official-harness/",
  ]) {
    assert.equal(i18nPathsUrl(p), SITE_ROOT, `${p} → 글 폴더 기준이 되면 404 입니다`);
  }
});

test("언어 홈과 번역 글 주소에서도 사이트 루트를 가리킨다", () => {
  // `hubBaseFromPathname` 은 언어 조각을 벗기지 않으므로(/en/ → /en/) 여기서 한 번 더 걷어냅니다.
  for (const p of [
    "/",
    "/en/",
    "/ja/",
    "/zh/",
    "/ja/post/skillry-ai-video-prompt-reference/",
    "/zh/post/opus-5-5-github-trending/",
    "/ja/notice/blocking-board-beta-free-open/",
  ]) {
    assert.equal(i18nPathsUrl(p), SITE_ROOT, `${p} → /en/assets/… 이 되면 또 404 입니다`);
  }
});

test("프록시(/hub/*) 아래에서는 원본 도메인 절대 주소를 쓴다", () => {
  // 프록시는 /hub/assets/* 를 넘겨주지 않습니다(앱 셸 HTML 이 옵니다 — seo.ts 주석).
  for (const p of ["/hub/", "/hub", "/hub/qna/commercial-use/", "/hub/en/qna/"]) {
    assert.equal(i18nPathsUrl(p), PROXIED, p);
  }
});

test("GitHub Pages 미리보기 경로는 저장소 접두사를 유지한다", () => {
  assert.equal(i18nPathsUrl("/XCONDA_info/"), "/XCONDA_info/assets/i18n-paths.json");
  assert.equal(i18nPathsUrl("/XCONDA_info/en/"), "/XCONDA_info/assets/i18n-paths.json");
});

test("정적 사이트 자산은 번역 폴더가 아니라 사이트 루트에서 찾는다", () => {
  for (const pathname of [
    "/en/",
    "/ja/",
    "/zh/",
    "/en/post/example/",
    "/ja/qna/example/",
    "/zh/notice/example/",
  ]) {
    assert.equal(siteAssetBaseFromPathname(pathname), "/", `${pathname} 에서는 /en/assets/... 404 를 피해야 합니다`);
  }

  for (const pathname of [
    "/XCONDA_info/en/",
    "/XCONDA_info/ja/post/example/",
    "/XCONDA_info/zh/",
  ]) {
    assert.equal(siteAssetBaseFromPathname(pathname), "/XCONDA_info/", `${pathname} 의 저장소 접두사는 유지해야 합니다`);
  }

  assert.equal(siteAssetBaseFromPathname("/post/example/"), "/");
  assert.equal(siteAssetBaseFromPathname("/XCONDA_info/"), "/XCONDA_info/");
  assert.equal(siteAssetBaseFromPathname("/hub/en/"), "/hub/");
});

test("어떤 경우에도 상대 경로를 그대로 돌려주지 않는다", () => {
  // 회귀의 본질: 상대 경로가 그대로 나가면 브라우저가 현재 폴더 기준으로 풉니다.
  for (const p of ["/qna/x/", "/en/", "/ja/post/y/", "/", "/hub/qna/z/"]) {
    const out = i18nPathsUrl(p);
    assert.ok(
      out.startsWith("/") || /^https:\/\//.test(out),
      `${p} → "${out}" 는 상대 경로입니다. 글 폴더 기준으로 풀려 404 가 됩니다`
    );
  }
});

/* --------------------------- 2) 호출부가 실제로 쓰는가 --------------------------- */

test("SEO·언어 전환과 가이드 자산 URL이 공용 경로 함수를 쓴다", () => {
  const seo = fs.readFileSync(path.join(ROOT, "src/seo.ts"), "utf8");
  const i18n = fs.readFileSync(path.join(ROOT, "src/i18n/index.tsx"), "utf8");
  const siteAssets = fs.readFileSync(path.join(ROOT, "src/content/siteAssets.ts"), "utf8");

  assert.match(seo, /i18nPathsUrl\(\)/, "seo.ts 는 i18nPathsUrl() 을 써야 합니다");
  assert.match(i18n, /i18nPathsUrl\(\)/, "i18n/index.tsx 는 i18nPathsUrl() 을 써야 합니다");
  assert.match(siteAssets, /siteAssetBaseFromPathname\(pathname\)/, "siteAssets.ts 는 언어 페이지의 자산 기준 경로를 보정해야 합니다");

  // 상대 경로 직접 fetch 가 되살아나면 잡습니다.
  assert.doesNotMatch(
    i18n,
    /fetch\(\s*LOCALIZED_PATHS_URL/,
    "상대 경로(LOCALIZED_PATHS_URL)를 그대로 fetch 하면 글 주소에서 404 가 됩니다"
  );
  assert.doesNotMatch(
    seo,
    /fetch\(\s*hubAssetUrl\(/,
    "hubAssetUrl 은 프록시가 아니면 상대 경로를 그대로 돌려줍니다 — i18nPathsUrl 을 쓰세요"
  );
});

test("hubAssetUrl 은 여전히 프록시 전용이다 (다른 자산은 그대로)", () => {
  // 이 테스트가 깨지면 siteAssets.ts 등 다른 자산 경로 처리가 바뀐 것입니다.
  assert.equal(hubAssetUrl("assets/img/x.png", undefined, "/qna/x/"), "assets/img/x.png");
  assert.equal(
    hubAssetUrl("assets/img/x.png", undefined, "/hub/qna/x/"),
    "https://hub.xconda.ai/assets/img/x.png"
  );
});
