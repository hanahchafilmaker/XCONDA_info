/**
 * 영어 글 발행·번역 점검 회귀 방지 — 2026-12-04
 *
 * `scripts/english-article-audit.mjs` 는 2026-12-04 MHW(외부 SEO 대행)의 "글 주소가 404" 보고를
 * 계기로 만들었습니다. 실제 원인은 **영어 번역본이 아직 없는 한국어 글**이었고, 그 판정이 조용히
 * 틀리면(예: Q&A 117건을 "Type 없음 → 공지"로 잡거나, 있지도 않은 영어 페이지를 "공개됨"으로 세면)
 * 다시 같은 혼동이 생깁니다. 그래서 판정 규칙을 여기서 고정합니다.
 *
 * 기준: 2026-12-04 저장소 상태.
 *   · 한국어 글 167건 중 영어 공개 103건 · 영어 번역 없음 64건
 *   · 영어 폴더의 이동 스텁 5건
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  EN_PUBLIC_BASE,
  decodeEntities,
  readPageMeta,
  sectionOf,
  shortTitle,
  toMarkdown,
  toText,
  auditArticle,
  auditSnapshot,
} from "./english-article-audit.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");

const snapshot = JSON.parse(fs.readFileSync(path.join(ROOT, "notion-content.json"), "utf8"));

const row = (over = {}) => ({
  id: "r1",
  Title: "테스트 글",
  Type: "블로그",
  Slug: "test-post",
  "SEO 제목": "테스트 글",
  "SEO 설명": "가".repeat(30),
  Summary: "요약",
  Published: true,
  ...over,
});

/* ------------------------------ 판정 규칙 ------------------------------ */

test("Type 이 없는 행은 Q&A(주소 /qna/) 로 판정한다 — 공지로 떨어지면 안 된다", () => {
  assert.equal(sectionOf({ Title: "질문" }), "faq");
  assert.equal(sectionOf({ Type: "블로그" }), "blog");
  assert.equal(sectionOf({ Type: "공지" }), "notice");
  assert.equal(sectionOf({ Type: "News" }), "news");
  // `Type` 이 아예 없는 표는 Q&A 표 하나뿐입니다. 그 표에는 `Type` 칸이 없으므로
  // Link 가 있어도 뉴스로 추론하지 않습니다(Q&A 117건이 뉴스로 새는 것을 막는 지점).
  assert.equal(sectionOf({ Title: "질문", Link: "https://x.com/a/status/1" }), "faq");
});

test("페이지 <head> 에서 제목·설명·이동 스텁 여부를 읽는다", () => {
  const meta = readPageMeta(
    '<html><head><title>A | Xconda Hub</title><meta name="description" content="설명"><link rel="canonical" href="https://e.test/a/"></head></html>',
  );
  assert.equal(meta.title, "A | Xconda Hub");
  assert.equal(meta.description, "설명");
  assert.equal(meta.canonical, "https://e.test/a/");
  assert.equal(meta.isRedirectStub, false);

  const stub = readPageMeta('<html><head><title>페이지가 이동했습니다</title><meta http-equiv="refresh" content="0"></head></html>');
  assert.equal(stub.isRedirectStub, true);
});

test("영어 제목의 사이트 접미어를 떼고 엔티티를 복원한다", () => {
  assert.equal(shortTitle("What is Flex Board? | Xconda Hub — Q&amp;A, Guides and Notices"), "What is Flex Board?");
  assert.equal(decodeEntities("&#39;Seongmul&#39;"), "'Seongmul'");
});

test("영어 공개 주소는 hub.xconda.ai/en 이 아니라 www.xconda.ai/hub 이다", () => {
  assert.equal(EN_PUBLIC_BASE, "https://www.xconda.ai/hub/");
  assert.ok(!EN_PUBLIC_BASE.includes("hub.xconda.ai/en"));
});

/* ------------------------------ 스냅샷 전체 ------------------------------ */

const result = auditSnapshot(snapshot, { root: ROOT });

test("번역이 없는 글은 enMissing 으로 표시된다 (영어 주소가 404 인 글)", () => {
  // 저장소에 en/ 페이지가 생겼다 없어졌다 해도 판정 규칙은 같아야 합니다.
  // 임시 폴더에 "한국어 페이지만 있는" 상태를 만들어 확인합니다.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xconda-audit-"));
  try {
    fs.mkdirSync(path.join(tmp, "post/ai-video-beginner-guide"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "post/ai-video-beginner-guide/index.html"),
      "<html><head><title>AI 영상 초보자 가이드</title></head></html>",
    );
    const target = snapshot.rows.find((r) => r.Slug === "ai-video-beginner-guide");
    const local = auditSnapshot(
      { rows: [target] },
      {
        root: tmp,
        translations: new Map([
          ["en", { entries: {} }],
          ["ja", { entries: {} }],
          ["zh", { entries: {} }],
        ]),
      },
    );
    const issue = local.articles.find((a) => a.slug === "ai-video-beginner-guide");
    assert.ok(issue, "AI 영상 초보자 가이드 글이 스냅샷에 있어야 합니다");
    assert.equal(issue.key, "post/ai-video-beginner-guide");
    assert.equal(issue.enMissing, true);
    assert.equal(issue.enUrl, "https://www.xconda.ai/hub/post/ai-video-beginner-guide/");
    // 한국어 주소는 정상이어야 합니다(이번 이슈의 핵심).
    assert.equal(issue.koUrl, "https://hub.xconda.ai/post/ai-video-beginner-guide/");
    assert.ok(fs.existsSync(path.join(tmp, "post/ai-video-beginner-guide/index.html")));
    assert.ok(!fs.existsSync(path.join(tmp, "en/post/ai-video-beginner-guide")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("영어로 공개된 글은 enMissing 이 아니다", () => {
  const posted = result.articles.find((a) => a.slug === "ai-video-motion-ideas");
  assert.equal(posted.enMissing, false);
  assert.equal(posted.langs.en.built, true);
});

test("영어 폴더의 이동 스텁은 '공개됨'으로 세지 않는다", () => {
  const stub = result.enStubs.find((p) => p.key === "post/xconda-production-map");
  assert.ok(stub, "xconda-production-map 은 이동 스텁이어야 합니다");
  assert.equal(stub.redirectStub, true);
  assert.ok(!result.enPages.some((p) => p.key === "post/xconda-production-map"));
});

test("Q&A 117건이 'Type 없음 → 공지'로 잘못 잡히지 않는다", () => {
  const qna = result.articles.filter((a) => a.section === "faq");
  assert.ok(qna.length > 100, `Q&A 로 판정된 글이 100건을 넘어야 합니다 (실제 ${qna.length})`);
  const wrong = result.articles.filter((a) => a.issues.some((i) => i.code === "section-unknown"));
  assert.equal(wrong.length, 0, "섹션을 못 정한 글은 없어야 합니다");
});

test("Slug 없는 글은 오류로 보고한다 (주소를 만들 수 없음)", () => {
  // 노션에서 Slug 를 채우면 스냅샷의 건수는 바뀝니다. 건수를 고정하지 말고 판정 규칙만 봅니다.
  const issue = auditArticle({
    row: { id: "no-slug", Title: "Slug 없는 글", Type: "블로그" },
    translations: new Map([
      ["en", { entries: {} }],
      ["ja", { entries: {} }],
      ["zh", { entries: {} }],
    ]),
    pages: new Map([
      ["", new Map()],
      ["en", new Map()],
      ["ja", new Map()],
      ["zh", new Map()],
    ]),
  });
  assert.equal(issue.key, "");
  assert.ok(issue.issues.some((i) => i.code === "slug-missing"));
});

test("SEO 제목 60자 초과·설명=제목 을 잡는다", () => {
  const long = result.articles.filter((a) => a.issues.some((i) => i.code === "title-too-long"));
  assert.ok(long.length >= 1);
  assert.ok(long.some((a) => a.slug === "ai-video-beginner-guide"));

  const dup = result.articles.filter((a) => a.issues.some((i) => i.code === "description-equals-title"));
  assert.ok(dup.some((a) => a.slug === "ai-video-beginner-guide"));
});

test("언어별 요약의 합이 전체와 맞는다 (공개 + 없음 = Slug 있는 글)", () => {
  for (const [lang, s] of Object.entries(result.languageSummary)) {
    assert.equal(s.built + s.inDictOnly + s.stubOnly + s.missing, s.total, `${lang} 합계가 어긋납니다`);
  }
});

/* ------------------------------ 출력 ------------------------------ */

test("Markdown·텍스트 출력에 필수 항목이 들어간다", () => {
  const md = toMarkdown(result, { date: "2026-12-04" });
  assert.match(md, /# 영어 글 발행·번역 점검 — 2026-12-04/);
  assert.match(md, /영어 주소로 열면 404/);
  assert.match(md, /301 리다이렉트를 만들 필요가 없습니다/);
  assert.match(md, /https:\/\/www\.xconda\.ai\/hub\/post\/ai-video-motion-ideas\//);
  assert.match(md, /이동 스텁/);
  assert.match(md, /글별 체크리스트/);
  assert.match(md, /손으로 고치지 말고 스크립트를 고친 뒤 다시 실행하세요/);

  const txt = toText(result);
  assert.match(txt, /영어 글 발행·번역 점검/);
});
