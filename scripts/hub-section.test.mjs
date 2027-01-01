/**
 * HubSection 컴포넌트화 회귀 방지 — 2027-01-01
 *
 * 섹션 래퍼(hub-shell + 경계선/패딩 div + HubSectionHead)가 섹션마다 복제돼 있던 것을
 * common.tsx의 HubSection 하나로 묶었습니다. 래퍼 클래스 문자열은 common.tsx에만 있어야 하고,
 * 각 섹션은 HubSection을 써야 합니다.
 * Notices는 열린 PR #289(공지 캐러셀)와 겹쳐 제외했었으나, 그 PR이 멈춰 있어
 * 2027-01-01 후속 슬라이스에서 래퍼 껍데기만 HubSection으로 교체했습니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const WRAPPER = 'className="border-b border-hub-line pb-[38px] pt-[30px]"';
const SECTIONS = [
  ["src/components/Blog.tsx", "blog"],
  ["src/components/Guides.tsx", "guides"],
  ["src/components/News.tsx", "news"],
  ["src/components/Qna.tsx", "faq"],
  ["src/components/StartHere.tsx", "start-here"],
  ["src/components/Notices.tsx", "notices"],
];

test("섹션 래퍼 클래스 문자열은 common.tsx HubSection에만 있다", () => {
  const common = read("src/components/common.tsx");
  assert.equal(common.split(WRAPPER).length - 1, 1, "common.tsx에 래퍼가 정확히 1곳");
  for (const [file] of SECTIONS) {
    assert.ok(!read(file).includes(WRAPPER), `${file}에 래퍼 복제가 남아 있음`);
    assert.ok(!read(file).includes('className="hub-shell"'), `${file}에 hub-shell 직접 사용이 남아 있음`);
  }
});

test("각 섹션은 HubSection에 원래 id를 그대로 넘긴다", () => {
  for (const [file, id] of SECTIONS) {
    assert.ok(read(file).includes(`<HubSection id="${id}"`), `${file}: HubSection id="${id}" 없음`);
  }
});

test("HubSection은 원래 DOM 구조(section.hub-shell > div > 머리+본문)를 그대로 만든다", () => {
  const common = read("src/components/common.tsx");
  assert.ok(common.includes('<section id={id} className="hub-shell" {...sectionProps}>'));
  assert.ok(common.includes(`<div ${WRAPPER}>`));
  assert.ok(common.includes("<HubSectionHead {...head} />"));
});
