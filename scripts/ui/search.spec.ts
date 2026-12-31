import { test, expect, type Page } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

// Local content only: no live Google translation, analytics or remote images.
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => { if (!localStorage.getItem("xconda-lang")) localStorage.setItem("xconda-lang", "ko"); });
  await page.goto("/dev.html");
  await expect(page.locator("#top h1")).toBeVisible();
});

const dialog = (page: Page) => page.locator("[data-search-dialog]");
const trigger = (page: Page) => page.locator("header button[aria-haspopup=dialog]");
const input = (page: Page) => dialog(page).getByRole("combobox");

async function audit(page: Page, selector?: string) {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const result = await page.evaluate(async (selector) => {
    const axe = (window as any).axe;
    const result = await axe.run(selector ? document.querySelector(selector) : document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return {
      violations: result.violations.map((v: any) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n: any) => ({ target: n.target, summary: n.failureSummary })) })),
      incomplete: result.incomplete.map((v: any) => ({ id: v.id, count: v.nodes.length })),
    };
  }, selector);
  await test.info().attach("axe-results", { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  expect(result.violations).toEqual([]);
}

test("search keyboard selection, IME, article handoff and focus restoration", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await trigger(page).click();
  await expect(input(page)).toBeFocused();
  await input(page).fill("FLEXBOARD");
  await expect(dialog(page).getByRole("option").first()).toBeVisible();
  await input(page).dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(dialog(page)).toBeVisible();
  await input(page).press("ArrowDown");
  const selected = dialog(page).locator('[role=option][aria-selected=true] [data-search-title]');
  const title = await selected.textContent();
  await input(page).press("Enter");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("#article-title")).toHaveText(title!);
  await expect(page.locator("[data-modal-close]")).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(dialog(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
  expect(errors).toEqual([]);
});

test("filters, clear, empty recovery and pagination", async ({ page }) => {
  await trigger(page).click();
  await expect(input(page)).toHaveValue("");
  const count = await dialog(page).getByRole("option").count();
  await dialog(page).getByRole("button", { name: "검색 결과 더 보기" }).click();
  await expect(dialog(page).getByRole("option")).toHaveCount(count + 24);
  const filter = dialog(page).getByRole("button", { name: "Q&A", exact: true });
  await filter.focus();
  await filter.press("Enter");
  await expect(filter).toHaveAttribute("aria-pressed", "true");
  await expect(dialog(page)).toBeVisible();
  for (const option of await dialog(page).getByRole("option").all()) await expect(option).toHaveAttribute("data-search-kind", "faq");
  await input(page).fill("no-match-9284759824");
  await expect(dialog(page).getByRole("option")).toHaveCount(0);
  await expect(dialog(page).getByText("검색 결과가 없습니다.")).toBeVisible();
  await dialog(page).getByRole("button", { name: "검색어와 필터 초기화" }).click();
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  await expect(dialog(page).getByRole("button", { name: "전체", exact: true })).toHaveAttribute("aria-pressed", "true");
  await input(page).fill("FLEXBOARD");
  await dialog(page).getByRole("button", { name: "검색어 지우기" }).click();
  await expect(input(page)).toHaveValue("");
});

test("focus trap, dismissal, shortcuts and editable-field protection", async ({ page }) => {
  await trigger(page).focus();
  await page.keyboard.press("Control+k");
  await expect(input(page)).toBeFocused();
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await dialog(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
  await page.keyboard.press("/");
  await expect(dialog(page)).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog(page)).toHaveCount(0);
  await expect(trigger(page)).toBeFocused();
  await page.locator("#top textarea").focus();
  await page.keyboard.press("/");
  await expect(dialog(page)).toHaveCount(0);
  await page.evaluate(() => {
    const field = document.createElement("div"); field.contentEditable = "true";
    document.body.appendChild(field); field.focus();
  });
  await page.keyboard.press("Control+k");
  await expect(dialog(page)).toHaveCount(0);
});

/**
 * 블로그의 가장 최근 글이 코드 블록을 갖고 있다고 가정하지 않습니다.
 * (예: 2026-11-27 에 동기화된 post/ai-video-beginner-guide 는 코드 블록이 없는 글입니다.)
 * 카드를 차례로 열어 [data-code-copy] 가 있는 글을 고르고, 첫 페이지에 없으면 '더 보기' 로 목록을 펼칩니다.
 */
async function openBlogPostWithCodeBlock(page: Page) {
  const cards = page.locator("#blog article a");
  await expect(cards.first()).toBeVisible();
  let checked = 0;
  for (;;) {
    const total = await cards.count();
    for (; checked < total; checked += 1) {
      await cards.nth(checked).click();
      await expect(page.locator("[data-modal-close]")).toBeVisible();
      if (await page.locator("[data-code-copy]").count()) return;
      await page.locator("[data-modal-close]").click();
      await expect(page.locator("[data-modal-close]")).toHaveCount(0);
    }
    const more = page.getByRole("button", { name: /^더 보기/ });
    if (!(await more.count())) break;
    await more.click();
  }
  throw new Error("블로그 글 중 코드 블록이 있는 글을 찾지 못했습니다.");
}

test("clipboard success, rejected permission and missing API show honest toasts", async ({ page }) => {
  await openBlogPostWithCodeBlock(page);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { (window as any).__copiedUrl = text; } } }));
  await page.locator("[data-modal-share]").click();
  await expect(page.locator("[data-sonner-toast][data-type=success]")).toContainText("링크 복사됨");
  expect(await page.evaluate(() => (window as any).__copiedUrl)).toMatch(/^https?:\/\//);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("denied"); } } }));
  await page.locator("[data-modal-share]").click();
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toContainText("링크를 복사하지 못했습니다");
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined }));
  await page.locator("[data-modal-share]").click();
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toContainText("링크를 복사하지 못했습니다");
  await expect(page.locator("[data-modal-share]")).toBeEnabled();
  await page.locator("[data-code-copy]").first().click();
  await expect(page.locator('[data-sonner-toast][data-type=error]').filter({ hasText: "텍스트를 복사하지 못했습니다" })).toBeVisible();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => {} } }));
  await page.locator("[data-code-copy]").first().click();
  await expect(page.locator('[data-sonner-toast][data-type=success]').filter({ hasText: "복사됨" })).toBeVisible();
  await page.getByRole("region", { name: "코드 블록", exact: true }).first().focus();
  await expect(page.getByRole("region", { name: "코드 블록", exact: true }).first()).toBeFocused();
});

test("@a11y desktop homepage and search populated/empty states", async ({ page }) => {
  await audit(page);
  await trigger(page).click();
  await audit(page);
  await input(page).fill("no-match-9284759824");
  await audit(page);
});

test("@a11y mobile search and navigation without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // 시안: 모바일에도 햄버거 없이 검색과 언어 4개가 상단바에 그대로 보입니다.
  await expect(page.locator("header [data-lang-target]:visible")).toHaveCount(4);
  await trigger(page).click();
  await input(page).fill("FLEXBOARD");
  await audit(page);
  const box = await dialog(page).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
});

test("@a11y English search labels and article share feedback", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("xconda-lang", "en"));
  await page.reload();
  await trigger(page).click();
  await expect(dialog(page).getByRole("heading", { name: "Search" })).toBeVisible();
  await expect(dialog(page).getByRole("button", { name: "Clear search" })).toHaveCount(0);
  await audit(page);
  await page.keyboard.press("Escape");
  await page.locator("#blog article a").first().click();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined }));
  await page.locator("[data-modal-share]").click();
  await expect(page.locator("[data-sonner-toast][data-type=error]")).toContainText("Could not copy the link");
  await audit(page, '[role="dialog"]');
});


test("hub final home: ask prompt, five pill tabs and tool card work", async ({ page }) => {
  await expect(page.locator('#top[data-home-design="hub-final-20261223"]')).toBeVisible();
  await expect(page.locator("#top h1")).toContainText("궁금하신가요?");
  const destinations = await page.locator("[data-pill-nav] [data-pill-tab]").evaluateAll((tabs) =>
    tabs.map((tab) => tab.getAttribute("data-pill-tab")),
  );
  expect(destinations).toEqual(["notices", "news", "blog", "guides", "faq"]);
  // 질문 프롬프트 제출 → ChatBot 패널이 열리고 곧바로 질문이 전송됩니다.
  await page.locator("#top textarea").fill("Turn");
  await page.getByTestId("hero-ai-open").click();
  await expect(page.getByTestId("chat-panel")).toBeVisible();
  await expect(page.getByTestId("chat-user-msg").last()).toContainText("Turn");
  await expect(page.getByTestId("chat-input")).toHaveValue("");
  await page.getByTestId("chat-close").click();
  await expect(page.locator("[data-guide-card]")).toHaveCount(16);
  const featured = page.locator('[data-tool-card="flexboard"]');
  await featured.click();
  // 카드는 실제 화면이 움직이는 글을 엽니다. (25개 모두의 내용은 smoke-html-guides 가 검사)
  await expect(page.locator('[role="dialog"][aria-modal="true"] #article-title')).not.toHaveText("");
  await expect(page.locator("[data-step-guide='flexboard'] .step-guide-item").first()).toBeVisible();
  await expect(page).toHaveURL(/\/guide\/flexboard\/$/);
  await page.locator("[data-modal-close]").click();
  await expect(featured).toBeFocused();
});

test("notice carousel and FAQ answers remain keyboard accessible", async ({ page }) => {
  // 시안 공지 캐러셀: 첫 슬라이드가 보이고, 다음 버튼으로 활성 슬라이드가 넘어갑니다.
  await expect(page.locator("[data-featured-notice]")).toBeVisible();
  await page.getByRole("button", { name: "다음 공지" }).click();
  // 활성 도트는 캐러셀 도트 컨테이너 안에서만 셉니다(스티키 탭·가이드 목록에도 aria-current 가 있습니다).
  await expect(page.locator('[data-carousel-dots] [aria-current="true"]')).toHaveCount(1);
  const question = page.locator("#faq button[aria-expanded]").first();
  const id = await question.getAttribute("aria-controls");
  const answer = page.locator(`[id="${id}"]`);
  await expect(question).toHaveAttribute("aria-expanded", "false");
  await expect(answer).toHaveAttribute("inert", "");
  await question.focus();
  await question.press("Enter");
  await expect(answer).not.toHaveAttribute("inert", "");
  await expect(answer.locator("p")).toBeVisible();
  await question.press("Tab");
  await expect(answer.getByRole("link")).toBeFocused();
  await answer.getByRole("link").click();
  await expect(page.locator("#article-title")).toBeVisible();
});

test("@a11y hub final home stays inside mobile, tablet and desktop viewports", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const element of await page.locator("#top textarea, [data-pill-nav] button, header button:visible, header a:visible").all()) {
      const box = await element.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    }
    if (width === 390 || width === 1440) await test.info().attach(`hub-home-${width}`, { body: await page.screenshot(), contentType: "image/png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await audit(page);
});

/* 2026-12-24 인수인계 D1~D10 회귀 방지 */
test("hero chips fill the prompt and only sending opens the panel", async ({ page }) => {
  const ask = page.locator("#top textarea");
  await ask.fill("크레딧 환불 되나요?");
  await ask.press("Enter");
  await expect(page.getByTestId("chat-user-msg")).toHaveText(["크레딧 환불 되나요?"]);
  await expect(ask).toHaveValue("");
  for (let i = 0; i < 4; i += 1) {
    await page.reload();
    const chip = page.locator("[data-hero-chip]").nth(i);
    const text = (await chip.textContent())!;
    await chip.click();
    await expect(ask).toHaveValue(text);
    await expect(ask).toBeFocused();
    await expect(page.getByTestId("chat-panel")).toBeHidden();
    await page.getByTestId("hero-ai-open").click();
    await expect(page.getByTestId("chat-user-msg")).toHaveText([text]);
    await expect(ask).toHaveValue("");
  }
});

test("notice banner slides show the original cover image", async ({ page }) => {
  // 공지는 불러온 뒤에 그려집니다. 첫 배너가 뜬 다음에 셉니다.
  await expect(page.locator(".hub-banner-slide").first()).toBeVisible();
  const slides = await page.locator(".hub-banner-slide").count();
  await expect(page.locator(".hub-banner-slide [data-banner-image]")).toHaveCount(slides);
  // 그림은 오른쪽 상자가 아니라 배너 전체에 깔립니다.
  const [slide, art] = await Promise.all([".hub-banner-slide", ".hub-banner-slide .hub-banner-art"].map((s) => page.locator(s).first().boundingBox()));
  expect(art).toEqual(slide);
});

test("list window shows thumbnails, and Q&A is sorted by newest date @a11y", async ({ page }) => {
  const dialog = page.locator("[data-entry-list-dialog]");
  for (const id of ["notices", "news", "blog", "faq"]) {
    await page.locator(`#${id} [data-view-all]`).click();
    const rows = await dialog.locator("[data-entry-list-row]").count();
    expect(await dialog.locator("[data-list-thumb]").count()).toBe(id === "faq" ? 0 : rows);
    if (id === "news") await audit(page);
    if (id === "faq") {
      const dates = await dialog.locator("time").evaluateAll((els) => els.map((el) => el.getAttribute("datetime")!.slice(0, 10)));
      expect(dates).toEqual([...dates].sort().reverse());
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
});

test("article buttons are not repeated: short posts get one set, xconda links get no second start button", async ({ page }) => {
  const box = page.locator('[role="dialog"]');
  await page.goto("/qna/why-faces-change-between-cuts/");
  await expect(box.locator('[data-cta="bottom"]')).toHaveCount(1);
  await expect(box.locator('[data-cta="top"]')).toHaveCount(0);
  await page.goto("/post/ai-prompt-editor/");
  await expect(box.locator('[data-cta="top"]')).toHaveCount(1);
  await expect(box.locator('[data-cta="bottom"]')).toHaveCount(1);
  await page.goto("/post/blocking-board-blocking-first/"); // 링크가 xconda.ai 인 글
  await expect(box.locator('[data-cta="bottom"] a')).toHaveCount(1);
  await expect(box.locator('[data-cta="bottom"] [data-cta-kind="pricing"]')).toBeVisible();
});

test("NEW badge lasts exactly one week from the posting date", async ({ page }) => {
  // 글이 계속 바뀌므로 날짜를 고정하지 않고, 첫 뉴스 글의 날짜를 기준으로 6일째·7일째를 봅니다.
  const first = page.locator("#news article").first();
  const posted = (await first.locator("time").getAttribute("datetime"))!.slice(0, 10);
  const at = (days: number, time: string) => {
    const d = new Date(`${posted}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return new Date(`${d.toISOString().slice(0, 10)}T${time}`);
  };
  for (const [now, on] of [[at(6, "23:59:00"), true], [at(7, "00:01:00"), false]] as const) {
    await page.clock.setFixedTime(now);
    await page.reload();
    await expect(first.locator("time")).toHaveAttribute("datetime", new RegExp(`^${posted}`));
    expect(/NEW/.test((await first.locator("a").first().textContent()) ?? "")).toBe(on);
  }
});

test("sticky tabs do not flicker around the sticking point", async ({ page }) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const flips = await page.evaluate(async () => {
      const nav = document.querySelector<HTMLElement>("[data-pill-nav]")!;
      window.scrollTo({ top: 0, behavior: "instant" });
      const start = nav.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(nav).top);
      let worst = 0;
      for (let y = start - 12; y <= start + 36; y += 4) {
        window.scrollTo({ top: y, behavior: "instant" });
        let count = 0;
        let previous = nav.classList.contains("is-stuck");
        for (let frame = 0; frame < 16; frame += 1) {
          await new Promise(requestAnimationFrame);
          const now = nav.classList.contains("is-stuck");
          if (now !== previous) count += 1;
          previous = now;
        }
        worst = Math.max(worst, count);
      }
      return worst;
    });
    expect(flips).toBeLessThanOrEqual(1);
  }
});
