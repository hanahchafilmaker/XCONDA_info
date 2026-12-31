import { useRef, useState } from "react";
import { ArrowUp, Plus } from "lucide-react";
import { fixedLabel, UiLabel, useLang } from "../i18n";
import { HeroLogo } from "./volt";

export interface HeroAiOpenOptions {
  entryPoint: "hero_button" | "hero_example";
  prefill?: string;
  /** true 면 패널을 열고 곧바로 prefill 을 질문으로 전송합니다(시안 흐름). */
  autoSend?: boolean;
  opener?: HTMLElement | null;
}

/**
 * 허브 개편 시안 (2026-12-23) 히어로 — 다크 배경 위에서 "무엇이 궁금하신가요?"
 * + Xconda AI 질문 프롬프트. 시안의 더미 답변 카드는 실제 ChatBot 으로 연결합니다.
 * 추천 칩은 질문창에 글만 채우고, 전송(화살표·Enter)해야 오른쪽 패널이 열리며 그 질문이 들어갑니다.
 */
export default function Hero({
  onOpenAi,
}: {
  onOpenAi?: (opts: HeroAiOpenOptions) => void;
}) {
  const { t: translate, target } = useLang();
  // 일본어·중국어는 직접 적은 문구를 씁니다(없으면 한국어 원문 + Google 번역).
  const t = (key: string) => fixedLabel(key, target) ?? translate(key);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const glowRef = useRef<HTMLElement>(null);

  const chips = [
    t("hub.chip1Label"),
    t("hub.chip2Label"),
    t("hub.chip3Label"),
    t("hub.chip4Label"),
  ];

  // 누른 칩의 문구를 그대로 질문창에 넣고, 바로 고쳐 쓸 수 있게 커서를 끝에 둡니다.
  const fillPrompt = (text: string) => {
    setValue(text);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  };

  // 전송 버튼은 폼 제출에 기대지 않고 직접 부릅니다(폼 제출을 막는 미리보기 창에서도 눌리게).
  const submit = (event: React.SyntheticEvent) => {
    event.preventDefault();
    const q = value.trim();
    // 제출 이벤트의 currentTarget 은 form 이므로, 닫을 때 포커스를 돌려줄 버튼을 직접 넘깁니다.
    // 입력이 있으면 패널을 열고 곧바로 전송합니다(입력칸에만 채우지 않음).
    onOpenAi?.({ entryPoint: chips.includes(q) ? "hero_example" : "hero_button", prefill: q || undefined, autoSend: Boolean(q), opener: sendRef.current ?? undefined });
    // 질문은 패널로 넘어갔으므로 히어로 입력칸은 비웁니다.
    if (q) setValue("");
  };

  const setGlow = (on: boolean) => glowRef.current?.classList.toggle("is-glow", on);

  return (
    <section
      id="top"
      data-home-design="hub-final-20261223"
      ref={glowRef}
      className="hub-hero"
      aria-label={t("hub.askAria")}
    >
      <div className="hub-hero-inner">
        <span
          aria-hidden
          className="mx-auto mb-4 grid size-[68px] place-items-center overflow-hidden rounded-[20px] border-2 border-white bg-[#0b0b0b] shadow-[0_10px_26px_rgb(20_20_25/0.16),0_0_0_3px_rgb(247_209_23/0.28)]"
        >
          <HeroLogo />
        </span>
        <h1 className="mx-auto mb-3.5 max-w-full overflow-wrap-anywhere text-center text-[clamp(22px,4.2vw,31px)] font-extrabold leading-tight tracking-[-0.03em] text-white">
          <UiLabel k="hub.heroFirst" />{target === "ja" || target === "zh-CN" ? "" : " "}<span className="text-hub-accent"><UiLabel k="hub.heroAccent" /></span>
        </h1>
        {t("hub.heroSub") && (
          <p data-hero-sub className="mx-auto mb-3.5 max-w-[560px] text-center text-[15px] leading-relaxed text-white/75">
            {t("hub.heroSub")}
          </p>
        )}
        <div aria-hidden className="mx-auto mb-[22px] h-px w-[180px] bg-gradient-to-r from-transparent via-hub-accent/40 to-transparent" />

        <div
          className="mx-auto w-full max-w-[720px]"
          onMouseEnter={() => setGlow(true)}
          onMouseLeave={() => setGlow(document.activeElement === inputRef.current)}
          onFocus={() => setGlow(true)}
          onBlur={() => setGlow(false)}
          onMouseMove={(event) => {
            const el = event.currentTarget;
            const r = el.getBoundingClientRect();
            el.parentElement?.style.setProperty("--hub-pointer-x", `${event.clientX - r.left}px`);
            el.parentElement?.style.setProperty("--hub-pointer-y", `${event.clientY - r.top}px`);
          }}
        >
          <form className="hub-prompt-box" onSubmit={submit}>
            <textarea
              ref={inputRef}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                // 한글 조합 중 Enter 는 글자를 확정하는 키라 전송하지 않습니다(마지막 글자가 남거나 두 번 전송되는 문제).
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit(event);
                }
              }}
              rows={1}
              aria-label={t("hub.askAria")}
              placeholder={t("hub.askPlaceholder")}
              className="hub-prompt-input"
            />
            <div className="mt-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="hero-ai-plus"
                  aria-label={t("hub.askPlus")}
                  title={t("hub.askPlus")}
                  onClick={(event) => onOpenAi?.({ entryPoint: "hero_button", opener: event.currentTarget })}
                  className="grid size-[34px] place-items-center rounded-full bg-[#f1f5f9] text-[#475569] transition-colors hover:bg-[#e2e8f0] hover:text-hub-text"
                >
                  <Plus className="size-4" strokeWidth={2.2} aria-hidden />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  ref={sendRef}
                  type="button"
                  onClick={submit}
                  data-testid="hero-ai-open"
                  aria-label={t("hub.askSend")}
                  className="grid size-[38px] shrink-0 place-items-center rounded-full bg-hub-text text-hub-accent shadow-[0_6px_16px_rgb(20_20_19/0.22)] transition-transform active:scale-95"
                >
                  <ArrowUp className="size-4" strokeWidth={2.6} aria-hidden />
                </button>
              </div>
            </div>
          </form>

          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2" aria-label={t("hub.askSuggest")}>
            {chips.map((chip, i) => (
              <button
                key={chip}
                type="button"
                data-hero-chip
                translate={fixedLabel("hub.chip1Label", target) ? "no" : undefined}
                data-testid={i === 0 ? "hero-ai-example" : undefined}
                onClick={() => fillPrompt(chip)}
                className="max-w-full rounded-full border border-white/[0.16] bg-white/[0.07] px-3.5 py-[7px] text-[13px] font-medium text-[#e6e2d8] transition hover:border-hub-accent/55 hover:bg-hub-accent/[0.14] hover:text-white active:scale-[0.97]"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
