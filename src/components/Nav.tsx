import { useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";
import { IconClose, IconMenu, IconSearch, Logo } from "./volt";
import { STUDIO_URL } from "../content/tools";
import { useLang } from "../i18n";

/**
 * 허브 개편 시안 (2026-12-23) 상단바 — 브랜드 + 통합검색 + 언어 전환.
 * 섹션 이동은 아래 스티키 5탭(PillNav)이 맡으므로 이 바는 고정하지 않습니다.
 */
const LINKS = [
  { id: "notices", label: { ko: "공지", en: "Notices" } },
  { id: "news", label: { ko: "뉴스", en: "News" } },
  { id: "blog", label: { ko: "블로그", en: "Blog" } },
  { id: "guides", label: { ko: "툴사용법", en: "Guides" } },
  { id: "faq", label: { ko: "Q&A", en: "Q&A" } },
] as const;

/**
 * 언어 토글 순서 — **영어가 기본(첫 번째), 한국어가 두 번째**입니다.
 * (2026-11-15 대표 결정: 제품 사이트 xconda.ai 처럼 영어를 기준으로 두고 한국어를 다음에)
 * 화면 순서만 바꾼 것이고, 콘텐츠 원문은 계속 한국어입니다(`src/content/seo.js` › SITE_LANGS 주석 참고).
 */
const LANG_ITEMS = [
  { target: "en", code: "EN", ariaKey: "lang.english" },
  { target: "ko", code: "KO", ariaKey: "lang.korean" },
  { target: "ja", code: "JA", ariaKey: "lang.japanese" },
  { target: "zh-CN", code: "ZH", ariaKey: "lang.chinese" },
] as const;

function LangToggle({ className, full }: { className?: string; full?: boolean }) {
  const { t, target, setTarget } = useLang();
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-[#e0dcd3] bg-[#eae7e0] p-[3px] h-9",
        className,
      )}
      role="group"
      aria-label={t("v.lang.toggleAria")}
    >
      {LANG_ITEMS.map((item) => (
        <button
          key={item.target}
          onClick={() => setTarget(item.target)}
          aria-pressed={target === item.target}
          title={t(item.ariaKey)}
          className={cn(
            "min-h-7 min-w-[30px] whitespace-nowrap rounded-full px-2 py-1 text-[12.5px] font-bold transition-colors",
            full && "flex-1",
            target === item.target
              ? "bg-white text-hub-text shadow-sm ring-1 ring-black/5"
              : "text-[#5c5952] hover:text-hub-text",
          )}
        >
          {/* 언어 코드(KO/EN/JA/ZH)는 Google 번역기가 한글 단어(고→WHO, 인→IN, 안→AND)로
              오역하는 대상이므로, 툴 이름·로고와 동일하게 notranslate 로 보호합니다. */}
          <span className="notranslate">{item.code}</span>
        </button>
      ))}
    </div>
  );
}

export default function Nav({ onSearch }: { onSearch: () => void }) {
  const { t, lang } = useLang();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuRef.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <header data-hub-header className={cn("chat-dock-offset fixed inset-x-0 top-0 z-50", scrolled || open ? "shadow-sm" : "")}>
        <div className="hub-topbar">
        <div className="flex min-w-0 shrink-0 items-center gap-3">
          <Logo href="#top" />
          <span className="notranslate hidden border-l border-neutral-200 pl-3 text-[11px] font-medium tracking-widest text-neutral-500 min-[400px]:inline">
            HUB
          </span>
        </div>

        <nav data-hub-desktop-nav className="hidden shrink-0 items-center gap-1 xl:flex" aria-label={t("nav.primary")}>
          {LINKS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => go(l.id)}
              className="whitespace-nowrap rounded-md px-3 py-2 text-[13px] font-semibold text-neutral-800 transition-colors hover:bg-black/[0.05] hover:text-black"
            >
              {l.label[lang]}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {/* 챗봇 '질문하기' 버튼 자리 — 데스크톱(md 이상)에서는 ChatBot 이 이 안으로 버튼을 옮겨 붙입니다.
              모바일(< 768px)은 우측 하단 고정 버튼 그대로. 패널이 열리면 버튼이 없어 빈 자리로 남습니다. */}
          <div data-chat-launcher-slot className="hidden items-center md:flex" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSearch();
            }}
            aria-label={t("hub.searchLabel")}
            aria-haspopup="dialog"
            className="flex h-9 items-center gap-2 rounded-full px-2.5 text-[13px] font-semibold text-hub-text transition-colors hover:bg-black/[0.05]"
          >
            <IconSearch className="h-[15px] w-[15px]" />
            <span className="hidden sm:inline">{t("hub.searchLabel")}</span>
          </button>

          <LangToggle className="hidden sm:inline-flex" />

          <a
            href={STUDIO_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-hub-text px-4 text-[13px] font-medium text-white transition-colors hover:bg-neutral-800 sm:inline-flex"
          >
            {t("v.nav.open")}
          </a>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            ref={menuRef}
            data-hub-menu-toggle
            aria-controls="mobile-navigation"
            aria-label={t("v.nav.menu")}
            aria-expanded={open}
            className="grid h-9 w-9 place-items-center rounded-full text-neutral-700 transition-colors hover:bg-black/[0.06] hover:text-black xl:hidden"
          >
            {open ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>
        </div>
        </div>
      </header>

      {/* mobile drawer */}
      <div
        id="mobile-navigation"
        inert={!open}
        aria-hidden={!open}
        className={cn(
          "chat-dock-offset fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-neutral-200 bg-white shadow-lg transition-all duration-200 xl:hidden",
          open ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
        )}
      >
        <div className="shell flex flex-col py-2">
          {LINKS.map((l) => (
            <button key={l.id} onClick={() => go(l.id)} className="py-3 text-left text-[16px] font-medium text-black">
              {l.label[lang]}
            </button>
          ))}
          <div className="mt-2 flex items-center gap-2 border-t border-black/[0.06] pt-4 pb-2">
            <LangToggle className="flex flex-1" full />
            <a
              href={STUDIO_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-black px-5 py-2.5 text-center text-[14px] font-medium text-white"
            >
              {t("v.nav.open")}
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
