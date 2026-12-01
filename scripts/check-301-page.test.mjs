/**
 * hub-redirect-worker/check-301.html — 태윤 님이 브라우저에서 여는 점검 페이지.
 * 터미널 없이 쓸 수 있어야 하므로, 판정 로직이 실제 DOM 에서 도는지 검사한다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(ROOT, "hub-redirect-worker/check-301.html"), "utf8");

function verdict({ en, hub, paste, proxy }) {
  const dom = new JSDOM(HTML, { runScripts: "dangerously" });
  const { document } = dom.window;
  document.querySelector(`[data-en="${en}"]`).click();
  document.querySelector(`[data-hub="${hub}"]`).click();
  if (proxy) document.querySelector(`[data-proxy="${proxy}"]`).click();
  if (paste) {
    document.getElementById("paste").value = paste;
    document.getElementById("readpaste").click();
  }
  const v = document.getElementById("verdict");
  const out = { cls: v.className, text: v.textContent.replace(/\s+/g, " ").trim() };
  dom.window.close();
  return out;
}

test("정상(observe + /hub/ 200 + 프록시 우회 확인) → '켜도 되는 상태'", () => {
  const v = verdict({
    en: "open",
    hub: "ok",
    proxy: "yes",
    paste: "HTTP/2 200\nx-hub-redirect: observe; would=301; xfh=www.xconda.ai",
  });
  assert.match(v.cls, /\bgo\b/);
  assert.match(v.text, /켜도 되는 상태/);
});

test("/hub/ 가 멈추면 → 켜지 말라고 막는다 (무한 반복 방지)", () => {
  const v = verdict({ en: "open", hub: "loop" });
  assert.match(v.cls, /\bstop\b/);
  assert.match(v.text, /아직 켜지 마세요/);
  assert.match(v.text, /무한 반복/);
});

test("이미 301 이면 → 되돌리는 방법을 안내", () => {
  const v = verdict({ en: "redirect", hub: "ok" });
  assert.match(v.cls, /\bmid\b/);
  assert.match(v.text, /이미 301/);
});

test("①②만 해도 판정하고, paste 로 확정할 수 있다", () => {
  // ①② 만 했을 때: "켜도 된다"고 단정하지 않고, 프록시 우회 확인을 남겨 둡니다.
  const partial = verdict({ en: "open", hub: "ok" });
  assert.match(partial.cls, /\bmid\b/, "확인 안 한 항목이 있으면 확정하면 안 됩니다");
  assert.doesNotMatch(partial.cls, /\bgo\b/);
  assert.match(partial.text, /프록시|4단계/);

  const full = verdict({ en: "open", hub: "ok", proxy: "yes", paste: "HTTP/2 200\nx-hub-redirect: observe; would=301; xfh=-" });
  assert.match(full.cls, /\bgo\b/);
});

test("Worker 표식이 없으면 확정하지 않는다", () => {
  const v = verdict({ en: "open", hub: "ok", paste: "HTTP/2 200" });
  assert.match(v.cls, /\bmid\b/);
  assert.match(v.text, /x-hub-redirect/);
});

test("터미널 없이 쓸 수 있어야 한다 — 외부 스크립트/설치 요구 없음", () => {
  assert.doesNotMatch(HTML, /<script[^>]+src=/i, "외부 스크립트를 불러오면 오프라인에서 깨집니다");
  assert.doesNotMatch(HTML, /npm |npx |wrangler /, "터미널 명령을 요구하면 안 됩니다");
  // fetch 로 남의 사이트 헤더를 읽으려 하면 CORS 로 실패한다(오탐) — 쓰지 않아야 한다.
  assert.doesNotMatch(HTML, /fetch\s*\(/, "교차 출처 fetch 는 CORS 로 헤더를 못 읽어 오탐을 냅니다");
});

test("프록시 우회가 없으면 다른 게 다 통과여도 켜지 말라고 막는다", () => {
  const v = verdict({
    en: "open",
    hub: "ok",
    proxy: "no",
    paste: "HTTP/2 200\nx-hub-redirect: observe; would=301; xfh=www.xconda.ai",
  });
  assert.match(v.cls, /\bstop\b/, "MODE=on 이 무한 반복을 만들 수 있으므로 go 가 나오면 안 됩니다");
  assert.match(v.text, /프록시 우회/);
  assert.match(v.text, /무한 반복/);
});

test("프록시 우회를 확인하지 않았으면 확정하지 않는다 (mid)", () => {
  const v = verdict({
    en: "open",
    hub: "ok",
    paste: "HTTP/2 200\nx-hub-redirect: observe; would=301; xfh=www.xconda.ai",
  });
  assert.match(v.cls, /\bmid\b/);
  assert.match(v.text, /4단계/);
});
