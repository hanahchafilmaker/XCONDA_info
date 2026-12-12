/**
 * 허브 챗봇 본문 인용 테스트 — 네트워크 없이 실행됩니다.
 *
 *   npm run test:unit        (node --test)
 *
 * 본문 블록 → 청크 변환, 질문 관련 청크 선택, 그리고 "본문 표에만 있는 숫자"가
 * 검색과 AI 근거 텍스트에 실제로 들어가는지 확인합니다.
 * (2026-12-12: "미니맥스 10초 480 가격"에 챗봇이 답하지 못한 문제의 회귀 방지)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { blocksToChatChunks, pickRelevantChunks, buildAiAnswerText, stripMasterPackMentions } from "../src/content/chatBody.js";
import { buildChatIndex, searchChat } from "../src/content/chatSearch.js";

const PRICING_BLOCKS = [
  { type: "h2", text: "영상 모델 단가" },
  { type: "p", text: "아래는 1초당 크레딧 기준입니다." },
  {
    type: "table",
    rows: [
      { cells: ["모델", "해상도", "단가"] },
      { cells: ["MiniMax-H3", "768p", "31cr/초"] },
      { cells: ["MiniMax-H3", "2K", "51cr/초"] },
      { cells: ["Seedance 2.5", "480p", "41cr/초"] },
    ],
  },
  {
    type: "ul",
    items: ["MiniMax-H3는 480p 옵션이 없습니다.", "참조 영상 길이는 출력 길이와 합산됩니다."],
  },
];

test("표 행은 머리행 맥락과 함께 청크가 됩니다", () => {
  const chunks = blocksToChatChunks(PRICING_BLOCKS);
  const row = chunks.find((c) => c.includes("31cr/초"));
  assert.ok(row, chunks.join("\n"));
  assert.match(row, /모델 \| 해상도 \| 단가/);
  assert.match(row, /MiniMax-H3 \| 768p/);
  assert.match(row, /영상 모델 단가/);
});

test("질문 관련 청크를 숫자 가중치로 고릅니다", () => {
  const chunks = blocksToChatChunks(PRICING_BLOCKS);
  const picked = pickRelevantChunks("미니맥스 10초 480 가격 얼마야?", chunks);
  assert.ok(picked.some((c) => c.includes("480p 옵션이 없습니다")), picked.join("\n"));
});

test("AI 근거 텍스트에 요약 + 본문 발췌가 함께 들어갑니다", () => {
  const chunks = blocksToChatChunks(PRICING_BLOCKS);
  const text = buildAiAnswerText("모델별 단가 안내입니다.", "MiniMax-H3 768p 단가?", chunks);
  assert.match(text, /모델별 단가 안내/);
  assert.match(text, /\[본문 발췌\]/);
  assert.match(text, /31cr\/초/);
  assert.ok(text.length <= 2200);
});

test("본문에만 있는 모델 가격 질문이 단가 글을 1등으로 찾습니다", () => {
  const chunks = blocksToChatChunks(PRICING_BLOCKS);
  const docs = [
    {
      kind: "faq",
      slug: "credit-packs-and-price",
      title: "크레딧 팩은 무엇이고 얼마인가요?",
      text: "크레딧 팩 가격 구매 결제 원 달러",
    },
    {
      kind: "faq",
      slug: "video-model-credit-pricing",
      title: "영상 모델별 크레딧 단가는 얼마인가요?",
      text: `영상 생성 크레딧은 모델·해상도·길이에 따라 차감됩니다. ${chunks.join(" ")}`,
    },
    {
      kind: "blog",
      slug: "some-blog",
      title: "AI 영상 모델 순위",
      text: "MiniMax-H3가 순위에 올랐습니다.",
    },
  ];
  const ix = buildChatIndex(docs);
  for (const q of ["미니맥스 10초 480 가격 얼마야?", "MiniMax-H3 768p 몇 크레딧이야?"]) {
    const [hit] = searchChat(ix, q);
    assert.equal(ix.docs[hit.index].slug, "video-model-credit-pricing", q);
  }
});

// 2026-12-12 라이브 검수: Master 팩(B2B 전용)이 일반 고객 근거에 섞여
// 원화 환산 하한이 Master 기준(약 1,350원)으로 계산됐습니다.
test("Master 팩은 일반 질문 근거에서 빠지고, B2B 질문에서는 남습니다", () => {
  const packText =
    "Starter V1 ₩10,450(2,020cr), Pro V2 ₩99,000(21,500cr), Master Pack ₩495,000(114,000cr)입니다.";
  const general = stripMasterPackMentions(packText, "미니맥스 768p 10초 한화로 얼마예요?");
  assert.ok(!general.includes("Master"), general);
  assert.ok(!general.includes("495,000"), general);
  assert.ok(general.includes("Starter V1"), general);
  assert.ok(general.includes("Pro V2"), general);

  const b2b = stripMasterPackMentions(packText, "Master 팩 B2B 가격은 얼마예요?");
  assert.ok(b2b.includes("Master Pack"), b2b);

  const aiText = buildAiAnswerText(packText, "크레딧 팩 가격 알려주세요", []);
  assert.ok(!aiText.includes("114,000"), aiText);
});
