import { useState } from "react";
import { useContent } from "../content/ContentContext";
import { isNew } from "../notion";
import { UiLabel, useLang } from "../i18n";
import { EntryText } from "./common";
import EntryListDialog from "./EntryListDialog";

/**
 * 허브 개편 시안 (2026-12-23) 하단 공지 바 — 한 줄짜리 최신 공지.
 * 시안대로 클릭하면 공지 전체 목록이 열립니다.
 */
export default function BottomNoticeBar() {
  const { lang } = useLang();
  const { notices } = useContent();
  const [listOpen, setListOpen] = useState(false);
  const latest = notices[0];
  if (!latest) return null;

  return (
    <div className="mt-6 border-y border-hub-line bg-white">
      <button
        type="button"
        data-bottom-notice
        aria-haspopup="dialog"
        onClick={() => setListOpen(true)}
        className="group hub-shell flex w-full items-center gap-5 py-4 text-left"
      >
        <span className="shrink-0 text-sm font-extrabold text-hub-text"><UiLabel k="hub.bottomNotice" /></span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium text-[#524f49] underline-offset-2 group-hover:text-black group-hover:underline">
          <EntryText entry={latest} field="title" className="truncate" />
          {isNew(latest.date) && (
            <span aria-label="NEW" role="img" className="shrink-0 rounded bg-hub-accent px-[5px] py-px text-[11px] font-black text-hub-text">{lang === "en" ? "NEW" : "N"}</span>
          )}
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-hub-muted"><UiLabel k="hub.bottomNoticeAll" /></span>
      </button>
      <EntryListDialog title={<UiLabel k="hub.bottomNotice" />} entries={notices} open={listOpen} onClose={() => setListOpen(false)} />
    </div>
  );
}
