import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// text-caption(11px)·text-ui(13px)·text-micro(9px)·text-meta(12px)·
// text-copy(13.5px)·text-body(15px)·text-title(20px)·text-badge(10px)·
// text-fine(10.5px)·text-label(12.5px)·text-read(14px)·text-card(14.5px)는
// index.css @theme 의
// 폰트 크기 토큰입니다. 등록하지 않으면 tailwind-merge 가 글자색으로 오인해
// text-neutral-500 등과 충돌시켜 한쪽을 지웁니다.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "ui", "micro", "meta", "copy", "body", "title", "badge", "fine", "label", "read", "card"] }],
      // leading-card(1.38)·shadow-hub-card도 @theme 토큰입니다(5차).
      leading: [{ leading: ["card"] }],
      shadow: [{ shadow: ["hub-card"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
