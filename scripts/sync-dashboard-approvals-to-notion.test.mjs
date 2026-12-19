/**
 * 대시보드 승인 → 노션 `승인` 체크박스 테스트 (2026-12-04)
 *
 * 네트워크를 쓰지 않습니다. `globalThis.fetch`를 가짜 Worker + 가짜 노션 API로 바꿔
 *   · 승인 기록이 없는 글은 **읽지도 쓰지도 않는지**
 *   · 승인자가 wjwn93@gmail.com이 아닌 기록은 무시하는지
 *   · 이미 켜진 체크박스는 건드리지 않는지 (멱등성)
 *   · dry-run에서는 PATCH를 절대 보내지 않는지
 *   · 한 글의 PATCH 실패가 나머지를 막지 않는지
 * 를 확인합니다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** 가짜 fetch: approvals → 승인 기록, /v1/pages → 체크박스 상태, PATCH → 기록 */
function fakeFetch({ approvals, states, failPatchFor = new Set() }) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const s = String(url);
    calls.push({ url: s, method: init.method ?? "GET", body: init.body ?? null });
    if (s.includes("/approvals")) return json({ ok: true, approvals });
    const m = /^https:\/\/api\.notion\.com\/v1\/pages\/([^/?]+)$/.exec(s);
    if (m) {
      const id = decodeURIComponent(m[1]);
      if ((init.method ?? "GET") === "PATCH") {
        if (failPatchFor.has(id)) return new Response("boom", { status: 500 });
        states[id] = true;
        return json({});
      }
      return json({ id, properties: { 승인: { checkbox: states[id] === true } } });
    }
    return new Response("not found", { status: 404 });
  };
  return { fetch, calls };
}

const PAGE_1 = "4252ebc0-17ad-819d-9997-ec927aec37be";
const PAGE_2 = "4252ebc0-17ad-8114-a09b-fb943b5f2681";
const PAGE_3 = "4252ebc0-17ad-8135-a5af-dae9a9930352";

const APPROVED_1 = {
  "mhw-article-1": {
    article_id: "mhw-article-1",
    approved_by: "wjwn93@gmail.com",
    approved_at: "2026-12-03T04:13:50.270Z",
  },
};

test("승인 없는 글은 읽지도 쓰지도 않는다 — ②③번 체크박스는 절대 안 켬", async () => {
  const { syncApprovalsToNotion } = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const states = { [PAGE_1]: true, [PAGE_2]: false, [PAGE_3]: false };
  const { fetch, calls } = fakeFetch({ approvals: APPROVED_1, states });
  const result = await syncApprovalsToNotion({
    token: "test-token",
    dryRun: false,
    fetcher: fetch,
    log: () => {},
  });
  assert.deepEqual(result.ticked, []);
  assert.deepEqual(
    result.already.map((d) => d.articleId),
    ["mhw-article-1"],
  );
  assert.deepEqual(result.failed, []);
  // ②③번 페이지에는 GET도 PATCH도 가지 않았습니다.
  assert.equal(
    calls.some((c) => c.url.includes(PAGE_2) || c.url.includes(PAGE_3)),
    false,
  );
});

test("승인됐는데 체크가 꺼져 있으면 --write에서만 켠다", async () => {
  const mod = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const states = { [PAGE_1]: true, [PAGE_2]: false, [PAGE_3]: false };
  const approvals = {
    ...APPROVED_1,
    "mhw-article-2": {
      article_id: "mhw-article-2",
      approved_by: "wjwn93@gmail.com",
      approved_at: "2026-12-04T06:00:00.000Z",
    },
  };
  // dry-run: PATCH 없음, tick 예정으로만 보고합니다.
  {
    const { fetch, calls } = fakeFetch({ approvals, states: { ...states } });
    const result = await mod.syncApprovalsToNotion({
      token: "test-token",
      dryRun: true,
      fetcher: fetch,
      log: () => {},
    });
    assert.equal(result.ticked.length, 1);
    assert.equal(result.ticked[0].articleId, "mhw-article-2");
    assert.equal(
      calls.some((c) => c.method === "PATCH"),
      false,
    );
  }
  // --write: ②번만 PATCH하고, 본문·다른 속성은 담지 않습니다.
  {
    const live = { ...states };
    const { fetch, calls } = fakeFetch({ approvals, states: live });
    const result = await mod.syncApprovalsToNotion({
      token: "test-token",
      dryRun: false,
      fetcher: fetch,
      log: () => {},
    });
    assert.deepEqual(
      result.ticked.map((d) => d.articleId),
      ["mhw-article-2"],
    );
    const patches = calls.filter((c) => c.method === "PATCH");
    assert.equal(patches.length, 1);
    assert.ok(patches[0].url.includes(PAGE_2));
    assert.deepEqual(JSON.parse(patches[0].body), { properties: { 승인: { checkbox: true } } });
    assert.equal(live[PAGE_2], true);
  }
});

test("승인자가 다르면 무시한다 · 모르는 글 ID도 무시한다", async () => {
  const { syncApprovalsToNotion } = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const states = { [PAGE_1]: false, [PAGE_2]: false, [PAGE_3]: false };
  const { fetch, calls } = fakeFetch({
    approvals: {
      "mhw-article-1": { approved_by: "someone-else@example.com", approved_at: "2026-12-04T00:00:00.000Z" },
      "mhw-article-99": { approved_by: "wjwn93@gmail.com", approved_at: "2026-12-04T00:00:00.000Z" },
    },
    states,
  });
  const result = await syncApprovalsToNotion({
    token: "test-token",
    dryRun: false,
    fetcher: fetch,
    log: () => {},
  });
  assert.deepEqual(result.ticked, []);
  assert.deepEqual(result.already, []);
  // 승인 기록만 읽고 노션에는 아무 요청도 가지 않았습니다.
  assert.equal(
    calls.some((c) => c.url.includes("api.notion.com")),
    false,
  );
});

test("한 글 PATCH 실패가 나머지를 막지 않고 실패로 보고된다", async () => {
  const { syncApprovalsToNotion } = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const states = { [PAGE_1]: false, [PAGE_2]: false, [PAGE_3]: false };
  const approvals = {
    "mhw-article-1": { approved_by: "wjwn93@gmail.com", approved_at: "2026-12-03T04:13:50.270Z" },
    "mhw-article-2": { approved_by: "wjwn93@gmail.com", approved_at: "2026-12-04T06:00:00.000Z" },
  };
  const { fetch } = fakeFetch({ approvals, states, failPatchFor: new Set([PAGE_1]) });
  const result = await syncApprovalsToNotion({
    token: "test-token",
    dryRun: false,
    fetcher: fetch,
    log: () => {},
  });
  assert.deepEqual(
    result.ticked.map((d) => d.articleId),
    ["mhw-article-2"],
  );
  assert.deepEqual(
    result.failed.map((f) => f.articleId),
    ["mhw-article-1"],
  );
  assert.match(result.failed[0].error, /HTTP 500/);
});

test("2026-12-04 라이브 상태 그대로면 아무것도 안 켠다 (① 승인됨·체크됨, ②③ 승인 없음)", () => {
  // 순수 판정 함수만 확인합니다 — 네트워크 없음.
  return import("../scripts/sync-dashboard-approvals-to-notion.mjs").then((mod) => {
    const targets = mod.approvedTargets(APPROVED_1);
    assert.deepEqual(
      targets.map((t) => t.articleId),
      ["mhw-article-1"],
    );
    const decisions = mod.decideTicks(targets, { "mhw-article-1": true });
    assert.deepEqual(decisions, [{ articleId: "mhw-article-1", pageId: PAGE_1, action: "already" }]);
  });
});

test("ARTICLE_PAGE_IDS 세 값은 모두 유효한 표준 UUID 다 (2026-12-19 HTTP 400 원인 재발 방지)", async () => {
  const mod = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  // xconda-planning/marketing/mhw-articles.json 의 notionUrl(하이픈 없는 32자리)에서 나온 값
  assert.deepEqual(mod.ARTICLE_PAGE_IDS, {
    "mhw-article-1": "4252ebc0-17ad-819d-9997-ec927aec37be",
    "mhw-article-2": "4252ebc0-17ad-8114-a09b-fb943b5f2681",
    "mhw-article-3": "4252ebc0-17ad-8135-a5af-dae9a9930352",
  });
  for (const [articleId, pageId] of Object.entries(mod.ARTICLE_PAGE_IDS)) {
    assert.match(pageId, uuid, `${articleId} 페이지 ID 가 UUID 형식이 아닙니다`);
    assert.equal(mod.canonicalPageId(pageId.replace(/-/g, "")), pageId);
  }
});

test("canonicalPageId: 하이픈 없는 32자리·하이픈이 어긋난 값을 바로잡고, UUID 가 될 수 없으면 null", async () => {
  const { canonicalPageId } = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  assert.equal(canonicalPageId("4252ebc017ad819d9997ec927aec37be"), PAGE_1);
  // 2026-12-19 이전 표에 들어 있던 값(하이픈이 4+8로 어긋남)도 표준 형식으로 고칩니다.
  assert.equal(canonicalPageId("4252ebc0-17ad-819d-9997-ec92-7aec37be"), PAGE_1);
  assert.equal(canonicalPageId("4252ebc0-17ad-8114-a09b-fb94-3b5f2681"), PAGE_2);
  assert.equal(canonicalPageId("4252ebc0-17ad-8135-a5af-dae9-a9930352"), PAGE_3);
  assert.equal(canonicalPageId("not-a-page-id"), null);
  assert.equal(canonicalPageId(""), null);
  assert.equal(canonicalPageId(undefined), null);
});

test("표의 페이지 ID 가 UUID 가 아니면 노션에 보내지 않고 건너뛴다", async () => {
  const mod = await import("../scripts/sync-dashboard-approvals-to-notion.mjs");
  const original = mod.ARTICLE_PAGE_IDS["mhw-article-1"];
  mod.ARTICLE_PAGE_IDS["mhw-article-1"] = "4252ebc0-17ad-819d-9997-zzzz-7aec37be";
  try {
    assert.deepEqual(mod.approvedTargets(APPROVED_1), []);
  } finally {
    mod.ARTICLE_PAGE_IDS["mhw-article-1"] = original;
  }
});
