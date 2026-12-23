import { useContent } from "../content/ContentContext";
import { isNew } from "../notion";
import { useLang } from "../i18n";

/**
 * 허브 개편 시안 (2026-12-23) 하단 공지 바 — 한 줄짜리 최신 공지.
 * 클릭하면 최신 공지를 상세 모달로 엽니다.
 */
export default function BottomNoticeBar() {
  const { t } = useLang();
  const { notices, openEntry } = useContent();
  const latest = notices[0];
  if (!latest) return null;

  return (
    <div className="border-y border-hub-line bg-white">
      <button
        type="button"
        onClick={() => openEntry(latest)}
        aria-label={t("hub.bottomNoticeAria")}
        className="hub-shell flex w-full items-center gap-5 py-4 text-left"
      >
        <span className="shrink-0 text-sm font-extrabold text-hub-text">{t("hub.bottomNotice")}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-black underline underline-offset-2">
          {latest.title}{" "}
          {isNew(latest.date) && (
            <span aria-hidden className="ml-1 inline-block size-[7px] rounded-full bg-hub-accent align-middle" />
          )}
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-hub-muted">{t("hub.bottomNoticeAll")}</span>
      </button>
    </div>
  );
}
