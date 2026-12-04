import { useSyncExternalStore } from "react";

/**
 * 챗봇 도킹 상태 — 패널이 열려 본문을 밀어내는(도킹) 중인지, 그 너비가 몇 px 인지 알려 주는
 * 아주 작은 저장소입니다.
 *
 * - ChatBot 이 패널을 열고 닫을 때 `set()` 으로 갱신합니다.
 *   0 = 도킹 아님(닫힘 또는 모바일 전체 화면), 360·380·420 = 데스크톱 도킹 너비.
 * - ArticleModal 은 이 값을 읽어 글 상세를 "허브 글 옆"에 띄웁니다. 도킹 중에는 모달이
 *   패널 위를 덮지 않고 본문 영역에만 뜨므로, 모달의 `aria-modal` 은 빼고 포커스 가둠 범위는
 *   [챗봇 패널, 글 상세]로 넓힙니다.
 * - 화면 배치(본문 여백·고정 요소의 오른쪽 선)는 CSS 변수 `--chat-dock` 이 담당합니다.
 */
let dockWidth = 0;
const listeners = new Set<() => void>();

export const chatDock = {
  get: (): number => dockWidth,
  set: (next: number): void => {
    if (dockWidth === next) return;
    dockWidth = next;
    listeners.forEach((listener) => listener());
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** 도킹 너비(px). 도킹 중이 아니면 0. */
export function useChatDockWidth(): number {
  return useSyncExternalStore(chatDock.subscribe, chatDock.get, () => 0);
}
