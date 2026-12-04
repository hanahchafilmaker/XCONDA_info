/**
 * MHW 승인 → 허브 반영 게이트 테스트 — 2026-12-04
 *
 * 이 도구의 위험한 실패는 두 가지입니다.
 *   ① 승인되지 않은 글(`status: Draft`)을 "반영 가능"으로 통과시키는 것
 *   ② MHW HTML 원고를 그대로 넣어 화면에 태그가 찍히게 만드는 것
 * 그래서 그 두 가지와, 대시보드 `hubUrl` 옛 표기(`hub.xconda.ai/en/…`) 교정을 고정합니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { convertBody, gateArticle, koSlugs, liveEnSlugs, toMarkdown } from "./mhw-approval-gate.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const fixture = JSON.parse(fs.readFileSync(path.join(here, "fixtures/mhw-articles.sample.json"), "utf8"));
const ctx = { koSlugs: koSlugs(ROOT), liveEnPages: liveEnSlugs(ROOT), translations: { entries: {} } };

const bySlug = (slug) => fixture.articles.find((a) => a.slug === slug);

/* ------------------------------ 본문 변환 ------------------------------ */

test("HTML 원고를 허브 블록으로 바꾼다 (굵게·제목·목록·표)", () => {
  const { blocks } = convertBody(bySlug("ai-video-beginner-guide").body);
  const types = blocks.map((b) => b.type);
  assert.ok(types.includes("h2"), "### 제목이 h2 로 와야 합니다");
  assert.ok(types.includes("ul"), "목록이 ul 블록이어야 합니다");
  assert.ok(types.includes("table"), "마크다운 표가 table 블록이어야 합니다");
  assert.ok(!blocks.some((b) => (b.text ?? "").includes("<b>")), "HTML 태그가 남으면 안 됩니다");
  assert.ok(blocks.some((b) => (b.text ?? "").includes("**Author:**")), "굵게는 **표기**로 바뀌어야 합니다");
});

test("노션 파일 블록 이미지는 URL 없이 자리만 만들고 경고를 남긴다", () => {
  const { blocks, warnings, imageCount } = convertBody('<image source="notion-file-block://a/b?name=cover.png" />');
  assert.equal(imageCount, 1);
  assert.equal(blocks[0].type, "img");
  assert.equal(blocks[0].src, "", "URL 이 없으므로 src 는 비어야 합니다");
  assert.equal(blocks[0].caption, "노션 원문 이미지: cover.png");
  assert.match(warnings.join(" "), /자동 반영 불가/);
});

test("콜아웃·컬럼 태그는 문단으로 풀리고 내용은 남는다", () => {
  const { blocks, warnings } = convertBody('<callout><b>Key</b> takeaway text</callout>\n<columns><column><p>left</p></column></columns>');
  const all = blocks.map((b) => b.text ?? "").join("\n");
  assert.match(all, /takeaway text/);
  assert.match(all, /left/);
  assert.match(warnings.join(" "), /허브가 모르는 태그/);
});

/* ------------------------------ 게이트 ------------------------------ */

test("승인된 글은 통과하고, 반영 조각(entry)을 만든다", () => {
  const r = gateArticle(bySlug("ai-video-beginner-guide"), ctx);
  assert.deepEqual(r.blocking, []);
  assert.equal(r.approved, true);
  assert.equal(r.key, "post/ai-video-beginner-guide");
  assert.equal(r.entry.title, "New to AI Video? Start in This Order");
  assert.match(r.entry.review, /사람 검수 필요/);
});

test("승인되지 않은 글은 통과시키지 않는다", () => {
  const r = gateArticle(bySlug("not-approved-yet"), ctx);
  assert.ok(r.blocking.some((b) => /승인\(Published\) 상태가 아닙니다/.test(b)));
});

test("한국어 원문이 없는 slug 는 막는다 (허브는 한국어 원문 + 번역 구조)", () => {
  const r = gateArticle({ ...bySlug("ai-video-beginner-guide"), slug: "no-such-ko-article" }, ctx);
  assert.ok(r.blocking.some((b) => b.includes("한국어 원문 글이 이 저장소에 없습니다")));
});

test("대시보드 hubUrl(hub.xconda.ai/en)은 옛 표기 — 실제 공개 주소로 고친다", () => {
  const beginner = gateArticle(bySlug("ai-video-beginner-guide"), ctx);
  assert.equal(beginner.correctUrl, "https://www.xconda.ai/hub/post/ai-video-beginner-guide/");
  assert.ok(beginner.warnings.some((w) => w.includes("옛 표기")));

  // flexboard-storyboard-guide 는 영어에서 post 가 아니라 guide 에 삽니다.
  const guide = gateArticle(bySlug("flexboard-storyboard-guide"), { ...ctx, translations: { entries: {} } });
  assert.equal(guide.correctUrl, "https://www.xconda.ai/hub/guide/flexboard-storyboard-guide/");
  assert.equal(guide.liveSection, "guide");
});

test("영어 페이지 유무를 정확히 알려 준다 (승인 ≠ 게시)", () => {
  // 저장소에 생성된 en/ 페이지가 있느냐에 따라 결과가 바뀌면 안 됩니다.
  // (게시·게시 중단 때마다 이 테스트가 깨지면 긴급 롤백을 막습니다)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mhw-live-"));
  try {
    fs.mkdirSync(path.join(tmp, "en/guide/flexboard-storyboard-guide"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "en/guide/flexboard-storyboard-guide/index.html"), "<html><head><title>x</title></head></html>");
    const local = { ...ctx, liveEnPages: liveEnSlugs(tmp) };
    assert.equal(gateArticle(bySlug("ai-video-beginner-guide"), local).live, false);
    assert.equal(gateArticle(bySlug("flexboard-storyboard-guide"), local).live, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("이미 영어 항목이 있으면 교체 경고를 남긴다", () => {
  const r = gateArticle(bySlug("ai-video-beginner-guide"), {
    ...ctx,
    translations: { entries: { "post/ai-video-beginner-guide": { title: "old" } } },
  });
  assert.ok(r.warnings.some((w) => w.includes("이미 영어 항목이 있습니다")));
});

test("보고서는 '아무것도 게시하지 않는다'는 점과 반영 순서를 적는다", () => {
  const results = fixture.articles.map((a) => gateArticle(a, ctx));
  const md = toMarkdown(results, { date: "2026-12-04" });
  assert.match(md, /이 결과는 아무것도 게시하지 않습니다/);
  assert.match(md, /반영 순서 \(사람이 하는 일\)/);
  assert.match(md, /승인만으로는 사이트에 나타나지 않습니다/);
  assert.match(md, /❌ 보류/);
});

/* ------------------- 섹션 판정 (2026-12-04 추가) ------------------- */

test("키·공개 주소는 한국어 원문 섹션을 따른다 (가이드를 post 로 안내하지 않는다)", () => {
  // 대시보드는 섹션 구분이 없어 flexboard 가이드를 /hub/post/… 로 안내했습니다(404).
  const guide = gateArticle(bySlug("flexboard-storyboard-guide"), { ...ctx, koSectionOf: new Map([["flexboard-storyboard-guide", "guide"]]) });
  assert.equal(guide.key, "guide/flexboard-storyboard-guide");
  assert.equal(guide.correctUrl, "https://www.xconda.ai/hub/guide/flexboard-storyboard-guide/");

  const post = gateArticle(bySlug("ai-video-beginner-guide"), { ...ctx, koSectionOf: new Map([["ai-video-beginner-guide", "post"]]) });
  assert.equal(post.key, "post/ai-video-beginner-guide");
  assert.equal(post.correctUrl, "https://www.xconda.ai/hub/post/ai-video-beginner-guide/");
});

test("koSections 는 notion-content.json 의 __type 을 주소 접두사로 옮긴다", async () => {
  const { koSections } = await import("./mhw-approval-gate.mjs");
  const map = koSections(ROOT);
  assert.equal(map.get("flexboard-storyboard-guide"), "guide");
  assert.equal(map.get("ai-video-beginner-guide"), "post");
  // 스냅샷 전체에 대해 알려진 접두사만 나와야 합니다(빈 값·오타 방지).
  assert.ok([...map.values()].every((v) => ["post", "notice", "guide", "qna"].includes(v)));
});
