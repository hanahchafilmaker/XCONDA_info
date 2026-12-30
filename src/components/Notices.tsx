import { useCallback, useEffect, useRef, useState } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, UiLabel, useLang } from "../i18n";
import { EntryLink, EntryText, HubSectionHead } from "./common";
import { bannerCopy } from "../content/bannerCopy";
import { siteAssetUrl } from "../content/siteAssets";
import { LogoMark } from "./volt";
import EntryListDialog from "./EntryListDialog";
import { hubBase } from "../seo";

/** 시안: 홈에는 상위 3건 캐러셀만 둡니다. 나머지 공지는 「전체 보기」 목록에서 봅니다. */
const SLIDES = 3;

/** 저장소 안 표지(`assets/…`)는 글 주소(/notice/…)에서 열려도 읽히게 절대 주소로 풉니다. */
const assetSrc = (src?: string) => (src && /^\.?\/?assets\//.test(src) ? siteAssetUrl(src) : src);

/**
 * 배너 전용 배경 — 표지에서 글자를 빼고 가로로 길게 다시 만든 그림(1896×640, 왼쪽은 문구 자리).
 * 새 공지는 `assets/img/banners/` 에 그림을 넣고 여기에 슬러그만 더하면 됩니다.
 */
const BANNER_ART = new Set([
  "seedance-26-4k-pixverse-v7",
  "welcome-credit-resume",
  "kocca-ai-webdrama-showcase",
  "xconda-workspace-beta-open",
]);

/**
 * 배너 배경 그림 — 배너 전체에 깔고 문구를 그 위에 올립니다.
 * 전용 배경이 없는 공지는 표지를 흐리게 전체에 깔고, 오른쪽에 원본을 경계 없이 녹여 얹습니다.
 * 그림이 없거나 못 불러오면 로고 그래픽입니다.
 */
function BannerArt({ entry }: { entry: Entry }) {
  const art = entry.slug && BANNER_ART.has(entry.slug) ? siteAssetUrl(`assets/img/banners/${entry.slug}.jpg`) : undefined;
  const sources = [art, assetSrc(entry.cover), assetSrc(entry.coverFallback), entry.ogImage].filter(
    (src): src is string => Boolean(src),
  );
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((item) => !failed.includes(item));
  if (!src) {
    return (
      <span className="hub-banner-art is-fallback" data-banner-fallback aria-hidden>
        <LogoMark variant="brand" className="h-24 w-auto" />
      </span>
    );
  }
  const wide = src === art;
  return (
    <span className={`hub-banner-art ${wide ? "is-wide" : "is-cover"}`} aria-hidden>
      {wide ? null : <img src={src} alt="" className="hub-banner-backdrop" />}
      <img
        src={src}
        alt=""
        data-banner-image
        className="hub-banner-image"
        onError={() => setFailed((prev) => [...prev, src])}
      />
    </span>
  );
}

export default function Notices() {
  const { t, lang } = useLang();
  const { notices, openEntry } = useContent();
  const [index, setIndex] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);

  const slides = notices.slice(0, SLIDES);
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
      <section id="notices" className="hub-shell">
        <div className="border-b border-hub-line pb-[38px] pt-[30px]">
          <HubSectionHead title={<UiLabel k="hub.tabNotices" />} />
          <p className="text-sm text-neutral-500">{t("hub.noticeEmpty")}</p>
        </div>
      </section>
    );
  }

  return (
    <section id="notices" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabNotices" />}
          count={t("hub.noticeCount").replace("{n}", String(notices.length))}
          viewAllHref={`${hubBase()}notice/`}
          viewAllLabel={<UiLabel k="hub.viewAll" />}
          onViewAll={() => setListOpen(true)}
        />

        {slides.length > 0 && (
          <div
            className="relative"
            onMouseEnter={() => (pausedRef.current = true)}
            onMouseLeave={() => (pausedRef.current = false)}
            onFocus={() => (pausedRef.current = true)}
            onBlur={() => (pausedRef.current = false)}
          >
            <div className="overflow-hidden rounded-[22px] shadow-[0_12px_32px_rgb(20_20_19/0.12)]">
              <div
                className="hub-carousel-track"
                style={{ transform: `translateX(-${safeIndex * 100}%)` }}
                role="region"
                aria-label={t("hub.tabNotices")}
              >
                {slides.map((n, i) => {
                  // 배너에서만 짧은 문구 — 목록·글 창·검색은 원래 제목 그대로입니다.
                  const copy = bannerCopy(lang === "ko" ? n : { title: n.title, summary: n.summary });
                  return (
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
                    <BannerArt entry={n} />
                    <span className="hub-banner-copy relative z-[2] flex min-w-0 max-w-[560px] flex-1 flex-col gap-2 text-left">
                      <span className="text-[13px] font-bold tracking-[-0.01em] text-hub-accent">
                        {n.pinned ? t("hub.noticePinned") : categoryLabel(n.category, lang)}
                        {isNew(n.date) ? " · NEW" : ""} · {formatDate(n.date)}
                      </span>
                      <span className="text-[clamp(20px,3vw,28px)] font-extrabold leading-[1.28] tracking-[-0.03em] text-white [text-wrap:balance]">
                        <EntryText entry={{ ...n, title: copy.title }} field="title" />
                      </span>
                      {copy.subtitle ? (
                        <span className="line-clamp-2 text-sm leading-relaxed text-white/80"><EntryText entry={{ ...n, summary: copy.subtitle }} field="summary" /></span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-[13.5px] font-bold text-white">
                        {t("hub.noticeReadMore")}
                      </span>
                    </span>
                  </EntryLink>
                  );
                })}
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

        <EntryListDialog title={<UiLabel k="hub.bottomNotice" />} entries={notices} open={listOpen} onClose={() => setListOpen(false)} />
      </div>
    </section>
  );
}
