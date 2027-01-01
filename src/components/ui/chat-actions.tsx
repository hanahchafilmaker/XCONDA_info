import type { ComponentProps } from "react";

/**
 * 챗봇 다크 패널의 액션 칩·주 버튼 (2027-01-01 UI 토큰화 1차).
 *
 * ChatBot.tsx 에 같은 클래스 문자열이 칩 6곳·주 버튼 2곳 복제돼 있던 것을
 * 하나로 묶었습니다. 색·반경은 index.css @theme 토큰(chat-*, hub-logo-*,
 * radius-chip)을 쓰고, 값은 기존 하드코딩과 동일합니다.
 */
const chipClass =
  "inline-flex items-center gap-1 rounded-chip border border-chat-line bg-chat-panel px-2.5 py-1.5 text-xs font-medium text-chat-text transition hover:border-hub-logo-yellow hover:text-white";

const primaryClass =
  "inline-flex items-center gap-1.5 rounded-chip bg-hub-logo-yellow px-3 py-1.5 text-xs font-semibold text-hub-logo-ink transition hover:bg-chat-accent-hover";

export function ChatChipButton({
  wide = false,
  className,
  ...props
}: ComponentProps<"button"> & { wide?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`${wide ? chipClass.replace("px-2.5", "px-3") : chipClass}${className ? ` ${className}` : ""}`}
    />
  );
}

export function ChatChipLink({ className, ...props }: ComponentProps<"a">) {
  return <a {...props} className={`${chipClass}${className ? ` ${className}` : ""}`} />;
}

export function ChatPrimaryButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={`${primaryClass}${className ? ` ${className}` : ""}`}
    />
  );
}
