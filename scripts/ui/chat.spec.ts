import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

// Local content only: no live Google translation, analytics or remote images.
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("xconda-lang")) localStorage.setItem("xconda-lang", "ko");
  });
  await page.goto("/dev.html");
  await expect(page.locator("#top h1")).toBeVisible();
});

test("QA 01 & 02: hero entry points, direct link, and starter chips answer with sources", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  let askCalls = 0;
  await page.route("https://qna-ai.test/ask", async (route) => {
    askCalls += 1;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer: "ok" }) });
  });
  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  // 히어로 질문 프롬프트 placeholder (허브 개편 시안)
  const heroAsk = page.locator("#top textarea");
  await expect(heroAsk).toHaveAttribute("placeholder", "엑스콘다 크레딧, 플렉스보드, 블로킹보드 뭐든 물어보세요");
  await expect(page.getByTestId("chat-open")).toContainText("AI 질문");

  // 히어로 AI 버튼 클릭 → 빈 입력 상태로 패널 열림
  await page.getByTestId("hero-ai-open").click();
  const panel = page.getByTestId("chat-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Xconda AI 가이드");
  await expect(page.getByTestId("chat-input")).toHaveValue("");

  // 패널 안 4개 시작 질문 칩 클릭 → 바로 전송되고 출처가 붙은 답이 뜸 (시안 흐름)
  const firstExample = page.getByTestId("chat-examples").getByRole("button").first();
  await expect(firstExample).toHaveText("15초 대화 장면을 만들려면 어떤 도구부터 써야 하나요?");
  await firstExample.click();
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(1);
  await expect(page.getByTestId("chat-ai").first()).toBeVisible();
  await expect(page.getByTestId("chat-sources").first()).toBeVisible();
  await expect(page.getByTestId("chat-source-link").first()).toBeVisible();
  await expect(page.getByTestId("chat-input")).toHaveValue("");
  expect(askCalls).toBe(1);

  // 닫았다가 히어로 예시 클릭 → 질문창에만 써지고, 화살표를 눌러야 패널이 열리며 전송됨
  await page.getByTestId("chat-close").click();
  await expect(panel).toBeHidden();
  await page.getByTestId("hero-ai-example").click();
  await expect(page.locator("#top textarea")).toHaveValue("웰컴 크레딧 500 받는 법");
  await expect(panel).toBeHidden();
  expect(askCalls).toBe(1);
  await page.getByTestId("hero-ai-open").click();
  await expect(panel).toBeVisible();
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(2);
  await expect(page.getByTestId("chat-user-msg").last()).toContainText("웰컴 크레딧 500 받는 법");
  await expect(page.getByTestId("chat-input")).toHaveValue("");
  expect(askCalls).toBe(2);

  // 패널이 열린 채로 질문창에 또 물으면 같은 대화에 이어집니다.
  await expect(page.getByTestId("chat-ai")).toHaveCount(2);
  await page.locator("#top textarea").fill("환불은 얼마나 걸려요");
  await page.getByTestId("hero-ai-open").click();
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(3);
  expect(askCalls).toBe(3);

  // 공유용 '바로 체험' 링크(?ai=1&q=...) → 열리면서 입력칸만 채움 (자동 전송 안 함)
  await page.goto("/dev.html?ai=1&q=" + encodeURIComponent("한 장의 사진으로 같은 공간의 여러 앵글을 만들고 싶어요."));
  await expect(page.getByTestId("chat-panel")).toBeVisible();
  await expect(page.getByTestId("chat-input")).toHaveValue("한 장의 사진으로 같은 공간의 여러 앵글을 만들고 싶어요.");
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(0);
  expect(askCalls).toBe(3);
  expect(errors).toEqual([]);
});

test("QA 03 & 04 & 10: production tool recommendation, multi-turn follow-up history, official source click & privacy-safe metrics", async ({ page }) => {
  const requests: any[] = [];
  await page.route("https://qna-ai.test/ask", async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const answer =
      requests.length === 1
        ? "컷 구성이 아직 없다면 FlexBoard부터 시작하고, 배우 위치와 카메라 이동이 핵심이라면 Blocking Board부터 시작해 보세요.\n1. 장면 구성 결정\n2. 도구에서 첫 컷 생성"
        : "배우는 앉아 있고 카메라 이동 경로가 핵심이라면 Blocking Board Top View에서 카메라 시작·종료 위치를 먼저 잡으세요.";
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer }) });
  });
  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  await page.getByTestId("hero-ai-open").click();
  const q1 = "15초 대화 장면을 만들려면 어떤 도구부터 써야 하나요?";
  await page.getByTestId("chat-input").fill(q1);
  await page.getByTestId("chat-input").press("Enter");

  await expect(page.getByTestId("chat-ai").first()).toContainText("FlexBoard");
  await expect(page.getByTestId("chat-sources").first()).toContainText("공식 가이드·공지");
  // FlexBoard와 Blocking Board 공식 문서가 함께 전달되었는지 검증
  const docStr = JSON.stringify(requests[0].docs);
  expect(docStr).toMatch(/FlexBoard/i);
  expect(docStr).toMatch(/Blocking Board|블로킹/i);

  // 같은 대화 창에서 후속 질문 전송 → history에 직전 질문·답변 포함
  const q2 = "배우는 앉아 있고 카메라만 움직이면요?";
  await page.getByTestId("chat-input").fill(q2);
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-ai")).toHaveCount(2);
  expect(requests.length).toBe(2);
  expect(Array.isArray(requests[1].history)).toBe(true);
  expect(JSON.stringify(requests[1].history)).toContain("15초 대화 장면");

  // 공식 가이드 출처 클릭 → 상세 모달 열림 + 지표 기록
  // 챗봇이 도킹된 동안에는 모달이 패널 옆에 놓이므로 aria-modal 이 없습니다(패널은 계속 쓸 수 있음).
  const articleModal = page.locator('[role=dialog]:not([data-testid="chat-panel"])');
  await page.getByTestId("chat-source-link").first().click();
  await expect(articleModal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(articleModal).toHaveCount(0);
  await expect(page.getByTestId("chat-panel")).toBeVisible();

  // QA 10: 열기·첫 질문(1회)·출처 클릭 기록 + 질문/답변 원문 미포함 검증
  const metrics = await page.evaluate(() => (window as any).__xcondaAiMetrics ?? []);
  const openEvents = metrics.filter((m: any) => m.event === "ai_guide_open");
  const firstQEvents = metrics.filter((m: any) => m.event === "ai_guide_first_question");
  const sourceEvents = metrics.filter((m: any) => m.event === "ai_guide_source_click");
  expect(openEvents.length).toBe(1);
  expect(openEvents[0].params.entry_point).toBe("hero_button");
  expect(firstQEvents.length).toBe(1); // 2번째 질문에는 중복 기록 안 됨
  expect(sourceEvents.length).toBe(1);
  const serialized = JSON.stringify(metrics);
  expect(serialized).not.toContain("15초 대화 장면");
  expect(serialized).not.toContain("카메라만 움직이면요");
  expect(serialized).not.toContain("FlexBoard부터 시작하고");
});

test("docked panel: article modal opens beside the panel and Tab stays within modal + panel", async ({ page }) => {
  await page.route("https://qna-ai.test/ask", async (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ answer: "ok" }) }),
  );
  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();

  await page.getByTestId("chat-open").click();
  await page.getByTestId("chat-examples").getByRole("button").first().click();
  await expect(page.getByTestId("chat-source-link").first()).toBeVisible();

  // 글 상세는 패널을 덮지 않고 왼쪽에 놓입니다. 화면 전체를 덮는 모달이 아니므로 aria-modal 은 없습니다.
  const panel = page.getByTestId("chat-panel");
  const articleModal = page.locator('[role=dialog]:not([data-testid="chat-panel"])');
  await page.getByTestId("chat-source-link").first().click();
  await expect(articleModal).toBeVisible();
  await expect(articleModal).not.toHaveAttribute("aria-modal", "true");
  const modalBox = (await articleModal.boundingBox())!;
  const panelBox = (await panel.boundingBox())!;
  expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(panelBox.x);
  await expect(panel).toBeVisible();

  // Tab 을 아무리 눌러도 포커스는 [챗봇 패널, 글 상세] 안에서만 돌고, 뒤에 가려진 허브 본문으로 나가지 않습니다.
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return false;
      return Boolean(
        el.closest('[data-testid="chat-panel"]') || el.closest('[role=dialog]:not([data-testid="chat-panel"])'),
      );
    });
    expect(inside).toBe(true);
  }

  // 패널 안에서 누른 Esc 는 챗봇만 닫고, 글 상세는 그대로 둡니다.
  await page.getByTestId("chat-input").focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(articleModal).toBeVisible();
});

test("QA 06: pending state hides FAQ, AI appears above FAQ on success, failure shows retry & guides without duplicating question", async ({ page }) => {
  let callCount = 0;
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  await page.route("https://qna-ai.test/ask", async (route) => {
    callCount += 1;
    if (callCount === 1) {
      await firstGate;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ answer: "AI가 정리한 최신 크레딧 안내입니다." }),
      });
    }
    if (callCount === 2) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "llm_unavailable", fallback: "bm25" }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ answer: "다시 시도로 불러온 환불 안내입니다." }),
    });
  });

  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  await page.getByTestId("chat-open").click();
  await page.getByTestId("chat-input").fill("엑스콘다 가격이 얼마예요?");
  await page.getByTestId("chat-input").press("Enter");

  // 생성 중: 상태 문구만 보이고 FAQ 카드는 섞이지 않음 + 중복 전송 차단
  await expect(page.getByTestId("chat-pending")).toContainText("공식 가이드를 확인하고 있어요.");
  await expect(page.getByTestId("chat-answer")).toHaveCount(0);
  await expect(page.getByTestId("chat-send")).toBeDisabled();

  releaseFirst();
  await expect(page.getByTestId("chat-ai").first()).toContainText("AI가 정리한 최신 크레딧 안내입니다.");
  await expect(page.getByTestId("chat-answer")).toHaveCount(1);

  // 성공 시 AI 답변이 공식 출처 및 FAQ 카드보다 위에 위치
  const aiBox = (await page.getByTestId("chat-ai").first().boundingBox())!;
  const srcBox = (await page.getByTestId("chat-sources").first().boundingBox())!;
  const faqBox = (await page.getByTestId("chat-answer").first().boundingBox())!;
  expect(aiBox.y).toBeLessThan(srcBox.y);
  expect(srcBox.y).toBeLessThan(faqBox.y);

  // 2번째 질문 실패(503) → 복구 문구 + 다시 시도 + 관련 가이드 보기 + 별도 출처 링크
  await page.getByTestId("chat-input").fill("환불 받고 싶어요");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-error")).toContainText("지금은 AI 답변을 불러오지 못했어요.");
  await expect(page.getByTestId("chat-retry")).toBeVisible();
  await expect(page.getByTestId("chat-view-guides")).toBeVisible();
  await expect(page.getByTestId("chat-sources")).toHaveCount(2); // 실패 상태에도 공식 출처 제공

  // 관련 가이드 보기 클릭 → 허브 근거 FAQ 펼쳐짐
  await page.getByTestId("chat-view-guides").click();
  await expect(page.getByTestId("chat-answer")).toHaveCount(2);

  // 다시 시도 클릭 → 중복 사용자 질문 없이 같은 턴이 성공으로 갱신
  const userCountBeforeRetry = await page.getByTestId("chat-user-msg").count();
  await page.getByTestId("chat-retry").click();
  await expect(page.getByTestId("chat-ai").last()).toContainText("다시 시도로 불러온 환불 안내입니다.");
  expect(await page.getByTestId("chat-user-msg").count()).toBe(userCountBeforeRetry);
  expect(callCount).toBe(3);
});

test("QA 07: mobile 390px keyboard resize, scroll lock, zero horizontal overflow, and desktop layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // 히어로 AI 행 포함 가로 넘침 없음
  const heroOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(heroOverflow).toBe(false);

  const panel = page.getByTestId("chat-panel");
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
  await expectPanel(780, 0);
  // 모바일에서 열릴 때 배경 스크롤 잠금 + 입력창 자동 포커스로 키보드 강제 팝업 방지
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await expect(page.getByTestId("chat-input")).not.toBeFocused();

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
  await setView("resize", 844, 0);
  await expectPanel(844, 0);

  // 가로 모드에서도 입력칸이 카드 안에 유지됨
  await page.setViewportSize({ width: 844, height: 390 });
  await setView("resize", 200, 80);
  const card = (await panel.boundingBox())!;
  expect(card.y).toBeGreaterThanOrEqual(80);
  expect(card.y + card.height).toBeLessThanOrEqual(280);
  await expectInputInsidePanel();

  // 데스크톱 전환 시 배경 스크롤 잠금 해제 + 오른쪽 도킹 사이드패널(380x900) 유지
  await page.setViewportSize({ width: 1280, height: 900 });
  await setView("resize", 900, 0);
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
  await expect.poll(() => panel.boundingBox()).toEqual({ x: 900, y: 0, width: 380, height: 900 });
  // 사이드바가 열려 있는 동안 런처는 숨겨집니다(헤더 ✕ 로 닫기).
  await expect(page.getByTestId("chat-open")).toHaveCount(0);
  // 도킹: 본문이 380px 만큼 밀려 허브 글이 패널 옆에 놓입니다. 가로 넘침 없음.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).paddingRight)).toBe("380px");
  expect(await page.evaluate(() => document.getElementById("main")!.getBoundingClientRect().right)).toBeLessThanOrEqual(900);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test("chat falls back to the dynamic viewport when visualViewport is unavailable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => Object.defineProperty(window, "visualViewport", { configurable: true, value: null }));
  await page.getByTestId("chat-open").click();
  const panel = page.getByTestId("chat-panel");
  await expect.poll(() => panel.boundingBox()).toMatchObject({ y: 0, height: 844 });
  await page.setViewportSize({ width: 390, height: 500 });
  await expect.poll(() => panel.boundingBox()).toMatchObject({ y: 0, height: 500 });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => panel.boundingBox()).toEqual({ x: 900, y: 0, width: 380, height: 900 });
});

test("QA 08 & 09: IME composition guard, Shift+Enter newline, Esc focus restoration, session draft persistence & WCAG A/AA @a11y", async ({ page }) => {
  await page.evaluate(() => {
    (window as any).__Xconda_QNA_AI__ = "";
  });

  // 히어로 AI 버튼으로 열기 → Esc 닫기 시 히어로 AI 버튼으로 포커스 복귀
  const heroBtn = page.getByTestId("hero-ai-open");
  await heroBtn.click();
  const input = page.getByTestId("chat-input");
  await expect(input).toBeFocused();

  // 한글 IME 조합 중 Enter는 전송하지 않음
  await input.fill("15초 대화");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(0);

  // Shift+Enter는 줄바꿈만 입력
  await input.press("Shift+Enter");
  await input.type("장면 초안");
  await expect(page.getByTestId("chat-user-msg")).toHaveCount(0);
  await expect(input).toHaveValue("15초 대화\n장면 초안");

  // 닫고 다시 열어도 미전송 초안과 대화가 유지됨 + Esc 닫기 시 원래 버튼으로 포커스 복귀
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("chat-panel")).toBeHidden();
  await expect(heroBtn).toBeFocused();

  await heroBtn.click();
  await expect(input).toHaveValue("15초 대화\n장면 초안");

  // 관련 없는 질문은 고객센터 이메일 안내
  await input.fill("오늘 날씨 어때");
  await input.press("Enter");
  await expect(page.getByTestId("chat-panel")).toContainText("cubeberry@cuberry.kr");

  // WCAG 2.1 A/AA 검사 (히어로 AI 행 + 열린 채팅 패널)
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

test("QA 05 & 09: English UI copy, welcome credit pause, international support email & Korean-free refund guidance", async ({ page }) => {
  const sentPayloads: any[] = [];
  await page.route("https://qna-ai.test/ask", async (route) => {
    const body = route.request().postDataJSON();
    sentPayloads.push(body);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ answer: "Welcome credits are back: new members get 500 after Verify. Email product@cubeberry.ai for support." }),
    });
  });

  await page.evaluate(() => {
    localStorage.setItem("xconda-lang", "en");
    localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test");
  });
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  // 영문 히어로 문구 확인
  await expect(page.locator("#top textarea")).toHaveAttribute(
    "placeholder",
    "Ask anything about Xconda credits, Flex Board, or Blocking Board",
  );
  await expect(page.getByTestId("hero-ai-example")).toHaveText("How to get 500 welcome credits");
  await expect(page.getByTestId("chat-open")).toContainText("Ask AI");

  await page.getByTestId("chat-open").click();
  await expect(page.getByTestId("chat-panel")).toHaveAttribute("data-chat-lang", "en", { timeout: 15_000 });
  await expect(page.getByTestId("chat-panel")).toContainText("Xconda AI Guide");

  // 500크레딧 신규 가입 질문 → 최신 웰컴 크레딧 공지(welcome-credit-resume)가 전달됨
  await page.getByTestId("chat-input").fill("If I sign up today, do I get 500 credits?");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-ai").first()).toContainText("Welcome credits are back");
  await expect(page.getByTestId("chat-sources").first()).toContainText("Official guides and notices");
  expect(JSON.stringify(sentPayloads[0].docs)).toContain("welcome-credit-resume");

  // 영문 환불 질문 → 한국 전화번호·한국 이메일 누출 없음
  await page.getByTestId("chat-input").fill("How do I get a refund?");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.getByTestId("chat-ai")).toHaveCount(2);
  // chat-answer 는 출처 FAQ 카드라 데이터 순위에 따라 달라집니다 — AI 답변 본문 기준으로 봅니다.
  const refundAnswer = page.getByTestId("chat-ai").last();
  await expect(refundAnswer).toContainText("product@cubeberry.ai");
  await expect(refundAnswer).not.toContainText("+82-70-8095-2302");
  await expect(refundAnswer).not.toContainText("cubeberry@cuberry.kr");
  expect(JSON.stringify(sentPayloads[1].docs)).toContain("product@cubeberry.ai");
  expect(JSON.stringify(sentPayloads[1].docs)).not.toContain("+82-70-8095-2302");
  expect(JSON.stringify(sentPayloads[1].docs)).not.toContain("cubeberry@cuberry.kr");
});

test("step-by-step beginner guide starts from image generation, steps through 1→5, and passes WCAG A/AA @a11y", async ({ page }) => {
  await page.getByTestId("chat-open").click();
  await expect(page.getByTestId("chat-beginner-start")).toBeVisible();

  await page.getByTestId("chat-beginner-start").click();
  const step1 = page.getByTestId("chat-guide").last();
  await expect(step1).toHaveAttribute("data-step", "1");
  await expect(step1.locator("h3")).toContainText("Image Generator");

  await step1.getByRole("button", { name: /Image Generator 상세 가이드/ }).click();
  // 도킹 상태에서는 모달이 패널 옆에 놓이며, Esc 는 모달만 닫고 패널은 그대로 둡니다.
  const articleModal = page.locator('[role=dialog]:not([data-testid="chat-panel"])');
  await expect(articleModal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(articleModal).toHaveCount(0);
  await expect(page.getByTestId("chat-panel")).toBeVisible();

  for (const expectedStep of ["2", "3", "4", "5"]) {
    await page.getByTestId("chat-guide").last().getByTestId("chat-guide-next").click();
    await expect(page.getByTestId("chat-guide").last()).toHaveAttribute("data-step", expectedStep);
  }
  await expect(page.getByTestId("chat-guide").last().getByTestId("chat-guide-restart")).toBeVisible();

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

test("AI launcher floats bottom-right as the large X on desktop and mobile and passes WCAG A/AA @a11y", async ({ page }) => {
  // 허브 개편 시안(2026-12-23): 헤더가 아니라 우측 하단에 큰 X + 'AI 질문' 라벨로 떠 있습니다.
  await page.setViewportSize({ width: 1920, height: 1080 });
  const launcher = page.getByTestId("chat-open");
  await expect(page.locator("header[data-hub-header]").getByTestId("chat-open")).toHaveCount(0);
  await expect(launcher).toContainText("AI 질문");
  await expect(launcher).toContainText("도구 추천 · 제작 순서 · Q&A");
  await expect(launcher).toHaveAttribute("data-launcher", "6");
  await expect(launcher).toHaveAttribute("data-launcher-place", "floating");
  const wideBox = (await launcher.boundingBox())!;
  expect(1920 - (wideBox.x + wideBox.width)).toBeCloseTo(16, 0);
  expect(1080 - (wideBox.y + wideBox.height)).toBeCloseTo(16, 0);

  // 버튼 자체의 WCAG 2.1 A/AA 대비·접근성 검사
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const axe = (window as any).axe;
    const r = await axe.run(document.querySelector("[data-testid=chat-open]"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return r.violations.map((v: any) => ({ id: v.id, nodes: v.nodes.map((n: any) => n.target) }));
  });
  expect(violations).toEqual([]);

  // 버튼으로 열고, 패널 ✕ 로 닫으면 포커스가 버튼으로 돌아옵니다.
  await launcher.click();
  await expect(page.getByTestId("chat-panel")).toBeVisible();
  await expect(page.getByTestId("chat-open")).toHaveCount(0);
  await page.getByTestId("chat-close").click();
  await expect(launcher).toBeFocused();

  // 모바일(390x844): 같은 버튼이 작은 크기로 우측 하단에
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(launcher).toHaveAttribute("data-launcher-place", "floating");
  const mobileBox = (await launcher.boundingBox())!;
  expect(390 - (mobileBox.x + mobileBox.width)).toBeCloseTo(16, 0);
  expect(844 - (mobileBox.y + mobileBox.height)).toBeCloseTo(16, 0);
});

test("hybrid UX: search hint, vague-question clarify, 3-stage pending, structured steps, notice highlight & WCAG A/AA @a11y", async ({ page }) => {
  let askCalls = 0;
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  await page.route("https://qna-ai.test/ask", async (route) => {
    askCalls += 1;
    if (askCalls === 1) {
      await firstGate;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          answer:
            "대화 장면은 Blocking Board에서 동선을 먼저 잡은 뒤 FlexBoard로 컷을 나누세요.\n1. Blocking Board에서 두 배우 위치와 카메라 경로 배치하기\n2. FlexBoard에서 컷별 이미지 만들기",
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        answer: "웰컴 크레딧 지급은 현재 일시 중단되었습니다.\n1. 상단 고정 공지 확인하기\n2. 재개 공지를 기다려 주세요",
      }),
    });
  });

  await page.evaluate(() => localStorage.setItem("xconda-qna-ai-endpoint", "https://qna-ai.test"));
  await page.reload();
  await expect(page.locator("#top h1")).toBeVisible();

  // 히어로 질문 프롬프트 + 추천 질문 칩(첫 칩은 AI 예시) 표시 — 검색창 힌트의 새 디자인 대응
  await expect(page.locator("#top textarea")).toBeVisible();
  await expect(page.getByTestId("hero-ai-example")).toBeVisible();

  // 모호한 질문 → 단정하지 않고 1개 질문 + 선택지 칩 되묻기 (/ask 미호출)
  await page.getByTestId("hero-ai-open").click();
  await page.getByTestId("chat-input").fill("영상 만들고 싶어요");
  await page.getByTestId("chat-input").press("Enter");
  const clarify = page.getByTestId("chat-clarify");
  await expect(clarify).toBeVisible();
  expect(askCalls).toBe(0);

  // 선택지 클릭 → 3단계 진행 상태(chat-pending-steps) 표시
  await clarify.getByRole("button").first().click();
  await expect(page.getByTestId("chat-pending-steps").locator("li")).toHaveCount(3);

  // 완료 → 번호 단계 '바로 할 일'(chat-ai-steps) 구조화 + 대표 공식 가이드 버튼
  releaseFirst();
  await expect(page.getByTestId("chat-ai-steps").first().locator("li")).toHaveCount(2);
  await expect(page.getByTestId("chat-source-link").first()).toContainText("공식 가이드 열기");

  // 웰컴 500 질문 → 공지 강조(data-notice-highlight) 카드 표시
  await page.getByTestId("chat-input").fill("가입하면 500크레딧 주나요?");
  await page.getByTestId("chat-input").press("Enter");
  await expect(page.locator('[data-testid="chat-ai"][data-notice-highlight="true"]')).toBeVisible();

  // 신규 UX 요소 전체 WCAG 2.1 A/AA 검사
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const violations = await page.evaluate(async () => {
    const axe = (window as any).axe;
    const panelRes = await axe.run(document.querySelector("[data-testid=chat-panel]"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    const heroRes = await axe.run(document.querySelector("#top"), {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return [...panelRes.violations, ...heroRes.violations].map((v: any) => ({
      id: v.id,
      nodes: v.nodes.map((n: any) => n.target),
    }));
  });
  expect(violations).toEqual([]);
});

