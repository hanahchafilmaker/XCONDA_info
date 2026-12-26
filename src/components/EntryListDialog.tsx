import { useRef } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { categoryLabel, useLang } from "../i18n";
import { EntryLink, EntryText } from "./common";
import { IconClose } from "./volt";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

/**
 * 섹션 「전체 보기」 목록 (시안 .notice-modal).
 * 홈에는 시안대로 대표 글만 두고, 나머지 글은 이 창에서 모두 볼 수 있습니다.
 */
export default function EntryListDialog({
  title,
  entries,
  open,
  onClose,
}: {
  title: string;
  entries: Entry[];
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
                {(isNew(entry.date) || entry.category) && (
                  <span
                    className={`shrink-0 rounded-full px-[7px] py-0.5 text-[11px] font-bold text-hub-text ${isNew(entry.date) ? "bg-hub-accent" : "bg-[#eceae4]"}`}
                  >
                    {isNew(entry.date) ? "NEW" : categoryLabel(entry.category, lang)}
                  </span>
                )}
                <span className="min-w-0 flex-1 text-[14.5px] font-semibold leading-snug text-hub-text"><EntryText entry={entry} field="title" /></span>
                <time dateTime={entry.date} className="shrink-0 text-xs text-hub-muted">{formatDate(entry.date)}</time>
              </EntryLink>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
