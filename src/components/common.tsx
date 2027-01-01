import { Fragment, useId, useEffect, useState, type ComponentProps, type HTMLAttributes, type ReactNode, type SyntheticEvent } from "react";
import { Check, Copy, ExternalLink, ImageOff, PenLine } from "lucide-react";
import type { Block, Entry, EntryType, Rich } from "../content/types";
import { STUDIO_SLOGAN } from "../content/cta";
import { useContent } from "../content/ContentContext";
import { siteAssetUrl } from "../content/siteAssets";
import { fixedLabel, UiLabel, useLang, typeLabel } from "../i18n";
import { formatDate, isPublicEndpoint, timeAgo } from "../notion";
import { shareUrlFor } from "../seo";
import { cachedSyncHealth, loadSyncHealth, type SyncHealth } from "../syncHealth";
import { cn } from "../utils/cn";
import { toast } from "sonner";
import { Button } from "./ui/button";

/* ----------------------------- Badges ----------------------------- */

const CATEGORY_TONE: Record<string, string> = {
  점검: "bg-rose-400/10 text-rose-700",
  Maintenance: "bg-rose-400/10 text-rose-700",
};

export function CategoryBadge({ children, className }: { children: ReactNode; className?: string }) {
  const tone = typeof children === "string" ? CATEGORY_TONE[children] : undefined;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-meta font-medium",
        tone ?? "bg-black/[0.06] text-neutral-500",
        className
      )}
    >
      {children}
    </span>
  );
}

export function TypeLabel({ type }: { type: EntryType }) {
  const { lang, target } = useLang();
  const menu = { notice: "nav.notices", news: "nav.news", guide: "nav.tools", blog: "nav.blog", faq: "nav.qna" }[type];
  return <CategoryBadge>{fixedLabel(menu, target) ? <UiLabel k={menu} /> : typeLabel(type, lang)}</CategoryBadge>;
}

/**
 * 작성자 · 글쓴 날짜 — 블로그 카드와 상세 모달이 같은 모양을 씁니다.
 * 날짜가 있으면 항상 보이고, 작성자(노션 Author)는 값이 있을 때만 붙습니다.
 */
export function Byline({ author, date, className }: { author?: string; date?: string; className?: string }) {
  const { t } = useLang();
  const when = date ? formatDate(date) : "";
  if (!author && !when) return null;
  return (
    <span
      data-byline={author || undefined}
      className={cn("inline-flex min-w-0 items-center gap-1.5 text-neutral-500", className)}
      title={[when, author ? `${t("common.author")}: ${author}` : ""].filter(Boolean).join(" · ")}
    >
      {when ? (
        <time dateTime={date} className="shrink-0 tabular-nums">
          {when}
        </time>
      ) : null}
      {when && author ? <span aria-hidden className="text-neutral-500">·</span> : null}
      {author ? (
        <>
          <PenLine className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden />
          <span className="sr-only">{t("common.author")}: </span>
          <span className="truncate">{author}</span>
        </>
      ) : null}
    </span>
  );
}

export function NewBadge() {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-black px-2 py-px text-micro font-extrabold tracking-wider text-white">
      NEW
    </span>
  );
}

/* --------------------------- Sync status --------------------------- */

/**
 * (수동 "지금 동기화" 버튼은 10/21 UI 결정으로 숨김 — 방문자에게는 아래 배지로
 *  동기화 상태만 보여주고(배지도 12/31 부터 화면에서 뺐습니다. 상태는 Actions 에서 봅니다), 즉시 반영은 저장소 Actions 의 Notion 동기화 수동 실행으로 합니다.)
 */

/**
 * 마지막 동기화가 이 시간보다 오래됐으면 "지연"으로 표시합니다.
 * GitHub 의 기본 `schedule` 은 수 시간까지 밀리므로, 배지만 초록색으로 두면
 * "노션에 올렸는데 사이트엔 왜 안 나오지?" 의 원인을 알 수 없습니다.
 * (해결: NOTION_SETUP.md 「⏱ 반영 속도 보장하기」 — 외부 스케줄러 10분 호출)
 */
const SYNC_DELAY_MS = 90 * 60 * 1000;

export function SyncStatus({ className }: { className?: string }) {
  const { t, pick } = useLang();
  const { source, status, syncedAt, endpoint } = useContent();
  // 동기화 생존 신호는 이제 "스냅샷이 언제 다시 쓰였나"가 아니라 **Actions 실행 상태**입니다.
  // (스냅샷은 콘텐츠가 바뀔 때만 커밋되므로, 조용한 날에는 며칠 전 파일이 정상입니다.)
  const [health, setHealth] = useState<SyncHealth | null>(() => cachedSyncHealth());
  useEffect(() => {
    let alive = true;
    loadSyncHealth().then((value) => {
      if (alive && value) setHealth(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  const live = source === "notion" && status !== "error";
  const isPublic = endpoint ? isPublicEndpoint(endpoint) : false;
  // 배지 시각 = 마지막 **성공** 동기화 시각(Actions) → 없으면 스냅샷 생성 시각.
  const lastOkAt = health && Number.isFinite(health.lastSuccessAt) ? health.lastSuccessAt : null;
  const shownAt = lastOkAt ?? syncedAt ?? null;
  const ago = shownAt ? timeAgo(shownAt) : "";
  const failed = live && isPublic && health ? !health.ok : false;
  const delayed = live && isPublic && !failed && !!shownAt && Date.now() - shownAt > SYNC_DELAY_MS;
  const label =
    status === "loading"
      ? t("sync.loading")
      : status === "syncing"
        ? t("sync.syncing")
        : live
          ? failed
            ? pick(`Notion 동기화 실패 · 성공 ${ago}`, `Notion sync failed · last success ${ago}`)
            : delayed
              ? pick(`Notion 동기화 지연 · ${ago}`, `Notion sync delayed · ${ago}`)
              : isPublic
                ? pick(`Notion 동기화 · ${ago}`, `Notion Synced · ${ago}`)
                : pick(`Notion 실시간 연동 · ${ago}`, `Live from Notion · ${ago}`)
          : status === "error"
            ? t("sync.error")
            : t("sync.sample");
  return (
    <div
      className={cn("inline-flex items-center gap-2 text-ui text-neutral-500", className)}
      title={
        failed
          ? pick(
              `마지막 동기화 실행이 실패했습니다(마지막 성공 ${ago}). 그 이후 노션에 올린 글·수정은 사이트에 반영되지 않았습니다 — 저장소 Actions → “Notion 동기화” 실행 상태와 요약을 확인하세요.`,
              `The last sync run failed (last success ${ago}). Notion changes since then are not on the site yet — check the “Notion 동기화” workflow in Actions.`
            )
          : delayed
          ? pick(
              `서버 동기화가 ${ago} 멈춰 있습니다 — 노션에 올린 새 글이 아직 사이트에 반영되지 않았을 수 있습니다. 저장소 Actions → “Notion 동기화” → Run workflow 로 즉시 반영하거나, NOTION_SETUP.md 의 「⏱ 반영 속도 보장하기」대로 외부 스케줄러를 설정하면 약 10분 주기로 반영됩니다.`,
              `The server snapshot is ${ago} — new Notion posts may not appear yet. Run the “Notion 동기화” workflow in Actions, or set up the external scheduler described in NOTION_SETUP.md for ~10-minute updates.`
            )
          : pick(
              "Notion 데이터베이스와 연동된 상태입니다. 노션에서 글 작성 시 Published 체크가 필요합니다. 표시된 시각은 서버 스냅샷이 만들어진 시각이며, 새 글은 다음 동기화 이후에 나타납니다.",
              "Connected to Notion database. The Published checkbox must be checked in Notion. The time shown is when the server snapshot was generated; new posts appear after the next sync."
            )
      }
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          live
            ? failed
              ? "bg-rose-400"
              : delayed
                ? "bg-amber-400"
                : "bg-emerald-400"
            : status === "error"
              ? "bg-rose-400"
              : "bg-amber-400"
        )}
      />
      <NotionMark className="h-3.5 w-3.5 text-neutral-500" />
      <span aria-live="polite">{label}</span>
    </div>
  );
}

export function NotionMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M4.46 4.2c.75.6 1.03.56 2.44.46l13.28-.8c.28 0 .05-.28-.05-.33l-2.2-1.6c-.43-.33-1-.7-2.1-.61L2.97 2.28c-.47.04-.56.28-.38.47l1.87 1.45zm.8 3.1v13.97c0 .75.37 1.03 1.22.98l14.6-.84c.84-.05.94-.56.94-1.17V6.36c0-.6-.24-.94-.75-.89l-15.26.89c-.56.05-.75.33-.75.94zm14.41.75c.1.42 0 .84-.42.89l-.7.14v10.3c-.61.33-1.17.52-1.64.52-.75 0-.94-.24-1.5-.94l-4.6-7.2v6.97l1.46.33s0 .84-1.17.84l-3.22.19c-.1-.19 0-.66.33-.75l.84-.23V9.84L7.88 9.75c-.1-.42.14-1.03.8-1.08l3.46-.23 4.77 7.3V9.28l-1.22-.14c-.1-.52.28-.89.75-.94l3.23-.14z" />
    </svg>
  );
}

/* ---------------------------- Smart image ---------------------------- */

/**
 * 이미지 + 자동 폴백.
 * 노션에 직접 올린 파일은 열 수 있는 공개 주소가 둘(prod-files · attachment 프록시)이라
 * 첫 주소가 실패하면 `fallbackSrc` 로 한 번 더 시도하고, 그래도 안 되면 자리 표시자를 씁니다.
 */
export function SmartImage({
  src,
  fallbackSrc,
  alt = "",
  className,
  loading = "lazy",
  onLoad,
}: {
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
  /** 실제로 그려진 그림의 원본 크기를 알려 줍니다(비율에 맞춰 영역을 잡을 때 사용). */
  onLoad?: (event: SyntheticEvent<HTMLImageElement>) => void;
}) {
  // 0 = 첫 주소 · 1 = 폴백 주소 · 2 = 자리 표시자
  const [failure, setFailure] = useState<{ key: string; stage: number }>({ key: "", stage: 0 });
  const key = `${src ?? ""}\n${fallbackSrc ?? ""}`;
  const stage = failure.key === key ? failure.stage : 0;
  const wanted = stage === 0 ? src : stage === 1 ? fallbackSrc : undefined;
  // 글 주소(/guide/…/, /post/…/)로 바로 들어와도 그림을 찾도록 사이트 기준 주소로 바꿉니다.
  const active = wanted && /^\.?\/?assets\//.test(wanted) ? siteAssetUrl(wanted) : wanted;
  if (!active) {
    return (
      <div role={alt ? "img" : undefined} aria-label={alt || undefined} className={cn(className, "grid place-items-center bg-neutral-100")}>
        <ImageOff className="h-6 w-6 text-black/30" aria-hidden />
      </div>
    );
  }
  return (
    <img
      src={active}
      alt={alt}
      loading={loading}
      onLoad={onLoad}
      onError={() => setFailure({ key, stage: Math.min(2, stage + 1) })}
      className={className}
    />
  );
}

/* --------------------- 허브 개편 시안 섹션 헤드 --------------------- */

/** 카드 아래에서 나머지를 펼치고 접는 줄 버튼. */
export function MoreToggle({ children, className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-xl border border-hub-line py-3 text-ui font-semibold text-hub-muted transition hover:border-hub-line-strong hover:bg-white hover:text-hub-text",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** 섹션 머리(제목·개수·부제·전체 보기) 속성 — HubSectionHead와 HubSection이 함께 씁니다. */
export type HubSectionHeadProps = {
  title: ReactNode;
  count?: ReactNode;
  sub?: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: ReactNode;
  /** 있으면 페이지를 옮기지 않고 홈에서 전체 목록을 엽니다(새 탭 열기·크롤러는 href 그대로). */
  onViewAll?: () => void;
  /** 제자리에서 펼치는 섹션만 — 펼침 상태 */
  viewAllExpanded?: boolean;
};

/**
 * 시안 .sec-head — 제목 + 개수 pill + 부제(왼쪽) · 전체 보기(오른쪽).
 * 섹션마다 제목·부제·링크만 다르고 모양은 같습니다.
 */
export function HubSectionHead({
  title,
  count,
  sub,
  viewAllHref,
  viewAllLabel,
  onViewAll,
  viewAllExpanded,
}: HubSectionHeadProps) {
  const headId = useId();
  return (
    <div className="mb-4 flex min-w-0 items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2">
          <span aria-hidden className="ml-0.5 size-2 shrink-0 rounded-full bg-hub-accent shadow-[0_0_0_2px_var(--color-hub-text)]" />
          <h2 id={headId} className="text-title font-extrabold leading-tight tracking-hub text-hub-text">{title}</h2>
          {count ? (
            <span className="rounded-full border border-hub-pill-line bg-hub-pill px-2 py-0.5 text-xs font-semibold text-hub-soft">
              {count}
            </span>
          ) : null}
        </div>
        {sub ? <p className="mt-1.5 text-copy leading-snug text-hub-sub">{sub}</p> : null}
      </div>
      {viewAllHref && viewAllLabel ? (
        <a
          href={viewAllHref}
          data-view-all
          aria-labelledby={`${headId} ${headId}-all`}
          id={`${headId}-all`}
          aria-expanded={viewAllExpanded}
          role={onViewAll ? "button" : undefined}
          onKeyDown={(event) => {
            if (!onViewAll || event.key !== " ") return;
            event.preventDefault();
            onViewAll();
          }}
          onClick={(event) => {
            if (!onViewAll || event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            onViewAll();
          }}
          className="shrink-0 whitespace-nowrap text-ui font-semibold text-hub-muted transition-colors hover:text-hub-text"
        >
          {viewAllLabel}
        </a>
      ) : null}
    </div>
  );
}

/**
 * 허브 본문 섹션 래퍼 — hub-shell 폭(980px) + 아래 경계선·위아래 패딩 + 섹션 머리.
 * 공지·뉴스·블로그·툴사용법·Q&A·Start here가 같은 껍데기를 복제하고 있어 하나로 묶었습니다.
 * 섹션마다 다른 것은 id와 머리 속성(title·count·sub·전체 보기)뿐입니다.
 * data-* 같은 섹션 자체 속성이 필요하면 sectionProps로 넘깁니다.
 */
export function HubSection({
  id,
  children,
  sectionProps,
  ...head
}: HubSectionHeadProps & {
  id: string;
  children: ReactNode;
  sectionProps?: Omit<ComponentProps<"section">, "id" | "className" | "children"> &
    Record<`data-${string}`, string | boolean | undefined>;
}) {
  return (
    <section id={id} className="hub-shell" {...sectionProps}>
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead {...head} />
        {children}
      </div>
    </section>
  );
}

/**
 * 글 제목 · 요약. 검수된 번역이면 Google 번역이 다시 손대지 않게 막습니다.
 * `key` 를 글자로 두는 이유: Google 번역이 바꿔 놓은 글자 노드는 React 가 고쳐 쓰지 못하므로,
 * 번역이 늦게 도착하면 요소째 새로 그려야 화면이 바뀝니다.
 */
export function EntryText({ entry, field, className }: { entry: Entry; field: "title" | "summary"; className?: string }) {
  const text = entry[field];
  return (
    <span
      key={text}
      translate={entry.approvedText ? "no" : undefined}
      lang={entry.approvedText ? entry.textLang ?? "en" : undefined}
      className={cn(entry.approvedText && "notranslate", className) || undefined}
    >
      <RichText value={text} />
    </span>
  );
}

/**
 * 글 카드 링크 — 글마다 있는 실제 주소를 href 로 둡니다(새 탭 열기 · 링크 복사 · 크롤러).
 * 그냥 누르면 페이지를 옮기지 않고 `onOpen` 으로 글 창을 엽니다. 주소가 없는 글은 공유 링크와 같은 `#post=ID` 를 씁니다.
 * 항상 `<a>` 로 그립니다 — 글이 도착하기 전후로 요소가 바뀌면, 글 창을 닫을 때 포커스가 돌아올 자리를 잃습니다.
 */
export function EntryLink({
  entry,
  onOpen,
  children,
  ...rest
}: {
  entry: Pick<Entry, "id" | "type" | "slug">;
  onOpen: () => void;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "onClick">) {
  return (
    <a
      href={shareUrlFor(entry)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        // Safari 는 링크를 눌러도 포커스를 옮기지 않아, 글을 닫을 때 돌아올 자리를 직접 잡습니다.
        event.currentTarget.focus();
        onOpen();
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

/* --------------------------- Rich text --------------------------- */

// Keep the approved English line intact in the translation widget, not the whole paragraph.
function protectSlogan(text: string): ReactNode {
  if (!text?.includes(STUDIO_SLOGAN)) return text;
  return text.split(STUDIO_SLOGAN).map((part, i) => (
    <Fragment key={i}>{i > 0 && <span lang="en" translate="no" className="notranslate">{STUDIO_SLOGAN}</span>}{part}</Fragment>
  ));
}

/**
 * 노션 글자 색 이름 → 실제 색값. 디자인 토큰이 아니라 노션 API가 주는
 * 색 이름(orange, red_background 등)을 화면 색으로 옮기는 데이터 맵이라
 * @theme 토큰으로 만들지 않고 여기 한곳에만 둡니다.
 * (예전에는 RichText가 글자 조각마다 이 맵을 새로 만들었습니다.)
 */
const NOTION_COLORS: Record<string, string> = { gray: "#9ca3af", brown: "#a16207", orange: "#f97316", yellow: "#eab308", green: "#22c55e", blue: "#3b82f6", purple: "#a855f7", pink: "#ec4899", red: "#ef4444", gray_background: "#6b7280", brown_background: "#78350f", orange_background: "#7c2d12", yellow_background: "#713f12", green_background: "#14532d", blue_background: "#1e3a8a", purple_background: "#581c87", pink_background: "#831843", red_background: "#7f1d1d" };

export function RichText({ value }: { value: Rich }) {
  if (typeof value === "string") return <>{protectSlogan(value)}</>;
  return (
    <>
      {value.map((s, i) => {
        let node: ReactNode = protectSlogan(s.text);
        if (s.code) node = <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[0.85em] text-volt-300">{node}</code>;
        if (s.bold) node = <strong className="font-medium text-black">{node}</strong>;
        if (s.italic) node = <em>{node}</em>;
        if (s.strike) node = <s className="text-neutral-500">{node}</s>;
        if (s.href)
          node = (
            <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-volt-300 underline decoration-volt-400/40 underline-offset-4 hover:decoration-volt-400">
              {node}
            </a>
          );
        return <span key={i} style={s.color ? { color: NOTION_COLORS[s.color] ?? undefined, backgroundColor: s.color.endsWith("_background") ? `${NOTION_COLORS[s.color]}33` : undefined } : undefined}>{node}</span>;
      })}
    </>
  );
}

/** YouTube 주소에서 영상 ID 를 뽑습니다 (watch ·youtu.be · shorts · embed). */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  return m ? m[1] : null;
}

export function youTubeEmbed(url: string): string | null {
  const id = youtubeId(url);
  return id ? `https://www.youtube.com/embed/${id}` : null;
}

function CodeBlock({ text, language }: { text: string; language?: string }) {
  const { t } = useLang();
  const [copying, setCopying] = useState(false);
  const copy = async () => {
    setCopying(true);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      toast.success(t("common.copied"), { id: "copy-code" });
    } catch {
      toast.error(t("common.textCopyFailed"), { id: "copy-code" });
    } finally {
      setCopying(false);
    }
  };
  return (
    <div className="relative overflow-hidden rounded-lg bg-ink-880 ring-1 ring-black/[0.08]">
      <div className="flex items-center justify-between border-b border-black/5 px-4 py-2 text-caption text-neutral-500">
        <span className="font-mono">{language ?? "code"}</span>
        <Button variant="ghost" size="sm" data-code-copy onClick={copy} disabled={copying}>
          <Copy className="h-3 w-3" aria-hidden /> {t("common.copy")}
        </Button>
      </div>
      <pre tabIndex={0} role="region" aria-label={t("common.codeBlock")} className="overflow-x-auto p-4 font-mono text-ui leading-relaxed text-neutral-700">
        <code>{text}</code>
      </pre>
    </div>
  );
}

/* --------------------------- Block renderer --------------------------- */

/**
 * 본문 블록 출력.
 * - 노션 H2 → <h2>, H3 → <h3> (검색 엔진이 단계 구조를 읽도록 그대로 씁니다. 글 제목 <h2> 와 같은 단계)
 * - 이미지 alt = 노션 캡션(측션). 캡션이 비면 `alt`(보통 글 제목)를 씁니다.
 */
export function Blocks({ blocks, alt = "" }: { blocks: Block[]; alt?: string }) {
  return (
    <div className="space-y-4 text-body leading-[1.8] text-neutral-700">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return <p key={i}><RichText value={b.text} /></p>;
          case "h2":
            return <h2 key={i} className="pt-4 text-xl font-medium tracking-hub text-black"><RichText value={b.text} /></h2>;
          case "h3":
            return <h3 key={i} className="pt-2 text-base font-medium text-black"><RichText value={b.text} /></h3>;
          case "ul":
            return (
              <ul key={i} className="space-y-2 pl-1">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="bg-volt-400 mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full" />
                    <span><RichText value={it} /></span>
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="space-y-3">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-black/[0.07] font-mono text-xs font-medium text-black ring-1 ring-inset ring-black/10">
                      {j + 1}
                    </span>
                    <span><RichText value={it} /></span>
                  </li>
                ))}
              </ol>
            );
          case "todo":
            return (
              <ul key={i} className="space-y-2">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className={cn("mt-1 grid h-4.5 w-4.5 shrink-0 place-items-center rounded ring-1 ring-inset", it.checked ? "bg-volt-400 ring-transparent" : "ring-black/20")}>
                      {it.checked && <Check className="h-3 w-3 text-black" strokeWidth={3} />}
                    </span>
                    <span className={cn(it.checked && "text-neutral-500")}><RichText value={it.text} /></span>
                  </li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote key={i} className="border-l-2 border-volt-400/60 pl-4 text-neutral-800 italic">
                <RichText value={b.text} />
              </blockquote>
            );
          case "callout":
            return (
              <div key={i} className="rounded-none bg-black/[0.04] p-4 ring-1 ring-inset ring-black/[0.08]">
                <div className="flex gap-3"><span className="text-lg leading-7" aria-hidden>{b.icon ?? "💡"}</span><p className="text-neutral-800"><RichText value={b.text} /></p></div>
                {b.children?.length ? <div className="mt-3"><Blocks blocks={b.children} alt={alt} /></div> : null}
              </div>
            );
          case "code":
            return <CodeBlock key={i} text={b.text} language={b.language} />;
          case "divider":
            return <hr key={i} className="border-black/10" />;
          case "img":
            return (
              <figure key={i} className="overflow-hidden rounded-none ring-1 ring-black/10">
                <SmartImage src={b.src} alt={b.caption || alt} className="w-full min-h-40 object-cover" />
                {b.caption && <figcaption className="bg-black/[0.02] px-4 py-2 text-xs text-neutral-500">{b.caption}</figcaption>}
              </figure>
            );
          case "video": {
            const yt = youTubeEmbed(b.src);
            return (
              <figure key={i} className="overflow-hidden rounded-none ring-1 ring-black/10">
                {yt ? (
                  <iframe src={yt} title={b.caption ?? "video"} className="aspect-video w-full" allow="autoplay; encrypted-media" allowFullScreen loading="lazy" />
                ) : (
                  <video src={b.src} controls playsInline preload="metadata" className="aspect-video w-full bg-black" />
                )}
                {b.caption && <figcaption className="px-4 py-2 text-xs text-neutral-500">{b.caption}</figcaption>}
              </figure>
            );
          }
          case "link":
            return (
              <a
                key={i}
                href={b.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-none bg-black/[0.03] px-4 py-3 text-sm text-neutral-800 ring-1 ring-inset ring-black/[0.08] transition hover:bg-black/[0.06]"
              >
                <span className="truncate">{b.caption ?? b.href}</span>
                <ExternalLink className="h-4 w-4 shrink-0 text-neutral-500" />
              </a>
            );
          case "column_list": {
            const cols = b.children.filter((child) => child.type === "column");
            const ratios = cols.map((col) => col.type === "column" ? Math.max(0.1, col.ratio ?? 1) : 1);
            return <div key={i} className="grid grid-cols-1 gap-4 md:grid-cols-2" style={{ gridTemplateColumns: ratios.map((ratio) => `minmax(0, ${ratio}fr)`).join(" ") }}>{cols.map((col, j) => <div key={j}><Blocks blocks={col.type === "column" ? col.children : [col]} alt={alt} /></div>)}</div>;
          }
          case "column":
            return <div key={i} className="min-w-0">{b.children.map((child, j) => <Blocks key={j} blocks={[child]} alt={alt} />)}</div>;
          case "file":
          case "pdf":
            return <a key={i} href={b.type === "file" ? b.url : b.src} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-none bg-black/[0.04] p-4 ring-1 ring-black/10">{b.type === "file" ? b.name : b.caption || "PDF 보기"}{b.type === "file" && b.size ? <small>{b.size}</small> : null}<ExternalLink className="h-4 w-4" /></a>;
          case "audio":
            return <figure key={i} className="space-y-2"><audio controls preload="metadata" src={b.src} className="w-full" />{b.caption && <figcaption className="text-xs text-neutral-500">{b.caption}</figcaption>}</figure>;
          case "table":
            return <div key={i} className="overflow-x-auto rounded-lg ring-1 ring-black/10"><table className="w-full border-collapse text-left"><tbody>{b.rows.map((row, ri) => <tr key={ri}>{row.cells.map((cell, ci) => <td key={ci} className="border border-black/10 px-3 py-2"><RichText value={cell} /></td>)}</tr>)}</tbody></table></div>;
          case "toggle":
            return (
              <details key={i} className="group rounded-none bg-black/[0.03] px-4 py-3 ring-1 ring-inset ring-black/[0.06]">
                <summary className="cursor-pointer list-none font-medium text-black marker:hidden">
                  <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
                  <RichText value={b.text} />
                </summary>
                {b.children && <div className="mt-3"><Blocks blocks={b.children} alt={alt} /></div>}
              </details>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
