import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import type { Entry } from "../content/types";
import { CHANNELS, IconGlobe } from "../content/channels";
import { channelFromUrl } from "../content/classify";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, UiLabel, useLang } from "../i18n";
import type { Lang } from "../i18n/dict";
import { EntryLink, EntryText, HubSectionHead, SmartImage } from "./common";
import EntryListDialog from "./EntryListDialog";
import { hubBase } from "../seo";

/** 시안: 왼쪽 썸네일 카드 4개(2×2) + 오른쪽 헤드라인 목록 8개. */
const THUMBS = 4;
const LIST = 8;

/** Notion Category(또는 Tags)에서 이 글이 어느 채널 소식인지 찾아냅니다. */
function channelOf(entry: Entry): string | undefined {
  const cat = (entry.category ?? "").toLowerCase();
  const hit = CHANNELS.find((c) => [c.id, c.name.toLowerCase()].includes(cat));
  if (hit) return hit.id;
  const tag = (entry.tags ?? []).map((t) => t.toLowerCase()).find((t) => CHANNELS.some((c) => c.id === t));
  if (tag) return tag;
  return channelFromUrl(entry.url);
}

/** 목록용 짧은 날짜. 영어판은 "10.29" 대신 "Oct 29, 2026" 으로 씁니다(MHW 2026-12-24 A-7). */
const shortDate = (iso: string, lang: Lang) => {
  if (lang === "en") return formatDate(iso);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${Number(m[2])}.${m[3]}` : formatDate(iso);
};

const youTubeIdOf = (item: Entry) =>
  item.url?.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)?.[1];
const hasVisual = (item: Entry) => Boolean(item.cover || item.ogImage || youTubeIdOf(item));

function NewsThumb({ item, onOpen }: { item: Entry; onOpen: () => void }) {
  const { t, lang } = useLang();
  const channel = CHANNELS.find((c) => c.id === channelOf(item));
  const ytId = youTubeIdOf(item);
  const thumbSrc = item.cover ?? item.ogImage ?? (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined);
  const TileIcon = channel?.Icon ?? IconGlobe;

  return (
    <article className="flex min-w-0 flex-col gap-[7px]">
      <EntryLink
        entry={item}
        onOpen={onOpen}
        className="group relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-black/[0.08] bg-[#1b1916] text-left transition duration-200 hover:shadow-[0_10px_24px_-12px_rgb(20_20_19/0.35)]"
      >
        {thumbSrc ? (
          <SmartImage
            src={thumbSrc}
            fallbackSrc={item.coverFallback}
            alt={item.title}
            className="block h-full w-full object-cover"
          />
        ) : (
          <span data-news-tile className="grid h-full w-full place-items-center bg-neutral-100">
            <TileIcon className="h-7 w-7 text-black/30" aria-hidden />
          </span>
        )}
        {ytId && (
          <span aria-hidden className="absolute inset-0 grid place-items-center">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/40 backdrop-blur-sm">
              <Play className="h-3.5 w-3.5 fill-white text-white" />
            </span>
          </span>
        )}
        <span className="absolute left-2 top-2 rounded-md bg-hub-text/80 px-2 py-0.5 text-[10px] font-extrabold tracking-[0.06em] text-hub-accent backdrop-blur">
          {isNew(item.date) ? "NEW" : (categoryLabel(item.category, lang) || channel?.name || "NEWS").toUpperCase()}
        </span>
        <span className="sr-only">{t("v.news.play")}</span>
      </EntryLink>
      <EntryLink entry={item} onOpen={onOpen} className="group min-w-0 text-left">
        <span className="line-clamp-2 text-sm font-bold leading-[1.38] text-hub-text underline-offset-2 group-hover:underline">
          <EntryText entry={item} field="title" />
        </span>
      </EntryLink>
      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs font-medium text-hub-muted">
        {channel ? (
          <span className="inline-flex items-center gap-1.5">
            {channel.Icon && <channel.Icon className="h-3.5 w-3.5" aria-hidden />}
            {channel.name}
          </span>
        ) : (
          <span>{categoryLabel(item.category, lang)}</span>
        )}
        <span aria-hidden>·</span>
        <time dateTime={item.date}>{formatDate(item.date)}</time>
      </span>
    </article>
  );
}

export default function News() {
  const { t, lang } = useLang();
  const [listOpen, setListOpen] = useState(false);
  const { news, openEntry } = useContent();
  // 시안: 썸네일 칸은 "이미지가 있는 최신 글" 4건. 모자라면 이미지 없는 최신 글로 채웁니다.
  const { thumbs, list } = useMemo(() => {
    const visual = news.filter(hasVisual).slice(0, THUMBS);
    const fill = news.filter((n) => !visual.includes(n)).slice(0, THUMBS - visual.length);
    const picked = new Set([...visual, ...fill]);
    return {
      thumbs: news.filter((n) => picked.has(n)),
      list: news.filter((n) => !picked.has(n)).slice(0, LIST),
    };
  }, [news]);

  return (
    <section id="news" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabNews" />}
          count={<UiLabel k="hub.newsCount" />}
          sub={<UiLabel k="hub.newsSub" />}
          viewAllHref={`${hubBase()}post/`}
          viewAllLabel={<UiLabel k="hub.viewAll" />}
          onViewAll={() => setListOpen(true)}
        />
        {!news.length ? (
          <p className="text-sm text-neutral-500">{t("hub.newsEmpty")}</p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <div className="grid grid-cols-2 gap-3.5">
              {thumbs.map((item) => (
                <NewsThumb key={item.id} item={item} onOpen={() => openEntry(item)} />
              ))}
            </div>
            <div className="border-t border-hub-line">
              {list.map((item) => (
                <article key={item.id}>
                  <EntryLink
                    entry={item}
                    onOpen={() => openEntry(item)}
                    className="group flex w-full items-center justify-between gap-3 border-b border-hub-line py-[13px] px-1 text-left transition hover:bg-black/[0.02] hover:pl-2"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-[14.5px] font-semibold leading-snug text-hub-text">
                      <EntryText entry={item} field="title" className="truncate" />
                      {isNew(item.date) && (
                        <span role="img" aria-label="NEW" className="shrink-0 rounded bg-hub-text px-1 text-[10px] font-extrabold text-hub-accent">
                          {lang === "en" ? "NEW" : "N"}
                        </span>
                      )}
                    </span>
                    <time dateTime={item.date} className="shrink-0 text-xs text-hub-muted">
                      {shortDate(item.date, lang)}
                    </time>
                  </EntryLink>
                </article>
              ))}
            </div>
          </div>
        )}
        <EntryListDialog title={<UiLabel k="hub.tabNews" />} entries={news} open={listOpen} onClose={() => setListOpen(false)} />
      </div>
    </section>
  );
}
