import { Play } from "lucide-react";
import type { Entry } from "../content/types";
import { CHANNELS, IconGlobe, newsChannelsFor } from "../content/channels";
import { channelFromUrl } from "../content/classify";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, useLang } from "../i18n";
import { HubSectionHead, SmartImage, SyncStatus } from "./common";
import { IconExternal } from "./volt";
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

/** 원문 링크 호스트 이름 — Notion 본체 링크는 칩을 만들지 않습니다(원본 DB 주소 노출 금지). */
function sourceHostOf(url?: string): string {
  if (!url || !/^https?:/i.test(url)) return "";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return /(^|\.)notion\.(so|site)$/i.test(host) ? "" : host;
  } catch {
    return "";
  }
}

const shortDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${Number(m[2])}.${m[3]}` : formatDate(iso);
};

function NewsThumb({ item, onOpen }: { item: Entry; onOpen: () => void }) {
  const { t, lang } = useLang();
  const channel = CHANNELS.find((c) => c.id === channelOf(item));
  const ytId = item.url?.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)?.[1];
  const thumbSrc = item.cover ?? item.ogImage ?? (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined);
  const sourceHost = sourceHostOf(item.url);
  const TileIcon = channel?.Icon ?? IconGlobe;

  return (
    <article className="flex min-w-0 flex-col gap-[7px]">
      <button
        type="button"
        onClick={onOpen}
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
      </button>
      <button type="button" onClick={onOpen} className="group min-w-0 text-left">
        <span className="block text-[14.5px] font-bold leading-snug text-hub-text underline underline-offset-2">
          {item.title}
        </span>
      </button>
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-hub-muted">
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
        {sourceHost && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t("v.news.sourceLink")}: ${sourceHost}`}
            className="inline-flex max-w-[9rem] items-center gap-0.5 text-hub-muted transition-colors hover:text-hub-text"
          >
            <span className="truncate">{sourceHost}</span>
            <IconExternal className="h-3 w-3 shrink-0" />
          </a>
        )}
      </span>
    </article>
  );
}


/** 타 SNS/외부 채널 바로가기 카드 */
function ChannelCard({ channel }: { channel: (typeof CHANNELS)[number] }) {
  const { t } = useLang();
  const { Icon } = channel;
  const body = (
    <>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-800">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-black">{channel.name}</span>
        <span className="notranslate mt-0.5 block truncate text-[11px] text-neutral-500">{channel.handle}</span>
        <span className="mt-1 block text-xs leading-relaxed text-neutral-500">{t(channel.descKey)}</span>
      </span>
      {channel.href ? (
        <IconExternal className="h-4 w-4 shrink-0 text-neutral-500" />
      ) : (
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-500">
          {t("v.news.soon")}
        </span>
      )}
    </>
  );
  const cls =
    "flex w-full items-center gap-3 rounded-lg bg-white px-2 py-3 text-left transition-colors hover:bg-neutral-50";

  return channel.href ? (
    <a data-channel-card={channel.id} href={channel.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default function News() {
  const { t, lang } = useLang();
  const { news, openEntry } = useContent();
  const thumbs = news.slice(0, THUMBS);
  const list = news.slice(THUMBS, THUMBS + LIST);

  return (
    <section id="news" className="scroll-mt-20 border-b border-hub-line py-8">
      <div className="hub-shell">
        <HubSectionHead
          title={t("hub.tabNews")}
          count={t("hub.newsCount")}
          sub={t("hub.newsSub")}
          viewAllHref={`${hubBase()}post/`}
          viewAllLabel={t("hub.viewAll")}
        />
        <div className="mb-4 flex justify-end">
          <div aria-label={t("v.news.syncAria")}>
            <SyncStatus />
          </div>
        </div>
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
                  <button
                    type="button"
                    onClick={() => openEntry(item)}
                    className="group flex w-full items-center justify-between gap-3 border-b border-hub-line py-[13px] px-1 text-left transition hover:bg-black/[0.02] hover:pl-2"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-[14.5px] font-semibold leading-snug text-hub-text">
                      <span className="truncate">{item.title}</span>
                      {isNew(item.date) && (
                        <span aria-label="N" className="shrink-0 rounded bg-hub-text px-1 text-[10px] font-extrabold text-hub-accent">
                          N
                        </span>
                      )}
                    </span>
                    <time dateTime={item.date} className="shrink-0 text-xs text-hub-muted">
                      {shortDate(item.date)}
                    </time>
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}
        <div className="mt-10">
          <h3 className="text-[15px] font-medium text-black">{t("v.news.channels")}</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-500">{t("v.news.channelsSub")}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {newsChannelsFor(lang).map((c) => (
              <ChannelCard key={c.id} channel={c} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
