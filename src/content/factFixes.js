/* =============================================================================
 * 노션 원문에 남은 옛 안내 문장 바로잡기
 * -----------------------------------------------------------------------------
 * 웰컴 크레딧 500은 2026-12-18에 재개됐는데(공지 `welcome-credit-resume`) 노션 Q&A 두 건에는
 * 중단 시절 문장이 남아 있습니다. 노션을 고치기 전에도 사이트가 틀린 안내를 하지 않도록
 * 스냅샷을 저장할 때 **똑같은 문장만** 새 문장으로 바꿉니다.
 *
 * 노션에서 문장을 고치면 일치하는 곳이 없어 아무 일도 하지 않습니다. 그때 항목을 지우면 됩니다.
 * 다시 지급을 중단하면 이 목록부터 지워야 합니다.
 * 서비스 저장소(scripts/sync-notion-qna.mjs)도 같은 문장을 씁니다.
 * ========================================================================== */
export const FACT_FIXES = [
  {
    slug: "how-to-sign-up",
    from: "현재 가입 시 무료 크레딧은 제공하지 않습니다.",
    to: "신규 회원은 이메일이나 휴대폰 인증을 마치면 웰컴 크레딧 500을 자동으로 받습니다.",
  },
  {
    slug: "current-discount-events",
    from: "신규 가입 웰컴 크레딧 지급은 일시 중단되었습니다.",
    to: "신규 회원은 인증을 마치면 웰컴 크레딧 500을 받을 수 있습니다(기존 회원 제외).",
  },
];

const replaceIn = (value, fix) => {
  if (typeof value === "string") return value.replaceAll(fix.from, fix.to);
  if (Array.isArray(value)) return value.map((item) => replaceIn(item, fix));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceIn(item, fix)]));
  }
  return value;
};

/** 스냅샷(`{ rows, pages }`)에서 해당 글의 행과 본문만 고칩니다. 다른 글은 같은 객체 그대로입니다. */
export function applyFactFixes(snapshot) {
  const pages = { ...(snapshot.pages ?? {}) };
  const rows = (snapshot.rows ?? []).map((row) => {
    const fix = FACT_FIXES.find((item) => item.slug === row?.Slug);
    if (!fix) return row;
    if (pages[row.id]) pages[row.id] = replaceIn(pages[row.id], fix);
    return replaceIn(row, fix);
  });
  return { ...snapshot, rows, pages };
}
