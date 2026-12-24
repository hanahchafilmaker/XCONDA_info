import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import fs, { readFileSync } from "node:fs";
import path from "node:path";

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
};

const wordmark = new URL("../../assets/img/logo/xconda-wordmark-official.png", import.meta.url);
const wordmarkInk = new URL("../../assets/img/logo/xconda-wordmark-ink.png", import.meta.url);

/**
 * 이 저장소 자산은 **원본 도메인 절대 주소**로도 요청됩니다.
 * 앱은 `/hub/`(제품 사이트 프록시) 아래에서 로컬 커버를 `https://hub.xconda.ai/assets/…`
 * 로 부릅니다 — 프록시가 `/hub/assets/*` 를 넘겨주지 않기 때문입니다(2026-11-17).
 * 테스트는 외부 요청을 막아 두므로, 그 자산 요청만 로컬 파일로 응답해 실제 배포와 같게 만듭니다.
 * (노션·미디어 서버처럼 진짜 외부인 주소는 계속 차단 — 그게 실패 경로를 검증합니다)
 */
const HUB_ORIGIN = "https://hub.xconda.ai/";
const ROOT = new URL("../../", import.meta.url).pathname;
const LOCAL_ASSET = /^assets\/(img|app\.(?:js|css)|i18n-paths\.json)/;

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (["127.0.0.1", "localhost"].includes(url.hostname)) return route.continue();
    if (url.origin === HUB_ORIGIN.slice(0, -1)) {
      const rel = url.pathname.replace(/^\/+/, "");
      if (LOCAL_ASSET.test(rel)) {
        const file = path.join(ROOT, rel);
        if (fs.existsSync(file)) {
          return route.fulfill({
            status: 200,
            contentType: MIME[path.extname(file)] ?? "application/octet-stream",
            body: fs.readFileSync(file),
          });
        }
      }
    }
    return route.abort();
  });
  await page.addInitScript(() => localStorage.setItem("xconda-lang", "ko"));
  await page.goto("/dev.html");
  await expect(page.locator("[data-featured-notice]")).toBeVisible();
});

test("notice carousel cycles slides and opens the article on click", async ({ page }) => {
  const slides = page.locator("#notices .hub-banner-slide");
  const count = await slides.count();
  expect(count).toBeGreaterThanOrEqual(2);
  await expect(page.locator("[data-featured-notice]")).toBeVisible();
  // 다음 버튼 → 활성 슬라이드가 바뀌고, 점(dot)이 그에 따라 바뀝니다.
  await page.getByRole("button", { name: "다음 공지" }).click();
  await expect(page.locator("#notices .hub-banner-slide").nth(1)).toHaveAttribute("tabindex", "0");
  await expect(page.locator("#notices .hub-banner-slide").nth(0)).toHaveAttribute("tabindex", "-1");
  // 슬라이드 클릭 → 글 상세 모달이 열립니다.
  await page.locator("#notices .hub-banner-slide").nth(1).click();
  await expect(page.locator("#article-title")).toBeVisible();
});

test("header and footer show the supplied wordmark artwork", async ({ page }) => {
  // 대표 제공 원본(흰색)은 그대로 보관하고, 밝은 화면에는 같은 도안의 잉크색 사본을 씁니다.
  // 2026-12-01 로고 교체: 도안이 바뀌어 두 파일의 해시를 새 원본으로 갱신했습니다.
  expect(createHash("sha256").update(readFileSync(wordmark)).digest("hex"))
    .toBe("545eb726c6cbd7939fa3c0ee9c6a0b4425c0ad3f4f286c5d695aff4529398011");
  expect(createHash("sha256").update(readFileSync(wordmarkInk)).digest("hex"))
    .toBe("2057dfb7c668d53568928ed4bc478cb7c61db085ed7e0096327e8fa95f6e0d29");

  const logos = page.locator("[data-brand-logo]");
  await expect(logos).toHaveCount(2); // 헤더 + 푸터
  // 헤더는 시안처럼 잉크색 칩 위의 원본(흰 글자), 푸터는 밝은 바탕용 잉크 사본입니다.
  const files = [/assets\/img\/logo\/xconda-wordmark-official\.png$/, /assets\/img\/logo\/xconda-wordmark-ink\.png$/];
  await expect(logos.first()).toHaveCSS("background-color", "rgb(12, 12, 12)");
  for (const [i, logo] of (await logos.all()).entries()) {
    const img = logo.locator("img[data-brand-wordmark]");
    await expect(img).toHaveAttribute("src", files[i]);
    await expect(img).toHaveAttribute("alt", "Xconda");
    // 파일 자체가 1486×314 이고, img 의 width/height 속성도 같은 비율이어야 글자가 안 찌그러집니다.
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight]))
      .toEqual([1486, 314]);
    await expect(img).toHaveAttribute("width", "1486");
    await expect(img).toHaveAttribute("height", "314");
    const box = (await img.boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(1486 / 314, 1);
  }
});

test("hub final design: dark ask hero and sticky five-tab nav", async ({ page }) => {
  await expect(page.locator('#top[data-home-design="hub-final-20261223"]')).toBeVisible();
  await expect(page.locator("#top")).toHaveCSS("background-color", "rgb(20, 20, 19)");
  await expect(page.locator("#top h1")).toContainText("궁금하신가요?");
  await expect(page.locator("#top textarea")).toBeVisible();
  // 스티키 5탭은 모두 같은 줄에, 같은 높이로 나란히 놓입니다.
  const tabs = page.locator("[data-pill-nav] [data-pill-tab]");
  await expect(tabs).toHaveCount(5);
  const first = (await tabs.nth(0).boundingBox())!;
  for (const tab of await tabs.all()) {
    const box = (await tab.boundingBox())!;
    expect(box.y).toBeCloseTo(first.y, 0);
    expect(box.height).toBeCloseTo(first.height, 0);
  }
});

test("hub final homepage retains readable responsive layouts in all four locales", async ({ page }) => {
  for (const locale of ["ko", "en", "ja", "zh-CN"]) {
    await page.evaluate((lang) => localStorage.setItem("xconda-lang", lang), locale);
    await page.reload();
    await expect(page.locator("[data-featured-notice]")).toBeVisible();
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const el of await page.locator("#top h1, #top textarea, [data-pill-nav] button, [data-featured-notice]").all()) {
        const box = (await el.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
    }
  }
});
