import { useRef, useState, type ReactNode } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, useLang } from "../i18n";
import { EntryLink, EntryText } from "./common";
import { siteAssetUrl } from "../content/siteAssets";
import { IconClose, LogoMark } from "./volt";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

/** 글 표지 → 유튜브 썸네일 순서로 고릅니다. 저장소 안 표지는 글 주소에서도 읽히게 절대 주소로 풉니다. */
function thumbOf(e: Entry): string | null {
  const src = e.cover ?? e.coverFallback ?? e.ogImage;
  if (src) return /^\.?\/?assets\//.test(src) ? siteAssetUrl(src) : src;
  const id = e.url?.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
}

function Thumb({ entry }: { entry: Entry }) {
  const [failed, setFailed] = useState(false);
  const src = thumbOf(entry);
  return (
    <span aria-hidden data-list-thumb className="hub-list-thumb">
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <LogoMark variant="brand" className="h-5 w-auto" />
      )}
    </span>
  );
}

/**
 * 섹션 「전체 보기」 목록 (시안 .notice-modal).
 * 홈에는 시안대로 대표 글만 두고, 나머지 글은 이 창에서 모두 볼 수 있습니다.
 */
export default function EntryListDialog({
  title,
  entries,
  thumbs = true,
  open,
  onClose,
}: {
  title: ReactNode;
  entries: Entry[];
  /** 왼쪽 작은 그림 (Q&A 는 그림이 없어 끕니다) */
  thumbs?: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useLang();
  const { openEntry } = useContent();
  const returnFocus = useRef<HTMLElement | null>(null);
  const pendingEntry = useRef<Entry | null>(null);

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent
        data-entry-list-dialog
        className="max-w-[680px]"
        onOpenAutoFocus={() => {
          returnFocus.current = document.activeElement as HTMLElement | null;
          pendingEntry.current = null;
        }}
        onCloseAutoFocus={(event) => {
          // SearchOverlay 와 같은 순서 — 원래 버튼으로 포커스를 돌린 뒤 글을 열어야
          // 글을 닫았을 때 포커스가 그 버튼으로 돌아옵니다.
          event.preventDefault();
          if (returnFocus.current?.isConnected) returnFocus.current.focus();
          if (pendingEntry.current) {
            openEntry(pendingEntry.current);
            pendingEntry.current = null;
          }
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-hub-line py-3 pl-5 pr-3">
          <DialogTitle className="text-[17px] font-extrabold text-hub-text">{title}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("common.close")}>
              <IconClose className="size-4" />
            </Button>
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          {t("hub.listCount").replace("{n}", String(entries.length))}
        </DialogDescription>
        <ul className="min-h-0 divide-y divide-hub-line overflow-y-auto overscroll-contain">
          {entries.map((entry) => (
            <li key={entry.id}>
              <EntryLink
                entry={entry}
                data-entry-list-row
                onOpen={() => {
                  pendingEntry.current = entry;
                  onClose();
                }}
                className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-hub-bg active:bg-hub-line"
              >
                {thumbs && <Thumb entry={entry} />}
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 min-[561px]:flex-row min-[561px]:items-center min-[561px]:gap-3">
                {(isNew(entry.date) || entry.category) && (
                  <span
                    className={`shrink-0 rounded-full px-[7px] py-0.5 text-caption font-bold text-hub-text ${isNew(entry.date) ? "bg-hub-accent" : "bg-[#eceae4]"}`}
                  >
                    {isNew(entry.date) ? "NEW" : categoryLabel(entry.category, lang)}
                  </span>
                )}
                <span className="min-w-0 flex-1 text-[14.5px] font-semibold leading-snug text-hub-text"><EntryText entry={entry} field="title" /></span>
                <time dateTime={entry.date} className="shrink-0 text-xs text-hub-muted">{formatDate(entry.date)}</time>
                </span>
              </EntryLink>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
