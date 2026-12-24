import { test, expect, type Page } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

/**
 * 핵심 사용자 흐름(유저플로우) 검증.
 * 화면 하나가 아니라 "홈 → 섹션 이동 → 글 열기 → 닫기 → 홈 복귀"처럼
 * 여러 단계를 거치는 흐름이 막히지 않는지 확인하고, 단계마다 WCAG A/AA 검사를 돌립니다.
 * 기기 3종(PC · 태블릿 · 모바일)에서 같은 흐름을 반복합니다.
 */

// 로컬 콘텐츠만 허용: 외부 번역 위젯·분석·원격 이미지는 막습니다.
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => { if (!localStorage.getItem("xconda-lang")) localStorage.setItem("xconda-lang", "ko"); });
  await page.goto("/dev.html");
  await expect(page.locator("#top h1")).toBeVisible();
});

const devices = [
  { name: "PC", viewport: { width: 1280, height: 900 } },
  { name: "태블릿", viewport: { width: 820, height: 1180 } },
  { name: "모바일", viewport: { width: 390, height: 844 } },
];

async function audit(page: Page, step: string) {
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const result = await page.evaluate(async () => {
    const axe = (window as any).axe;
    const r = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return r.violations.map((v: any) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
  });
  await test.info().attach(`axe-${step}`, { body: JSON.stringify(result, null, 2), contentType: "application/json" });
  expect(result, `${step} 단계 접근성 위반`).toEqual([]);
}

for (const device of devices) {
  test.describe(`${device.name} 유저플로우`, () => {
    test.use({ viewport: device.viewport });

    test("@a11y 홈 → 섹션 이동 → 돌아오기: 스티키 탭이 해당 섹션으로 이동", async ({ page }) => {
      await audit(page, "홈");
      const nav = page.locator("[data-pill-nav]");
      await expect(nav).toBeVisible();

      const targets = await nav.locator("[data-pill-tab]").evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-pill-tab")!),
      );
      expect(targets.length).toBeGreaterThan(0);

      for (const id of targets) {
        await nav.locator(`[data-pill-tab="${id}"]`).click();
        await expect(page.locator(`#${id}`)).toBeInViewport({ ratio: 0.1 });
      }
      await audit(page, "섹션 이동 후");

      await page.locator("#top h1").scrollIntoViewIfNeeded();
      await expect(page.locator("#top h1")).toBeVisible();
    });

    test("@a11y 추천 가이드 열기 → 내용 확인 → 닫기 → 홈에서 계속", async ({ page }) => {
      const featured = page.locator('[data-tool-card="flexboard"]');
      await expect(featured).toBeVisible();
      await featured.click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("#article-title, #manual-modal-title").first()).not.toHaveText("");
      await audit(page, "글 열림");

      await dialog.locator("[data-modal-close]").first().click();
      await expect(dialog).toHaveCount(0);
      await expect(featured).toBeFocused();
      await audit(page, "글 닫힘 후");
    });

    test("@a11y 툴 가이드 섹션: 도구 전환 → 선택 상태 반영", async ({ page }) => {
      const guides = page.locator("#guides");
      await guides.scrollIntoViewIfNeeded();
      // 툴 탐색기는 홈에서 접혀 있고 「전체 보기」로 펼칩니다.
      await expect(guides.locator("#guides-all")).toHaveCount(0);
      const all = guides.locator("[data-view-all]");
      await all.click();
      await expect(all).toHaveAttribute("aria-expanded", "true");
      // 데스크톱은 왼쪽 목록(nav), 모바일은 가로 스위처. 보이는 쪽만 고릅니다.
      const tools = guides.locator("nav button:visible, div.lg\\:hidden button:visible");
      await expect(tools.first()).toBeVisible();
      expect(await tools.count()).toBeGreaterThan(1);

      const second = tools.nth(1);
      await second.click();
      await expect(second).toHaveAttribute("aria-current", "true");
      await audit(page, "도구 전환 후");
    });

    test("@a11y 전체 보기 → 목록에서 글 열기 → 닫으면 원래 버튼으로 복귀", async ({ page }) => {
      for (const id of ["notices", "news", "blog", "faq"]) {
        const all = page.locator(`#${id} [data-view-all]`);
        await all.click();
        const list = page.locator("[data-entry-list-dialog]");
        await expect(list).toBeVisible();
        expect(await list.locator("[data-entry-list-row]").count()).toBeGreaterThan(6);
        if (id === "notices") await audit(page, "전체 목록");
        await list.locator("[data-entry-list-row]").last().click();
        await expect(list).toHaveCount(0);
        await expect(page.locator("#article-title")).toBeVisible();
        await page.locator("[data-modal-close]").click();
        await expect(all).toBeFocused();
      }
      const bar = page.locator("[data-bottom-notice]");
      await bar.click();
      await expect(page.locator("[data-entry-list-dialog]")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(bar).toBeFocused();
    });

    test("@a11y 헤더 검색 → 닫기 → 홈 복귀", async ({ page }) => {
      const searchTrigger = page.locator("header button[aria-haspopup=dialog]");
      await searchTrigger.click();
      const dialog = page.locator("[data-search-dialog]");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("combobox").fill("FLEXBOARD");
      await expect(dialog.getByRole("option").first()).toBeVisible();
      await audit(page, "검색 결과");

      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(searchTrigger).toBeFocused();
      await expect(page.locator("#top h1")).toBeVisible();
    });
  });
}
