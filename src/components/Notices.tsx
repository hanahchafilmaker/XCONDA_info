import { useCallback, useEffect, useRef, useState } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, useLang } from "../i18n";
import { HubSectionHead } from "./common";
import { IconArrow, IconPin } from "./volt";
import { hubBase } from "../seo";

/** 시안: 캐러셀은 상위 3건, 그 아래에 남은 공지를 목록으로 보여 줍니다. */
const SLIDES = 3;
const LIST_PAGE = 5;

const isMaintenance = (category: string) => /점검|maintenance/i.test(category);

/** 배너 오른쪽 큰 글자 — 버전·태그·분류 중 있는 것. (시안의 500 · 4K · TEAM 자리) */
function bannerBig(entry: Entry, lang: ReturnType<typeof useLang>["lang"]): string {
  const raw = entry.version || entry.tags?.[0] || entry.category || "";
  return (raw ? categoryLabel(raw, lang) || raw : "Xconda").toUpperCase();
}

export default function Notices() {
  const { t, lang } = useLang();
  const { notices, openEntry } = useContent();
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);

  const slides = notices.slice(0, SLIDES);
  const list = notices.slice(SLIDES);
  const safeIndex = slides.length ? index % slides.length : 0;

  const go = useCallback(
    (next: number) => {
      if (!slides.length) return;
      setIndex(((next % slides.length) + slides.length) % slides.length);
    },
    [slides.length],
  );

  // 자동 재생 4.5초 — 호버·포커스에서는 멈추고, reduced-motion 에서는 켜지 않습니다.
  useEffect(() => {
    if (!slides.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tick = () => {
      if (!pausedRef.current) setIndex((prev) => (prev + 1) % slides.length);
    };
    timerRef.current = window.setInterval(tick, 4500);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [slides.length]);

  if (!notices.length) {
    return (
      <section id="notices" className="scroll-mt-20 border-b border-hub-line py-8">
        <div className="hub-shell">
          <HubSectionHead title={t("hub.tabNotices")} />
          <p className="text-sm text-neutral-500">{t("hub.noticeEmpty")}</p>
        </div>
      </section>
    );
  }

  return (
    <section id="notices" className="scroll-mt-20 border-b border-hub-line py-8">
      <div className="hub-shell">
        <HubSectionHead
          title={t("hub.tabNotices")}
          count={t("hub.noticeCount").replace("{n}", String(notices.length))}
          sub={t("hub.noticeSub")}
          viewAllHref={`${hubBase()}notice/`}
          viewAllLabel={t("hub.viewAll")}
        />

        {slides.length > 0 && (
          <div
            className="relative"
            onMouseEnter={() => (pausedRef.current = true)}
            onMouseLeave={() => (pausedRef.current = false)}
            onFocus={() => (pausedRef.current = true)}
            onBlur={() => (pausedRef.current = false)}
          >
            <div className="overflow-hidden rounded-[18px]">
              <div
                className="hub-carousel-track"
                style={{ transform: `translateX(-${safeIndex * 100}%)` }}
                role="region"
                aria-label={t("hub.tabNotices")}
              >
                {slides.map((n, i) => (
                  <button
                    key={n.id}
                    type="button"
                    data-featured-notice={i === 0 ? "" : undefined}
                    aria-hidden={i !== safeIndex}
                    tabIndex={i === safeIndex ? 0 : -1}
                    inert={i !== safeIndex}
                    onClick={() => openEntry(n)}
                    className={`hub-banner-slide s${(i % 3) + 1}`}
                  >
                    <span className="relative z-[2] flex max-w-[560px] flex-col gap-2 text-left">
                      <span className="text-[13px] font-bold tracking-[-0.01em] text-hub-accent">
                        {n.pinned ? t("hub.noticePinned") : categoryLabel(n.category, lang)}
                        {isNew(n.date) ? " · NEW" : ""} · {formatDate(n.date)}
                      </span>
                      <span className="text-[clamp(20px,3vw,28px)] font-extrabold leading-[1.28] tracking-[-0.03em] text-white">
                        {n.title}
                      </span>
                      {n.summary ? (
                        <span className="line-clamp-2 text-sm leading-relaxed text-white/80">{n.summary}</span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-[13.5px] font-bold text-white">
                        {t("hub.noticeReadMore")}
                      </span>
                    </span>
                    <span className="hub-banner-visual" aria-hidden>
                      <span className="hub-banner-big">{bannerBig(n, lang)}</span>
                      <span className="hub-banner-big-label">
                        {(categoryLabel(n.category, lang) || t("hub.tabNotices")).toUpperCase()}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {slides.length > 1 && (
              <>
            <button
              type="button"
              aria-label={t("hub.noticePrev")}
              onClick={() => go(safeIndex - 1)}
              className="absolute left-3 top-1/2 z-[5] grid size-[38px] -translate-y-1/2 place-items-center rounded-full border border-hub-line bg-white/95 text-xl leading-none text-hub-text shadow-[0_4px_14px_rgb(20_20_19/0.14)] transition-transform hover:scale-105"
            >
              <span aria-hidden>‹</span>
            </button>
            <button
              type="button"
              aria-label={t("hub.noticeNext")}
              onClick={() => go(safeIndex + 1)}
              className="absolute right-3 top-1/2 z-[5] grid size-[38px] -translate-y-1/2 place-items-center rounded-full border border-hub-line bg-white/95 text-xl leading-none text-hub-text shadow-[0_4px_14px_rgb(20_20_19/0.14)] transition-transform hover:scale-105"
            >
              <span aria-hidden>›</span>
            </button>
            <div
              data-carousel-dots
              className="absolute bottom-3.5 left-1/2 z-[6] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-hub-text/35 px-2.5 py-1.5 backdrop-blur"
              aria-label={t("hub.tabNotices")}
            >
              {slides.map((n, i) => (
                <button
                  key={n.id}
                  type="button"
                  aria-label={t("hub.noticeSlide").replace("{n}", String(i + 1))}
                  aria-current={i === safeIndex}
                  onClick={() => go(i)}
                  className={`h-2 rounded-full transition-all ${i === safeIndex ? "w-5 bg-hub-accent" : "w-2 bg-white/60 hover:bg-white"}`}
                />
              ))}
            </div>
              </>
            )}
          </div>
        )}

        {list.length > 0 && (
          <ul className="mt-5 divide-y divide-hub-line border-t border-hub-line">
            {(showAll ? list : list.slice(0, LIST_PAGE)).map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => openEntry(n)}
                  className="group flex w-full items-center gap-4 py-4 text-left transition-colors hover:bg-black/[0.02]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span
                        className={
                          isMaintenance(n.category)
                            ? "rounded-md bg-rose-50 px-2 py-0.5 text-rose-700"
                            : "rounded-md bg-neutral-100 px-2 py-0.5 text-neutral-600"
                        }
                      >
                        {categoryLabel(n.category, lang)}
                      </span>
                      <span>{formatDate(n.date)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {n.pinned && <IconPin className="h-3.5 w-3.5 shrink-0 text-hub-accent" aria-hidden />}
                      <span className="line-clamp-2 text-[15px] font-bold leading-relaxed text-hub-text">
                        {n.title}
                      </span>
                      {isNew(n.date) && (
                        <span className="shrink-0 rounded-full bg-hub-text px-1.5 py-px text-[10px] font-extrabold text-hub-accent">
                          NEW
                        </span>
                      )}
                    </span>
                  </span>
                  <IconArrow className="h-4 w-4 shrink-0 -rotate-45 text-neutral-500 transition-transform group-hover:translate-x-0.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.length > LIST_PAGE && (
          <button
            type="button"
            data-notices-more
            onClick={() => setShowAll((v) => !v)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-hub-line py-3 text-xs font-medium text-neutral-600 transition hover:bg-black/[0.02]"
          >
            {showAll ? t("hub.noticeLess") : `${t("hub.noticeMore")} (${list.length - LIST_PAGE})`}
          </button>
        )}
      </div>
    </section>
  );
}
