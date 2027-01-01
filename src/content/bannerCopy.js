/**
 * 공지 배너 캐러셀 전용 짧은 문구.
 * 노션 원문 제목은 목록·상세 모달·검색에 그대로 쓰고, 배너에서만 1~2줄로 읽히게 정리합니다.
 *
 *   제목  "웰컴 크레딧 500 지급 재개 안내 (신규 회원 · Verify 인증 후 자동 지급)"
 *     →   제목 "웰컴 크레딧 500 지급 재개 안내" / 부제 "신규 회원 · Verify 인증 후 자동 지급"
 *
 * 제목의 괄호 안 내용(대상·날짜 같은 조건)은 버리지 않고 부제로 옮깁니다.
 */
const PAREN_RE = /\s*[(（]([^()（）]+)[)）]\s*/;
/** 이보다 긴 제목만 쉼표·콜론 앞부분으로 줄입니다. */
export const BANNER_TITLE_MAX = 30;
export const BANNER_SUB_MAX = 60;

const squash = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

/** 문장을 통째로만 담습니다(중간에서 자르지 않음). 첫 문장이 길면 앞쪽 수식절을 덜어 냅니다. */
function shortSummary(summary) {
  const sentences = squash(summary).split(/(?<=[.!?。])\s+/).filter(Boolean);
  let out = "";
  for (const sentence of sentences) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (out && next.length > BANNER_SUB_MAX) break;
    out = next;
  }
  return out;
}

export function bannerCopy({ title, summary, bannerTitle, bannerSubtitle } = {}) {
  let head = squash(title);
  const paren = PAREN_RE.exec(head);
  let note = paren ? squash(paren[1]) : "";
  if (paren) head = squash(head.replace(PAREN_RE, " "));
  // "플렉스보드 3.0 업데이트 — 먼저 연출하고, 그다음 생성하세요" 처럼 줄표로 나뉜 긴 제목은 뒷부분을 부제로 옮깁니다.
  if (head.length > BANNER_TITLE_MAX && !note) {
    const dash = /^(.{8,}?)\s+[—–]\s+(.+)$/.exec(head);
    if (dash) [, head, note] = dash;
  }
  if (head.length > BANNER_TITLE_MAX) {
    const cut = head.search(/[,:：，]\s/);
    if (cut >= 8) head = head.slice(0, cut).trim();
  }
  return {
    title: squash(bannerTitle) || head,
    subtitle: squash(bannerSubtitle) || (note || shortSummary(summary)),
  };
}
