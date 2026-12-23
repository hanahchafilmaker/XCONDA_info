import { useId, useState } from "react";
import { cn } from "../utils/cn";
import type { Entry } from "../content/types";
import { RichText, HubSectionHead } from "./common";
import { useContent } from "../content/ContentContext";
import { formatDate, isNew } from "../notion";
import { useLang } from "../i18n";
import { IconArrow, IconPlus } from "./volt";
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
  const { t } = useLang();

  return (
    <div className="border-b border-hub-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={answerId}
        className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-2 py-4 text-left transition-colors hover:bg-black/[0.02] min-[720px]:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto] min-[720px]:gap-x-[18px]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="min-w-0 break-words text-[15px] font-bold leading-relaxed text-hub-text group-hover:text-neutral-600">
            {f.title}
          </span>
          {isNew(f.date) && (
            <span className="shrink-0 text-[11px] font-extrabold tracking-wide text-hub-muted">
              <span aria-hidden className="mr-1 inline-block size-[7px] rounded-full bg-hub-accent align-middle" />
              NEW
            </span>
          )}
        </span>
        <span className="justify-self-end text-xs text-hub-muted">{formatDate(f.date)}</span>
        <span className="hidden justify-self-end text-xs text-hub-muted min-[720px]:block">{f.author}</span>
        <IconPlus
          className={cn("hidden h-4 w-4 text-neutral-500 transition-transform duration-300 min-[720px]:block", open && "rotate-45 text-black")}
        />
        <IconPlus className={cn("h-4 w-4 text-neutral-500 transition-transform duration-300 min-[720px]:hidden", open && "rotate-45 text-black")} />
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
              <RichText value={f.summary} />
            </p>
            <button
              type="button"
              onClick={onOpen}
              className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-neutral-500 transition-colors hover:text-hub-text"
            >
              {t("hub.qnaFull")} <IconArrow className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Q&A 섹션 — Notion `Type = FAQ`(또는 Q&A) 글이 노출됩니다. 시안처럼 아코디언으로 펼쳐 봅니다. */
const PAGE = 6;

export default function Qna() {
  const { t, lang } = useLang();
  const supportEmail = supportEmailFor(lang);
  const { faqs, openEntry } = useContent();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? faqs : faqs.slice(0, PAGE);

  return (
    <section id="faq" className="scroll-mt-20 py-8">
      <div className="hub-shell">
        <HubSectionHead
          title="Q&A"
          count={t("hub.qnaCount")}
          sub={t("hub.qnaSub")}
          viewAllHref={`${hubBase()}qna/`}
          viewAllLabel={t("hub.viewAll")}
        />
        <p className="-mt-2 mb-5 text-[13.5px] leading-snug text-[#6b6860]">
          <a
            href={`mailto:${supportEmail}`}
            className="font-semibold text-hub-text underline underline-offset-2 hover:text-hub-muted"
          >
            {supportEmail}
          </a>
        </p>
        {faqs.length === 0 ? (
          <p className="text-sm text-neutral-500">{t("hub.qnaEmpty")}</p>
        ) : (
          <>
            <div className="border-t-[1.5px] border-hub-text">
              {visible.map((f) => (
                <QnaItem key={f.id} f={f} onOpen={() => openEntry(f)} />
              ))}
            </div>
            {faqs.length > PAGE && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="mt-4 w-full rounded-lg border border-hub-line py-3 text-xs font-medium text-neutral-600 transition hover:bg-black/[0.02]"
              >
                {showAll ? t("hub.qnaLess") : `${t("hub.qnaMore")} (${faqs.length - PAGE})`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export { supportEmailFor, SUPPORT_EMAIL_GLOBAL, SUPPORT_EMAIL_KO };
