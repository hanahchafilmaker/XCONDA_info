/**
 * 노션 영어 DB → 허브 동기화 테스트 (2026-12-04)
 *
 * 네트워크를 쓰지 않습니다. `globalThis.fetch` 를 가짜 노션 API 로 바꿔
 *   · `승인` 이 꺼진 페이지를 **절대 읽지/쓰지 않는지**
 *   · 노션 블록(이미지·표·콜아웃·2단 배치)이 허브 블록으로 옮겨지는지
 *   · 이미지 1장이라도 실패하면 그 글을 **보류**하는지
 * 를 확인합니다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const RICH = (t) => [{ type: "text", plain_text: t, text: { content: t } }];

/** 가짜 노션 트리 — id → children */
function fakeNotion(tree, calls) {
  return async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push(u.pathname + u.search);
    const p = u.pathname;
    if (p.startsWith("/v1/databases/") && p.endsWith("/query")) {
      return json({ results: tree.pages, has_more: false, next_cursor: null });
    }
    if (p.startsWith("/v1/databases/")) {
      return json({ data_sources: [{ id: "ds-1" }] });
    }
    const m = /^\/v1\/blocks\/([^/]+)\/children/.exec(p);
    if (m) {
      const id = decodeURIComponent(m[1]);
      return json({ results: tree.children[id] ?? [], has_more: false, next_cursor: null });
    }
    return new Response("not found", { status: 404 });
  };
}
const json = (body) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

function page({ id, title, slug, approve, seoTitle = "", seoDesc = "" }) {
  return {
    id,
    properties: {
      Title: { title: RICH(title) },
      Slug: { rich_text: RICH(slug) },
      "SEO Title": { rich_text: RICH(seoTitle) },
      "SEO Description": { rich_text: RICH(seoDesc) },
      승인: { checkbox: approve },
    },
  };
}

/** 테스트용 임시 저장소 — en.json·notion-content.json 만 있으면 됩니다. */
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "en-sync-"));
  fs.mkdirSync(path.join(dir, "content/i18n"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "content/i18n/en.json"),
    `${JSON.stringify({ lang: "en", updated: "2026-12-01", entries: {} }, null, 2)}\n`,
  );
  fs.writeFileSync(path.join(dir, "notion-content.json"), JSON.stringify({ rows: [{ Slug: "approved-post" }] }));
  return dir;
}

const block = (type, props) => ({ object: "block", id: props.id ?? `${type}-${Math.random().toString(16).slice(2)}`, type, [type]: props });

test("노션 블록 → 허브 블록: 이미지·표·콜아웃·2단 배치", async () => {
  const { readBody } = await import("../scripts/notion-en-sync.mjs");
  const tree = {
    pages: [],
    children: {
      "page-1": [
        block("paragraph", { rich_text: RICH("Start here.") }),
        block("heading_1", { rich_text: RICH("Step 1") }),
        block("bulleted_list_item", { rich_text: RICH("cut A") }),
        block("bulleted_list_item", { rich_text: RICH("cut B") }),
        block("callout", { icon: { type: "emoji", emoji: "📌" }, rich_text: RICH("In short") }),
        block("image", { type: "external", external: { url: "https://img.example/a.png" }, caption: RICH("board") }),
        block("table", { table_width: 2 }),
        block("column_list", {}),
      ],
      "table-1": [], // 위 table 블록 ID 와 다르므로 아래에서 명시
    },
  };
  tree.children["page-1"][6].id = "tbl";
  tree.children.tbl = [
    block("table_row", { cells: [RICH("A"), RICH("B")] }),
    block("table_row", { cells: [RICH("1"), RICH("2")] }),
  ];
  tree.children["page-1"][7].id = "cols";
  tree.children.cols = [block("column", { id: "col-a" }), block("column", { id: "col-b" })];
  tree.children["col-a"] = [block("paragraph", { rich_text: RICH("left") })];
  tree.children["col-b"] = [block("paragraph", { rich_text: RICH("right") })];

  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith("https://img.example/")) {
      calls.push(s);
      return new Response(Buffer.from("png-bytes"), { headers: { "content-type": "image/png" } });
    }
    return fakeNotion(tree, calls)(url, init);
  };
  try {
    process.env.NOTION_TOKEN = "test-token";
    const body = await readBody("page-1", { slug: "slide-test", dryRun: true, log: () => {} });
    const types = body.blocks.map((b) => b.type);
    assert.deepEqual(types, ["p", "h2", "ul", "callout", "img", "table", "p", "p"]);
    assert.deepEqual(body.blocks[2].items, ["cut A", "cut B"]);
    assert.equal(body.blocks[3].icon, "📌");
    assert.match(body.blocks[4].src, /assets\/en\/slide-test\/.+\.png$/);
    assert.deepEqual(body.blocks[5].rows, [["A", "B"], ["1", "2"]]);
    // 2단 배치는 순서대로 펼쳐집니다(내용 손실 없음).
    assert.deepEqual([body.blocks[6].text, body.blocks[7].text], ["left", "right"]);
    assert.equal(body.imageCount ?? body.images.length, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("이미지를 받지 못하면 그 글은 쓰지 않는다(보류 사유를 남긴다)", async () => {
  const { readBody } = await import("../scripts/notion-en-sync.mjs");
  const tree = {
    pages: [],
    children: { p1: [block("image", { type: "external", external: { url: "https://img.example/broken.png" }, caption: RICH("x") })] },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("https://img.example/")) return new Response("nope", { status: 403 });
    return fakeNotion(tree, [])(url, init);
  };
  try {
    const body = await readBody("p1", { slug: "broken", dryRun: true, log: () => {} });
    assert.equal(body.imageFailures, 1);
    assert.equal(body.images.length, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("승인 체크박스가 꺼진 페이지는 대상에서 빠진다", async () => {
  const { queryApproved } = await import("../scripts/notion-en-sync.mjs");
  const tree = {
    pages: [
      page({ id: "a", title: "Approved", slug: "approved-post", approve: true }),
      page({ id: "b", title: "Draft", slug: "draft-post", approve: false }),
    ],
    children: {},
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = fakeNotion(tree, []);
  try {
    process.env.NOTION_TOKEN = "t";
    const { all, approved } = await queryApproved("ds-1", "승인");
    assert.equal(all.length, 2);
    assert.deepEqual(approved.map((p) => p.id), ["a"]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("게이트용 텍스트로 되돌릴 때 표·콜아웃·목록이 유지된다", async () => {
  const { bodyToGateText } = await import("../scripts/notion-en-sync.mjs");
  const text = bodyToGateText([
    { type: "h2", text: "T" },
    { type: "ul", items: ["a", "b"] },
    { type: "ol", items: ["x"] },
    { type: "callout", icon: "💡", text: "note" },
    { type: "table", rows: [["1", "2"]] },
    { type: "img", src: "s" },
  ]);
  assert.match(text, /### T/);
  assert.match(text, /- a\n- b/);
  assert.match(text, /1\. x/);
  assert.match(text, /<callout icon="💡">note<\/callout>/);
  assert.match(text, /\| 1 \| 2 \|/);
});

test("DB ID 는 하이픈 유무와 상관없이 받는다 (대표가 전달한 값 그대로 사용)", async () => {
  const { DEFAULT_EN_DATABASE_ID, dashId, resolveDataSource } = await import("../scripts/notion-en-sync.mjs");
  // 2026-12-04 대표 전달값 — 이 값이 코드 기본값이어야 Variable 없이도 동작합니다.
  assert.equal(DEFAULT_EN_DATABASE_ID, "6b8bcf8bb797495ca8911f32d7cdd3e3");
  assert.equal(dashId("6b8bcf8bb797495ca8911f32d7cdd3e3"), "6b8bcf8b-b797-495c-a891-1f32d7cdd3e3");
  assert.equal(dashId("6b8bcf8b-b797-495c-a891-1f32d7cdd3e3"), "6b8bcf8b-b797-495c-a891-1f32d7cdd3e3");

  const realFetch = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return Response.json({ data_sources: [{ id: "ds-from-db" }] });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    assert.equal(await resolveDataSource("6b8bcf8bb797495ca8911f32d7cdd3e3"), "ds-from-db");
    assert.match(seen[0], /databases\/6b8bcf8b-b797-495c-a891-1f32d7cdd3e3$/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("DB ID 가 아니라 data source ID 를 줘도(404) 그대로 진행한다", async () => {
  const { resolveDataSource } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("not found", { status: 404 });
  try {
    process.env.NOTION_TOKEN = "t";
    // 연결 누락(404)은 /query 단계에서 드러납니다 — 여기서는 ID 를 잃지 않는 것이 중요합니다.
    assert.equal(await resolveDataSource("ds-abc"), "ds-abc");
  } finally {
    globalThis.fetch = realFetch;
  }
});

/* ------------- 자식 블록·서식 손실 회귀 (2026-12-04 사고) ------------- */

test("quote·callout 의 자식 문단을 잃지 않는다 (박스에 제목만 남던 사고)", async () => {
  const { readBody } = await import("../scripts/notion-en-sync.mjs");
  const tree = {
    pages: [],
    children: {
      p1: [
        // 노션에서 인용/콜아웃은 제목 한 줄을 rich_text 에, 설명은 children 에 담습니다.
        { ...block("quote", { rich_text: RICH("📌 How to read this guide"), has_children: true }), id: "q1" },
        { ...block("callout", { icon: { emoji: "💡" }, rich_text: RICH("Why does this matter?"), has_children: true }), id: "c1" },
      ],
      q1: [block("paragraph", { rich_text: RICH("You'll see boxes like this throughout.") })],
      c1: [
        block("paragraph", { rich_text: RICH("Once you know the reason, you remember it.") }),
        block("bulleted_list_item", { rich_text: RICH("Shot size") }),
      ],
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = fakeNotion(tree, []);
  try {
    const body = await readBody("p1", { slug: "boxtest", dryRun: true, log: () => {} });
    assert.deepEqual(body.blocks.map((b) => b.type), ["quote", "callout"]);
    assert.match(body.blocks[0].text, /How to read this guide/);
    assert.match(body.blocks[0].text, /You'll see boxes like this throughout\./, "자식 문단이 사라졌습니다");
    assert.match(body.blocks[1].text, /Once you know the reason/, "콜아웃 본문이 사라졌습니다");
    assert.match(body.blocks[1].text, /- Shot size/, "콜아웃 안 목록이 사라졌습니다");
    assert.equal(body.blocks[1].icon, "💡");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("rich_text 여러 조각은 붙이지 않고 원문 굵게를 **표기**로 살린다", async () => {
  const { richToMarkdown } = await import("../scripts/notion-en-sync.mjs");
  // `1. Write the story` + ` Write down…` 이 `Write the storyWrite down` 이 되면 안 됩니다.
  assert.equal(
    richToMarkdown([
      { plain_text: "Write the story", annotations: { bold: true } },
      { plain_text: " Write down what the story is", annotations: {} },
    ]),
    "**Write the story** Write down what the story is",
  );
  assert.equal(richToMarkdown([{ plain_text: "  ", annotations: { bold: true } }]), "  ");
});

/* ------------------- 노션 Hub URL 되쓰기 ------------------- */

test("Hub URL 기록은 URL 속성 하나만 PATCH 한다 (본문·다른 속성·승인 금지)", async () => {
  const { writeHubUrl } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ path: new URL(String(url)).pathname, method: init.method, body: JSON.parse(init.body) });
    return json({ id: "page-1" });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    const sent = await writeHubUrl("page-1", "https://www.xconda.ai/hub/post/example/", "Hub URL");
    assert.equal(sent, true);
    assert.deepEqual(calls, [
      {
        path: "/v1/pages/page-1",
        method: "PATCH",
        body: { properties: { "Hub URL": { url: "https://www.xconda.ai/hub/post/example/" } } },
      },
    ]);
    // 요청 본문에 children 이나 다른 속성이 섞이면 안 됩니다.
    assert.deepEqual(Object.keys(calls[0].body), ["properties"]);
    assert.deepEqual(Object.keys(calls[0].body.properties), ["Hub URL"]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 기록은 값이 없으면 호출하지 않고, 속성 이름은 바꿀 수 있다", async () => {
  const { writeHubUrl } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push(JSON.parse(init.body));
    return json({ id: "page-1" });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    assert.equal(await writeHubUrl("page-1", "", "Hub URL"), false);
    assert.equal(calls.length, 0, "빈 주소는 노션에 쓰지 않습니다");

    await writeHubUrl("page-1", "https://www.xconda.ai/hub/guide/example/", "Public URL");
    assert.deepEqual(Object.keys(calls[0].properties), ["Public URL"]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 기록 실패는 HTTP 상태와 함께 드러난다", async () => {
  const { writeHubUrl } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("forbidden", { status: 403 });
  try {
    process.env.NOTION_TOKEN = "t";
    await assert.rejects(
      () => writeHubUrl("page-1", "https://www.xconda.ai/hub/post/example/", "Hub URL"),
      /HTTP 403/,
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 만 채울 때 섹션은 영어 페이지 → 한국어 원문 → post 순으로 정한다", async () => {
  const { publicUrlForSlug } = await import("../scripts/notion-en-sync.mjs");
  const koSec = new Map([
    ["guide-post", "guide"],
    ["post-post", "post"],
  ]);
  const live = new Map([["guide-post", new Set(["guide"])]]);
  assert.equal(
    publicUrlForSlug("guide-post", { koSec, live }),
    "https://www.xconda.ai/hub/guide/guide-post/",
  );
  assert.equal(
    publicUrlForSlug("post-post", { koSec, live }),
    "https://www.xconda.ai/hub/post/post-post/",
  );
  assert.equal(
    publicUrlForSlug("unknown", { koSec, live }),
    "https://www.xconda.ai/hub/post/unknown/",
  );
});

/* ------------------- Hub URL 단독 갱신(--links-only) ------------------- */

function linkSandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "en-links-"));
  fs.writeFileSync(
    path.join(dir, "notion-content.json"),
    JSON.stringify({
      rows: [
        { Slug: "bg", __type: "blog" },
        { Slug: "same-post", __type: "news" },
        { Slug: "guide-post", __type: "guide" },
      ],
    }),
  );
  fs.mkdirSync(path.join(dir, "en/post/bg"), { recursive: true });
  fs.mkdirSync(path.join(dir, "en/guide/guide-post"), { recursive: true });
  return dir;
}

const linkPage = ({ id, slug, hubUrl = "" }) => ({
  id,
  properties: {
    Slug: { rich_text: RICH(slug) },
    "Hub URL": { url: hubUrl },
  },
});
const LINK_P = { slug: "Slug", hubUrl: "Hub URL" };

test("Hub URL 단독 갱신: dry-run 은 노션에 쓰지 않고 후보만 보여 준다", async () => {
  const { syncHubLinks } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method });
    return json({ id: "p1" });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    const logs = [];
    const out = await syncHubLinks({
      pages: [linkPage({ id: "p1", slug: "bg" })],
      P: LINK_P,
      dryRun: true,
      root: linkSandbox(),
      log: (m) => logs.push(m),
    });
    assert.equal(calls.length, 0, "dry-run 은 PATCH 를 보내지 않습니다");
    assert.equal(out.linked, 0);
    assert.equal(out.results[0].status, "dry-run");
    assert.equal(out.results[0].url, "https://www.xconda.ai/hub/post/bg/");
    assert.ok(logs.some((l) => l.includes("(dry-run)")));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 단독 갱신: 이미 같은 주소면 호출하지 않는다 (끝 슬래시 차이 허용)", async () => {
  const { syncHubLinks } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method });
    return json({ id: "p1" });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    const out = await syncHubLinks({
      pages: [linkPage({ id: "p1", slug: "same-post", hubUrl: "https://www.xconda.ai/hub/post/same-post" })],
      P: LINK_P,
      dryRun: false,
      root: linkSandbox(),
      log: () => {},
    });
    assert.equal(calls.length, 0);
    assert.equal(out.results[0].status, "same");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 단독 갱신: URL 속성 하나만 PATCH 하고 본문·다른 속성은 보내지 않는다", async () => {
  const { syncHubLinks } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ path: new URL(String(url)).pathname, method: init.method, body: JSON.parse(init.body) });
    return json({ id: "p1" });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    const out = await syncHubLinks({
      pages: [linkPage({ id: "p1", slug: "guide-post" })],
      P: LINK_P,
      dryRun: false,
      root: linkSandbox(),
      log: () => {},
    });
    assert.equal(out.linked, 1);
    assert.equal(out.failed, 0);
    assert.deepEqual(calls, [
      {
        path: "/v1/pages/p1",
        method: "PATCH",
        body: { properties: { "Hub URL": { url: "https://www.xconda.ai/hub/guide/guide-post/" } } },
      },
    ]);
    assert.deepEqual(Object.keys(calls[0].body), ["properties"]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 단독 갱신: 403 이 나도 던지지 않고 실패로 보고한다", async () => {
  const { syncHubLinks } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("forbidden", { status: 403 });
  try {
    process.env.NOTION_TOKEN = "t";
    const out = await syncHubLinks({
      pages: [linkPage({ id: "p1", slug: "bg" })],
      P: LINK_P,
      dryRun: false,
      root: linkSandbox(),
      log: () => {},
    });
    assert.equal(out.linked, 0);
    assert.equal(out.failed, 1);
    assert.equal(out.results[0].status, "failed");
    assert.match(out.results[0].error, /HTTP 403/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Hub URL 단독 갱신 보고서는 기록·실패와 쓰기 범위를 남긴다", async () => {
  const { writeLinksOnlyReport } = await import("../scripts/notion-en-sync.mjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "en-links-report-"));
  writeLinksOnlyReport({
    root,
    results: [
      { slug: "bg", status: "written", url: "https://www.xconda.ai/hub/post/bg/" },
      { slug: "denied", status: "failed", url: "https://www.xconda.ai/hub/post/denied/", error: "HTTP 403" },
    ],
  });
  const date = new Date().toISOString().slice(0, 10);
  const text = fs.readFileSync(path.join(root, "reports", `notion-en-links-${date}.md`), "utf8");
  assert.match(text, /기록 \*\*1건\*\* · 실패 \*\*1건\*\*/);
  assert.match(text, /denied.*HTTP 403/);
  assert.match(text, /본문·`en\.json`·다른 노션 속성·`승인` 체크는 쓰지 않습니다/);
});

test("노션이 429 를 주면 잠시 뒤 다시 시도해 반영을 이어 간다", async () => {
  const { queryApproved } = await import("../scripts/notion-en-sync.mjs");
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("rate limited", { status: 429, headers: { "retry-after": "0.001" } });
    }
    return json({
      results: [
        {
          id: "p1",
          properties: {
            Title: { title: RICH("Approved") },
            Slug: { rich_text: RICH("approved-post") },
            승인: { checkbox: true },
          },
        },
      ],
      has_more: false,
      next_cursor: null,
    });
  };
  try {
    process.env.NOTION_TOKEN = "t";
    const { all, approved } = await queryApproved("db-1", "승인");
    assert.equal(calls, 2);
    assert.equal(all.length, 1);
    assert.equal(approved.length, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("허브에서 내린 문구가 노션에 남아 있으면 보류한다 (무료 베타 · 미국 법인 연락처)", async () => {
  const { retiredWording } = await import("./notion-en-sync.mjs");
  const held = (text, key = "post/x") => retiredWording(key, { title: "T", blocks: [{ type: "p", text }] }).length;
  // 2026-12-25 기준 노션에 남아 있던 실제 문장
  for (const text of [
    "Blocking Board has been in free beta since October 20, 2026, with no card required.",
    "Yes. New members receive 500 welcome credits, and Blocking Board is free in beta for the stages before video generation.",
    "Blocking Board is currently available as a free beta (up to the step before video generation).",
    'See "Blocking Board Beta Opens for Free: 3D Blocking from a Prompt, Straight to Seedance."',
    "Blocking Board beta is free: 3D blocking from a prompt",
    "Payments and contracts: info@cubeberry.ai",
  ]) assert.equal(held(text), 1, text);
  // 표 칸·목록 안에 있어도 찾습니다
  assert.equal(retiredWording("post/x", { blocks: [{ type: "table", rows: [["a", "Blocking Board Beta Opens for Free"]] }] }).length, 1);
  assert.equal(retiredWording("post/x", { blocks: [{ type: "ul", items: ["Blocking Board free beta"] }] }).length, 1);
  // 고친 문장, 다른 제품의 베타, 문의처 안내 글은 막지 않습니다
  for (const text of [
    "Blocking Board is available on the website.",
    'See the notice "Getting started with Blocking Board (3D)."',
    "XCONDA Workspace beta: start with a free consultation.",
    "PixVerse V7 opened a free beta of its 60-second mode.",
  ]) assert.equal(held(text), 0, text);
  assert.equal(held("Payments and contracts: info@cubeberry.ai", "qna/contact-inquiry"), 0);
});

test("지금 허브에 올라간 영어 글은 되돌림 방지에 걸리지 않는다", async () => {
  const { retiredWording, contactErrors } = await import("./notion-en-sync.mjs");
  const { koSources, loadAllowlist } = await import("./i18n-qc.mjs");
  const root = path.join(import.meta.dirname, "..");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const qc = { sources: koSources(read("notion-content.json")), allow: loadAllowlist(root) };
  for (const [key, entry] of Object.entries(read("content/i18n/en.json").entries)) {
    assert.deepEqual([...retiredWording(key, entry), ...contactErrors(key, entry, qc)], [], key);
  }
  // 문의처가 빠진 옛 요약은 쓰기 전에 걸립니다(쓰면 다음 동기화와 배포가 멈춥니다)
  const old = structuredClone(read("content/i18n/en.json").entries["qna/what-is-xconda"]);
  old.summary = old.summary.replace(/ Product inquiries:.*$/, "");
  assert.ok(contactErrors("qna/what-is-xconda", old, qc).length > 0);
});

test("검수자의 대안 문구 (Proposed - …) 는 공개 원고에서 뺀다", async () => {
  const { stripReviewNote } = await import("./notion-en-sync.mjs");
  assert.equal(stripReviewNote("AI Video for Beginners (Proposed - AI Video Beginner Guide: How to (Really) Start)"), "AI Video for Beginners");
  assert.equal(stripReviewNote("Proposed changes to the plan (2026)"), "Proposed changes to the plan (2026)");
  assert.equal(stripReviewNote(undefined), undefined);
  const root = path.join(import.meta.dirname, "..");
  assert.equal(fs.readFileSync(path.join(root, "content/i18n/en.json"), "utf8").includes("(Proposed"), false);
});

test("영어 글은 글로벌 문의처와 미국식 날짜로 저장하고, 회사 정보 Q&A와 주소는 그대로 둔다", async () => {
  const { usReaderStyle } = await import("./notion-en-sync.mjs");
  const block = {
    text: "See the original post on X (@Xconda_official, 2026.10.07)",
    url: "https://example.com/2026.10.07/a",
    items: ["Email: cubeberry@cuberry.kr", "Phone: +82-70-8095-2302 (weekdays 10:00 AM – 5:00 PM KST)", "Website: xconda.ai"],
  };
  assert.deepEqual(usReaderStyle("post/a", { blocks: [block] }).blocks[0], {
    text: "See the original post on X (@Xconda_official, Oct 7, 2026)",
    url: "https://example.com/2026.10.07/a",
    items: ["Email: product@cubeberry.ai", "Website: xconda.ai"],
  });
  assert.deepEqual(usReaderStyle("qna/company-business-info", block), block);
  const { entries } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../content/i18n/en.json"), "utf8"));
  for (const [key, entry] of Object.entries(entries)) assert.deepEqual(usReaderStyle(key, entry), entry, key);
});

test("fixEnglishPhrases: 인증 안내는 verify your email or phone 으로 통일하고 오역을 바로잡는다", async () => {
  const { fixEnglishPhrases } = await import("./notion-en-sync.mjs");
  assert.deepEqual(
    fixEnglishPhrases({
      title: "Welcome Credit Is Back: 500 Credits for New Members After Verify",
      summary: "New members who complete Verify (by email or mobile phone) receive 500 credits.",
      blocks: [{ text: "Granted once Verify is completed", url: "https://example.com/after Verify is completed" }, { text: "She directed a drama PD for 20 years." }],
    }),
    {
      title: "Welcome Credit Is Back: 500 Credits for New Members After Verification",
      summary: "New members who verify their email or phone receive 500 credits.",
      blocks: [{ text: "Granted after you verify your email or phone", url: "https://example.com/after Verify is completed" }, { text: "She directed dramas for 20 years as a PD." }],
    },
  );
  const { entries } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../content/i18n/en.json"), "utf8"));
  assert.deepEqual(fixEnglishPhrases(entries), entries);
});
