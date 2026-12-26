/**
 * 허브 Q&A 챗봇 검색 규칙 테스트 — 네트워크 없이 실행됩니다.
 *
 *   npm run test:unit        (node --test)
 *
 * 커밋된 스냅샷(notion-content.json)의 Q&A · 공지 · 가이드로 색인을 만들고,
 * 손님이 실제로 물어볼 법한 질문이 맞는 글을 1등으로 찾는지 확인합니다.
 * 챗봇(src/components/ChatBot.tsx)이 화면에서 쓰는 것과 같은 검색 함수입니다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildChatIndex, searchChat, SCORE_GOOD } from "../src/content/chatSearch.js";
import { hasKoreanSupportContact, localizeChatContact, SUPPORT_EMAIL_GLOBAL, SUPPORT_EMAIL_KR, SUPPORT_PHONE_KR } from "../src/content/chatContact.js";
import { BEGINNER_STEP_COUNT, getBeginnerGuide, matchBeginnerGuideIntent } from "../src/content/beginnerGuide.js";
import { parseChatDeepLink } from "../src/content/chatDeepLink.js";
import {
  FLEXBOARD_SKILL_DOWNLOAD,
  SKILL_DOWNLOAD_GUIDE_URL,
  SKILL_SET_FOLDER_DOWNLOAD,
  XCONDA_PROMPT_GUIDE_DOWNLOAD,
  hasSkillDownloadLinks,
  hasSkillDownloadUrl,
  withSkillDownloadLinks,
} from "../src/content/skillDownloads.js";
import { createChatAnalytics } from "../src/content/chatAnalytics.js";
import { wwwUrl } from "../src/content/cta.js";
import { checkLink } from "./utm-check.mjs";

const snap = JSON.parse(readFileSync(new URL("../notion-content.json", import.meta.url), "utf8"));
const docs = snap.rows
  .filter((r) => ["faq", "notice", "guide"].includes(r.__type) && r.Slug)
  .map((r) => {
    const text = [r.Summary, r["SEO 제목"], r["SEO 설명"], r.Category, ...(r.Tags || [])].filter(Boolean).join(" ");
    // ChatBot.tsx(toEntryDoc)와 같은 규칙: 다운로드를 묻는 Q&A 에는 공식 링크를 덧붙입니다.
    const summary = withSkillDownloadLinks(r.Slug, String(r.Summary ?? ""), "ko");
    return {
      kind: r.__type,
      slug: r.Slug,
      title: String(r.Title || "").trim(),
      text: hasSkillDownloadLinks(r.Slug) ? `${text} ${summary}` : text,
    };
  });
const ix = buildChatIndex(docs);
const top = (q) => {
  const [hit] = searchChat(ix, q);
  return hit ? { slug: ix.docs[hit.index].slug, score: hit.score } : null;
};

const CASES = [
  ["엑스콘다 가격이 얼마예요?", "credit-packs-and-price"],
  ["환불 받고 싶어요", "how-to-request-refund"],
  ["환불은 얼마나 걸려요", "how-to-request-refund"],
  // 자동 갱신 답변에도 "해지 방법" 이 들어 있어 둘 다 맞는 답으로 봅니다.
  ["구독 해지 방법", ["cancel-subscription", "subscription-auto-renewal"]],
  ["고객센터 전화번호", "contact-inquiry"],
  // 2026-12-18 공지 교체: welcome-credit-pause(지급 일시 중단)가 내려가고 welcome-credit-resume(지급 재개)가 올라왔습니다.
  // 무료 체험·웰컴 크레딧 질문의 답은 지금 발행된 공지(재개 안내)를 가리켜야 합니다.
  ["무료로 써볼 수 있나요", "welcome-credit-resume"],
  // 2026-12-08: "무료 체험"을 묻는 말투도 같은 답으로 이어 줍니다. DDP AI 페스티벌 부스 공지가
  // 들어온 뒤 "현장 체험"과 낱말이 겹쳐 이 계열 질문의 1등이 되면서 Notion 동기화·영어 승인
  // 워크플로가 이 테스트에서 실패했습니다. 행사 안내는 행사를 물을 때만 1등이어야 합니다.
  ["무료 체험 되나요?", "welcome-credit-resume"],
  ["체험판 있나요?", "welcome-credit-resume"],
  ["무료 플랜 있어요?", "welcome-credit-resume"],
  ["AI 페스티벌 부스가 언제예요?", "ai-festival-2026-ddp-booth"],
  ["전국민 AI 페스티벌 참가 신청", "ai-festival-2026-ddp-booth"],
  ["신규 가입하면 웰컴 크레딧을 받을 수 있나요?", "welcome-credit-resume"],
  ["가입하면 500크레딧 주나요?", "welcome-credit-resume"],
  ["블로킹 보드 무료 베타", "blocking-board-beta-free-open"],
  // 모델별 단가 Q&A에도 Seedance 1080p 단가가 있어 둘 다 맞는 답입니다.
  ["시댄스 1080p 몇 크레딧?", ["seedance-credit-pricing", "video-model-credit-pricing"]],
  ["연예인 얼굴 써도 돼?", "real-person-celebrity-reference"],
  ["한국어로 프롬프트 써도 돼?", "seedance-prompt-language"],
  ["엑스콘다가 뭐예요", "what-is-xconda"],
  ["턴은 뭐예요", "what-is-turn"],
  ["미성년자 가입", "minors-eligibility"],
  ["크레딧 다음달로 넘어가?", "subscription-credit-rollover"],
  // 2026-12-05: "스킬은 어디서 받을 수 있나요?" 답변에 공식 다운로드 링크를 붙인 뒤,
  // 링크를 달라는 말투로 물어도 그 문서가 1등으로 잡히는지 확인합니다.
  ["스킬 다운로드 링크 줘", "where-to-get-skills"],
  ["클로드 스킬 zip 파일 어디서 받아요?", "where-to-get-skills"],
  ["flexboard 스킬 다운받게 링크 주세요", "where-to-get-skills"],
  ["skill download link", "where-to-get-skills"],
];

test("snapshot has Q&A docs to search", () => {
  assert.ok(docs.filter((d) => d.kind === "faq").length > 50);
});

for (const [q, want] of CASES) {
  const slugs = [want].flat();
  test(`"${q}" → ${slugs.join(" | ")}`, () => {
    const hit = top(q);
    assert.ok(hit, "no result");
    assert.ok(slugs.includes(hit.slug), `got ${hit.slug}`);
    assert.ok(hit.score >= SCORE_GOOD, `score ${hit.score.toFixed(1)} below SCORE_GOOD`);
  });
}

// Even a transitional snapshot with both notices must not feed the old offer to the AI as a secondary source.
test("a superseded grant is never offered as a source alongside the pause notice", () => {
  const old = { kind: "notice", slug: "welcome-credits-500", title: "웰컴 크레딧 500 지급", text: "가입 시 무료 지급" };
  const pause = { kind: "notice", slug: "welcome-credit-pause", title: "웰컴 크레딧 지급 일시 중단", text: "신규 지급 중단" };
  const index = buildChatIndex([old, pause]);
  assert.deepEqual(searchChat(index, "무료 가입 크레딧").map((hit) => index.docs[hit.index].slug), [pause.slug]);
});

// 2026-12-08: 부스 공지의 "현장 체험"(행사에서 해 보는 일)과 "무료 체험"(제품을 써 보는 일)이
// 같은 낱말이라, 판촉 문구가 붙은 행사 공지가 제품 정책 질문의 1등이 되었습니다.
// 스냅샷과 무관하게, 행사 공지는 행사를 물을 때만 1등이어야 합니다.
test("행사 부스 공지의 '현장 체험'은 무료 체험 질문의 답을 밀어내지 않는다", () => {
  const pause = { kind: "notice", slug: "welcome-credit-pause", title: "웰컴 크레딧 지급 일시 중단", text: "신규 지급 중단" };
  const booth = {
    kind: "notice",
    slug: "ai-festival-demo-booth",
    title: "2026 전국민 AI 페스티벌 참가: Xconda 체험 부스",
    text: "참가비 무료, 제작 체험 부스 운영. 5분 체험으로 웹드라마 장면을 만들어 봅니다.",
  };
  const index = buildChatIndex([booth, pause]);
  assert.equal(index.docs[searchChat(index, "무료로 써볼 수 있나요")[0].index].slug, pause.slug);
  // 행사를 물으면 그 행사 공지가 그대로 1등입니다.
  assert.equal(index.docs[searchChat(index, "AI 페스티벌 체험 부스")[0].index].slug, booth.slug);
});

/* ---------------------------------------------------------------------------
 * 스킬 다운로드 링크 (2026-12-05)
 * "다운받게 링크 줘" 에 챗봇이 "문서에 다운로드 링크 URL 이 없다" 고 답하던 문제.
 * 답변 문장에 공식 드라이브 URL 이 **그대로** 실려야 합니다.
 * ------------------------------------------------------------------------- */
test("스킬 다운로드를 묻는 Q&A 답변에는 공식 다운로드 URL 이 그대로 실린다", () => {
  const answer = withSkillDownloadLinks("where-to-get-skills", "허브에서 내려받을 수 있습니다.");
  assert.ok(answer.startsWith("허브에서 내려받을 수 있습니다."), "원문 답변이 사라졌습니다");
  for (const link of [FLEXBOARD_SKILL_DOWNLOAD, XCONDA_PROMPT_GUIDE_DOWNLOAD, SKILL_SET_FOLDER_DOWNLOAD]) {
    assert.ok(answer.includes(link.url), `${link.id} 주소가 답변에 없습니다`);
  }
  // 파일 이름을 함께 적어 두면, 받은 파일이 맞는지 사용자가 바로 대조할 수 있습니다.
  for (const link of [FLEXBOARD_SKILL_DOWNLOAD, XCONDA_PROMPT_GUIDE_DOWNLOAD]) {
    assert.ok(answer.includes(link.file), `${link.id} 파일 이름이 답변에 없습니다`);
  }
  assert.ok(answer.includes(SKILL_DOWNLOAD_GUIDE_URL), "안내 글 주소가 답변에 없습니다");
  assert.match(answer, /zip/, "압축을 풀지 말라는 안내가 없습니다");
});

test("다운로드 안내는 해당 Q&A 문서에만 붙고, 다른 문서의 답변은 바뀌지 않는다", () => {
  assert.equal(withSkillDownloadLinks("credit-packs-and-price", "가격 안내"), "가격 안내");
  assert.equal(withSkillDownloadLinks(undefined, "제목만 있는 글"), "제목만 있는 글");
  assert.equal(hasSkillDownloadLinks("where-to-get-skills"), true);
  assert.equal(hasSkillDownloadLinks("credit-packs-and-price"), false);
});

test("영어 화면에서는 영어 문장으로, 주소는 같은 값으로 안내한다", () => {
  const en = withSkillDownloadLinks("where-to-get-skills", "Download from the hub.", "en");
  assert.match(en, /download links/i);
  assert.ok(en.includes(FLEXBOARD_SKILL_DOWNLOAD.url));
  assert.ok(en.includes(SKILL_SET_FOLDER_DOWNLOAD.url));
});

test("원문에 이미 링크가 있으면 덧붙이지 않는다 — 같은 링크가 두 번 나오지 않게", () => {
  // 2026-12-05: 노션 Q&A 답변에도 같은 링크를 넣었습니다. 그 뒤로는 원문이 그대로 답이 됩니다.
  const fromNotion = `허브에서 내려받으실 수 있습니다.\n- FLEXBOARD 스킬 — ${FLEXBOARD_SKILL_DOWNLOAD.url}`;
  assert.equal(withSkillDownloadLinks("where-to-get-skills", fromNotion), fromNotion);
  assert.equal(hasSkillDownloadUrl(fromNotion), true);
  assert.equal(hasSkillDownloadUrl("허브에서 내려받으실 수 있습니다."), false);
});

test("스냅샷의 실제 답변에는 다운로드 링크가 한 번씩만 실린다", () => {
  const row = snap.rows.find((r) => r.Slug === "where-to-get-skills");
  assert.ok(row, "where-to-get-skills 행이 스냅샷에 없습니다");
  const answer = withSkillDownloadLinks(row.Slug, String(row.Summary ?? ""), "ko");
  for (const link of [FLEXBOARD_SKILL_DOWNLOAD, XCONDA_PROMPT_GUIDE_DOWNLOAD, SKILL_SET_FOLDER_DOWNLOAD]) {
    const count = answer.split(link.url).length - 1;
    assert.equal(count, 1, `${link.id} 주소가 ${count}번 나옵니다 (1번이어야 함)`);
  }
  assert.ok(answer.includes(SKILL_DOWNLOAD_GUIDE_URL));
});

test("unrelated question is not answered confidently", () => {
  const hit = top("오늘 날씨 어때");
  assert.ok(!hit || hit.score < SCORE_GOOD);
});

/* ---------------------------------------------------------------------------
 * EN / JA / ZH 화면 — 챗봇(ChatBot.tsx)처럼 사람이 검수한 번역(content/i18n/*.json)의
 * 제목·답변 + 한국어 원문을 함께 색인했을 때, 그 언어로 물어도 맞는 글을 찾는지 확인합니다.
 * ------------------------------------------------------------------------- */
const PREFIX = { faq: "qna", notice: "notice", guide: "guide" };
const localIndex = (file) => {
  const entries = JSON.parse(readFileSync(new URL(`../content/i18n/${file}.json`, import.meta.url), "utf8")).entries;
  const ldocs = docs.map((d) => {
    const tr = entries[`${PREFIX[d.kind]}/${d.slug}`];
    return tr?.title && tr?.summary
      ? { ...d, title: tr.title, text: `${tr.summary} ${d.title} ${d.text}`, translated: true }
      : { ...d, translated: false };
  });
  return buildChatIndex(ldocs);
};

const LOCALE_CASES = {
  en: [
    ["How much do credit packs cost?", "credit-packs-and-price"],
    ["How do I get a refund?", "how-to-request-refund"],
    ["How do I cancel my subscription?", ["cancel-subscription", "subscription-auto-renewal"]],
    ["Is there a contact email?", "contact-inquiry"],
    ["Can I try it for free?", "welcome-credit-resume"],
    ["Do new accounts get welcome credits?", "welcome-credit-resume"],
    ["Is the Blocking Board beta free?", "blocking-board-beta-free-open"],
    ["What is a credit pack?", "credit-packs-and-price"],
  ],
  ja: [
    ["クレジットパックの価格は?", "credit-packs-and-price"],
    ["無料で試せますか？", "welcome-credit-resume"],
    ["返金を申請したい", "how-to-request-refund"],
  ],
  zh: [
    ["积分包多少钱?", "credit-packs-and-price"],
    ["可以免费试用吗？", "welcome-credit-resume"],
    ["怎么申请退款", "how-to-request-refund"],
  ],
};

for (const [file, cases] of Object.entries(LOCALE_CASES)) {
  const lix = localIndex(file);
  const ldocs = lix.docs;
  test(`${file}: most Q&A have a human translation`, () => {
    assert.ok(ldocs.filter((d) => d.kind === "faq" && d.translated).length > 50);
  });
  for (const [q, want] of cases) {
    const slugs = [want].flat();
    test(`[${file}] "${q}" → ${slugs.join(" | ")}`, () => {
      const [hit] = searchChat(lix, q);
      assert.ok(hit, "no result");
      const got = ldocs[hit.index];
      assert.ok(slugs.includes(got.slug), `got ${got.slug}`);
      assert.ok(hit.score >= SCORE_GOOD, `score ${hit.score.toFixed(1)} below SCORE_GOOD`);
      assert.ok(got.translated, "answer should be the translated text");
    });
  }
  // 한국어로 물어도 같은 글을 찾음 (번역 화면에서 한국어 질문)
  test(`[${file}] Korean question still works`, () => {
    const [hit] = searchChat(lix, "엑스콘다 가격이 얼마예요?");
    assert.equal(ldocs[hit.index].slug, "credit-packs-and-price");
  });
}

// 사이트 빌드가 만드는 챗봇용 가벼운 번역 파일(assets/chat-i18n-<언어>.json)
test("build makes a slim chat translation file (Q&A·notice·guide titles and answers only)", async () => {
  const { chatTranslationsOf } = await import("./build-seo.mjs");
  const dict = JSON.parse(readFileSync(new URL("../content/i18n/en.json", import.meta.url), "utf8"));
  const slim = chatTranslationsOf(dict);
  assert.equal(slim.entries["qna/credit-packs-and-price"].title, dict.entries["qna/credit-packs-and-price"].title);
  assert.ok(!Object.keys(slim.entries).some((k) => k.startsWith("post/")), "blog posts are left out");
  assert.ok(!("blocks" in slim.entries["qna/credit-packs-and-price"]), "article bodies are left out");
  assert.ok(JSON.stringify(slim).length < 80_000, "small enough to fetch on demand");
});

/* ---------------------------------------------------------------------------
 * 국제 사용자 문의처 정리 (src/content/chatContact.js)
 * ------------------------------------------------------------------------- */
test("chatContact: 한국어(ko) 문의처 카드는 한국 고객센터만 보여 주고 미국 법인 연락처는 빼낸다", () => {
  const koContact = snap.rows.find((r) => r.Slug === "contact-inquiry")?.Summary ?? "";
  const out = localizeChatContact(koContact, "ko", "contact-inquiry");

  // 2026-12-01 태윤 확인: 원문 요약에는 미국 법인(Cubeberry Co., Ltd, Delaware)의 전화
  // +1-888-202-1989 와 뉴욕 주소가 함께 들어 있어, "문의처"를 물은 한국 사용자가 미국 계정
  // 연락처를 받았습니다. 한국 시장 카드에서는 그 부분을 걷어냅니다.
  assert.ok(out.includes(SUPPORT_EMAIL_KR), "한국 고객센터 이메일은 유지");
  assert.ok(out.includes(SUPPORT_PHONE_KR), "한국 고객센터 전화는 유지");
  assert.doesNotMatch(out, /\+1-888-202-1989/, "미국 법인 전화는 한국 카드에서 빠져야 합니다");
  assert.doesNotMatch(out, /276 5th Ave/, "뉴욕 주소는 한국 카드에서 빠져야 합니다");

  // 문서에 없던 연락처를 만들어 넣지는 않아야 합니다.
  assert.ok(!out.includes("product@cubeberry.ai"), "한국 카드에 글로벌 이메일을 새로 넣지 않습니다");
});

test("chatContact: EN/JA/ZH 챗봇 답변에는 한국 전화번호(+82-70-8095-2302)와 한국 이메일이 노출되지 않는다", () => {
  for (const [file, target] of [["en", "en"], ["ja", "ja"], ["zh", "zh-CN"]]) {
    const entries = JSON.parse(readFileSync(new URL(`../content/i18n/${file}.json`, import.meta.url), "utf8")).entries;
    for (const [key, entry] of Object.entries(entries)) {
      if (!/^(qna|notice|guide)\//.test(key)) continue;
      const slug = key.split("/")[1];
      const out = localizeChatContact(entry.summary ?? "", target, slug);
      assert.equal(hasKoreanSupportContact(out), false, `[${file}] ${key} still has Korean support contact: ${out}`);
    }
    const contactOut = localizeChatContact(entries["qna/contact-inquiry"].summary, target, "contact-inquiry");
    assert.ok(contactOut.includes(SUPPORT_EMAIL_GLOBAL), `[${file}] contact-inquiry missing ${SUPPORT_EMAIL_GLOBAL}`);
    assert.ok(contactOut.includes("info@cubeberry.ai"), `[${file}] contact-inquiry missing US billing email`);
    const refundOut = localizeChatContact(entries["qna/how-to-request-refund"].summary, target, "how-to-request-refund");
    assert.ok(refundOut.includes(SUPPORT_EMAIL_GLOBAL), `[${file}] refund answer missing ${SUPPORT_EMAIL_GLOBAL}`);
  }
  // 미번역 한국어 원문이 국제 화면에 폴백될 때도 한국 전화번호·이메일을 치환합니다.
  for (const d of docs) {
    const out = localizeChatContact(d.text, "en", d.slug);
    assert.equal(hasKoreanSupportContact(out), false, `KO fallback leaked Korean contact for ${d.slug}`);
  }
});

/* ---------------------------------------------------------------------------
 * 이미지 생성부터 시작하는 챗봇 단계별 초보자 가이드 (src/content/beginnerGuide.js)
 * ------------------------------------------------------------------------- */
test("beginnerGuide: 4개 언어 모두 이미지 생성(1단계)부터 5단계까지 유효한 툴·가이드·UTM 링크를 갖는다", () => {
  const toolsSrc = readFileSync(new URL("../src/content/tools.ts", import.meta.url), "utf8");
  const validTools = new Set([...toolsSrc.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]));

  for (const [target, dir] of [["ko", "ko"], ["en", "en"], ["ja", "ja"], ["zh-CN", "zh"]]) {
    const guide = getBeginnerGuide(target);
    assert.equal(guide.steps.length, BEGINNER_STEP_COUNT);
    assert.equal(guide.steps[0].id, "image-create");
    assert.equal(guide.steps[0].toolSlug, "image");

    for (const [idx, step] of guide.steps.entries()) {
      assert.equal(step.number, idx + 1);
      assert.ok(step.actions.length >= 3, `${target} step ${step.number} should have 3 concrete actions`);
      if (step.toolSlug) assert.ok(validTools.has(step.toolSlug), `unknown toolSlug ${step.toolSlug}`);
      if (step.secondaryToolSlug) assert.ok(validTools.has(step.secondaryToolSlug), `unknown toolSlug ${step.secondaryToolSlug}`);
      for (const docSlug of [step.guideDocSlug, step.secondaryGuideDocSlug].filter(Boolean)) {
        const htmlUrl = new URL(`../assets/guides/current/${dir}/${docSlug}.html`, import.meta.url);
        assert.ok(existsSync(htmlUrl), `missing guide doc ${dir}/${docSlug}.html`);
      }
      const utmCheck = checkLink(wwwUrl(step.studioPath, "bottom"));
      assert.deepEqual(utmCheck.errors, [], `${target} step ${step.number} invalid UTM: ${utmCheck.errors.join(", ")}`);
    }

    if (target !== "ko") {
      const serialized = JSON.stringify(guide);
      assert.equal(hasKoreanSupportContact(serialized), false, `${target} beginner guide leaked Korean contact`);
      assert.ok(serialized.includes(SUPPORT_EMAIL_GLOBAL), `${target} beginner guide should mention ${SUPPORT_EMAIL_GLOBAL}`);
    }
  }
});

test("beginnerGuide: 4개 언어 초보자 질문은 단계별 가이드를 열고, 기존 Q&A 질문은 가로채지 않는다", () => {
  const expectedMatches = [
    ["초보자 가이드", 0],
    ["처음인데 어떻게 시작해요?", 0],
    ["이미지 생성부터 시작하고 싶어요", 0],
    ["초보자 가이드 3단계", 2],
    ["beginner guide", 0],
    ["How do I get started?", 0],
    ["Where should I start?", 0],
    ["beginner guide step 4", 3],
    ["初心者ガイド", 0],
    ["どこから始めればいいですか？", 0],
    ["新手指南", 0],
    ["新手指南 第2步", 1],
  ];
  for (const [q, stepIndex] of expectedMatches) {
    const m = matchBeginnerGuideIntent(q);
    assert.deepEqual(m, { matched: true, stepIndex }, `expected beginner match for "${q}"`);
  }

  for (const [q] of CASES) {
    assert.equal(matchBeginnerGuideIntent(q).matched, false, `must not hijack KO Q&A: "${q}"`);
  }
  for (const cases of Object.values(LOCALE_CASES)) {
    for (const [q] of cases) {
      assert.equal(matchBeginnerGuideIntent(q).matched, false, `must not hijack locale Q&A: "${q}"`);
    }
  }
  assert.equal(matchBeginnerGuideIntent("오늘 날씨 어때").matched, false);
});

test("v1.0 제작 장면·정책 질문(KO/EN)이 공식 가이드와 최신 공지를 상위로 찾는다 (QA 03·05)", () => {
  // KO 제작·정책 질문
  const koSceneHits = searchChat(ix, "15초 대화 장면을 만들려면 어떤 도구부터 써야 하나요?").slice(0, 5).map((h) => ix.docs[h.index].slug);
  assert.ok(koSceneHits.some((s) => s.includes("blocking-board")), `Blocking Board 누락: ${koSceneHits}`);
  assert.ok(koSceneHits.some((s) => s.includes("flexboard")), `FlexBoard 누락: ${koSceneHits}`);
  assert.equal(top("한 장의 사진으로 같은 공간의 여러 앵글을 만들고 싶어요.").slug, "what-is-turn");
  assert.match(top("배우 위치와 카메라 이동을 영상 생성 전에 잡을 수 있나요?").slug, /blocking/);
  assert.equal(top("오늘 가입하면 500크레딧 주나요?").slug, "welcome-credit-resume");

  // EN 제작·정책 질문
  const enEntries = JSON.parse(readFileSync(new URL("../content/i18n/en.json", import.meta.url), "utf8")).entries;
  const PREFIX = { faq: "qna", notice: "notice", guide: "guide" };
  const ixEn = buildChatIndex(
    docs.map((d) => {
      const tr = enEntries[`${PREFIX[d.kind]}/${d.slug}`];
      return tr?.title && tr?.summary ? { ...d, title: tr.title, text: `${tr.summary} ${d.title} ${d.text}` } : d;
    }),
  );
  const topEn = (q) => ixEn.docs[searchChat(ixEn, q)[0].index].slug;
  assert.equal(topEn("How can I create several angles of the same space from one photo?"), "what-is-turn");
  assert.match(topEn("Can I plan actor positions and camera movement before generating video?"), /blocking/);
  assert.equal(topEn("Where can I check pricing and credits?"), "credit-packs-and-price");
  assert.equal(topEn("If I sign up today, do I get 500 credits?"), "welcome-credit-resume");
});

test("parseChatDeepLink: 바로 체험 링크(?ai=1·?ask=·#ai)를 안전하게 해석한다 (QA 01)", () => {
  assert.deepEqual(parseChatDeepLink("", ""), { open: false, prefill: "" });
  assert.deepEqual(parseChatDeepLink("?ai=1", ""), { open: true, prefill: "" });
  assert.deepEqual(parseChatDeepLink("?ai=open&q=15%EC%B4%88%20%EB%8C%80%ED%99%94", ""), { open: true, prefill: "15초 대화" });
  assert.deepEqual(parseChatDeepLink("?ask=Which%20tool%3F", ""), { open: true, prefill: "Which tool?" });
  assert.deepEqual(parseChatDeepLink("", "#ai"), { open: true, prefill: "" });
  assert.deepEqual(parseChatDeepLink("?foo=bar", "#notices"), { open: false, prefill: "" });
});

test("chatAnalytics: 열기·첫 질문(세션당 1회)·공식 가이드 클릭을 기록하되 질문·답변 원문은 포함하지 않는다 (QA 10)", () => {
  const pushed = [];
  const gtags = [];
  const fakeWin = {
    dataLayer: pushed,
    gtag: (cmd, name, params) => gtags.push({ cmd, name, params }),
  };
  const analytics = createChatAnalytics(fakeWin);
  analytics.trackOpen({ entryPoint: "hero_button", lang: "ko" });
  const q1 = analytics.trackFirstQuestion({ inputSource: "example_chip", lang: "ko" });
  const q2 = analytics.trackFirstQuestion({ inputSource: "typed", lang: "ko" });
  const s1 = analytics.trackSourceClick({ sourceKind: "tool", sourceSlug: "flexboard", sourceLang: "ko", lang: "ko" });
  const s2 = analytics.trackSourceClick({ sourceKind: "notice", sourceSlug: "welcome-credit-pause", sourceLang: "ko", lang: "en" });

  assert.ok(q1, "첫 질문 이벤트는 기록되어야 합니다");
  assert.equal(q2, null, "같은 세션의 두 번째 질문은 중복 기록하지 않습니다");
  assert.equal(s1.params.first_in_session, true);
  assert.equal(s2.params.first_in_session, false);
  assert.equal(analytics.events.length, 4);
  assert.equal(gtags.length, 4);
  assert.equal(pushed.length, 4);

  const allParams = analytics.events.map((e) => e.params);
  for (const params of allParams) {
    assert.equal("question" in params, false, "질문 원문 키가 포함되면 안 됩니다");
    assert.equal("answer" in params, false, "답변 원문 키가 포함되면 안 됩니다");
    assert.equal("text" in params, false, "자유 텍스트 키가 포함되면 안 됩니다");
  }
});


/* ------------- 위젯 ↔ 워커 시간 예산 (2026-11-30 태윤 님 실측 반영) ------------- */

test("챗봇 클라이언트 제한 시간은 워커의 Claude 대기(12초) + 백업 대기(20초)를 덮는다", async () => {
  const { QNA_AI_TIMEOUT_MS, QNA_AI_ENDPOINT, askQnaAiDetailed } = await import("../src/content/qnaAi.ts");

  // 2026-12-01: 워커는 Claude 12초 대기 후 백업을 부르고, 백업 자체에는 시간 제한이 없습니다.
  // 26초(12+14 실측)는 여유가 없어 백업 정상 답변도 버려졌으므로 32초로 맞췄습니다.
  const workerProviderTimeoutMs = 12_000;
  const workerBackupTimeoutMs = 20_000;
  assert.ok(
    QNA_AI_TIMEOUT_MS >= workerProviderTimeoutMs + workerBackupTimeoutMs,
    `클라이언트 제한(${QNA_AI_TIMEOUT_MS}ms)이 너무 짧습니다 — 백업 답변이 잘립니다`,
  );

  // 실제로 그 시간까지 기다리는지: 응답을 8초 뒤에 주는 서버를 흉내 내도 성공해야 한다.
  const original = globalThis.fetch;
  const started = Date.now();
  try {
    globalThis.fetch = async () =>
      await new Promise((resolve) =>
        setTimeout(() => resolve(Response.json({ answer: "백업 답변" })), 120),
      );
    const res = await askQnaAiDetailed("환불은?", [
      { title: "환불", answer: "7일", url: "https://hub.xconda.ai/qna/refund/", kind: "qna" },
    ], "ko", { endpoint: QNA_AI_ENDPOINT });
    assert.deepEqual(res, { ok: true, answer: "백업 답변" });
    assert.ok(Date.now() - started >= 100);
  } finally {
    globalThis.fetch = original;
  }
});

test("위젯은 백업 답변이 늦어도 오류로 바꾸지 않고, 끝내 실패하면 재시도 가능한 상태를 돌려준다", async () => {
  const { askQnaAiDetailed, QNA_AI_ENDPOINT } = await import("../src/content/qnaAi.ts");
  const original = globalThis.fetch;

  try {
    // 429 → rate_limited (화면은 재시도 버튼을 띄운다)
    globalThis.fetch = async () => new Response("quota", { status: 429 });
    assert.deepEqual(
      await askQnaAiDetailed("환불은?", [{ title: "t", answer: "a", url: "https://hub.xconda.ai/x/", kind: "qna" }], "ko", { endpoint: QNA_AI_ENDPOINT }),
      { ok: false, reason: "rate_limited" },
    );

    // 503 → http_error
    globalThis.fetch = async () => new Response("down", { status: 503 });
    assert.deepEqual(
      await askQnaAiDetailed("환불은?", [{ title: "t", answer: "a", url: "https://hub.xconda.ai/x/", kind: "qna" }], "ko", { endpoint: QNA_AI_ENDPOINT }),
      { ok: false, reason: "http_error" },
    );

    // 네트워크 단절 → network
    globalThis.fetch = async () => { throw new TypeError("offline"); };
    assert.deepEqual(
      await askQnaAiDetailed("환불은?", [{ title: "t", answer: "a", url: "https://hub.xconda.ai/x/", kind: "qna" }], "ko", { endpoint: QNA_AI_ENDPOINT }),
      { ok: false, reason: "network" },
    );
  } finally {
    globalThis.fetch = original;
  }
});

// 2026-12-12 라이브 검수 P-01·P-02·P-07·R-02: 제작 상담 질문이 초보자 가이드
// 카드로 빠지지 않고 단가표 근거를 잡아야 하며, 한국어 답변 문의처는 한국
// 고객센터로 통일돼야 합니다.
test("제작 상담 질문은 가이드 카드가 아니라 상담 근거(단가표)를 찾는다", () => {
  for (const q of [
    "2분짜리 드라마 예고편을 만들고 싶은데 어떻게 시작하면 좋을까요?",
    "예산이 절반이면 어떻게 줄여요?",
    "I want to make a 2-minute drama trailer. Which model and how many shots do you recommend, and what would it cost?",
  ]) {
    assert.equal(matchBeginnerGuideIntent(q).matched, false, q);
    const slugs = searchChat(ix, q).slice(0, 5).map((h) => ix.docs[h.index].slug);
    assert.ok(slugs.includes("video-model-credit-pricing"), `${q} → ${slugs}`);
  }
  // 명시적 초보자 가이드 요청은 그대로 가이드로 갑니다.
  assert.equal(matchBeginnerGuideIntent("초보자 가이드 보여주세요").matched, true);
});

test("한국어 답변의 글로벌 문의 메일은 한국 고객센터로 바뀐다", () => {
  const out = localizeChatContact("고객센터(product@cubeberry.ai)로 보내주세요.", "ko");
  assert.ok(out.includes(SUPPORT_EMAIL_KR), out);
  assert.ok(!out.includes(SUPPORT_EMAIL_GLOBAL), out);
});

test("build makes card titles for the English home (blog posts included, no bodies)", async () => {
  const { cardTranslationsOf } = await import("./build-seo.mjs");
  const dict = JSON.parse(readFileSync(new URL("../content/i18n/en.json", import.meta.url), "utf8"));
  const cards = cardTranslationsOf(dict);
  assert.ok(Object.keys(cards.entries).some((k) => k.startsWith("post/")), "blog and news are included");
  assert.ok(Object.values(cards.entries).every((e) => Object.keys(e).join() === "title,summary"), "titles and summaries only");
  assert.ok(!/\bXCONDA\b(?! 허브)/.test(Object.values(cards.entries).map((e) => e.title).join("\n")), "brand spelling is normalized");
  assert.ok(JSON.stringify(cards).length < 120_000, "small enough to fetch on the home page");
});
