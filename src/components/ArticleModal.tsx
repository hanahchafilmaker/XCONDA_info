import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CalendarDays, Link2, X, Pin } from "lucide-react";
import { useContent } from "../content/ContentContext";
import { useChatDockWidth } from "../content/chatDock";
import { categoryLabel, changeLabel, useLang } from "../i18n";
import type { Block } from "../content/types";
import { cleanFaqBlocks } from "../content/body";
import { fetchBlocks, formatDate } from "../notion";
import { Blocks, Byline, CategoryBadge, EntryText, NewBadge, RichText, SmartImage, TypeLabel, youTubeEmbed } from "./common";
import { isNew } from "../notion";
import { cn } from "../utils/cn";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { htmlGuideLabels, htmlGuideUrl } from "../content/htmlGuides";
import { getToolVideo } from "../content/toolVideos";
import { hubAbsolute, shareUrlFor } from "../seo";
import { siteAssetUrl } from "../content/siteAssets";
import { productLinks } from "../content/cta";
import { isEndedTitle } from "../content/seo";
import { DRIVE_GUIDE_UPDATED } from "../content/driveGuides";

/**
 * 제품 사이트 링크(관련 툴 · 시작 · 요금). 정적 페이지(scripts/build-seo.mjs)와 같은
 * 함수(src/content/cta.js)로 주소를 만들어 UTM 이 어긋나지 않게 합니다.
 */
function ProductLinks({ lang, tool, title, placement, pricingOnly = false }: { lang: string; tool?: string; title: string; placement: "top" | "bottom"; pricingOnly?: boolean }) {
  const { label, links: all } = productLinks({ lang, tool, title, placement });
  const links = pricingOnly ? all.filter((link) => link.kind === "pricing") : all;
  return (
    <nav aria-label={label} data-cta={placement} className={cn("notranslate flex flex-wrap gap-2", pricingOnly ? "" : placement === "top" ? "mt-5" : "mt-10")}>
      {links.map((link, i) => (
        <a
          key={link.kind}
          href={link.href}
          data-cta-kind={link.kind}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition active:scale-95",
            i === 0 && !pricingOnly ? "border-black bg-black text-white hover:opacity-80" : "border-black/20 text-neutral-800 hover:border-black"
          )}
        >
          <RichText value={link.label} />
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      ))}
    </nav>
  );
}

/** 이보다 긴 글만 버튼을 위·아래에 둘 다 둡니다. 짧은 글은 한 화면에 같은 버튼이 두 번 보입니다. */
const LONG_ARTICLE_CHARS = 900;

/** 본문 글자 수(대략). 블록 모양이 여러 가지라 안쪽의 text 값만 모두 더합니다. */
function textLength(value: unknown): number {
  if (typeof value === "string") return value.length;
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + textLength(item), 0);
  if (value && typeof value === "object")
    return Object.entries(value).reduce((sum, [key, item]) => (/^(id|type|href|url|src|color|lang|language)$/.test(key) ? sum : sum + textLength(item)), 0);
  return 0;
}

/** 글의 주 버튼(스튜디오에서 해보기 등)이 이미 Xconda 로 가는지 */
const isXcondaUrl = (url?: string) => Boolean(url && /^https?:\/\/(?:www\.)?xconda\.ai(?:[/?#]|$)/i.test(url));

const KIND_TONE = {
  New: "border-emerald-400/25 bg-emerald-400/10 text-emerald-800",
  Improved: "border-sky-400/25 bg-sky-400/10 text-sky-800",
  Fixed: "border-volt-400/35 bg-volt-400/10 text-volt-300",
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';
/**
 * 글 표지처럼 저장소 안에 있는 이미지(`assets/…`)를 **지금 주소에서 읽히는 절대 주소**로 풀어 줍니다.
 * -----------------------------------------------------------------------------
 * 표지 주소는 `assets/img/covers/…` 처럼 슬래시 없이 시작하는 상대 주소입니다. 글 모달은
 * 주소가 `/notice/{slug}/` 로 바뀐 뒤에 그려지므로, 그대로 두면 브라우저가
 * `/notice/{slug}/assets/img/covers/…` 로 요청해 404 가 되고 표지 자리에 빈 아이콘이 뜹니다
 * (홈에서 글을 열 때도, 글 주소로 바로 들어올 때도 같습니다 — 2026-12-03 실측).
 * 이미 절대 주소(노션·미디어 서버)인 것은 건드리지 않습니다.
 */
const assetSrc = (src?: string) => (src && /^\.?\/?assets\//.test(src) ? siteAssetUrl(src) : src);

const visibleFocusables = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);

export default function ArticleModal() {
  const { t, lang, target } = useLang();
  const { active, activeToolSlug, closeEntry, endpoint, entries, openEntry } = useContent();
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const modalGuideUrl = activeToolSlug ? htmlGuideUrl(activeToolSlug, target) : undefined;
  const modalVideoUrl = activeToolSlug ? getToolVideo(activeToolSlug, target) : undefined;
  const focusKey = activeToolSlug ?? active?.id;
  const labels = htmlGuideLabels[target];
  // 챗봇이 오른쪽에 도킹해 있으면 글 상세는 패널을 덮지 않고 "허브 글 옆"에 뜹니다.
  // 그때는 모달이 화면 전체를 덮지 않으므로 aria-modal 을 빼고, 포커스 가둠 범위는 [챗봇 패널, 글 상세]로 넓힙니다.
  // Esc 는 패널 안에서 누른 것만 챗봇에 넘깁니다.
  const chatDocked = useChatDockWidth() > 0;
  const chatDockedRef = useRef(false);
  chatDockedRef.current = chatDocked;

  useEffect(() => {
    if (!active) return;
    setBlocks(active.blocks ?? null);
    scrollRef.current?.scrollTo({ top: 0 });
    if (!active.blocks && active.remote && endpoint) {
      setLoading(true);
      fetchBlocks(endpoint, active.id)
        .then(setBlocks)
        .catch(() => setBlocks([]))
        .finally(() => setLoading(false));
    }
  }, [active, endpoint]);

  useEffect(() => {
    if (!focusKey) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // 챗봇이 이 Esc 를 이미 처리했다면(패널이 닫혔다면) 글 상세까지 닫지 않습니다.
        if (event.defaultPrevented) return;
        // 도킹 중에는 패널 안에서 누른 Esc 가 글 상세까지 닫지 않게 합니다(챗봇이 닫습니다).
        // 패널이 먼저 닫혀 DOM 에서 사라질 수 있으므로, 대상 판별은 dispatch 시점의 경로로 합니다.
        const fromChat = event
          .composedPath()
          .some((node) => node instanceof Element && node.matches('[data-testid="chat-panel"]'));
        if (chatDockedRef.current && fromChat) return;
        closeEntry();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      // 도킹 중에는 패널과 글 상세 사이를 오갈 수 있어야 하고, 배경 본문(뒤에 가려진 허브)으로는 나가면 안 됩니다.
      // DOM 순서는 챗봇 패널 → 글 상세이므로 그 순서대로 한 줄로 이어 가둡니다.
      const panel = chatDockedRef.current
        ? document.querySelector<HTMLElement>('[data-testid="chat-panel"]')
        : null;
      const controls = panel
        ? [...visibleFocusables(panel), ...visibleFocusables(dialogRef.current)]
        : visibleFocusables(dialogRef.current);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [focusKey, closeEntry]);

  if (!active) return null;

  // 툴 사용법은 모두 길어서 항상 위에도 둡니다(툴마다 달라 보이지 않게).
  const isLong = active.type === "guide" || (!loading && textLength(blocks) >= LONG_ARTICLE_CHARS);
  // 주 버튼이 이미 Xconda 로 가면 같은 버튼을 또 두지 않고, 옆에 요금 보기만 붙입니다.
  const ownsXcondaCta = isXcondaUrl(active.url);

  const related = entries
    // 끝난 행사 글(제목에 「종료」)은 추천하지 않습니다 — 정적 페이지의 관련 글과 같은 기준.
    .filter((e) => e.id !== active.id && e.type === active.type && e.type !== "faq" && !isEndedTitle(e.title))
    .slice(0, 3);

  const share = async () => {
    // Tool-dialog links reopen the same current guide and selected language;
    // ordinary article links continue to use their canonical article URL.
    const url = modalGuideUrl && activeToolSlug
      ? `${hubAbsolute("")}?lang=${encodeURIComponent(target)}#post=${encodeURIComponent(`tool-${activeToolSlug}`)}`
      : shareUrlFor(active);
    setSharing(true);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      toast.success(t("common.linkCopied"), { id: "share-link" });
    } catch {
      toast.error(t("common.copyFailed"), { id: "share-link" });
    } finally {
      setSharing(false);
    }
  };

  return (
    <div role="dialog" aria-modal={chatDocked ? undefined : "true"} aria-labelledby={modalGuideUrl ? "manual-modal-title" : "article-title"} className="chat-dock-offset fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" aria-label={t("common.close")} tabIndex={-1} onClick={closeEntry} className="absolute inset-0 cursor-default bg-neutral-950/35 backdrop-blur-sm" />
      <div
        ref={dialogRef}
        className={cn(
          "anim-modal relative z-10 flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-black/10 bg-ink-900 shadow-2xl sm:rounded-2xl",
          modalGuideUrl ? "h-[94dvh] sm:h-[min(90dvh,900px)] sm:max-w-[980px]" : "sm:max-w-3xl",
        )}
      >
        {modalGuideUrl && <h2 id="manual-modal-title" className="sr-only">{active.title} — {labels.illustrated}</h2>}
        {/* Top bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-black/[0.06] px-4 py-3 sm:px-7">
          <div className="flex min-w-0 items-center gap-2">
            <TypeLabel type={active.type} />
            {active.category && !["공지", "Notice"].includes(active.category) && (
              <span className={modalGuideUrl ? "hidden sm:contents" : "contents"}>
                <CategoryBadge>{categoryLabel(active.category, lang)}</CategoryBadge>
              </span>
            )}
            {active.version && <span className="font-mono text-xs text-neutral-500">{active.version}</span>}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              data-modal-share
              onClick={share}
              disabled={sharing}
              aria-label={t("common.share")}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden />
              <span className={modalGuideUrl ? "sr-only min-[480px]:not-sr-only" : undefined}>{t("common.share")}</span>
            </Button>
            <button
              ref={closeRef}
              type="button"
              data-modal-close
              onClick={closeEntry}
              aria-label={t("common.close")}
              className="grid h-9 w-9 place-items-center rounded-full text-neutral-500 transition hover:bg-black/10 hover:text-black"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div id="original-guide" ref={scrollRef} className="min-h-0 overflow-y-auto overscroll-contain">
          {modalGuideUrl && (
            <section data-current-guide className="border-b border-black/[0.06] bg-neutral-50 px-4 py-6 sm:px-7">
              <div className="mx-auto max-w-4xl">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Xconda / CURRENT GUIDE · {DRIVE_GUIDE_UPDATED} · {labels.illustrated}
                </p>
                <h3 className="mt-2 text-xl font-bold tracking-tight text-neutral-950 notranslate">{active.title}</h3>
                {modalVideoUrl && (
                  <video
                    data-tool-video={activeToolSlug}
                    src={modalVideoUrl}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={`${active.title} 공식 영상 가이드`}
                    className="mt-5 aspect-video w-full rounded-xl bg-black"
                  />
                )}
                <div className="mt-5 overflow-hidden rounded-xl border border-neutral-200 bg-white">
                  <iframe
                    key={modalGuideUrl}
                    data-html-guide={activeToolSlug}
                    src={modalGuideUrl}
                    title={`${active.title} — ${labels.illustrated}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="block h-[min(70dvh,900px)] min-h-[520px] w-full border-0 bg-white"
                  />
                </div>
              </div>
            </section>
          )}

          {!modalGuideUrl && (() => {
            // Link 가 YouTube 영상이면 상단 커버 자리에 바로 재생할 수 있게 끼워 넣습니다.
            const ytEmbed = active.url ? youTubeEmbed(active.url) : null;
            if (ytEmbed) {
              return (
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <iframe
                    src={ytEmbed}
                    title={active.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="absolute inset-0 h-full w-full border-0"
                  />
                </div>
              );
            }
            return active.cover ? (
              <div data-article-cover className="relative aspect-[1200/630] w-full overflow-hidden bg-neutral-100">
                <SmartImage src={assetSrc(active.cover)} fallbackSrc={assetSrc(active.coverFallback)} alt={active.title} className="block h-full w-full object-contain" />
              </div>
            ) : null;
          })()}
          <article className="px-5 pb-10 pt-7 sm:px-10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              {active.pinned && (
                <span className="inline-flex items-center gap-1 text-volt-300">
                  <Pin className="h-3.5 w-3.5" /> {t("modal.pinnedNotice")}
                </span>
              )}
              {!active.id.startsWith("tool-") ? (
                <span className="inline-flex items-center gap-1.5 text-neutral-500">
                  <CalendarDays className="h-3.5 w-3.5" />
                  <Byline author={active.author} date={active.date} className="text-xs" />
                  {active.modified && <span className="text-xs text-neutral-500">{lang === "en" ? "Updated" : "수정"} {formatDate(active.modified)}</span>}
                </span>
              ) : null}
              {isNew(active.date) && active.type !== "faq" && !active.id.startsWith("tool-") && <NewBadge />}
            </div>
            <h2
              id="article-title"
              className={cn(
                "mt-3 text-balance text-2xl font-bold leading-snug tracking-[-0.03em] text-black sm:text-[2rem]",
                /* 툴 가이드는 제목이 제품명이므로 번역 대상에서 제외 */
                active.id.startsWith("tool-") && "notranslate"
              )}
            >
              <EntryText entry={active} field="title" />
            </h2>
            {active.summary && <p className="mt-3 text-pretty text-base leading-relaxed text-neutral-500"><EntryText entry={active} field="summary" /></p>}
            {isLong && <ProductLinks lang={String(target).slice(0, 2)} tool={active.tool} title={active.title} placement="top" />}

            {active.changes && active.changes.length > 0 && (
              <ul className="mt-6 space-y-2 rounded-none bg-black/[0.03] p-4 border border-black/[0.07]">
                {active.changes.map((c, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-neutral-800">
                    <span className={cn("mt-0.5 w-[68px] shrink-0 rounded-md border py-0.5 text-center text-[11px] font-medium", KIND_TONE[c.kind])}>{changeLabel(c.kind, lang)}</span>
                    {c.text}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-8">
              {loading ? (
                <div className="space-y-3" aria-label={t("modal.loadingAria")}>
                  {[100, 92, 96, 70, 88].map((w, i) => (
                    <div key={i} className="skeleton h-4 rounded" style={{ width: `${w}%` }} />
                  ))}
                  <div className="skeleton mt-4 h-40 w-full rounded-none" />
                </div>
              ) : blocks && blocks.length ? (
                <Blocks blocks={active.type === "faq" ? cleanFaqBlocks(blocks) : blocks} alt={active.title} />
              ) : null}
            </div>

            {active.tags.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-2">
                {active.tags.map((t) => (
                  <span key={t} className="rounded-full bg-black/[0.05] px-2.5 py-1 text-xs text-neutral-500">#{t}</span>
                ))}
              </div>
            )}

            {active.url && (
              <div className="mt-8 flex flex-wrap items-center gap-2">
              <a
                href={active.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-extrabold text-white transition hover:opacity-80 active:scale-95"
              >
                {active.type === "guide" ? t("modal.tryInStudio") : t("common.readMore")}
                <ArrowUpRight className="h-4 w-4" />
              </a>
              {ownsXcondaCta && <ProductLinks lang={String(target).slice(0, 2)} tool={active.tool} title={active.title} placement="bottom" pricingOnly />}
              </div>
            )}

            {related.length > 0 && (
              <div className="mt-12 border-t border-black/[0.06] pt-8">
                <p className="text-sm font-medium text-black">{t("modal.related")}</p>
                <ul className="mt-3 divide-y divide-black/[0.05]">
                  {related.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => openEntry(r)}
                        className="group flex w-full items-center justify-between gap-4 py-3 text-left"
                      >
                        <span className="truncate text-sm text-neutral-700 transition group-hover:text-black"><EntryText entry={r} field="title" /></span>
                        <span className="shrink-0 text-xs text-neutral-500">{formatDate(r.date)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!ownsXcondaCta && <ProductLinks lang={String(target).slice(0, 2)} tool={active.tool} title={active.title} placement="bottom" />}
          </article>
        </div>
      </div>
    </div>
  );
}
