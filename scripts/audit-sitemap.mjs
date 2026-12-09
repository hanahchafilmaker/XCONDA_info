#!/usr/bin/env node
/** 배포 파일 기준 정적 SEO 검사. 네트워크 응답·실제 프록시는 검사하지 않습니다. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { DEFAULT_SITE_URL, LOCALE_BASE_URLS, SITE_LANGS } from '../src/content/seo.js';

export function auditSitemap({ root, sitemap, baseUrl, filePrefix = '' }) {
  const errors = [];
  const xml = fs.readFileSync(path.join(root, sitemap), 'utf8');
  let doc;
  try { doc = new JSDOM(xml, { contentType: 'text/xml' }).window.document; }
  catch (error) { return [`${sitemap}: XML 오류: ${error.message}`]; }
  const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
  if (doc.documentElement.localName !== 'urlset' || doc.documentElement.namespaceURI !== ns) {
    return [`${sitemap}: urlset 네임스페이스 오류`];
  }
  const entries = [...doc.documentElement.children];
  const seen = new Set();
  const base = new URL(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  for (const entry of entries) {
    if (entry.localName !== 'url' || entry.namespaceURI !== ns) {
      errors.push(`${sitemap}: 잘못된 URL 항목`); continue;
    }
    const locs = [...entry.children].filter((n) => n.localName === 'loc' && n.namespaceURI === ns);
    if (locs.length !== 1) { errors.push(`${sitemap}: loc는 하나여야 합니다`); continue; }
    const loc = locs[0].textContent.trim();
    if (seen.has(loc)) { errors.push(`${sitemap}: 중복 URL ${loc}`); continue; }
    seen.add(loc);
    let url;
    try { url = new URL(loc); } catch { errors.push(`${sitemap}: 잘못된 URL ${loc}`); continue; }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || url.search || url.hash) {
      errors.push(`${sitemap}: 기준 주소 밖 URL ${loc}`); continue;
    }
    let relative;
    try { relative = decodeURIComponent(url.pathname.slice(base.pathname.length)); }
    catch { errors.push(`${sitemap}: 잘못된 인코딩 ${loc}`); continue; }
    if (relative.split('/').some((part) => part === '..' || part === '.') || relative.includes('\\')) {
      errors.push(`${sitemap}: 잘못된 경로 ${loc}`); continue;
    }
    const target = path.join(root, filePrefix, relative, ...(url.pathname.endsWith('/') ? ['index.html'] : []));
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) { errors.push(`${loc}: 파일 없음`); continue; }
    const html = new JSDOM(fs.readFileSync(target, 'utf8')).window.document;
    const canonicals = [...html.querySelectorAll('link[rel~="canonical"]')].map((node) => node.getAttribute('href'));
    if (canonicals.length !== 1 || canonicals[0] !== loc) errors.push(`${loc}: canonical 불일치 (${canonicals.join(', ') || '없음'})`);
    for (const meta of html.querySelectorAll('meta[name]')) {
      if (meta.getAttribute('name').toLowerCase() === 'robots' && /(?:^|[,\s])noindex(?:$|[,\s])/i.test(meta.getAttribute('content') || '')) errors.push(`${loc}: noindex 페이지`);
    }
    if (html.querySelector('meta[http-equiv="refresh" i]')) errors.push(`${loc}: 이동 페이지`);
    for (const script of html.querySelectorAll('script[type="application/ld+json"]')) {
      try { JSON.parse(script.textContent); } catch { errors.push(`${loc}: JSON-LD 오류`); }
    }
  }
  if (!entries.length) errors.push(`${sitemap}: URL 없음`);
  return errors;
}

export function auditHub(root, siteUrl = DEFAULT_SITE_URL) {
  const errors = auditSitemap({ root, sitemap: 'sitemap.xml', baseUrl: siteUrl });
  for (const lang of SITE_LANGS) {
    const baseUrl = LOCALE_BASE_URLS[lang.code];
    const sitemap = `${lang.prefix}sitemap.xml`;
    if (baseUrl && lang.prefix && fs.existsSync(path.join(root, sitemap))) {
      errors.push(...auditSitemap({ root, sitemap, baseUrl, filePrefix: lang.prefix }));
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const errors = auditHub(process.cwd(), process.env.SITE_URL || DEFAULT_SITE_URL);
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  else console.log('PASS — 사이트맵 XML, 로컬 파일, canonical, noindex 및 JSON-LD 검사 (네트워크 제외)');
}
