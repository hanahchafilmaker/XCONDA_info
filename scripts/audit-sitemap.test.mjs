import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditSitemap } from './audit-sitemap.mjs';

function fixture(t, entries, html) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-seo-audit-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'sitemap.xml'), `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.map((loc) => `<url><loc>${loc}</loc></url>`).join('')}</urlset>`);
  fs.mkdirSync(path.join(root, 'article'), { recursive: true });
  fs.writeFileSync(path.join(root, 'article/index.html'), html);
  return () => auditSitemap({ root, sitemap: 'sitemap.xml', baseUrl: 'https://example.test/' });
}
const url = 'https://example.test/article/';
const good = `<link rel="canonical" href="${url}"><script type="application/ld+json">{"@type":"Article"}</script>`;

test('사이트맵의 URL과 canonical이 일치하고 JSON-LD가 유효하면 통과', (t) => {
  assert.deepEqual(fixture(t, [url], good)(), []);
});
test('중복, 외부 URL, 잘못된 canonical, noindex 및 JSON-LD 오류를 감지', (t) => {
  const run = fixture(t, [url, url, 'https://other.test/'], '<link rel="canonical" href="https://example.test/"><meta name="robots" content="noindex, follow"><script type="application/ld+json">{</script>');
  const result = run().join('\n');
  for (const term of ['중복 URL', '기준 주소 밖 URL', 'canonical 불일치', 'noindex', 'JSON-LD 오류']) assert.ok(result.includes(term), term);
});
test('누락된 페이지와 잘못된 XML을 감지', (t) => {
  const run = fixture(t, ['https://example.test/missing/'], good);
  assert.match(run().join('\n'), /파일 없음/);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-seo-xml-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'sitemap.xml'), '<urlset>');
  assert.match(auditSitemap({root, sitemap: 'sitemap.xml', baseUrl: 'https://example.test/'}).join('\n'), /XML 오류/);
});
test('영어 프록시 URL을 en 폴더에 대응한다', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-seo-proxy-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'en/article'), { recursive: true });
  const loc = 'https://www.example.test/hub/article/';
  fs.writeFileSync(path.join(root, 'en/sitemap.xml'), `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${loc}</loc></url></urlset>`);
  fs.writeFileSync(path.join(root, 'en/article/index.html'), `<link rel="canonical" href="${loc}">`);
  assert.deepEqual(auditSitemap({root, sitemap: 'en/sitemap.xml', baseUrl: 'https://www.example.test/hub/', filePrefix: 'en/'}), []);
});
