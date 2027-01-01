/**
 * ChatBot 잔여 색·common 밖 임의 폰트 토큰화 회귀 방지 — 2027-01-01
 *
 * 런처 잉크(#1c1c1a)·hover 면(#2a2a30)·경고/오류 상태색과 반복 임의
 * 폰트 크기(text-[10px] 등)를 index.css @theme 토큰으로 옮겼습니다.
 * 토큰 값은 원래 하드코딩 값과 글자 그대로 같아야 하고(시각 동일),
 * 치환한 파일에 옛 하드코딩이 다시 들어오면 안 됩니다.
 * 예외: Hero(PR #272)·volt(PR #281)·Notices(PR #289)는 열린 PR과
 * 겹쳐 제외했습니다. 런처 변형별 일회성 hover 색(#6b5000·#fffaf0·
 * #111111·#f5f5f4·#33322f)과 그림자 rgba는 변형 시안 값이라 남겼습니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const TOKENS = [
  ["--color-chat-ink", "#1c1c1a"],
  ["--color-chat-hover", "#2a2a30"],
  ["--color-chat-warning-line", "#6b5a14"],
  ["--color-chat-warning-bg", "#2b2610"],
  ["--color-chat-warning-text", "#fde68a"],
  ["--color-chat-error-line", "#7f1d1d"],
  ["--color-chat-error-bg", "#2a1215"],
  ["--color-chat-error-text", "#fecdd3"],
  ["--text-badge", "10px"],
  ["--text-fine", "10.5px"],
  ["--text-label", "12.5px"],
  ["--text-read", "14px"],
  ["--text-card", "14.5px"],
];

const REPLACED_FILES = [
  "src/components/Blog.tsx",
  "src/components/ChatBot.tsx",
  "src/components/Closing.tsx",
  "src/components/EntryListDialog.tsx",
  "src/components/Guides.tsx",
  "src/components/Nav.tsx",
  "src/components/News.tsx",
  "src/components/Qna.tsx",
  "src/components/SearchOverlay.tsx",
];

const OLD_HARDCODED = [
  "text-[#1c1c1a]",
  "bg-[#1c1c1a]",
  "hover:bg-[#2a2a30]",
  "border-[#6b5a14]",
  "bg-[#2b2610]",
  "text-[#FDE68A]",
  "border-[#7f1d1d]",
  "bg-[#2a1215]",
  "text-[#fecdd3]",
  "text-[10px]",
  "text-[10.5px]",
  "text-[12.5px]",
  "text-[14px]",
  "text-[14.5px]",
];

test("4차 토큰 값이 원래 하드코딩 값과 같다", () => {
  const css = read("src/index.css");
  for (const [name, value] of TOKENS) {
    assert.ok(css.includes(`${name}: ${value};`), `${name}: ${value} 토큰이 없음`);
  }
});

test("치환한 파일에 옛 하드코딩이 다시 들어오지 않는다", () => {
  for (const rel of REPLACED_FILES) {
    const src = read(rel);
    for (const old of OLD_HARDCODED) {
      assert.ok(!src.includes(old), `${rel}에 ${old} 하드코딩이 남아 있음`);
    }
  }
});

test("cn.ts tailwind-merge 폰트 그룹에 새 크기 토큰이 등록돼 있다", () => {
  const cn = read("src/utils/cn.ts");
  for (const name of ["badge", "fine", "label", "read", "card"]) {
    assert.ok(cn.includes(`"${name}"`), `cn.ts에 ${name} 등록이 없음`);
  }
});
