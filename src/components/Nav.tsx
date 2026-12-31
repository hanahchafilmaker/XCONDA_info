import { cn } from "../utils/cn";
import { IconSearch, Logo } from "./volt";
import { UiLabel, useLang } from "../i18n";

/**
 * 허브 개편 시안 (2026-12-23) 상단바 — 브랜드 + 통합검색 + 언어 전환, 이 세 가지만 둡니다.
 * 섹션 이동은 아래 스티키 5탭(PillNav)이 맡으므로 이 바는 고정하지 않고, 메뉴·햄버거도 없습니다.
 * AI 질문은 우측 하단 플로팅 버튼(ChatBot), 스튜디오로 가는 링크는 글 창 버튼과 푸터 도구 목록에 있습니다.
 */

/**
 * 언어 토글 순서 — **영어가 기본(첫 번째), 한국어가 두 번째**입니다.
 * (2026-11-15 대표 결정: 제품 사이트 xconda.ai 처럼 영어를 기준으로 두고 한국어를 다음에)
 * 시안은 한글이 먼저지만 순서는 이 결정을 따르고, 표기(한글 · EN · 日本語 · 中文)만 시안에 맞춥니다.
 */
const LANG_ITEMS = [
  { target: "en", label: "EN", ariaKey: "lang.english" },
  { target: "ko", label: "한글", ariaKey: "lang.korean" },
  { target: "ja", label: "日本語", ariaKey: "lang.japanese" },
  { target: "zh-CN", label: "中文", ariaKey: "lang.chinese" },
] as const;

function LangToggle() {
  const { t, target, setTarget } = useLang();
  return (
    <div
      className="inline-flex h-9 items-center rounded-full border border-[#e0dcd3] bg-[#eae7e0] p-[3px]"
      role="group"
      aria-label={t("v.lang.toggleAria")}
    >
      {LANG_ITEMS.map((item) => (
        <button
          key={item.target}
          type="button"
          data-lang-target={item.target}
          onClick={() => setTarget(item.target)}
          aria-pressed={target === item.target}
          title={t(item.ariaKey)}
          className={cn(
            "h-7 min-w-6 whitespace-nowrap rounded-full px-1 text-[10.5px] font-bold transition-colors min-[400px]:px-1.5 min-[400px]:text-[11px] min-[561px]:min-w-[30px] min-[561px]:px-2 min-[561px]:text-[12.5px]",
            target === item.target
              ? "bg-hub-text text-hub-accent shadow-[0_2px_6px_rgb(20_20_19/0.14)]"
              : "text-[#5c5952] hover:text-hub-text",
          )}
        >
          {/* 언어 이름은 Google 번역기가 다른 단어로 바꾸는 대상이라 notranslate 로 보호합니다. */}
          <span className="notranslate">{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export default function Nav({ onSearch }: { onSearch: () => void }) {
  const { t } = useLang();
  return (
    <header data-hub-header className="hub-topbar">
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <Logo href="#top" tone="light" className="hub-brand-chip" />
        <span className="notranslate hidden text-[15px] font-medium text-[#6b6860] min-[561px]:inline">Hub</span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onSearch}
          aria-label={t("hub.searchLabel")}
          aria-haspopup="dialog"
          className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-[#dedad0] bg-white text-[13px] font-semibold text-hub-text shadow-[0_1px_2px_rgb(20_20_19/0.04)] transition hover:border-hub-text hover:bg-[#fffdf5] active:scale-[0.97] min-[761px]:px-[13px]"
        >
          <IconSearch className="h-[15px] w-[15px]" />
          <span className="hidden min-[761px]:inline"><UiLabel k="hub.searchLabel" /></span>
        </button>
        <LangToggle />
      </div>
    </header>
  );
}
