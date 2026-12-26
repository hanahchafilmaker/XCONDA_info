/**
 * 영어 화면의 제목 · 요약 — 검수된 영어 번역(`content/i18n/en.json`)이 있으면 그것을 씁니다.
 *
 * 노션 원문은 한국어라 그대로 두면 Google 번역이 제목을 제각각 옮겨, 글을 열었을 때(정적 영어 페이지)와
 * 홈 카드의 제목이 달라집니다. 번역 파일은 앱에 넣기에 크므로 사이트 빌드(scripts/build-seo.mjs)가
 * 제목 · 요약만 뽑은 `assets/card-i18n-en.json` 을 만들고, 영어 화면에서만 받아 옵니다.
 * 번역이 없는 글이나 받기에 실패한 때는 지금처럼 원문 + Google 번역입니다.
 */
import { chatFileUrl, pickChatTranslations, type ChatTranslations } from "./chatI18n";
import { routePrefixFor } from "./seo";
import type { Entry } from "./types";

async function fetchCards(): Promise<unknown> {
  try {
    const res = await fetch(chatFileUrl("assets/card-i18n-en.json"));
    if (res.ok) return await res.json();
  } catch {
    /* 아래로 */
  }
  // 개발 서버 전용 — 배포 빌드에서는 빠집니다.
  if (import.meta.env.DEV) return (await import("../../content/i18n/en.json")).default;
  return null;
}

let pending: Promise<ChatTranslations> | null = null;

export function loadApprovedCards(): Promise<ChatTranslations> {
  pending ??= fetchCards()
    .then(pickChatTranslations)
    .catch(() => new Map() as ChatTranslations)
    .then((map) => {
      if (!map.size) pending = null; // 비어 있으면 다음에 다시 시도
      return map;
    });
  return pending;
}

/** 검수된 번역이 있으면 제목 · 요약을 바꾸고 `approvedText` 로 표시합니다(화면이 Google 번역을 끕니다). */
export function withApprovedCard(entry: Entry, cards: ChatTranslations | null): Entry {
  const hit = entry.slug ? cards?.get(`${routePrefixFor(entry.type)}/${entry.slug}`) : undefined;
  return hit ? { ...entry, title: hit.title, summary: hit.summary, approvedText: true } : entry;
}
