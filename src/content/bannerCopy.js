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
  const note = PAREN_RE.exec(head);
  if (note) head = squash(head.replace(PAREN_RE, " "));
  if (head.length > BANNER_TITLE_MAX) {
    const cut = head.search(/[,:：，]\s/);
    if (cut >= 8) head = head.slice(0, cut).trim();
  }
  return {
    title: squash(bannerTitle) || head,
    subtitle: squash(bannerSubtitle) || (note ? squash(note[1]) : shortSummary(summary)),
  };
}
