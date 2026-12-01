/**
 * hub 301 — "켜면 무한 반복" 을 막는 안전장치 검증.
 *
 * 배경: 제품 사이트(www.xconda.ai/hub/)는 영어 허브를 프록시로 가져옵니다.
 * 그 요청까지 301 하면 /hub/ → /en/ → /hub/ 로 영어 허브 전체가 멈춥니다.
 * observe 단계에서는 301 이 안 나가므로 이 사고가 **보이지 않습니다.**
 */
import test from "node:test";
import assert from "node:assert/strict";
import { decide } from "../hub-redirect-worker/worker.js";
import worker from "../hub-redirect-worker/worker.js";

const u = (p) => new URL("https://hub.xconda.ai" + p);
const PROXY = new Headers({ "x-hub-origin-key": "K" });

test("on + 우회 수단 전무(키·forwarded 모두 없음) → 301 을 내지 않는다 (무한 반복 차단)", () => {
  const r = decide({ url: u("/en/notice/x/"), headers: PROXY }, { MODE: "on" });
  assert.equal(r.action, "pass");
  assert.match(r.state, /blocked:no-bypass/);
});

test("on + 키 일치 → 프록시는 통과, 실제 방문자는 301", () => {
  const env = { MODE: "on", ORIGIN_KEY: "K" };
  assert.equal(decide({ url: u("/en/notice/x/"), headers: PROXY }, env).action, "pass");
  const v = decide({ url: u("/en/notice/x/") }, env);
  assert.equal(v.action, "redirect");
  assert.equal(v.location, "https://www.xconda.ai/hub/notice/x/");
});

test("on + 키 오타 → KV 에 검증 기록이 없으면 '실제 방문자'도 301 이 나가지 않는다", () => {
  // fetch 가 KV 를 읽어 __KEY_VERIFIED=false 를 넣어 주는 상황
  const env = { MODE: "on", ORIGIN_KEY: "K", __KEY_VERIFIED: false };
  const visitor = decide({ url: u("/en/notice/x/") }, env);
  assert.equal(visitor.action, "pass", "키가 검증되지 않았으면 301 을 내면 안 됩니다");
  assert.match(visitor.state, /blocked:key-unverified/);

  // 프록시 요청은 여전히 통과(bypass) — 막히면 허브가 안 보입니다.
  const proxied = decide({ url: u("/en/notice/x/"), headers: PROXY }, env);
  assert.equal(proxied.state, "bypass:key");

  // 검증 기록이 있으면 정상 301
  const verified = decide({ url: u("/en/notice/x/") }, { ...env, __KEY_VERIFIED: true });
  assert.equal(verified.action, "redirect");
});

test("observe 단계는 키가 없어도 301 을 내지 않는다", () => {
  const r = decide({ url: u("/en/notice/x/") }, { MODE: "observe" });
  assert.equal(r.action, "pass");
  // 우회 설정이 없으면 "켜도 301 이 안 나간다"를 미리 알립니다(페일세이프).
  assert.match(r.state, /would=blocked:no-bypass/);

  // 우회 설정이 있으면 정상적으로 would=301
  const ok = decide({ url: u("/en/notice/x/") }, { MODE: "observe", ORIGIN_KEY: "k" });
  assert.match(ok.state, /observe; would=301/);
});

test("off 는 통과", () => {
  assert.equal(decide({ url: u("/en/") }, { MODE: "off" }).state, "off");
});

test("KV 없이도 동작한다 (바인딩 미설정이 301 을 막지 않음)", async () => {
  const env = { MODE: "on", ORIGIN_KEY: "K" }; // QNA_STATE 없음
  const req = new Request("https://hub.xconda.ai/en/notice/x/", {
    headers: { "x-hub-origin-key": "K" },
  });
  // 프록시 요청은 통과 (원본 fetch 를 대체)
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("hub", { status: 200 });
  try {
    const res = await worker.fetch(req, env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-hub-redirect"), "bypass:key");
  } finally {
    globalThis.fetch = orig;
  }
});

test("on + 시크릿 누락 시 fetch 도 301 을 내지 않는다 (실제 요청 경로)", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("hub", { status: 200 });
  try {
    const res = await worker.fetch(
      new Request("https://hub.xconda.ai/en/notice/x/", { headers: { "x-hub-origin-key": "K" } }),
      { MODE: "on" },
    );
    assert.equal(res.status, 200, "시크릿이 없으면 301 이 나가면 안 됩니다");
    assert.match(res.headers.get("x-hub-redirect"), /blocked:no-bypass/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("on + 키 오타(KV 미검증) → fetch 경로에서도 방문자 301 차단", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("hub", { status: 200 });
  const kv = { get: async () => null, put: async () => {} }; // 관측 기록 없음
  try {
    const res = await worker.fetch(
      new Request("https://hub.xconda.ai/en/notice/x/"), // 방문자: 키 헤더 없음
      { MODE: "on", ORIGIN_KEY: "K", QNA_STATE: kv },
    );
    assert.equal(res.status, 200, "검증 전에는 301 이 나가면 안 됩니다");
    assert.match(res.headers.get("x-hub-redirect"), /blocked:key-unverified/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("KV 에 검증 기록이 있으면 on 에서 정상적으로 301", async () => {
  const kv = { get: async () => String(Date.now()), put: async () => {} };
  const res = await worker.fetch(
    new Request("https://hub.xconda.ai/en/notice/x/"),
    { MODE: "on", ORIGIN_KEY: "K", QNA_STATE: kv },
  );
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://www.xconda.ai/hub/notice/x/");
});

test("observe 에서 키가 일치하면 KV 에 검증 기록을 남긴다", async () => {
  let written = null;
  const kv = { get: async () => null, put: async (k, v) => { written = [k, v]; } };
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response("hub", { status: 200 });
  try {
    await worker.fetch(
      new Request("https://hub.xconda.ai/en/notice/x/", { headers: { "x-hub-origin-key": "K" } }),
      { MODE: "observe", ORIGIN_KEY: "K", QNA_STATE: kv },
    );
    assert.ok(written, "observe 단계에서 키 일치를 기록해야 on 판단 근거가 됩니다");
    assert.equal(written[0], "redirect:key-verified");
  } finally {
    globalThis.fetch = orig;
  }
});
