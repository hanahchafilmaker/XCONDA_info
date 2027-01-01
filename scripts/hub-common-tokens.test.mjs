/**
 * common.tsx 잔여 토큰화 회귀 방지 — 2027-01-01
 *
 * 여러 컴포넌트에 복제돼 있던 보조 색(#6b6860 등)과 임의 폰트 크기
 * (text-[13.5px] 등)를 index.css @theme 토큰으로 옮겼습니다. 토큰 값은
 * 원래 하드코딩 값과 글자 그대로 같아야 하고(시각 동일), 치환한 파일에
 * 옛 하드코딩이 다시 들어오면 안 됩니다.
 * 예외: Hero(text-[15px], PR #272)·volt(text-[12px], PR #281)·
 * Notices(PR #289)는 열린 PR과 겹쳐 이번 슬라이스에서 제외했습니다.
 * 노션 색 이름 맵(NOTION_COLORS)은 데이터 맵이라 토큰 대상이 아닙니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const TOKENS = [
  ["--color-hub-sub", "#6b6860"],
  ["--color-hub-soft", "#524f49"],
  ["--color-hub-pill", "#eceae4"],
  ["--color-hub-pill-line", "#dfdcd4"],
  ["--color-hub-line-strong", "#cfc9bd"],
  ["--text-micro", "9px"],
  ["--text-meta", "12px"],
  ["--text-copy", "13.5px"],
  ["--text-body", "15px"],
  ["--text-title", "20px"],
  ["--tracking-hub", "-0.02em"],
];

const REPLACED_FILES = [
  "src/components/common.tsx",
  "src/components/Blog.tsx",
  "src/components/Nav.tsx",
  "src/components/Qna.tsx",
  "src/components/StartHere.tsx",
  "src/components/Closing.tsx",
  "src/components/ChatBot.tsx",
  "src/components/EntryListDialog.tsx",
  "src/components/BottomNoticeBar.tsx",
];

const OLD_HARDCODED = [
  "text-[#6b6860]",
  "text-[#524f49]",
  "bg-[#eceae4]",
  "border-[#dfdcd4]",
  "border-[#cfc9bd]",
  "text-[9px]",
  "text-[12px]",
  "text-[13.5px]",
  "text-[15px]",
  "text-[20px]",
  "tracking-[-0.02em]",
];

test("3차 토큰 값이 원래 하드코딩 값과 동일하다", () => {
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

test("노션 색 맵은 모듈 상수 한곳에만 있다", () => {
  const common = read("src/components/common.tsx");
  assert.equal(common.split("const NOTION_COLORS").length - 1, 1);
  assert.ok(!common.includes("const colorMap"), "조각마다 만들던 colorMap 잔존");
});
