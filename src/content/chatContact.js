/**
 * 허브 Q&A 챗봇의 언어(시장)별 문의처 정리.
 *
 * 한국어 화면(ko)은 한국 고객센터(cubeberry@cuberry.kr · +82-70-8095-2302)를 그대로 보여 주고,
 * 국제 화면(en · ja · zh-CN)에서는 국제 사용자에게 맞지 않는 한국 전화번호(+82-70-8095-2302)나
 * 한국 전용 이메일(cubeberry@cuberry.kr) 대신 글로벌 이메일 창구(product@cubeberry.ai)로
 * 자연스럽게 안내합니다.
 *
 * 참고: 정적 페이지·번역 파일(content/i18n/*.json)의 원문 정합성 규칙(i18n-qc, seo.test.mjs)은
 * 건드리지 않고, 챗봇 응답 카드와 AI 참고 문서 컨텍스트 단계에서 시장별 창구를 적용합니다.
 */

export const SUPPORT_EMAIL_KR = "cubeberry@cuberry.kr";
export const SUPPORT_EMAIL_GLOBAL = "product@cubeberry.ai";
export const SUPPORT_PHONE_KR = "+82-70-8095-2302";

const KR_PHONE_RE = /\+82[-\s]?70[-\s]?8095[-\s]?2302/g;
const KR_EMAIL_RE = /cubeberry@cuberry\.kr/gi;

const INTERNATIONAL_CONTACT_INQUIRY = {
  en:
    "For international product and account inquiries, email product@cubeberry.ai. " +
    "For Stripe payments, refunds, or contracts handled by the US entity (Cubeberry Co., Ltd, Delaware), " +
    "contact info@cubeberry.ai or +1-888-202-1989 (276 5th Ave, Ste 704-2816, New York, NY 10001). " +
    "We reply to email inquiries within 1–2 business days.",
  ja:
    "海外・グローバルからの製品・アカウントに関するお問い合わせは product@cubeberry.ai までメールでご連絡ください。" +
    "米国法人（Cubeberry Co., Ltd, Delaware）の Stripe 決済・返金・契約に関するお問い合わせは " +
    "info@cubeberry.ai または +1-888-202-1989（276 5th Ave, Ste 704-2816, New York, NY 10001）までご連絡ください。" +
    "メールでのお問い合わせには通常 1〜2 営業日以内に回答します。",
  "zh-CN":
    "海外及全球产品与账户咨询请发送邮件至 product@cubeberry.ai。" +
    "美国法人（Cubeberry Co., Ltd, Delaware）的 Stripe 付款、退款及合同相关咨询请联系 " +
    "info@cubeberry.ai 或 +1-888-202-1989（276 5th Ave, Ste 704-2816, New York, NY 10001）。" +
    "邮件咨询通常会在 1~2 个工作日内回复。",
};

/** @param {string | undefined | null} target */
export function isKoreanTarget(target) {
  return !target || String(target).toLowerCase().startsWith("ko");
}

/** @param {string | undefined | null} target */
function intlKey(target) {
  const s = String(target ?? "").toLowerCase();
  if (s.startsWith("ja")) return "ja";
  if (s.startsWith("zh")) return "zh-CN";
  return "en";
}

/**
 * 챗봇 표시·AI 컨텍스트용 답변 텍스트에서 국제 사용자에게 부적합한 한국 내수 연락처를 정리합니다.
 *
 * @param {string} text
 * @param {string} target  "ko" | "en" | "ja" | "zh-CN" | "zh"
 * @param {string} [slug]
 * @returns {string}
 */
export function localizeChatContact(text, target, slug = "") {
  const raw = String(text ?? "");
  if (!raw || isKoreanTarget(target)) return raw;

  const lang = intlKey(target);
  if (slug === "contact-inquiry") {
    return INTERNATIONAL_CONTACT_INQUIRY[lang];
  }

  let out = raw;

  // 1) 언어별 자연스러운 문장 패턴 치환 (회사 사업자 정보 / 환불 / 오류 / 개인정보)
  // English patterns
  out = out.replace(
    /Phone\s+\+82-70-8095-2302,\s*email\s+cubeberry@cuberry\.kr,\s*weekdays\s+10:00[–~-]17:00\s*KST\./gi,
    "Global support email: product@cubeberry.ai.",
  );
  out = out.replace(
    /Email\s+cubeberry@cuberry\.kr,\s*call\s+\+82-70-8095-2302\s*\([^)]*\),/gi,
    "Email product@cubeberry.ai,",
  );
  out = out.replace(
    /\(\s*phone\s+\+82-70-8095-2302[^)]*\)/gi,
    "",
  );
  out = out.replace(
    /\(\s*cubeberry@cuberry\.kr\s+or\s+\+82-70-8095-2302[^)]*\)/gi,
    "(product@cubeberry.ai)",
  );

  // Japanese patterns
  out = out.replace(
    /電話は\s*\+82-70-8095-2302、メールは\s*cubeberry@cuberry\.kr、営業時間は平日\s*10:00[〜~-]17:00（韓国時間）です。/g,
    "グローバルサポート窓口のメールは product@cubeberry.ai です。",
  );
  out = out.replace(
    /メール\s*cubeberry@cuberry\.kr、電話\s*\+82-70-8095-2302（[^）]*）、/g,
    "メール product@cubeberry.ai、",
  );
  out = out.replace(
    /（\s*電話\s*\+82-70-8095-2302[^）]*）/g,
    "",
  );
  out = out.replace(
    /（\s*cubeberry@cuberry\.kr\s*または\s*\+82-70-8095-2302[^）]*）/g,
    "（product@cubeberry.ai）",
  );

  // Simplified Chinese patterns
  out = out.replace(
    /电话为?\s*\+82-70-8095-2302，邮箱为?\s*cubeberry@cuberry\.kr，运营时间为?工作日\s*10:00[~〜-]17:00（韩国时间）。/g,
    "全球客服邮箱为 product@cubeberry.ai。",
  );
  out = out.replace(
    /邮箱\s*cubeberry@cuberry\.kr、电话\s*\+82-70-8095-2302（[^）]*），/g,
    "邮箱 product@cubeberry.ai，",
  );
  out = out.replace(
    /（\s*电话\s*\+82-70-8095-2302[^）]*）/g,
    "",
  );
  out = out.replace(
    /（\s*cubeberry@cuberry\.kr\s*或\s*\+82-70-8095-2302[^）]*）/g,
    "（product@cubeberry.ai）",
  );

  // Korean fallback patterns (미번역 한국어 원문이 국제 화면에 그대로 뜰 때 대비)
  out = out.replace(
    /\(\s*cubeberry@cuberry\.kr\s*또는\s*\+82-70-8095-2302[^)]*\)/gi,
    "(product@cubeberry.ai)",
  );
  out = out.replace(
    /[,·\s]*(?:전화|유선|고객센터\s*전화)\s*\+82[-\s]?70[-\s]?8095[-\s]?2302(?:\s*\([^)]*한국시간[^)]*\)|\s*[,·]?\s*평일[^.,)]*)?/gi,
    "",
  );

  // 2) 남은 한국 이메일·전화번호 일반 안전망 (신규 노션 글이 들어와도 누출 차단)
  out = out.replace(KR_EMAIL_RE, SUPPORT_EMAIL_GLOBAL);
  out = out.replace(/\s*(?:or|또는|または|或|[,、，·])\s*\+82[-\s]?70[-\s]?8095[-\s]?2302(?:\s*\([^)]*\))?/gi, "");
  out = out.replace(KR_PHONE_RE, "");

  // 3) 치환 후 남은 공백·중복 문장부호 정리
  out = out
    .replace(/\(\s*\)|（\s*）/g, "")
    .replace(/\s+([.,;!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  return out;
}

/** @param {string} text */
export function hasKoreanSupportContact(text) {
  const s = String(text ?? "");
  return /\+82[-\s]?70[-\s]?8095[-\s]?2302/.test(s) || /cubeberry@cuberry\.kr/i.test(s);
}
