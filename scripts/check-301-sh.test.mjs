/**
 * hub-redirect-worker/check-301.sh — 판정 정확성 회귀 테스트.
 *
 * 2026-12-01 실제 사고:
 *   출력이 "observe; would=301; xfh=-" 였는데 스크립트가 "켜도 되는 상태" 로 판정했다.
 *   xfh=- 는 "프록시가 x-forwarded-host 를 안 보낸다" 는 뜻이고, 그때 Worker 는
 *   ORIGIN_KEY 로만 프록시를 구분한다. curl 에는 키가 없으므로 **검증 불가**인데
 *   검증한 것처럼 통과시켰다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = path.join(ROOT, "hub-redirect-worker/check-301.sh");

/** stateHeader 를 주는 가짜 허브 + 항상 200 인 가짜 제품 사이트. */
function serve(stateHeader) {
  const server = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/hub/") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("hub");
      return;
    }
    const headers = {};
    if (stateHeader && !p.startsWith("/ja/") && !p.startsWith("/zh/") && !p.includes("/assets/")) {
      headers["x-hub-redirect"] = stateHeader;
    }
    res.writeHead(200, headers);
    res.end("ok");
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function runCheck(stateHeader) {
  const server = await serve(stateHeader);
  const { port } = server.address();
  try {
    // 스크립트는 "켜지 마세요" 일 때 exit 1 을 냅니다 → 정상 동작이므로 catch 합니다.
    const out = await run("bash", [
      SCRIPT,
      `http://127.0.0.1:${port}/`,
      `http://127.0.0.1:${port}/hub/`,
    ]).then((r) => r.stdout, (e) => e.stdout);
    return { out, failed: /아직 켜지 마세요/.test(out) };
  } finally {
    server.close();
  }
}

test("xfh=- 이면 '켜도 된다'고 말하지 않는다 (검증 불가를 통과로 처리하지 않음)", async () => {
  const { out, failed } = await runCheck("observe; would=301; xfh=-");
  assert.equal(failed, true, "프록시 구분값이 없으면 사람 확인이 필요하므로 통과시키면 안 됩니다");
  assert.match(out, /x-forwarded-host 를 보내지 않습니다/);
  assert.match(out, /ORIGIN_KEY 로만/);
  assert.doesNotMatch(out, /결론: 켜도 되는 상태/);
});

test("xfh 값이 있으면 정상 통과한다", async () => {
  const { out, failed } = await runCheck("observe; would=301; xfh=www.xconda.ai");
  assert.equal(failed, false);
  assert.match(out, /결론: 켜도 되는 상태로 보입니다/);
});

test("우회 설정이 아예 없으면(blocked:no-bypass) 실패로 판정한다", async () => {
  const { out, failed } = await runCheck("observe; would=blocked:no-bypass; xfh=-");
  assert.equal(failed, true);
});

test("제품 사이트가 301 이면 켜지 말라고 막는다 (무한 반복)", async () => {
  const server = await serve("observe; would=301; xfh=-");
  const { port } = server.address();
  // /hub/ 만 301 로 바꾸는 별도 서버
  server.close();
  const s2 = http.createServer((req, res) => {
    const p = req.url.split("?")[0];
    if (p === "/hub/") {
      res.writeHead(301, { location: "https://hub.xconda.ai/en/" });
      res.end();
      return;
    }
    res.writeHead(200, { "x-hub-redirect": "observe; would=301; xfh=www.xconda.ai" });
    res.end("ok");
  });
  await new Promise((r) => s2.listen(0, "127.0.0.1", r));
  try {
    const port2 = s2.address().port;
    const stdout = await run("bash", [SCRIPT, `http://127.0.0.1:${port2}/`, `http://127.0.0.1:${port2}/hub/`])
      .then((r) => r.stdout, (e) => e.stdout);
    assert.match(stdout, /아직 켜지 마세요/);
    assert.match(stdout, /무한 반복/);
  } finally {
    s2.close();
  }
});
