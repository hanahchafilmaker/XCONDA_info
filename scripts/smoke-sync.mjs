/**
 * 노션 동기화 회귀 테스트.
 *
 * 공개 프록시(notion-api.splitbee.io)가 죽어 있으면 앱은 정적 스냅샷(notion-content.json)으로
 * 폴백한다. 어떤 경우에도 글 목록이 나와야 한다.
 *
 * 2026-10-21 결정으로 수동 "지금 동기화(Sync now)" 버튼을 숨겼고, 2026-12-31 결정으로 푸터의
 * "Notion 동기화 · n분 전" 문구도 뺐다. 동기화 상태는 저장소 Actions 에서 확인한다.
 *   ① 프록시·스냅샷·Actions 상태가 어떻든 글이 나오는지
 *   ② 동기화 문구와 버튼이 다시 나타나지 않는지
 * 를 검증한다. 실제 앱 번들(IIFE)을 jsdom 에서 실행하고 fetch 를 스텁한다.
 *   node scripts/smoke-sync.mjs [번들 경로]      (기본: ../dist-test/app.js)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const here = path.dirname(fileURLToPath(import.meta.url));
const bundlePath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(here, "../dist-test/app.js");
const bundle = fs.readFileSync(bundlePath, "utf8");

const PAGE_ID = "3e72ebc0-17ad-8024-a3f5-ef8fb9f8c6dd"; // src/notion.ts DEFAULT_ENDPOINT 와 동일
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const row = (n, extra = {}) => ({
  id: `00000000-0000-0000-0000-00000000000${n}`,
  Title: `공지 ${n}`,
  Type: "공지",
  Published: true,
  Date: "2026-09-29",
  ...extra,
});

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});

/**
 * @param snapshotAgeMin  스냅샷이 만들어진 지 몇 분 됐는가
 * @param proxy           "dead" = splitbee /table 500 + /page 는 표 없음 (현재 실제 상태)
 *                        "live" = /table 이 행 4개(새 글 1개 포함)를 돌려줌
 */
async function runScenario({ name, snapshotAgeMin, proxy, health }) {
  const problems = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => problems.push(`jsdomError: ${e.message}`));

  const dom = new JSDOM(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>t</title></head><body><div id="root"></div></body></html>`,
    { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/dev.html", virtualConsole: vc },
  );
  const { window } = dom;

  class IO {
    constructor(cb) { this.cb = cb; }
    observe(el) { this.cb([{ isIntersecting: true, target: el }], this); }
    unobserve() {}
    disconnect() {}
  }
  window.IntersectionObserver = IO;
  window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.scrollTo = () => {};
  Object.defineProperty(window.HTMLElement.prototype, "scrollIntoView", { value() {}, writable: true });
  // jsdom 은 미디어 재생을 구현하지 않습니다 — `play()` 가 undefined 를 돌려주면
  // `play().catch(...)` 가 TypeError 로 터져 런타임 오류로 잡힙니다(2026-11-30 main 빌드 실패).
  // 실제 브라우저처럼 Promise 를 돌려주도록 채웁니다.
  window.HTMLMediaElement.prototype.play = function play() { return Promise.resolve(); };
  window.HTMLMediaElement.prototype.pause = function pause() {};

  const snapshotRows = [row(1), row(2), row(3)];
  const snapshot = {
    generatedAt: new Date(Date.now() - snapshotAgeMin * 60_000).toISOString(),
    source: { pageId: PAGE_ID, collectionViewId: null, collectionId: null },
    rows: snapshotRows,
    pages: {},
  };
  const calls = [];
  window.fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("api.github.com")) {
      // Actions 실행 상태 — 배지가 "동기화가 살아 있는가"를 확인하는 경로
      if (!health) return reply(503, "unavailable");
      const at = (min) => new Date(Date.now() - min * 60_000).toISOString();
      return reply(200, {
        workflow_runs: [
          { status: "completed", conclusion: health.lastRunOk ? "success" : "failure", updated_at: at(health.lastRunMinAgo) },
          { status: "completed", conclusion: "success", updated_at: at(health.lastSuccessMinAgo) },
        ],
      });
    }
    if (url.includes("notion-content.json")) return reply(200, snapshot);
    if (url.includes("/v1/table/")) {
      return proxy === "live" ? reply(200, [...snapshotRows, row(4, { Title: "방금 올린 새 글" })]) : reply(500, "Internal Server Error");
    }
    if (url.includes("/v1/page/")) return reply(200, { [PAGE_ID]: { value: { value: { id: PAGE_ID, type: "page" } } } }); // 표(행) 없음
    return reply(404, "not found");
  };

  const script = window.document.createElement("script");
  script.textContent = bundle;
  window.document.body.appendChild(script);
  await wait(1200);

  const doc = window.document;
  const badge = () => /[^.·]*(?:Notion|노션)[^.·]*(?:동기화|sync|연동|캐시)[^.]*/i.exec(doc.querySelector("footer")?.textContent ?? "")?.[0]?.trim() ?? "";
  // 공지 섹션은 첫 글을 큰 카드로, 나머지를 목록으로 그리므로 제목이 몇 개 보이는지로 센다.
  const noticeRows = () => {
    const text = doc.querySelector("#notices")?.textContent ?? "";
    return ["공지 1", "공지 2", "공지 3", "방금 올린 새 글"].filter((title) => text.includes(title)).length;
  };
  // 숨기기로 결정된 버튼이 되살아나면 실패시킨다 (10/21 결정 회귀 방지).
  const syncButtons = () =>
    [...doc.querySelectorAll("button")].filter((b) => /지금 동기화|Sync now|동기화 완료|Synced/.test(b.getAttribute("aria-label") ?? ""));

  const initial = { badge: badge(), rows: noticeRows() };
  const syncButtonCount = syncButtons().length;
  window.close();

  return { name, initial, syncButtonCount, problems, liveCalls: calls.filter((u) => u.includes("splitbee")).length };
}

const scenarios = [
  { name: "프록시 사망 + 낡은 스냅샷(7시간)", snapshotAgeMin: 7 * 60, proxy: "dead" },
  { name: "프록시 사망 + 신선한 스냅샷(90분)", snapshotAgeMin: 90, proxy: "dead" },
  { name: "스냅샷은 3일 전 · 마지막 동기화는 2분 전", snapshotAgeMin: 3 * 24 * 60, proxy: "dead", health: { lastRunOk: true, lastRunMinAgo: 2, lastSuccessMinAgo: 2 } },
  { name: "마지막 동기화 실패 · 마지막 성공은 2일 전", snapshotAgeMin: 60, proxy: "dead", health: { lastRunOk: false, lastRunMinAgo: 5, lastSuccessMinAgo: 2 * 24 * 60 } },
  { name: "프록시 정상 + 스냅샷(10분)", snapshotAgeMin: 10, proxy: "live" },
];

const failures = [];
for (const spec of scenarios) {
  const result = await runScenario(spec);
  const fail = (msg) => failures.push(`[${spec.name}] ${msg}`);
  if (result.syncButtonCount > 0) fail(`숨기기로 한 "지금 동기화" 버튼이 보임 (${result.syncButtonCount}개)`);
  if (result.problems.length) fail(`런타임 오류: ${result.problems.slice(0, 3).join(" | ")}`);
  if (result.initial.badge) fail(`빼기로 한 동기화 문구가 보임: "${result.initial.badge}"`);
  if (result.initial.rows !== 3) fail(`공지 수가 3이 아님: ${result.initial.rows}`);
  console.log(
    `${failures.some((f) => f.startsWith(`[${spec.name}]`)) ? "✖" : "✔"} ${spec.name}\n` +
      `    공지 ${result.initial.rows}개, 동기화 문구 ${result.initial.badge ? "있음" : "없음"}, 동기화 버튼 ${result.syncButtonCount}개`,
  );
}

if (failures.length) {
  console.error("\nFAIL:\n - " + failures.join("\n - "));
  process.exit(1);
}
console.log("\nPASS — 동기화 상태와 상관없이 글이 나오고, 동기화 문구와 버튼은 보이지 않습니다.");
