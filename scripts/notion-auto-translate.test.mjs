import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceBlocks, blocksToMarkdown, snapshotToMarkdown, candidates, validateSchema, validateTranslation, createPayload, run, englishTypeFor } from './notion-auto-translate.mjs';

const P = { title: 'Title', slug: 'Slug', summary: 'Summary', seoTitle: 'SEO Title', seoDesc: 'SEO Description', approve: '승인', source: '한국어 원문 URL', type: 'Type', status: 'Status' };
const schema = Object.fromEntries(Object.entries({ Title: 'title', Slug: 'rich_text', Summary: 'rich_text', 'SEO Title': 'rich_text', 'SEO Description': 'rich_text', '승인': 'checkbox', '한국어 원문 URL': 'url' }).map(([k, v]) => [k, { type: v }]));
schema.Type = { type: 'select', select: { options: [{ name: 'Hub Post' }, { name: 'Q&A' }, { name: 'YouTube Script' }, { name: 'Social Repurpose' }] } };
schema.Status = { type: 'status', status: { options: [{ name: 'Draft' }] } };
const row = { id: 'page', Published: true, __type: 'blog', Type: '블로그', Slug: 'sample', Title: '제목', Summary: '요약' };
const page = { page: { value: { content: ['a', 'b'] } }, a: { value: { type: 'sub_header', properties: { title: [['소제목']] } } }, b: { value: { type: 'text', properties: { title: [['본문']] } } } };
const snapshot = { rows: [row], pages: { page } };
const blocks = [{ type: 'heading_2', text: '소제목' }, { type: 'paragraph', text: '본문' }];
const translated = { title: 'Title', summary: 'Summary', seoTitle: 'SEO title', seoDescription: 'Description', blocks: [{ type: 'heading_2', text: 'Heading' }, { type: 'paragraph', text: 'Body' }] };

test('본문과 번역 구조를 검증하고 서식·이미지는 누락하지 않고 보류', () => {
  assert.deepEqual(sourceBlocks(page, 'page'), blocks);
  assert.throws(() => sourceBlocks({ ...page, b: { value: { type: 'image' } } }, 'page'), /지원하지/);
  assert.throws(() => sourceBlocks({ ...page, b: { value: { type: 'text', properties: { title: [['링크', [['a', 'https://example.test']]]] } } } }, 'page'), /서식/);
  assert.throws(() => validateTranslation({ ...translated, blocks: [] }, blocks), /블록 수/);
  assert.throws(() => validateTranslation({ ...translated, blocks: [{ type: 'paragraph', text: 'wrong' }, translated.blocks[1]] }, blocks), /번역 블록/);
});
test('Q&A(faq) 행은 번역 대상에서 제외한다', () => {
  const qna = candidates({ ...snapshot, rows: [{ ...row, id: 'faq1', __type: 'faq', Slug: 'faq-sample' }] }, new Set());
  assert.match(qna[0].reason, /Q&A/);
});
test('발행된 유효 슬러그만 검사하고 기존·중복 행은 건너뛴다', () => {
  assert.match(candidates(snapshot, new Set(['sample']))[0].reason, /이미 있음/);
  assert.equal(candidates({ ...snapshot, rows: [row, { ...row, id: 'two' }, { ...row, Published: false }] }, new Set()).filter((x) => x.reason.includes('중복')).length, 2);
});
test('영어 Type 은 한국어 Type 칸과 무관하게 허브 섹션으로 정하고, 섹션이 없으면 보류', () => {
  for (const [type, section] of [['블로그', 'blog'], ['공지', 'notice'], ['News', 'news'], ['가이드', 'guide'], ['', 'blog']]) {
    assert.equal(englishTypeFor({ Type: type, __type: section }), 'Hub Post', `${type || '(빈 값)'} / ${section}`);
  }
  assert.equal(englishTypeFor({ Type: '블로그', __type: 'unknown' }), '');
  assert.throws(() => createPayload({ databaseId: 'db', schema, P, row: { ...row, __type: 'unknown' }, slug: 'sample', translated }), /Type 옵션 없음/);
  const blank = createPayload({ databaseId: 'db', schema, P, row: { ...row, Type: undefined }, slug: 'sample', translated });
  assert.deepEqual(blank.properties.Type, { select: { name: 'Hub Post' } });
});
test('스키마 확인 후 승인 꺼진 Draft만 생성', () => {
  validateSchema(schema, P);
  assert.throws(() => validateSchema({ ...schema, 승인: { type: 'rich_text' } }, P), /checkbox/);
  const payload = createPayload({ databaseId: 'db', schema, P, row, slug: 'sample', translated });
  assert.deepEqual(payload.properties['승인'], { checkbox: false });
  assert.deepEqual(payload.properties.Status, { status: { name: 'Draft' } });
  assert.deepEqual(payload.properties.Type, { select: { name: 'Hub Post' } });
  assert.equal(payload.properties['한국어 원문 URL'].url, 'https://hub.xconda.ai/post/sample/');
  assert.equal(payload.children[1].paragraph.rich_text[0].text.content, 'Body');
});
test('쓰기 시 전체 영어 행을 조회하고 번역 성공 후 페이지를 한 번만 생성', async () => {
  let creates = 0; let calls = 0;
  const notionRequest = async (url, init) => {
    calls++;
    if (url.endsWith('/query')) return { results: [], has_more: false };
    if (url.endsWith('/pages')) { creates++; const b = JSON.parse(init.body); assert.equal(b.properties['승인'].checkbox, false); return { id: 'new' }; }
    return { properties: schema };
  };
  const translateRequest = async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(translated) }] });
  const result = await run({ snapshot, token: 'test', apiKey: 'test', model: 'model', write: true, notionRequest, translateRequest, log: () => {} });
  assert.equal(creates, 1); assert.equal(calls, 3); assert.equal(result.failed, 0);
});
test('번역 실패와 dry-run은 영어 페이지를 만들지 않는다', async () => {
  let creates = 0;
  const notionRequest = async (url) => { if (url.endsWith('/pages')) { creates++; } if (url.endsWith('/query')) return { results: [], has_more: false }; return { properties: schema }; };
  const result = await run({ snapshot, token: 'test', apiKey: 'test', model: 'model', write: true, notionRequest, translateRequest: async () => { throw Error('translation failed'); }, log: () => {} });
  assert.equal(result.failed, 1); assert.equal(creates, 0);
  await run({ snapshot, token: 'test', notionRequest, translateRequest: async () => { throw Error('must not call'); }, log: () => {} });
  assert.equal(creates, 0);
});
test('페이지 생성 응답 불명 시 뒤의 글도 생성하지 않는다', async () => {
  let creates = 0;
  const notionRequest = async (url) => { if (url.endsWith('/pages')) { creates++; throw Error('network'); } if (url.endsWith('/query')) return { results: [], has_more: false }; return { properties: schema }; };
  const two = { rows: [row, { ...row, id: 'page2', Slug: 'second' }], pages: { page, page2: { ...page, page2: page.page } } };
  await assert.rejects(run({ snapshot: two, token: 'test', apiKey: 'test', model: 'model', write: true, notionRequest, translateRequest: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(translated) }] }), log: () => {} }), /생성 결과 불명/);
  assert.equal(creates, 1);
});


test('스냅샷 본문을 마크다운으로 변환하며 지원하지 않는 이미지는 보류', () => {
  assert.equal(snapshotToMarkdown(page, 'page'), '## 소제목\n\n본문');
  assert.equal(blocksToMarkdown([
    { type: 'heading_1', text: '제목' }, { type: 'bulleted_list_item', text: '첫째' },
    { type: 'numbered_list_item', text: '둘째' }, { type: 'quote', text: '인용\n두 줄' },
    { type: 'paragraph', text: '가 * 나' }, { type: 'divider', text: '' },
  ]), '# 제목\n\n- 첫째\n\n1. 둘째\n\n> 인용\n> 두 줄\n\n가 \\* 나\n\n---');
  assert.throws(() => snapshotToMarkdown({ ...page, b: { value: { type: 'image' } } }, 'page'), /지원하지/);
});

test('번역 요청에 본문 마크다운과 구조화된 블록을 함께 전달', async () => {
  const notionRequest = async (url) => url.endsWith('/query') ? { results: [], has_more: false } : url.endsWith('/pages') ? { id: 'ok' } : { properties: schema };
  const translateRequest = async (_url, init) => {
    const body = JSON.parse(init.body);
    const input = JSON.parse(body.messages[0].content);
    assert.equal(input.bodyMarkdown, '## 소제목\n\n본문');
    assert.deepEqual(input.blocks, blocks);
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(translated) }] };
  };
  const result = await run({ snapshot, token: 'test', apiKey: 'test', model: 'test', write: true, notionRequest, translateRequest, log: () => {} });
  assert.equal(result.failed, 0);
});
