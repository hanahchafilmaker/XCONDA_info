import { useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useLang } from "../i18n";
import { LogoMark } from "./volt";

export interface HeroAiOpenOptions {
  entryPoint: "hero_button" | "hero_example";
  prefill?: string;
  /** true 면 패널을 열고 곧바로 prefill 을 질문으로 전송합니다(시안 흐름). */
  autoSend?: boolean;
  opener?: HTMLElement | null;
}

/**
 * 허브 개편 시안 (2026-12-23) 히어로 — 다크 배경 위에서 "무엇이 궁금하신가요?"
 * + Xconda AI 질문 프롬프트. 시안의 더미 답변 카드는 실제 ChatBot 으로 연결합니다
 * (질문 제출·예시 칩 → ChatBot 패널 열기, 나머지 칩은 입력칸 채우기).
 */
export default function Hero({
  onOpenAi,
}: {
  onOpenAi?: (opts: HeroAiOpenOptions) => void;
}) {
  const { t } = useLang();
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const glowRef = useRef<HTMLElement>(null);

  const chips = [
    { label: t("hub.chip1Label"), query: t("hub.chip1Query"), example: true },
    { label: t("hub.chip2Label"), query: t("hub.chip2Query"), example: false },
    { label: t("hub.chip3Label"), query: t("hub.chip3Query"), example: false },
    { label: t("hub.chip4Label"), query: t("hub.chip4Query"), example: false },
  ];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const q = value.trim();
    // 제출 이벤트의 currentTarget 은 form 이므로, 닫을 때 포커스를 돌려줄 버튼을 직접 넘깁니다.
    // 입력이 있으면 패널을 열고 곧바로 전송합니다(입력칸에만 채우지 않음).
    onOpenAi?.({ entryPoint: "hero_button", prefill: q || undefined, autoSend: Boolean(q), opener: sendRef.current ?? undefined });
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
          className="mx-auto mb-4 grid size-[68px] place-items-center rounded-[20px] border-2 border-white bg-[#0b0b0b] shadow-[0_10px_26px_rgb(20_20_25/0.16),0_0_0_3px_rgb(247_209_23/0.28)]"
        >
          <LogoMark variant="brand" className="h-12 w-auto" />
        </span>
        <h1 className="mx-auto mb-3.5 max-w-full overflow-wrap-anywhere text-center text-[clamp(22px,4.2vw,31px)] font-extrabold leading-tight tracking-[-0.03em] text-white">
          {t("hub.heroFirst")} <span className="text-hub-accent">{t("hub.heroAccent")}</span>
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
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={t("hub.askSuggest")}
                  title={t("hub.askSuggest")}
                  onClick={() => {
                    if (!value.trim()) setValue(chips[1].query);
                    inputRef.current?.focus();
                  }}
                  className="grid size-8 place-items-center rounded-full text-[15px] text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-hub-text"
                >
                  <span aria-hidden>✦</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-neutral-200 px-3 py-1.5 text-[13px] font-semibold text-neutral-700">
                  {t("hub.askModel")} ▾
                </span>
                <button
                  ref={sendRef}
                  type="submit"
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
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                data-testid={chip.example ? "hero-ai-example" : undefined}
                onClick={(event) => {
                  if (chip.example) {
                    onOpenAi?.({ entryPoint: "hero_example", prefill: chip.query, autoSend: true, opener: event.currentTarget });
                  } else {
                    setValue(chip.query);
                    inputRef.current?.focus();
                    const el = inputRef.current;
                    if (el) el.setSelectionRange(el.value.length, el.value.length);
                  }
                }}
                className="max-w-full rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-[7px] text-[13px] font-medium text-[#e6e2d8] transition-colors hover:border-hub-accent/60 hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
