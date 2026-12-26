/**
 * 영어 동기화의 푸시 경합 — 2026-12-26 실패 재현.
 * 워크플로의 실제 셸 스크립트를 작은 임시 저장소에서 돌립니다(페이지 생성기만 가짜).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const yml = fs.readFileSync(new URL("../.github/workflows/notion-en-sync.yml", import.meta.url), "utf8");

/** 커밋 단계의 `run: |` 본문. 임시 파일은 테스트 폴더로 돌리고 대기 시간은 없앱니다. */
function commitScript(tmp) {
  const step = yml.slice(yml.indexOf("        id: commit"));
  const lines = step.slice(step.indexOf("        run: |\n") + "        run: |\n".length).split("\n");
  const end = lines.findIndex((l) => l.trim() && !l.startsWith("          "));
  return lines.slice(0, end).map((l) => l.slice(10)).join("\n")
    .replace(/\$\{\{[^}]*\}\}/g, "승인").replaceAll("/tmp/", `${tmp}/`).replace("sleep 5", "sleep 0");
}

const EN = (a, b) => `${JSON.stringify({ a, m1: 1, m2: 2, m3: 3, m4: 4, m5: 5, b }, null, 2)}\n`;

function setup(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "en-sync-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  // 실행 환경의 git 설정(서명 · 전역 훅)에 영향받지 않게 합니다.
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GITHUB_OUTPUT: `${tmp}/out`,
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
  const run = (cmd, cwd) => {
    const r = spawnSync("bash", ["-c", cmd], { cwd, env, encoding: "utf8" });
    assert.equal(r.status, 0, `${cmd}\n${r.stderr}`);
    return r.stdout;
  };
  const write = (dir, file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  run("git init -q --bare -b main origin.git && git init -q -b main bot", tmp);
  const bot = `${tmp}/bot`;
  write(bot, "content/i18n/en.json", EN("old", "old"));
  write(bot, "notion-content.json", "1");
  write(bot, "assets/en/keep.png", "x");
  for (const f of ["assets/chat-i18n-en.json", "assets/card-i18n-en.json", "llms.txt"]) write(bot, f, "x");
  // 한국어 페이지(커밋 대상이 아님)도 함께 바꾸는 가짜 생성기 — 실제 실패 원인이었습니다.
  write(bot, "scripts/build-seo.mjs", `import fs from "node:fs";
const out = fs.readFileSync("notion-content.json", "utf8") + fs.readFileSync("content/i18n/en.json", "utf8");
for (const d of ["en", "post"]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(d + "/index.html", d + out); }
fs.writeFileSync("sitemap.xml", out);`);
  run("node scripts/build-seo.mjs && git add -A && git commit -qm base && git remote add origin ../origin.git && git push -q origin main && git clone -q ../origin.git ../other", bot);
  return { tmp, bot, other: `${tmp}/other`, run, write, sync: () => spawnSync("bash", ["-c", commitScript(tmp)], { cwd: bot, env, encoding: "utf8" }) };
}

test("한국어 동기화가 먼저 푸시해도 최신 상태에서 다시 만들어 올린다", (t) => {
  const s = setup(t);
  s.write(s.other, "notion-content.json", "2");
  s.write(s.other, "content/i18n/en.json", EN("old", "human"));
  s.run("node scripts/build-seo.mjs && git add -A && git commit -qm korean", s.other);
  s.write(s.bot, "content/i18n/en.json", EN("new", "old"));
  s.write(s.bot, "assets/en/new.png", "img");
  // 첫 푸시 직전에 다른 작업이 끼어들게 합니다.
  s.write(s.bot, ".git/hooks/pre-push", `#!/bin/bash\n[ -e ../raced ] && exit 0\ntouch ../raced\ncd ../other && env -u GIT_DIR git push -q origin main\n`);
  fs.chmodSync(`${s.bot}/.git/hooks/pre-push`, 0o755);

  const r = s.sync();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /푸시 경합/, "경합이 재현되지 않았습니다");
  const show = (f) => s.run(`git --git-dir=../origin.git show main:${f}`, s.bot);
  assert.equal(show("notion-content.json"), "2");
  assert.equal(show("content/i18n/en.json"), EN("new", "human"), "양쪽 수정이 모두 남아야 합니다");
  assert.equal(show("assets/en/new.png"), "img");
  assert.equal(show("en/index.html"), `en2${EN("new", "human")}`, "최신 스냅샷으로 다시 만들어야 합니다");
  assert.match(fs.readFileSync(`${s.tmp}/out`, "utf8"), /changed=true/);
});

test("같은 영어 문장을 사람이 먼저 고쳤으면 덮어쓰지 않고 실패한다", (t) => {
  const s = setup(t);
  s.write(s.other, "content/i18n/en.json", EN("human", "old"));
  s.run("git commit -qam human && git push -q origin main", s.other);
  s.write(s.bot, "content/i18n/en.json", EN("new", "old"));
  assert.equal(s.sync().status, 1);
  assert.equal(s.run("git --git-dir=../origin.git show main:content/i18n/en.json", s.bot), EN("human", "old"));
});

test("바뀐 것이 없으면 커밋하지 않는다", (t) => {
  const s = setup(t);
  assert.equal(s.sync().status, 0);
  assert.match(fs.readFileSync(`${s.tmp}/out`, "utf8"), /changed=false/);
});
