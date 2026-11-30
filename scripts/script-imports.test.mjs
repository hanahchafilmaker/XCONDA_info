/**
 * 운영 스크립트의 import 회귀 방지 — 2026-11-30
 *
 * 왜 필요한가: `scripts/` 아래 도구들은 CI(사이트 빌드·동기화)가 아니라 **사람이 실행**할 때만
 * 검사됩니다. 함수가 `src/content/*` 안에서 다른 파일로 옮겨가면 스크립트는 **실행하는 순간**
 * `SyntaxError: ... does not provide an export named '...'` 로 죽습니다.
 *
 * 실제 사례(2026-11-30, PR #194): `guideDescription` 이 `seo.js` → `currentGuides.js` 로 이동.
 * `scripts/import-current-guides.mjs` 는 옛 파일에서 import 하고 있어, 가이드 원본을 다시
 * 가져오려는 순간에야 터졌습니다. 이 테스트는 그런 어긋남을 커밋 전에 잡습니다.
 *
 * 검사 방법: `scripts/*.mjs` 의 `import { … } from "<상대경로>"` 를 모아, 대상 모듈을 실제로
 * 불러온 뒤 이름이 정말 export 되어 있는지 확인합니다. (파일 이름 오타·폴더 이동도 같이 잡힙니다.)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const SKIP = new Set([".test.mjs"]);

/** `import { a, b as c } from "…"` 를 모두 뽑습니다. 여러 줄 import 도 잡습니다. */
function namedImports(source) {
  const out = [];
  const re = /import\s+(?:[A-Za-z_$][\w$]*\s*,\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;
  // import 목록 안에 주석이 있어도 이름 추출이 흔들리지 않게 줄 주석을 먼저 지웁니다.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
  for (const m of code.matchAll(re)) {
    const names = m[1]
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => part.split(/\s+as\s+/)[0].trim())
      .filter((name) => name && name !== "type");
    if (names.length) out.push({ names, from: m[2] });
  }
  return out;
}

const scriptFiles = fs
  .readdirSync(here)
  .filter((f) => f.endsWith(".mjs") && !SKIP.has(f.slice(-8)))
  .sort();

test("scripts/*.mjs 가 import 하는 이름이 실제로 export 되어 있다", async () => {
  assert.ok(scriptFiles.length > 10, "검사할 스크립트가 충분히 있어야 합니다");

  const problems = [];
  let checked = 0;

  for (const file of scriptFiles) {
    const full = path.join(here, file);
    const source = fs.readFileSync(full, "utf8");
    for (const { names, from } of namedImports(source)) {
      // 상대 경로만 검사합니다(외부 패키지·node: 내장 모듈 제외).
      if (!from.startsWith(".")) continue;
      const target = path.resolve(path.dirname(full), from);
      if (!fs.existsSync(target)) {
        problems.push(`${file}: 모듈이 없습니다 → ${from}`);
        continue;
      }
      // 소스 모듈(.js/.mjs)만 실제로 불러옵니다. JSON·타입 선언·에셋은 대상 아님.
      if (!/\.(js|mjs)$/.test(target)) continue;
      let mod;
      try {
        mod = await import(pathToFileURL(target).href);
      } catch (error) {
        problems.push(`${file}: ${from} 를 불러올 수 없습니다 — ${error.message.split("\n")[0]}`);
        continue;
      }
      for (const name of names) {
        checked += 1;
        if (!(name in mod)) {
          const rel = path.relative(ROOT, target);
          problems.push(`${file}: '${name}' 가 ${rel} 에 없습니다(옮겨졌거나 이름이 바뀜)`);
        }
      }
    }
  }

  assert.ok(checked > 20, `검사한 import 이름이 너무 적습니다(${checked}) — 추출식이 깨졌는지 확인`);
  assert.deepEqual(problems, [], `스크립트 import 어긋남:\n${problems.join("\n")}`);
});

test("가이드 원본 가져오기 스크립트가 현재 export 와 맞는다 (2026-11-30 회귀)", () => {
  const source = fs.readFileSync(path.join(here, "import-current-guides.mjs"), "utf8");
  const targets = namedImports(source).map((entry) => entry.from);
  assert.ok(
    targets.includes("../src/content/currentGuides.js"),
    "guideDescription 은 currentGuides.js 에서 가져와야 합니다",
  );
  assert.ok(
    !targets.includes("../src/content/seo.js") ||
      !/\bguideDescription\b[^;]*from\s*["']\.\.\/src\/content\/seo\.js["']/.test(source),
    "seo.js 에서 guideDescription 을 가져오면 안 됩니다(그 export 는 currentGuides.js 로 이동)",
  );
});
