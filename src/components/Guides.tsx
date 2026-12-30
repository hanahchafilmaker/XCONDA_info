import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "../utils/cn";
import { TOOLS, TOOL_GROUPS } from "../content/tools";
import { FEATURED_GUIDES } from "../content/featuredGuides";
import { sectionPageFromPathname } from "../content/seo";
import { formatDate, isNew } from "../notion";
import {
  CURRENT_GUIDE_DOCUMENT_COUNT,
  CURRENT_GUIDE_VIDEO_COUNT,
  DRIVE_GUIDE_UPDATED,
} from "../content/driveGuides";
import { htmlGuideUrl } from "../content/htmlGuides";
import { getToolVideo } from "../content/toolVideos";
import { groupLabel, localizeTool, UiLabel, useLang } from "../i18n";
import { useContent } from "../content/ContentContext";
import { hubBase } from "../seo";
import { EntryLink, HubSectionHead } from "./common";
import { IconClose, Tabs } from "./volt";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

type Group = (typeof TOOL_GROUPS)[number];

export default function Guides() {
  const { t, lang, target } = useLang();
  const [group, setGroup] = useState<Group>("전체");
  const [activeSlug, setActiveSlug] = useState(TOOLS[0].slug);
  // null = closed. The slug is captured on open so the popup keeps playing
  // the video the user asked for even if the background tool changes.
  const [videoSlug, setVideoSlug] = useState<string | null>(null);

  const tools = useMemo(() => TOOLS.map((tool) => localizeTool(tool, lang)), [lang]);
  const filtered = useMemo(
    () => tools.filter((tool) => (group === "전체" ? true : tool.group === group)),
    [tools, group],
  );
  const active = filtered.find((tool) => tool.slug === activeSlug) ?? filtered[0] ?? tools[0];
  const guideUrl = htmlGuideUrl(active.slug, target);
  const videoUrl = getToolVideo(active.slug, target);
  const popupTool = videoSlug ? tools.find((tool) => tool.slug === videoSlug) : undefined;
  const popupVideoUrl = videoSlug ? getToolVideo(videoSlug, target) : undefined;

  const pickGroup = (g: Group) => {
    setGroup(g);
    const next = tools.filter((tool) => (g === "전체" ? true : tool.group === g));
    if (next.length && !next.some((tool) => tool.slug === activeSlug)) setActiveSlug(next[0].slug);
  };

  const { entries, openEntry, openTool } = useContent();
  // `/guide/` 주소로 들어온 사람은 전체 가이드를 찾는 중이므로 처음부터 펼칩니다.
  const [showTools, setShowTools] = useState(
    () => sectionPageFromPathname(window.location.pathname)?.anchor === "guides",
  );
  const cards = useMemo(() => {
    const bySlug = new Map(entries.map((entry) => [entry.slug, entry]));
    return FEATURED_GUIDES.map((guide) => ({ guide, entry: bySlug.get(guide.slug) }))
      .filter(({ guide, entry }) => entry || guide.tool);
  }, [entries]);
  return (
    <section
      id="guides"
      data-current-guide-count={CURRENT_GUIDE_DOCUMENT_COUNT}
      data-current-video-count={CURRENT_GUIDE_VIDEO_COUNT}
      className="hub-shell"
    >
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabGuides" />}
          count={t("hub.guideCount")}
          sub={t("hub.guideSub")}
          viewAllHref={`${hubBase()}guide/`}
          viewAllLabel={showTools ? t("hub.guideCollapse") : <UiLabel k="hub.viewAll" />}
          viewAllExpanded={showTools}
          onViewAll={() => setShowTools((value) => !value)}
        />

        <div className="grid grid-cols-1 gap-x-4 gap-y-6 min-[561px]:grid-cols-2 min-[761px]:grid-cols-4">
          {cards.map(({ guide, entry }) => (
            <EntryLink
              key={guide.slug}
              // 글이 아직 없으면 툴 가이드 주소(#post=tool-…)를 둡니다.
              entry={entry ?? { id: `tool-${guide.tool}`, type: "guide" }}
              data-guide-card={guide.slug}
              data-tool-card={guide.tool}
              onOpen={() => (entry ? openEntry(entry) : guide.tool && openTool(guide.tool))}
              className="group flex min-w-0 flex-col text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
            >
              <span className={`hub-guide-cover c-${guide.cover}`}>
                {entry && isNew(entry.date) && (
                  <span className="absolute left-2 top-2 rounded-md bg-hub-accent px-[7px] py-0.5 text-[10px] font-black tracking-[0.04em] text-hub-text shadow-[0_2px_8px_rgb(20_20_19/0.28)]">
                    NEW
                  </span>
                )}
                {guide.tags[lang].map((tag) => (
                  <span key={tag} className="hub-guide-hash">#{tag}</span>
                ))}
              </span>
              <span className="mb-1.5 line-clamp-2 text-[14.5px] font-bold leading-[1.42] tracking-[-0.015em] text-hub-text">
                {guide.title[lang]}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-[#5f5b54]">
                <span>{guide.label[lang]}</span>
                {entry && <time dateTime={entry.date}>{formatDate(entry.date)}</time>}
              </span>
            </EntryLink>
          ))}
        </div>

        {/* 「전체 보기」 — 툴 19개의 현재 가이드·영상 탐색기를 제자리에서 펼칩니다. */}
        {showTools && (
        <div id="guides-all" className="mt-10 border-t border-hub-line pt-8">
        <div>
          <Tabs
            label={t("nav.tools")}
            value={group}
            onChange={pickGroup}
            items={TOOL_GROUPS.map((g) => ({ id: g, label: groupLabel(g, lang) }))}

          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-6">
          {/* tool list (desktop) */}
          <nav aria-label={t("nav.tools")} className="hidden max-h-[640px] overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-2 lg:sticky lg:top-24 lg:block lg:self-start">
            <ul className="space-y-0.5">
              {filtered.map((g) => (
                <li key={g.slug}>
                  <button
                    onClick={() => setActiveSlug(g.slug)}
                    aria-current={active.slug === g.slug ? "true" : undefined}
                    className={cn(
                      "w-full rounded-lg px-3 py-3 text-left text-[13px] font-medium transition-colors",
                      active.slug === g.slug
                        ? "bg-white text-neutral-950 shadow-sm ring-1 ring-neutral-200"
                        : "text-neutral-600 hover:bg-white hover:text-black",
                    )}
                  >
                    <span className="notranslate">{g.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* tool switcher (mobile) */}
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:hidden">
            {filtered.map((g) => (
              <button
                key={g.slug}
                aria-current={active.slug === g.slug ? "true" : undefined}
                onClick={() => setActiveSlug(g.slug)}
                className={cn(
                  "shrink-0 rounded-lg border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  g.slug === active.slug ? "border-black bg-black text-white" : "border-black/10 text-neutral-500",
                )}
              >
                <span className="notranslate">{g.name}</span>
              </button>
            ))}
          </div>

          {/* The whole tool detail is the sanitized current HTML. */}
          <article
            key={active.slug}
            data-current-guide-slug={active.slug}
            data-current-guide-target={target}
            className="anim-fade min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5">
              <h3 className="min-w-0 truncate text-sm font-bold text-neutral-950">
                <span className="notranslate">{active.name}</span>
              </h3>
              {videoUrl && (
                <button
                  type="button"
                  data-guide-video-button={active.slug}
                  aria-haspopup="dialog"
                  aria-label={`${active.name} — ${t("v.guides.watchVideo")}`}
                  onClick={() => setVideoSlug(active.slug)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-neutral-950 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-neutral-800 active:scale-95"
                >
                  <Play className="h-4 w-4 fill-white text-white" aria-hidden />
                  {t("v.guides.watchVideo")}
                </button>
              )}
            </div>
            {guideUrl ? (
              <iframe
                key={guideUrl}
                data-html-guide={active.slug}
                src={guideUrl}
                title={`${active.name} — ${DRIVE_GUIDE_UPDATED} current guide`}
                aria-label={`${active.name} 현재 가이드`}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="block h-[min(82dvh,1100px)] min-h-[620px] w-full border-0 bg-white"
              />
            ) : (
              <p className="p-8 text-sm text-neutral-600">현재 가이드를 찾지 못했습니다.</p>
            )}
          </article>
        </div>
        </div>
        )}
      </div>

      {/* Guide video popup — same-origin MP4, KO clip for KO, EN clip otherwise. */}
      <Dialog open={videoSlug !== null} onOpenChange={(open) => { if (!open) setVideoSlug(null); }}>
        {videoSlug && popupTool && popupVideoUrl && (
          <DialogContent data-guide-video-dialog className="max-w-4xl p-0">
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <DialogTitle className="min-w-0 truncate text-base font-bold text-neutral-950">
                <span className="notranslate">{popupTool.name}</span> — {t("v.guides.video")}
              </DialogTitle>
              <DialogClose asChild>
                <Button variant="ghost" size="icon" data-guide-video-close aria-label={t("common.close")}>
                  <IconClose className="size-4" />
                </Button>
              </DialogClose>
            </div>
            <DialogDescription className="sr-only">{t("v.guides.videoDialogHint")}</DialogDescription>
            <div className="px-5 pb-5">
              <video
                key={popupVideoUrl}
                data-guide-video={videoSlug}
                src={popupVideoUrl}
                controls
                autoPlay
                playsInline
                preload="metadata"
                aria-label={`${popupTool.name} — ${t("v.guides.video")}`}
                className="aspect-video w-full rounded-xl bg-black"
              />
            </div>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
