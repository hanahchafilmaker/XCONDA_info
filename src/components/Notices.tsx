import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, useLang } from "../i18n";
import { EntryLink, EntryText, HubSectionHead } from "./common";
import EntryListDialog from "./EntryListDialog";
import { hubBase } from "../seo";

/** 시안: 홈에는 상위 3건 캐러셀만 둡니다. 나머지 공지는 「전체 보기」 목록에서 봅니다. */
const SLIDES = 3;

/**
 * 배너 오른쪽 큰 글자 (시안의 500 · 4K · TEAM 자리).
 * 제목에서 해상도 → 크레딧 수 → 버전 → 짧은 영문 이름 순으로 고릅니다. 긴 태그는 184px 칸에서
 * 줄이 갈라지므로 쓰지 않습니다.
 */
function bannerBig(entry: Entry): string {
  const title = entry.title;
  const hit =
    /\b\d+K\b/i.exec(title)?.[0] ??
    /(?:크레딧|credits?)\s*(\d{2,5})\b/i.exec(title)?.[1] ??
    /\b(\d{2,5})\s*(?:크레딧|(?:welcome\s+)?credits?)/i.exec(title)?.[1] ??
    /\bV?\d+\.\d+\b/i.exec(title)?.[0] ??
    /\b(?!AI\b)[A-Z]{2,6}\b/.exec(title)?.[0];
  return (hit ?? "X").toUpperCase();
}

export default function Notices() {
  const { t, lang } = useLang();
  const { notices, openEntry } = useContent();
  const [index, setIndex] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const pausedRef = useRef(false);
  const draggingRef = useRef(false);

  const slides = notices.slice(0, SLIDES);
  const safeIndex = slides.length ? index % slides.length : 0;

  // 스와이프/드래그(Embla) — 화살표·도트·자동 재생은 기존 동작 그대로 둡니다.
  // loop 로 마지막→첫 슬라이드도 기존처럼 이어집니다. 드래그 뒤 클릭은 Embla 가 막습니다.
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: slides.length > 1,
    watchDrag: slides.length > 1,
  });

  const go = useCallback(
    (next: number) => {
      if (!slides.length || !emblaApi) return;
      emblaApi.scrollTo(((next % slides.length) + slides.length) % slides.length);
    },
    [emblaApi, slides.length],
  );

  // Embla 가 고른 슬라이드를 도트·tabIndex·aria 상태와 맞춥니다.
  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  // 자동 재생 4.5초 — 호버·포커스·드래그 중에는 멈추고, reduced-motion 에서는 켜지 않습니다.
  useEffect(() => {
    if (!emblaApi || slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!pausedRef.current && !draggingRef.current) emblaApi.scrollNext();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [emblaApi, slides.length]);

  if (!notices.length) {
    return (
      <section id="notices" className="hub-shell">
        <div className="border-b border-hub-line pb-[38px] pt-[30px]">
          <HubSectionHead title={t("hub.tabNotices")} />
          <p className="text-sm text-neutral-500">{t("hub.noticeEmpty")}</p>
        </div>
      </section>
    );
  }

  return (
    <section id="notices" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={t("hub.tabNotices")}
          count={t("hub.noticeCount").replace("{n}", String(notices.length))}
          viewAllHref={`${hubBase()}notice/`}
          viewAllLabel={t("hub.viewAll")}
          onViewAll={() => setListOpen(true)}
        />

        {slides.length > 0 && (
          <div
            className="relative"
            onMouseEnter={() => (pausedRef.current = true)}
            onMouseLeave={() => (pausedRef.current = false)}
            onFocus={() => (pausedRef.current = true)}
            onBlur={() => (pausedRef.current = false)}
            onPointerDown={() => (draggingRef.current = true)}
            onPointerUp={() => (draggingRef.current = false)}
            onPointerCancel={() => (draggingRef.current = false)}
          >
            <div
              ref={emblaRef}
              className="overflow-hidden rounded-[22px] shadow-[0_12px_32px_rgb(20_20_19/0.12)]"
            >
              <div
                className="hub-carousel-track"
                role="region"
                aria-label={t("hub.tabNotices")}
                onDragStart={(event) => event.preventDefault()}
              >
                {slides.map((n, i) => (
                  <EntryLink
                    key={n.id}
                    entry={n}
                    data-featured-notice={i === 0 ? "" : undefined}
                    aria-hidden={i !== safeIndex}
                    tabIndex={i === safeIndex ? 0 : -1}
                    inert={i !== safeIndex}
                    onOpen={() => openEntry(n)}
                    className={`hub-banner-slide s${(i % 3) + 1}`}
                  >
                    <span className="relative z-[2] flex max-w-[560px] flex-col gap-2 text-left">
                      <span className="text-[13px] font-bold tracking-[-0.01em] text-hub-accent">
                        {n.pinned ? t("hub.noticePinned") : categoryLabel(n.category, lang)}
                        {isNew(n.date) ? " · NEW" : ""} · {formatDate(n.date)}
                      </span>
                      <span className="text-[clamp(20px,3vw,28px)] font-extrabold leading-[1.28] tracking-[-0.03em] text-white">
                        <EntryText entry={n} field="title" />
                      </span>
                      {n.summary ? (
                        <span className="line-clamp-2 text-sm leading-relaxed text-white/80"><EntryText entry={n} field="summary" /></span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-[13.5px] font-bold text-white">
                        {t("hub.noticeReadMore")}
                      </span>
                    </span>
                    <span className="hub-banner-visual" aria-hidden>
                      <span className="hub-banner-big" data-long={bannerBig(n).length > 4 || undefined}>{bannerBig(n)}</span>
                      <span className="hub-banner-big-label">
                        {(categoryLabel(n.category, lang) || t("hub.tabNotices")).toUpperCase()}
                      </span>
                    </span>
                  </EntryLink>
                ))}
              </div>
            </div>
            {slides.length > 1 && (
              <>
            <button
              type="button"
              aria-label={t("hub.noticePrev")}
              onClick={() => go(safeIndex - 1)}
              className="hub-carousel-arrow left-3 min-[561px]:-left-3.5"
            >
              <span aria-hidden>‹</span>
            </button>
            <button
              type="button"
              aria-label={t("hub.noticeNext")}
              onClick={() => go(safeIndex + 1)}
              className="hub-carousel-arrow right-3 min-[561px]:-right-3.5"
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

        <EntryListDialog title={t("hub.bottomNotice")} entries={notices} open={listOpen} onClose={() => setListOpen(false)} />
      </div>
    </section>
  );
}
