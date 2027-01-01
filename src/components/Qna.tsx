import { useId, useMemo, useState } from "react";
import { cn } from "../utils/cn";
import type { Entry } from "../content/types";
import { EntryLink, EntryText, HubSectionHead } from "./common";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { UiLabel, useLang } from "../i18n";
import { IconArrow, IconPlus } from "./volt";
import EntryListDialog from "./EntryListDialog";
import { hubBase } from "../seo";

/**
 * 문의 메일 — 도메인·메일 분리 정책(2026-11-27 대표 승인).
 *   ko        → cubeberry@cuberry.kr  (한국 · cuberry.kr)
 *   en·ja·zh  → product@cubeberry.ai  (글로벌·미국 제품 문의 · cubeberry.ai)
 * 결제·계약 창구 info@cubeberry.ai(미국 법인)는 푸터·구조화 데이터의 리셀러 노드에 남깁니다.
 * Q&A 섹션 링크 · 푸터(Closing.tsx) · 구조화 데이터가 같은 규칙을 씁니다.
 */
const SUPPORT_EMAIL_GLOBAL = "product@cubeberry.ai";
const SUPPORT_EMAIL_KO = "cubeberry@cuberry.kr";

/** 문의 메일. 한국어 화면은 한국(cuberry.kr), 그 밖의 언어는 글로벌(cubeberry.ai)입니다. */
function supportEmailFor(lang?: string): string {
  return lang && !String(lang).toLowerCase().startsWith("ko") ? SUPPORT_EMAIL_GLOBAL : SUPPORT_EMAIL_KO;
}

function QnaItem({ f, onOpen }: { f: Entry; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const answerId = useId();

  return (
    <div className="border-b border-hub-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={answerId}
        className="group grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 px-2 py-4 text-left transition-colors hover:bg-black/[0.02] min-[720px]:grid-cols-[minmax(0,1fr)_auto_auto_auto] min-[720px]:gap-x-[18px]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="min-w-0 break-words text-[15px] font-bold leading-relaxed text-hub-text group-hover:text-neutral-600">
            <EntryText entry={f} field="title" />
          </span>
          {isNew(f.date) && (
            <span className="shrink-0 text-caption font-extrabold tracking-wide text-hub-muted">
              <span aria-hidden className="mr-1 inline-block size-[7px] rounded-full bg-hub-accent align-middle" />
              NEW
            </span>
          )}
        </span>
        <span className="justify-self-end text-xs text-hub-muted">{formatDate(f.date)}</span>
        <span className="hidden justify-self-end text-xs text-hub-muted min-[720px]:block">{f.author}</span>
        <IconPlus className={cn("h-4 w-4 text-neutral-500 transition-transform duration-300", open && "rotate-45 text-black")} />
      </button>
      <div
        id={answerId}
        inert={!open}
        aria-hidden={!open}
        className="grid transition-[grid-template-rows] duration-300 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div className="px-2 pb-[18px] text-[14px] leading-[1.68] text-[#6b6860]">
            <p className="whitespace-pre-line">
              <EntryText entry={f} field="summary" />
            </p>
            <EntryLink
              entry={f}
              onOpen={onOpen}
              className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-neutral-500 transition-colors hover:text-hub-text"
            >
              <UiLabel k="hub.qnaFull" /> <IconArrow className="h-4 w-4" />
            </EntryLink>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Q&A 섹션 — Notion `Type = FAQ`(또는 Q&A) 글이 노출됩니다. 시안처럼 아코디언으로 펼쳐 봅니다. */
const PAGE = 6;

export default function Qna() {
  const { t, target } = useLang();
  // JA/ZH 도 글로벌 메일입니다 — 화면 사전(lang)은 ko 라 목표 언어(target)로 봅니다.
  const supportEmail = supportEmailFor(target);
  const { faqs, openEntry } = useContent();
  const [listOpen, setListOpen] = useState(false);
  // 첫 화면은 노션 순서(대표 질문) 그대로, 전체 보기 창은 최신 날짜순입니다.
  const byDate = useMemo(() => [...faqs].sort((a, b) => b.date.localeCompare(a.date)), [faqs]);
  const visible = faqs.slice(0, PAGE);

  return (
    <section id="faq" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title="Q&A"
          count={<UiLabel k="hub.qnaCount" />}
          sub={
            <>
              <UiLabel k="hub.qnaSub" />{" "}
              <a
                href={`mailto:${supportEmail}`}
                className="ml-1 inline-flex items-center gap-1 border-b border-hub-text/30 font-bold text-hub-text transition-colors hover:border-hub-text"
              >
                <span aria-hidden>→</span>
                <span className="notranslate">{supportEmail}</span>
              </a>
            </>
          }
          viewAllHref={`${hubBase()}qna/`}
          viewAllLabel={<UiLabel k="hub.viewAll" />}
          onViewAll={() => setListOpen(true)}
        />
        {faqs.length === 0 ? (
          <p className="text-sm text-neutral-500">{t("hub.qnaEmpty")}</p>
        ) : (
          <div className="border-t-[1.5px] border-hub-text">
            {visible.map((f) => (
              <QnaItem key={f.id} f={f} onOpen={() => openEntry(f)} />
            ))}
          </div>
        )}
        <EntryListDialog title="Q&A" entries={byDate} thumbs={false} open={listOpen} onClose={() => setListOpen(false)} />
      </div>
    </section>
  );
}

export { supportEmailFor, SUPPORT_EMAIL_GLOBAL, SUPPORT_EMAIL_KO };
