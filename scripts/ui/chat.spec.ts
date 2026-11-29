import { test, expect } from "@playwright/test";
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

test("Q&A chatbot answers from hub content and opens the full article", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.getByTestId("chat-open").click();
  const panel = page.getByTestId("chat-panel");
  await expect(panel).toBeVisible();
  await expect(page.getByTestId("chat-input")).toBeFocused();

  await page.getByTestId("chat-input").fill("엑스콘다 가격이 얼마예요?");
  await page.getByTestId("chat-input").press("Enter");
  const answer = page.getByTestId("chat-answer").last();
  await expect(answer.locator("h3")).toHaveText(/크레딧 팩/);

  // Unrelated question: no confident answer, support email shown instead.
  await page.getByTestId("chat-input").fill("오늘 날씨 어때");
  await page.getByTestId("chat-input").press("Enter");
  await expect(panel).toContainText("cubeberry@cuberry.kr");

  // "전체 보기" opens the existing article dialog above the chat panel.
  await answer.getByRole("button", { name: /전체 보기/ }).click();
  await expect(page.locator("[role=dialog][aria-modal=true]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();

  await page.getByRole("button", { name: "챗봇 닫기" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByTestId("chat-open")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile chat follows keyboard resize and pan independently of the layout viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.getByTestId("chat-panel");
  // A headless browser has no software keyboard. Leave the page at 844px and
  // change only the metrics/events iOS exposes when the keyboard moves.
  const setView = (event: "resize" | "scroll", height: number, offsetTop: number) =>
    page.evaluate(({ event, height, offsetTop }) => {
      const viewport = window.visualViewport!;
      Object.defineProperties(viewport, {
        height: { configurable: true, value: height },
        offsetTop: { configurable: true, value: offsetTop },
      });
      viewport.dispatchEvent(new Event(event));
    }, { event, height, offsetTop });
  const expectPanel = (height: number, top: number) =>
    expect.poll(() => panel.boundingBox()).toMatchObject({ height, y: top });

  await setView("resize", 780, 0);
  await page.getByTestId("chat-open").click();
  await expectPanel(780, 0); // read the current size before any subsequent event
  await setView("resize", 420, 0);
  await expectPanel(420, 0);
  await setView("scroll", 420, 90);
  await expectPanel(420, 90);
  const expectInputInsidePanel = async () => {
    const frame = (await panel.boundingBox())!;
    const input = (await page.getByTestId("chat-input").boundingBox())!;
    expect(input.y).toBeGreaterThanOrEqual(frame.y);
    expect(input.y + input.height).toBeLessThanOrEqual(frame.y + frame.height);
  };
  await expectInputInsidePanel();
  await setView("resize", 844, 0); // keyboard dismissed
  await expectPanel(844, 0);

  // A phone in landscape uses the floating card. Its initial question chips
  // must scroll with the conversation, not push the input out of the card.
  await page.setViewportSize({ width: 844, height: 390 });
  await setView("resize", 200, 80);
  const card = (await panel.boundingBox())!;
  expect(card.y).toBeGreaterThanOrEqual(80);
  expect(card.y + card.height).toBeLessThanOrEqual(280);
  await expectInputInsidePanel();
});

test("chat falls back to the dynamic viewport and keeps its desktop card layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => Object.defineProperty(window, "visualViewport", { configurable: true, value: null }));
  await page.getByTestId("chat-open").click();
  const panel = page.getByTestId("chat-panel");
  await expect.poll(() => panel.boundingBox()).toMatchObject({ y: 0, height: 844 });
  await page.setViewportSize({ width: 390, height: 500 });
  await expect.poll(() => panel.boundingBox()).toMatchObject({ y: 0, height: 500 });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => panel.boundingBox()).toEqual({ x: 860, y: 260, width: 400, height: 620 });
});

test("Q&A chatbot panel has no WCAG A/AA violations @a11y", async ({ page }) => {
  await page.getByTestId("chat-open").click();
  await page.getByTestId("chat-input").fill("환불 받고 싶어요");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-answer")).toBeVisible();
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const axe = (window as any).axe;
    const r = await axe.run(document.querySelector("[data-testid=chat-panel]"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return r.violations.map((v: any) => ({ id: v.id, nodes: v.nodes.map((n: any) => n.target) }));
  });
  expect(violations).toEqual([]);
});

test("AI summary appears above the hub answer when a worker is connected, and disappears on failure", async ({ page }) => {
  let calls = 0;
  let fail = false;
  await page.route("https://qna-ai.test/ask", async (route) => {
    calls += 1;
    const body = route.request().postDataJSON();
    expect(body.docs[0].url).toMatch(/^https:\/\/hub\.xconda\.ai\/qna\//);
    if (fail) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "llm_unavailable", fallback: "bm25" }) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer: "AI가 정리한 테스트 답변입니다." }) });
  });
  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  await page.getByTestId("chat-open").click();
  await page.getByTestId("chat-input").fill("엑스콘다 가격이 얼마예요?");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-ai")).toContainText("AI가 정리한 테스트 답변입니다.");
  await expect(page.getByTestId("chat-answer")).toHaveCount(1);

  fail = true;
  await page.getByTestId("chat-input").fill("환불 받고 싶어요");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-answer")).toHaveCount(2);
  await expect(page.getByTestId("chat-ai")).toHaveCount(1); // 실패한 AI 칸은 사라지고 검색 답변만 남음
  expect(calls).toBe(2);
});

test("Q&A chatbot answers in English on the English hub", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("xconda-lang", "en"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  await page.getByTestId("chat-open").click();
  // The English translations load when the chat first opens.
  await expect(page.getByTestId("chat-panel")).toHaveAttribute("data-chat-lang", "en", { timeout: 15_000 });
  await page.getByTestId("chat-input").fill("How much do credit packs cost?");
  await page.getByTestId("chat-input").press("Enter");
  const answer = page.getByTestId("chat-answer").last();
  // Human translation from content/i18n/en.json, not the Korean original.
  await expect(answer.locator("h3")).toHaveText(/credit packs/i);
  await expect(answer).not.toContainText("크레딧");

  // A Korean question on the English hub still finds the same article, shown in English.
  await page.getByTestId("chat-input").fill("엑스콘다 가격이 얼마예요?");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-answer").last().locator("h3")).toHaveText(/credit packs/i);
});
