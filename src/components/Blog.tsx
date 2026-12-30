import { useMemo, useState } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { FEATURED_GUIDES } from "../content/featuredGuides";
import { formatDate, isNew } from "../notion";
import { categoryLabel, UiLabel, useLang } from "../i18n";
import { Byline, EntryLink, EntryText, HubSectionHead, SmartImage } from "./common";
import EntryListDialog from "./EntryListDialog";
import { hubBase } from "../seo";

/** 시안: 가로 카드(썸네일 196px + 본문) 2열 그리드, 상위 6건. */
const PAGE = 6;
const GUIDE_SLUGS = new Set(FEATURED_GUIDES.map((guide) => guide.slug));

function BlogCard({ item, onOpen }: { item: Entry; onOpen: () => void }) {
  const { lang } = useLang();
  return (
    <article className="min-w-0">
      <EntryLink
        entry={item}
        onOpen={onOpen}
        className="group grid w-full grid-cols-[120px_minmax(0,1fr)] items-start gap-4 text-left transition duration-200 hover:-translate-y-0.5 sm:grid-cols-[196px_minmax(0,1fr)]"
      >
        <span className="relative block aspect-[16/10] shrink-0 overflow-hidden rounded-xl bg-[#eae7e0]">
          {item.cover ? (
            <SmartImage
              src={item.cover}
              fallbackSrc={item.coverFallback}
              alt={item.title}
              className="block h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center bg-hub-text text-[22px] font-extrabold text-hub-accent">
              X
            </span>
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="mb-1.5 line-clamp-2 text-base font-extrabold leading-[1.38] tracking-[-0.02em] text-hub-text">
            <EntryText entry={item} field="title" />
          </span>
          {item.summary ? (
            <span className="mb-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-[#6b6860]"><EntryText entry={item} field="summary" /></span>
          ) : null}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5f5b54]">
            {item.category && <span className="font-bold text-[#3f3d38]">{categoryLabel(item.category, lang)}</span>}
            {isNew(item.date) && (
              <span className="rounded-full bg-hub-text px-1.5 py-px text-[10px] font-extrabold text-white">
                NEW
              </span>
            )}
            <time dateTime={item.date}>{formatDate(item.date)}</time>
            {item.author && <Byline author={item.author} className="text-xs text-[#5f5b54]" />}
          </span>
        </span>
      </EntryLink>
    </article>
  );
}

export default function Blog() {
  const { t, lang } = useLang();
  const { blogs, openEntry } = useContent();
  const [listOpen, setListOpen] = useState(false);
  // 영어 홈은 글마다 한 섹션에만 둡니다 — 가이드 카드로 이미 보이는 글은 블로그 카드에서 뺍니다(MHW 2026-12-24 A-11).
  // 「전체 보기」 목록에는 그대로 있습니다. 한국어 홈은 허브 시안의 구성을 따릅니다.
  const visible = useMemo(
    () => (lang === "en" ? blogs.filter((item) => !GUIDE_SLUGS.has(item.slug ?? "")) : blogs).slice(0, PAGE),
    [blogs, lang],
  );

  return (
    <section id="blog" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabBlog" />}
          count={t("hub.blogCount")}
          sub={t("hub.blogSub")}
          viewAllHref={`${hubBase()}post/`}
          viewAllLabel={<UiLabel k="hub.viewAll" />}
          onViewAll={() => setListOpen(true)}
        />
        {!visible.length ? (
          <p className="text-sm text-neutral-500">{t("hub.blogEmpty")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-7 gap-y-[22px] min-[761px]:grid-cols-2 min-[761px]:gap-y-7">
            {visible.map((item) => (
              <BlogCard key={item.id} item={item} onOpen={() => openEntry(item)} />
            ))}
          </div>
        )}
        <EntryListDialog title={<UiLabel k="hub.tabBlog" />} entries={blogs} open={listOpen} onClose={() => setListOpen(false)} />
      </div>
    </section>
  );
}
