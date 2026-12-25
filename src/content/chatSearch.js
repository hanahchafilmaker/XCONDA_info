/* =============================================================================
 * 허브 Q&A 챗봇 검색 규칙 — 사이트(src/components/ChatBot.tsx)와 테스트가 함께 씁니다.
 * -----------------------------------------------------------------------------
 * AI·API 키 없이 브라우저 안에서만 동작합니다. 질문과 각 글을 "두 글자씩 자른 조각"
 * (바이그램)으로 바꾼 뒤, 겹치는 조각이 많고 드문 조각일수록 점수를 높게 주는
 * BM25 방식으로 가장 맞는 글을 고릅니다. 답변은 글의 요약(Q&A 는 답변 본문)을
 * 그대로 보여 주므로, 허브에 없는 내용을 지어내지 않습니다.
 *
 * 검색이 엉뚱한 글을 고르면:
 *   ① 같은 뜻 다른 표기 → SAME_WORDS
 *   ② 질문에 이 말이 있으면 덧붙일 단어 → EXPAND
 *   ③ 특정 글에 손님이 쓸 법한 말 → HINTS (Slug 기준)
 * 를 고치고 `npm run test:unit` 의 scripts/chatSearch.test.mjs 에 질문 예시를 추가하세요.
 * ============================================================================= */

/** 같은 뜻 다른 표기를 하나로 맞춤 (글과 질문 양쪽에 적용) */
const SAME_WORDS = [
  [/시댄스|씨댄스|seedance/g, " seedance "],
  [/플렉스\s*보드|flex\s*board|flexboard/g, " flexboard "],
  [/블로킹\s*보드|blocking\s*board/g, " 블로킹보드 "],
  [/시드림|seedream/g, " seedream "],
  [/드래프트|초안|draft/g, " draft "],
  [/클링|kling/g, " kling "],
  [/미니맥스|minimax/g, " minimax "],
  [/베리\s*1\.0|berry/g, " berry "],
  [/비두|vidu/g, " vidu "],
  [/그록|grok/g, " grok "],
  [/(?<![가-힣])턴|turn/g, " turn "],
  [/워크\s*스페이스|workspace/g, " 워크스페이스 "],
  [/엑스콘다|xconda/g, " "],
];

/** 질문에 이런 말이 있으면 관련 단어를 덧붙여 검색 (질문에만 적용) */
const EXPAND = [
  [/^\s*(엑스콘다|xconda)\s*(가|는|이|란|이란)?\s*(뭐|무엇|어떤|뭔)/i, " 서비스 소개 플랫폼 "],
  [/가격|요금|비용|얼마(?!나)|가격표|price|pricing|cost|how\s*much|결제\s*금액|価格|料金|値段|いくら|价格|價格|多少钱|费用/i, " 크레딧 팩 가격 credit pack price "],
  [/무료|공짜|체험|\bfree\b|無料|免费/i, " 무료 체험 "],
  [/웰컴|가입.{0,16}크레딧|500\s*(?:크레딧|credits?)|sign\s*up.{0,24}(?:500|credits?)|welcome\s+credits?|ウェルカム|欢迎点数/i, " 웰컴 크레딧 신규 지급 일시 중단 welcome credit pause "],
  [/연락|전화|이메일|메일|고객\s*센터|상담|문의|contact|email|問い合わせ|联系|客服/i, " 문의 고객센터 contact "],
  [/해지|구독\s*취소|그만|cancel|unsubscribe|解約|退订|取消订阅/i, " 구독 해지 cancel subscription "],
  [/환불|refund|返金|退款/i, " 환불 refund "],
  [/할인|프로모션|이벤트|세일|discount|promo/i, " 할인 행사 "],
  [/저작권|상업|copyright|commercial/i, " 저작권 상업적 "],
  [/회사|운영|만든/, " 회사 큐브베리 "],
  [/팀|동료|멤버|여럿이|같이\s*쓰|함께\s*쓰|team/i, " 워크스페이스 구성원 조직 "],
  [/가입|계정\s*만들|sign\s*up/i, " 회원가입 "],
  [/뭐야|뭐예요|뭐에요|무엇|뭔가요|뭔데|소개/, " 어떤 도구 "],
  // 제작 장면·도구 선택 질문 — 관련 공식 도구 가이드를 정확히 끌어옵니다.
  [/대화\s*장면|실내\s*대화|dialogue\s+scene|15초|15[\s-]*second|어떤\s*도구부터|which\s+tool\s+should\s+i\s+start/i, " flexboard 블로킹보드 스토리보드 컷 동선 카메라 "],
  [/한\s*장의?\s*사진|사진\s*(?:한|1)\s*장|같은\s*공간|여러\s*앵글|one\s+photo|single\s+photo|several\s+angles|same\s+space|360/i, " turn 360 가상 공간 앵글 cube map "],
  [/배우\s*(?:위치|동선|앉아)|카메라\s*(?:이동|무브|동선|만\s*움직)|actor\s+positions?|actors?\s+(?:are\s+)?seated|camera\s+movement|only\s+the\s+camera\s+moves|top\s*view/i, " 블로킹보드 flexboard 카메라 동선 위치 "],
  // 제작 상담(예고편·컷 분할·예산) — 단가표와 도구 가이드가 함께 근거로 잡혀야
  // 컷 분할안·모델 선택·예상 비용을 상담형으로 답할 수 있습니다 (2026-12-12 검수 P-01·P-02·P-07).
  [/예고편|드라마|분짜리|컷\s*(?:으로|을|수|나눠)|몇\s*컷|예산|캐릭터\s*일관성|얼굴\s*(?:이|을)?\s*(?:바뀌|유지)|trailer|how\s+many\s+shots|character\s+consistency|budget/i,
    " 영상 모델별 크레딧 단가 초당 해상도 flexboard 블로킹보드 turn 캐릭터 일관성 참조 스토리보드 "],
  // 환불 시행일 — 부분환불 선시행(2026-12-02)·약관 개정(2027-01-01) 근거 문서를 끌어옵니다 (검수 R-07).
  [/시행|언제부터\s*적용|부분\s*환불|effective|when\s+does.*(?:apply|start)/i, " 환불 규정 시행일 부분환불 유효기간 "],
];

/**
 * 무료 체험을 묻는 말 — "무료로 써볼 수 있나요?"처럼 제품을 써 보는 일을 묻는 질문입니다.
 * 지금 이 질문의 답이 되는 글(웰컴 크레딧 지급 일시 중단)의 낱말을 함께 더해, 정책 공지를
 * 1등으로 잡습니다. 답변에는 그 공지가 그대로 나가므로, 없는 쳐사를 만들지 않습니다.
 *
 * 2026-12-08: DDP AI 페스티벌 부스 공지(요약: "참가비 무료, 현장 가입 시 웰컴 크레딧 500")가
 * 들어온 뒤로 부스의 **현장 체험**(행사에서 해 보는 일)과 **무료 체험**(제품을 써 보는 일)이
 * 같은 낱말로 겹쳐, 행사 공지가 이 질문의 1등이 되었습니다 — Notion 동기화·영어 승인
 * 워크플로가 scripts/chatSearch.test.mjs 이 테스트에서 계속 실패한 원인입니다.
 * “무료 베타”(블로킹 보드)처럼 체험을 묻는 말이 아닌 질문은 건드리지 않습니다.
 */
const TRIAL_ASK = /무료로?\s*(?:써|쓰|쓸|사용|이용|해)|무료\s*체험|무료\s*플랜|체험\s*판|공짜로|無料で試|免费试用|free\s*trial|for\s*free/i;
const TRIAL_ANCHOR = " 웰컴 크레딧 신규 지급 일시 중단 welcome credit pause ";

/** 영어 질문에서 뜻이 없는 낱말 (검색에서 뺌) */
const EN_STOP = new Set("a an the is are was were be do does did can could i you we my your it its to of in on for and or how what when where why which who with me please tell about there this that".split(" "));

/** 질문 끝말처럼 어디에나 나오는 말은 빼고 검색 */
const STOP = /(오늘|어때|싶어요|싶은데|싶으면|싶다|뭐야|인가요|있나요|하나요|되나요|어떻게|무엇|뭔가요|뭐예요|뭐에요|이에요|예요|에요|해요|나요|까요|궁금|알려\s*주세요|알려줘|주세요)/g;

/** 검색이 잘 되도록 글(Slug)마다 손님이 쓸 법한 말을 덧붙임. 화면에 보이는 답변은 바뀌지 않습니다. */
export const HINTS = {
  "credit-packs-and-price": "가격 요금 비용 얼마 요금제 가격표 플랜 상품 구매 원 달러 pricing credits price check where",
  "how-to-request-refund": "환불 신청 요청 돌려받기 환불 받고 받기 방법 refund refund request get money back",
  "non-refundable-cases": "환불 불가 안되는",
  "credit-expiry-and-refund-policy": "환불 규정 유효기간 만료",
  "cancel-subscription": "구독 해지 취소 그만 방법",
  "who-made-xconda": "회사 이름 운영사 만든 곳 큐브베리",
  "company-business-info": "회사 이름 사업자 등록번호 주소 대표",
  "contact-inquiry": "연락처 전화번호 이메일 고객센터 상담",
  // 스킬 파일을 "어디서 받는지" 묻는 질문 — 답변에 공식 드라이브 링크가 붙습니다
  // (src/content/skillDownloads.js). 링크를 달라는 말투를 넓게 받아 둡니다.
  "where-to-get-skills":
    "다운로드 링크 다운받기 다운 받기 내려받기 zip 파일 드라이브 skill download link drive file 받는 곳 어디",
  "how-to-install-skills": "스킬 설치 업로드 upload skill customize skills 코드 실행",
  "what-is-xconda": "엑스콘다 엑스콘다 엑스콘다란 무엇인가요 뭐예요 엑스콘다가 서비스 소개 플랫폼 xconda what is",
  "how-to-sign-up": "가입 계정 만들기 로그인",
  "welcome-credit-pause": "무료 공짜 체험 신규 가입 혜택 500 크레딧 500 credits welcome credits sign up today free trial 無料で試す 免费试用",
  "seedance-credit-pricing": "시댄스 가격 크레딧 단가 초당 해상도 몇 크레딧",
  // 모델별 단가 Q&A — 모델 이름+가격 질문은 크레딧 팩 가격이 아니라 이 글이 답입니다.
  "video-model-credit-pricing":
    "모델별 단가 가격 크레딧 초당 해상도 몇 크레딧 minimax 미니맥스 seedance 시댄스 berry 베리 veo 베오 kling 클링 vidu 비두 grok 그록 gemini 제미나이 480p 720p 768p 1080p",
  "what-is-turn": "턴 뜻 정의 turn 한 장의 사진 같은 공간 여러 앵글 360 one photo several angles same space",
  "photo-to-360-virtual-set-ai": "한 장의 사진 같은 공간 여러 앵글 360 가상 세트 one photo several angles same space turn",
  "flexboard-storyboard-guide": "대화 장면 실내 대화 컷 순서 9컷 스토리보드 flexboard dialogue scene storyboard",
  "what-is-flexboard": "대화 장면 실내 대화 컷 순서 9컷 스토리보드 flexboard dialogue scene storyboard cut order",
  "what-is-blocking-board": "배우 위치 카메라 이동 동선 top view 블로킹보드 actor positions camera movement",
  "blocking-board-getting-started": "배우 위치 카메라 이동 동선 top view 시작 블로킹보드 actor positions camera movement",
  // 영·일·중 제목에서 "무료 베타" 문구를 뺐어도(MHW 2026-12-24) 그렇게 묻는 질문은 이 글로 이어 줍니다.
  "blocking-board-beta-free-open": "블로킹보드 무료 베타 blocking board beta free",
  "commercial-use": "유튜브 광고 판매 수익 상업 사용",
  // 공식 스튜디오 툴 가이드 (tool:<slug>) 검색 힌트
  "tool:flexboard": "flexboard 플렉스보드 9컷 스토리보드 대화 장면 컷 순서 카메라 지시 dialogue scene storyboard cut order",
  "tool:blocking-board": "블로킹보드 blocking board top view 배우 위치 카메라 이동 동선 시선 actor positions camera movement",
  "tool:turn": "turn 턴 사진 한 장 1장 4장 360 가상 공간 여러 앵글 큐브맵 one photo several angles same space",
  "tool:image": "image generator 이미지 생성 첫 이미지 nano banana seedream 프롬프트",
  "tool:video": "video generator 영상 생성 seedance kling veo i2v t2v draft",
  "tool:upscale": "upscale upscaler 업스케일 2x 4x 해상도 선명도 topaz",
};

/** 이 점수 이상이면 "찾았다", MAYBE 이상이면 "혹시 이 질문인가요?" 후보로만 보여 줍니다. */
export const SCORE_GOOD = 6;
export const SCORE_MAYBE = 4;

function norm(s) {
  let out = String(s || "").normalize("NFKC").toLowerCase();
  for (const [re, to] of SAME_WORDS) out = out.replace(re, to);
  // 한국어뿐 아니라 영어·일본어·중국어 글자도 남깁니다 (문장부호만 지움).
  return out.replace(/[^\p{L}\p{N}\s]/gu, " ");
}

/** 영어 낱말 끝을 간단히 맞춤: packs→pack, credits→credit (단 -ss 는 그대로) */
const stem = (w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

function grams(s) {
  const out = [];
  for (const w of s.split(/\s+/)) {
    if (!w) continue;
    if (/^[a-z0-9]+$/.test(w)) {
      if (w.length > 1 && !EN_STOP.has(w)) out.push(stem(w));
      continue;
    }
    if (/^[\p{Script=Latin}0-9]+$/u.test(w)) {
      out.push(w); // é 같은 다른 라틴 글자가 섞인 낱말은 통째로
      continue;
    }
    if (w.length === 1) {
      out.push(w);
      continue;
    }
    for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
  }
  return out;
}

/**
 * @param {{ title: string, text: string, slug?: string, kind: string }[]} docs
 */
export function buildChatIndex(docs) {
  // 동기화 중 두 공지가 함께 보이더라도 지난 지급 공지를 답변·AI 참고 문서에 섞지 않습니다.
  if (docs.some((d) => d.slug === "welcome-credit-pause")) {
    docs = docs.filter((d) => d.slug !== "welcome-credits-500");
  }
  const df = {};
  const items = docs.map((d) => {
    const hint = (d.slug && HINTS[d.slug]) || "";
    // 제목은 세 번, 검색 힌트는 두 번 넣어 비중을 높입니다.
    const g = grams(norm(`${d.title} ${d.title} ${d.title} ${hint} ${hint} ${d.text}`));
    const tf = {};
    for (const x of g) tf[x] = (tf[x] || 0) + 1;
    for (const x of Object.keys(tf)) df[x] = (df[x] || 0) + 1;
    return { tf, len: g.length };
  });
  const avg = items.reduce((a, d) => a + d.len, 0) / Math.max(1, items.length);
  return { docs, items, df, avg, N: items.length };
}

/** 점수 높은 순으로 [{ index, score }] 를 돌려줍니다. */
/** 영상 모델 이름을 대고 가격을 묻는 질문 — 크레딧 팩 가격 확장을 끄고 모델 단가로 이끕니다. */
const MODEL_PRICE_ASK =
  /(미니맥스|minimax|시댄스|씨댄스|seedance|베리|berry|베오|veo|클링|kling|비두|vidu|그록|grok|제미나이|gemini)/i;
const PRICE_ASK = /가격|요금|비용|얼마|단가|몇\s*크레딧|price|pricing|cost|how\s*much/i;

export function searchChat(ix, question) {
  let q = String(question || "");
  const modelPriceAsk = MODEL_PRICE_ASK.test(q) && PRICE_ASK.test(q);
  if (modelPriceAsk) q += " 영상 모델별 크레딧 단가 초당 해상도 ";
  // 원화로 묻는 질문은 크레딧 팩 가격(환산 근거)이 함께 잡혀야 답할 수 있습니다.
  const krwAsk = /한화|원화|몇\s*원|원\s*(?:이야|인가요|예요|이에요)/.test(q);
  if (krwAsk) q += " 크레딧 팩 가격 원화 부가세 포함 ";
  // 다른 확장이 붙기 전의 질문만 보고 판단합니다("무료" → "무료 체험" 이 스스로를 다시 잡지 않게).
  if (TRIAL_ASK.test(q)) q += TRIAL_ANCHOR;
  for (const [re, add] of EXPAND) {
    if (modelPriceAsk && !krwAsk && add.includes("크레딧 팩")) continue;
    if (re.test(q)) q += add;
  }
  const qg = [...new Set(grams(norm(q).replace(STOP, " ")))];
  const k1 = 1.2;
  const b = 0.75;
  const res = [];
  ix.items.forEach((d, i) => {
    let s = 0;
    for (const x of qg) {
      const f = d.tf[x];
      if (!f) continue;
      const n = ix.df[x];
      const idf = Math.log(1 + (ix.N - n + 0.5) / (n + 0.5));
      s += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / ix.avg));
    }
    if (ix.docs[i].kind === "faq") s *= 1.15; // 짧고 정확한 Q&A 를 조금 우대
    if (s > 0) res.push({ index: i, score: s });
  });
  res.sort((a, b2) => b2.score - a.score);
  return res;
}
