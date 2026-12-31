import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { scopePack } from "../src/content/stepPlayer.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "src/content", name), "utf8"));
const guides = read("stepGuides.data.json");
const packs = path.join(ROOT, "assets/guides/steps/packs");
const labelled = (clip) => clip.startsWith("in_") || ["id_0", "b1_in", "sa_5"].includes(clip);

test("툴사용법 25개와 첫걸음 1개, 썸네일과 화면 데이터가 모두 있다", () => {
  assert.equal(guides.filter((g) => !g.notice).length, 25);
  assert.equal(guides.filter((g) => g.notice).length, 1);
  for (const g of guides) {
    assert.ok(fs.existsSync(path.join(ROOT, `assets/guides/steps/thumbs/${g.slug}.webp`)), g.slug);
    for (const s of g.steps) {
      for (const pack of [s.pack, ...(labelled(s.clip) ? ["en", "ja", "zh"].map((l) => `${s.pack}-${l}`) : [])]) {
        const file = path.join(packs, `${pack}.json`);
        assert.ok(fs.existsSync(file), pack);
        assert.ok(s.clip in JSON.parse(fs.readFileSync(file, "utf8")).clips, `${pack}: ${s.clip}`);
      }
    }
  }
});

test("영어·일본어·중국어 글은 한국어와 단계 수가 같고 한글이 남아 있지 않다", () => {
  for (const lang of ["en", "ja", "zh"]) {
    const text = read(`stepGuides.${lang}.json`);
    assert.deepEqual(text.map((g) => [g.slug, g.steps.length]), guides.map((g) => [g.slug, g.steps.length]), lang);
    assert.doesNotMatch(JSON.stringify(text), /[가-힣]/, lang);
    text.forEach((g, i) => g.steps.forEach((s, k) => {
      for (const key of ["title", "where", "desc", "part", "partDesc"]) assert.equal(Boolean(s[key]), Boolean(guides[i].steps[k][key]), `${lang} ${g.slug} ${k + 1} ${key}`);
    }));
  }
});

test("같은 글의 묶음끼리 화면 이름이 겹쳐도 각자 자기 화면을 쓴다", () => {
  const load = (name) => JSON.parse(fs.readFileSync(path.join(packs, `${name}.json`), "utf8"));
  for (const g of guides) {
    const names = new Map();
    const screens = {};
    const clips = {};
    const open = (name) => {
      if (names.has(name)) return;
      const data = load(name);
      (data.needs ?? []).forEach(open);
      const scoped = scopePack(name, data, (data.needs ?? []).map((q) => names.get(q)));
      names.set(name, scoped.names);
      for (const key of Object.keys(scoped.screens)) assert.ok(!(key in screens), `${g.slug}: ${key}`);
      Object.assign(screens, scoped.screens);
      clips[name] = scoped.clips;
    };
    g.steps.forEach((s) => open(s.pack));
    for (const q of Object.values(screens)) if (q.b) assert.ok(q.b in screens, `${g.slug}: ${q.b}`);
    for (const s of g.steps) for (const [, q] of clips[s.pack][s.clip].s ?? []) {
      for (const key of [q.a, q.b, q.g?.[1]]) if (key) assert.ok(key in screens, `${g.slug} ${s.clip}: ${key}`);
    }
  }
});
