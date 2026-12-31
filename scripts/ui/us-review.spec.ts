import { test, expect } from "@playwright/test";

/** MHW(미국 사용자 관점) 2026-12-24 피드백 — 영어 홈에서 되돌아가면 안 되는 것들. */
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort();
  });
});

async function openHome(page: import("@playwright/test").Page, lang: "ko" | "en") {
  await page.addInitScript((value) => localStorage.setItem("xconda-lang", value), lang);
  await page.goto("/dev.html");
  await expect(page.locator("#top h1")).toBeVisible();
  await expect(page.locator("[data-guide-card]").first()).toBeVisible();
}

test("영어 홈: 제목 · 소개 문구 · 문의 메일 · 날짜 · 배지 표기", async ({ page }) => {
  await openHome(page, "en");
  await expect(page.locator("#top h1")).toHaveText("What can we help you find?");
  await expect(page.locator("[data-hero-sub]")).toBeVisible();
  await expect(page.locator("#top")).toContainText("Can I use it commercially?");
  await expect(page.locator('#faq a[href="mailto:product@cubeberry.ai"]')).toBeVisible();
  await expect(page.locator('[data-pill-tab="guides"]')).toHaveText("Guides");

  for (const text of await page.locator("main time").allInnerTexts()) {
    expect(text).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  }
  for (const text of await page.locator("[data-guide-card]").allInnerTexts()) {
    expect(text).not.toMatch(/\p{Extended_Pictographic}|free beta/iu);
  }
  await expect(page.locator("main").getByText("N", { exact: true })).toHaveCount(0);
});

test("홈 카드는 글마다 실제 주소를 가진 링크이고, 누르면 같은 주소로 글 창이 열린다", async ({ page }) => {
  await openHome(page, "ko");
  await expect(page.locator("[data-hero-sub]")).toHaveCount(0);
  for (const card of ["#notices [data-featured-notice]", "#news article a", "#blog article a"]) {
    await expect(page.locator(card).first()).toHaveAttribute("href", /\/(post|notice|guide|qna)\/[\w-]+\/$/);
  }
  await expect(page.locator("#guides a[data-guide-card]").first()).toHaveAttribute("href", /\/guide\/[\w-]+\/$/);
  const card = page.locator("#blog article a").first();
  const path = new URL((await card.getAttribute("href"))!, page.url()).pathname;
  await card.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(path);
});

test("글 데이터가 늦게 도착해도 카드로 포커스가 돌아온다", async ({ page }) => {
  let release = () => {};
  const arrived = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/notion-content.json*", async (route) => { await arrived; await route.continue(); });
  await openHome(page, "ko");
  const card = page.locator('[data-tool-card="flexboard"]');
  await expect(card).toHaveAttribute("href", /\/guide\/flexboard\/$/);
  await card.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  release();
  await expect(page.locator("#news article a").first()).toBeVisible();
  // 노션 글이 늦게 와도 카드와 열린 글은 그대로입니다.
  await expect(card).toHaveAttribute("href", /\/guide\/flexboard\/$/);
  await expect(page.locator("[data-step-guide='flexboard']")).toBeVisible();
  await page.locator("[data-modal-close]").first().click();
  await expect(card).toBeFocused();
});

test("영어 홈: Start here 세 단계와 제작 사례가 글로 연결되고, 블로그와 가이드 카드가 겹치지 않는다", async ({ page }) => {
  await openHome(page, "en");
  const steps = page.locator("[data-start-step]");
  await expect(steps).toHaveCount(3);
  for (const step of await steps.all()) {
    await expect(step).toHaveAttribute("href", /\/(notice\/first-steps|guide\/flexboard|guide\/video)\/$/);
  }
  await expect(page.locator("[data-start-example]")).toContainText("6–7 to 3–4");

  const hrefs = (selector: string) => page.locator(selector).evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  const guides = new Set(await hrefs("#guides a[data-guide-card]"));
  const blog = await hrefs("#blog article a");
  expect(blog.length).toBeGreaterThan(0);
  expect(blog.filter((href) => guides.has(href))).toEqual([]);

  await steps.nth(1).click();
  await expect(page.locator("[data-step-guide='flexboard']")).toBeVisible();
  // 글 위의 이름표도 탭과 같은 "Guides" 입니다(A-10).
  await expect(page.getByRole("dialog")).not.toContainText("Tool Guide");
});

test("한국어 홈에는 Start here 가 없다 (허브 시안 구성 유지)", async ({ page }) => {
  await openHome(page, "ko");
  await expect(page.locator("[data-start-here]")).toHaveCount(0);
});

test("영어 홈: 검수된 번역이 있는 글은 그 제목을 쓰고 Google 번역을 막는다", async ({ page }) => {
  const title = "Approved English title";
  await page.route("**/assets/card-i18n-en.json", async (route) => {
    const snapshot = await (await page.request.get("/notion-content.json")).json();
    const entries = Object.fromEntries(
      snapshot.rows.filter((row: { __type?: string }) => row.__type === "news").map((row: { Slug: string }) => [`post/${row.Slug}`, { title, summary: "Approved summary" }]),
    );
    await route.fulfill({ json: { entries } });
  });
  await openHome(page, "en");
  const card = page.locator("#news article").first().getByText(title);
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("translate", "no");
});

test("한국어 홈은 검수된 영어 제목을 받지 않는다", async ({ page }) => {
  let requested = false;
  page.on("request", (request) => { requested ||= request.url().includes("card-i18n-en"); });
  await openHome(page, "ko");
  await expect(page.locator("#news article").first()).toContainText(/[가-힣]/);
  expect(requested).toBe(false);
});
