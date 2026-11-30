import { ArrowRight, ArrowUpRight, BookOpen, FileText, Megaphone, MessageCircle, Newspaper, Search, Sparkles } from "lucide-react";
import { useLang } from "../i18n";
import { useContent } from "../content/ContentContext";
import { SmartImage } from "./common";
import { hubBase } from "../seo";

export interface HeroAiOpenOptions {
  entryPoint: "hero_button" | "hero_example";
  prefill?: string;
  opener?: HTMLElement | null;
}

/** Neutral editorial homepage: real search and guide actions, no decorative backdrop. */
export default function Hero({
  onSearch,
  onOpenAi,
}: {
  onSearch: (query?: string) => void;
  onOpenAi?: (opts: HeroAiOpenOptions) => void;
}) {
  const { t } = useLang();
  const { openTool } = useContent();
  const sections = [
    { id: "notices", label: t("nav.notices"), description: t("home.noticesHint"), Icon: Megaphone },
    { id: "news", label: t("nav.news"), description: t("home.newsHint"), Icon: Newspaper },
    { id: "guides", label: t("nav.tools"), description: t("home.guidesHint"), Icon: BookOpen },
    { id: "blog", label: t("nav.blog"), description: t("home.blogHint"), Icon: FileText },
    { id: "faq", label: t("nav.qna"), description: t("home.faqHint"), Icon: MessageCircle },
  ];

  return (
    <section id="top" data-home-design="neutral-editorial" className="bg-ink-950 pb-6 pt-28 sm:pb-8 sm:pt-32">
      <div className="shell">
        <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="notranslate text-xs font-bold tracking-[0.12em] text-neutral-600">XCONDA RESOURCE HUB</p>
            <h1 className="mt-6 text-[36px] font-bold leading-[1.2] tracking-[-0.045em] text-neutral-950 sm:text-[50px] lg:text-[52px]">
              {t("home.title")}<br />{t("home.titleTail")}
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-[1.8] text-neutral-700 sm:text-base">{t("home.description")}</p>

            {/* AI + 허브 검색 통합 라이트 글래스 커맨드 덱 */}
            <div className="mt-7 rounded-2xl border border-black/[0.08] bg-white/90 p-2 shadow-[0_14px_38px_-18px_rgba(20,20,18,0.18),0_1px_2px_rgba(20,20,18,0.04)] backdrop-blur-xl">
              {/* 상단: XCONDA AI 코파일럿 프롬프트 영역 */}
              <div
                data-testid="hero-ai-row"
                className="rounded-xl border border-black/[0.05] bg-[#fffdf8] bg-gradient-to-br from-[#fffdf4] via-white to-[#fafaf8] p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="hero-ai-open"
                    onClick={(event) => onOpenAi?.({ entryPoint: "hero_button", opener: event.currentTarget })}
                    className="group inline-flex items-center gap-2 rounded-lg py-0.5 pr-2 text-left transition"
                  >
                    <span className="ai-orb grid size-6 shrink-0 place-items-center rounded-full text-neutral-950" aria-hidden>
                      <Sparkles className="size-3.5" />
                    </span>
                    <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-neutral-950 transition-colors group-hover:text-neutral-700">
                      {t("chat.open")}
                    </span>
                  </button>
                  <span className="hidden text-[11px] font-medium text-neutral-600 sm:inline">
                    {t("chat.launcherHint")}
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="hero-ai-example"
                  onClick={(event) =>
                    onOpenAi?.({
                      entryPoint: "hero_example",
                      prefill: t("chat.heroExample"),
                      opener: event.currentTarget,
                    })
                  }
                  className="group mt-2 flex w-full items-center justify-between gap-2.5 rounded-xl border border-black/[0.07] bg-white px-3 py-2 text-left text-[13px] font-medium leading-snug text-neutral-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-neutral-900/25 hover:text-neutral-950 hover:shadow-[0_4px_12px_-6px_rgba(20,20,18,0.14)]"
                >
                  <span className="min-w-0 flex-1 break-words">{t("chat.heroExample")}</span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-neutral-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-neutral-950" aria-hidden />
                </button>
              </div>

              <div className="my-1.5 h-px bg-black/[0.05]" aria-hidden />

              {/* 하단: 미니멀 허브 문서 검색 */}
              <form
                className="flex items-center gap-2 rounded-xl px-2.5 py-0.5 transition focus-within:bg-neutral-50/90 focus-within:ring-1 focus-within:ring-black/[0.12]"
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  onSearch(String(new FormData(event.currentTarget).get("query") ?? ""));
                }}
              >
                <Search className="size-4 shrink-0 text-neutral-500" aria-hidden />
                <input
                  name="query"
                  aria-label={t("v.search.placeholder")}
                  placeholder={t("home.searchPlaceholder")}
                  className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-neutral-950 outline-none placeholder:text-neutral-500 focus-visible:outline-none"
                />
                <button
                  type="submit"
                  aria-label={t("v.nav.search")}
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-950 transition hover:bg-neutral-950 hover:text-white"
                >
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </form>
            </div>

            <p data-testid="hero-search-hint" className="mt-2.5 text-[11.5px] leading-relaxed text-neutral-600">
              {t("home.searchHint")}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
              <span className="font-medium text-neutral-600">{t("home.quickSearch")}</span>
              {["Flex Board", "Seedance 2.5", "Turn"].map((keyword) => (
                <button
                  type="button"
                  key={keyword}
                  onClick={() => onSearch(keyword)}
                  className="rounded-full border border-black/[0.08] bg-white/80 px-2.5 py-1 font-medium text-neutral-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition hover:border-neutral-400 hover:bg-white hover:text-neutral-950"
                >
                  {keyword}
                </button>
              ))}
            </div>
          </div>

          <button type="button" data-featured-guide onClick={() => openTool("flexboard")} aria-haspopup="dialog"
            className="group overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 text-left shadow-[0_8px_28px_-12px_rgba(28,28,26,0.25)] transition duration-300 hover:border-neutral-400 hover:shadow-[0_12px_32px_-12px_rgba(28,28,26,0.3)]">
            <span className="relative block overflow-hidden rounded-lg bg-neutral-950">
              <SmartImage src={`${hubBase()}assets/img/tools/tool-flexboard.jpg`} loading="eager" alt="" className="block aspect-[16/9] w-full object-contain" />
              <span className="absolute left-3 top-3 rounded-full bg-volt-500 px-3 py-1 text-[11px] font-bold text-neutral-950">{t("home.startHere")}</span>
            </span>
            <span className="block px-3 pb-3 pt-4 sm:px-4 sm:pb-4">
              <span className="notranslate block text-[11px] font-semibold tracking-wider text-neutral-600">FLEX BOARD GUIDE</span>
              <span className="mt-2 flex items-center justify-between gap-4"><span className="text-xl font-bold tracking-tight text-neutral-950 sm:text-[22px]">{t("home.featuredTitle")}</span><ArrowRight className="size-6 shrink-0 text-neutral-800 transition group-hover:translate-x-1" aria-hidden /></span>
              <span className="mt-2 block text-sm leading-relaxed text-neutral-600">{t("home.featuredDescription")}</span>
            </span>
          </button>
        </div>

        <nav data-hub-hero-nav aria-label={t("home.explore")} className="hub-destinations mt-10 grid grid-cols-2 rounded-xl border border-neutral-200 bg-white p-2 shadow-[0_2px_3px_rgba(28,28,26,0.04)] sm:mt-12 sm:grid-cols-3 lg:grid-cols-5 lg:py-5">
          {sections.map(({ id, label, description, Icon }) => (
            <a key={id} href={`#${id}`} className="group flex min-w-0 flex-col items-center justify-center px-3 py-4 text-center transition-colors hover:bg-neutral-50 lg:py-1">
              <Icon className="size-6 text-neutral-800" strokeWidth={1.6} aria-hidden />
              <span className="mt-2.5 text-sm font-bold text-neutral-950">{label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-neutral-600">{description}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
