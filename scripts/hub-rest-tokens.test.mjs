/**
 * Notices·Hero·volt 토큰화 회귀 방지 — 2027-01-01 (후속)
 *
 * 열린 PR(#289 공지 캐러셀·#272 Seedance 문서·#281 인수인계 패치)과
 * 겹쳐 제외했던 세 파일을 토큰화했습니다. 로고 타일 색(#0b0b0b)과
 * 본문 폭(560px)은 신규 토큰으로, 폰트 크기는 기존 text-* 토큰
 * 재사용으로 옮겼고 값은 원래 하드코딩과 글자 그대로 같습니다.
 * 예외: 일회성 값(Hero 슬레이트 버튼 색·칩 글자색·그림자, volt
 * 제목 크기 26/32px·아바타 반경·모달 그림자, Notices 배너 반경·
 * 그림자)과 로고 마스크 명도값(#fff/#000)은 남겼습니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const FILES = [
  "src/components/Notices.tsx",
  "src/components/Hero.tsx",
  "src/components/volt.tsx",
];

const OLD_HARDCODED = [
  "bg-[#0b0b0b]",
  "max-w-[560px]",
  "text-[15px]",
  "text-[13px]",
  "text-[10px]",
  "text-[12px]",
  "text-[12.5px]",
  '"#FDCB1D"',
  '"#F3C928"',
  '"#0B0B0B"',
  'className="hub-shell"',
];

test("후속 토큰 값이 원래 하드코딩 값과 동일하다", () => {
  const css = read("src/index.css");
  assert.ok(css.includes("--color-hub-logo-tile: #0b0b0b;"), "로고 타일 토큰 없음");
  assert.ok(css.includes("--container-hub-copy: 560px;"), "본문 폭 토큰 없음");
  assert.ok(css.includes("background: var(--color-hub-logo-tile);"), "배지 배경이 토큰을 안 씀");
});

test("세 파일에 옛 하드코딩이 남아 있지 않다", () => {
  for (const file of FILES) {
    const src = read(file);
    for (const old of OLD_HARDCODED) {
      assert.ok(!src.includes(old), `${file}에 ${old} 잔존`);
    }
  }
});

test("토큰 사용처가 실제로 연결돼 있다", () => {
  assert.ok(read("src/components/Hero.tsx").includes("bg-hub-logo-tile"));
  assert.ok(read("src/components/Hero.tsx").includes("max-w-hub-copy"));
  assert.ok(read("src/components/Notices.tsx").includes("max-w-hub-copy"));
  assert.ok(read("src/components/volt.tsx").includes("var(--color-hub-logo-tile)"));
  assert.ok(read("src/components/volt.tsx").includes("text-badge"));
});
