import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, UiLabel, useLang } from "../i18n";
import { EntryLink, EntryText, HubSection } from "./common";
import { bannerCopy } from "../content/bannerCopy";
import { siteAssetUrl } from "../content/siteAssets";
import { isStepEntry, stepHtmlLang, stepLang } from "../content/stepGuides";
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
  "xconda-skill-set",
  "seedance-26-4k-pixverse-v7",
  "welcome-credit-resume",
  "kocca-ai-webdrama-showcase",
  "xconda-workspace-beta-open",
]);

/** 공지 뒤에 함께 넘기는 블로그 글: 스킬 무료 배포. 빼려면 PROMO_SLUG 를 빈 글자로 바꾸면 됩니다. */
const PROMO_SLUG = "xconda-skill-set";
const PROMO_COPY = {
  ko: { label: "무료 배포", title: "사진·영상용 AI 스킬 무료 배포", subtitle: "플렉스보드용 스킬과 영상 프롬프트 편집기를 Claude에 넣어 쓰세요" },
  en: { label: "Free download", title: "Free AI image and video skills", subtitle: "A Flex Board skill and a video prompt editor for Claude" },
  ja: { label: "無料配布", title: "写真・動画用AIスキルを無料配布", subtitle: "Flex Board用のスキルと動画プロンプトエディターをClaudeに入れて使えます" },
  zh: { label: "免费发布", title: "图片和视频 AI 技能免费下载", subtitle: "把 Flex Board 技能和视频提示词编辑器放进 Claude 使用" },
};

/**
 * 배너 배경 그림 — 배너 전체에 깔고 문구를 그 위에 올립니다.
 * 전용 배경이 없는 공지는 표지를 흐리게 전체에 깔고, 오른쪽에 원본을 경계 없이 녹여 얹습니다.
 * 그림이 없거나 못 불러오면 로고 그래픽입니다.
 */
function BannerArt({ entry }: { entry: Entry }) {
  const art = entry.bannerArt ? siteAssetUrl(entry.bannerArt) : entry.slug && BANNER_ART.has(entry.slug) ? siteAssetUrl(`assets/img/banners/${entry.slug}.jpg`) : undefined;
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
  const { t, lang, target } = useLang();
  const { notices, entries, openEntry } = useContent();
  const [index, setIndex] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const pausedRef = useRef(false);
  const draggingRef = useRef(false);

  const promo = entries.find((e) => e.slug === PROMO_SLUG);
  // 공지 3건, 첫걸음 글, 스킬 무료 배포 순서
  const slides = [...notices.filter((n) => !isStepEntry(n)).slice(0, SLIDES), ...notices.filter(isStepEntry), ...(promo ? [promo] : [])];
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
      <HubSection id="notices" title={<UiLabel k="hub.tabNotices" />}>
        <p className="text-sm text-neutral-500">{t("hub.noticeEmpty")}</p>
      </HubSection>
    );
  }

  return (
    <HubSection
      id="notices"
      title={<UiLabel k="hub.tabNotices" />}
      count={<UiLabel k="hub.noticeCount" n={notices.length} />}
      viewAllHref={`${hubBase()}notice/`}
      viewAllLabel={<UiLabel k="hub.viewAll" />}
      onViewAll={() => setListOpen(true)}
    >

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
                {slides.map((n, i) => {
                  // 배너에서만 짧은 문구 — 목록·글 창·검색은 원래 제목 그대로입니다.
                  const promoCopy = n === promo ? PROMO_COPY[stepLang(target)] : null;
                  const copy = promoCopy ?? bannerCopy(lang === "ko" || isStepEntry(n) ? n : { title: n.title, summary: n.summary });
                  // 화면 언어로 이미 적은 문구는 자동 번역을 막습니다.
                  const shown = promoCopy ? { ...n, approvedText: true, textLang: stepHtmlLang(target) } : n;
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
                    <span className="hub-banner-copy relative z-[2] flex min-w-0 max-w-hub-copy flex-1 flex-col gap-2 text-left">
                      <span className="hub-banner-label">
                        {promoCopy ? promoCopy.label : <>{n.pinned ? <UiLabel k="hub.noticePinned" /> : categoryLabel(n.category, lang)}{isNew(n.date) ? " · NEW" : ""} · {formatDate(n.date)}</>}
                      </span>
                      <span className="hub-banner-title">
                        <EntryText entry={{ ...shown, title: copy.title }} field="title" />
                      </span>
                      {copy.subtitle ? (
                        <span className="hub-banner-sub line-clamp-2"><EntryText entry={{ ...shown, summary: copy.subtitle }} field="summary" /></span>
                      ) : null}
                      <span className="hub-banner-more">
                        <UiLabel k="hub.noticeReadMore" />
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
    </HubSection>
  );
}
