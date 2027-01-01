/**
 * 라이트 테마 반복 색 토큰화 회귀 방지 — 2027-01-01 (5차)
 *
 * Blog·Guides·Nav·News·StartHere에 복제돼 있던 메타 글자색(#5f5b54),
 * 눌린 배경(#eae7e0), 카드 hover 그림자, 카드 제목 행간(1.38)을
 * index.css @theme 토큰으로 옮겼습니다. 토큰 값은 원래 하드코딩 값과
 * 글자 그대로 같아야 하고(시각 동일), 치환한 파일에 옛 하드코딩이
 * 다시 들어오면 안 됩니다.
 * 예외: 일회성 값(Blog 카테고리 #3f3d38, Nav 테두리·hover 색,
 * News 썸네일 배경 #1b1916), 외부 브랜드 색(Closing), 열린 PR과
 * 겹치는 Hero(#272)·volt(#281)·Notices(#289)는 대상이 아닙니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const TOKENS = [
  ["--color-hub-caption", "#5f5b54"],
  ["--color-hub-track", "#eae7e0"],
  ["--shadow-hub-card", "0 10px 24px -12px rgb(20 20 19 / 0.35)"],
  ["--leading-card", "1.38"],
];

const REPLACED_FILES = [
  "src/components/Blog.tsx",
  "src/components/Guides.tsx",
  "src/components/Nav.tsx",
  "src/components/News.tsx",
  "src/components/StartHere.tsx",
];

const OLD_HARDCODED = [
  "text-[#5f5b54]",
  "bg-[#eae7e0]",
  "leading-[1.38]",
  "shadow-[0_10px_24px_-12px_rgb(20_20_19/0.35)]",
];

test("5차 토큰 값이 원래 하드코딩 값과 동일하다", () => {
  const css = read("src/index.css");
  for (const [name, value] of TOKENS) {
    assert.ok(css.includes(`${name}: ${value};`), `${name}: ${value} 토큰 없음`);
  }
});

test("치환한 파일에 옛 하드코딩이 남아 있지 않다", () => {
  for (const file of REPLACED_FILES) {
    const src = read(file);
    for (const old of OLD_HARDCODED) {
      assert.ok(!src.includes(old), `${file}에 ${old} 잔존`);
    }
  }
});

test("토큰 사용처가 실제로 연결돼 있다", () => {
  assert.ok(read("src/components/Blog.tsx").includes("text-hub-caption"));
  assert.ok(read("src/components/Guides.tsx").includes("text-hub-caption"));
  assert.ok(read("src/components/Nav.tsx").includes("bg-hub-track"));
  assert.ok(read("src/components/News.tsx").includes("hover:shadow-hub-card"));
  assert.ok(read("src/components/StartHere.tsx").includes("hover:shadow-hub-card"));
});
