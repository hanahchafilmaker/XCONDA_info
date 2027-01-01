import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Entry } from "../content/types";
import { useContent } from "../content/ContentContext";
import { EntryText } from "./common";
import { formatDate } from "../notion";
import { fixedLabel, UiLabel, useLang } from "../i18n";
import { IconArrow, IconClose, IconSearch, Pill } from "./volt";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Command, CommandInput, CommandItem, CommandList } from "./ui/command";

type Kind = "notice" | "news" | "guide" | "blog" | "faq";
type Hit = { id: string; kind: Kind; title: string; sub: string; meta: string; entry: Entry };
const PAGE = 24;
const KIND_TONE: Record<Kind, string> = { notice: "zinc", news: "zinc", guide: "zinc", blog: "zinc", faq: "zinc" };
const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase().trim();
const toHit = (e: Entry, kind: Kind): Hit => ({ id: e.id, kind, title: e.title, sub: e.summary, meta: `${formatDate(e.date)} · ${e.category}`, entry: e });

export default function SearchOverlay({ open, onClose, initialQuery = "" }: { open: boolean; onClose: () => void; initialQuery?: string }) {
  const { t: translate, target } = useLang();
  // 화면 글자는 UiLabel, 글자만 필요한 곳(placeholder·aria-label)은 t 를 씁니다.
  const t = (key: string) => fixedLabel(key, target) ?? translate(key);
  const { notices, news, guides, blogs, faqs, openEntry } = useContent();
  const [q, setQ] = useState(initialQuery);
  const [kind, setKind] = useState<Kind | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const pendingEntry = useRef<Entry | null>(null);

  useEffect(() => {
    if (open) { setQ(initialQuery); setKind("all"); setLimit(PAGE); }
  }, [open, initialQuery]);

  const all = useMemo(() => [
    ...notices.map((e) => toHit(e, "notice")),
    ...news.map((e) => toHit(e, "news")),
    ...guides.map((e) => toHit(e, "guide")),
    ...blogs.map((e) => toHit(e, "blog")),
    ...faqs.map((e) => toHit(e, "faq")),
  ], [notices, news, guides, blogs, faqs]);

  // Keep content filtering here (including Korean); cmdk owns selection, not ranking.
  const matches = useMemo(() => {
    const term = normalize(q);
    const tokens = term.split(/\s+/).filter(Boolean);
    return all.filter((h) => kind === "all" || h.kind === kind)
      .map((hit) => {
        const title = normalize(hit.title);
        const text = normalize(`${hit.title} ${hit.sub} ${hit.meta} ${hit.entry.tags.join(" ")} ${hit.entry.keywords ?? ""}`);
        const score = term && title === term ? 3 : term && title.startsWith(term) ? 2 : term && title.includes(term) ? 1 : 0;
        return { hit, score, match: tokens.every((token) => text.includes(token)) };
      })
      .filter((item) => item.match)
      .sort((a, b) => b.score - a.score)
      .map(({ hit }) => hit);
  }, [q, kind, all]);
  const results = matches.slice(0, limit);
  const kindLabel: Record<Kind | "all", ReactNode> = {
    all: <UiLabel k="v.search.all" />, notice: <UiLabel k="nav.notices" />, news: <UiLabel k="nav.news" />,
    guide: <UiLabel k="nav.tools" />, blog: <UiLabel k="nav.blog" />, faq: <UiLabel k="nav.qna" />,
  };
  const reset = () => { setQ(""); setKind("all"); setLimit(PAGE); inputRef.current?.focus(); };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent
        data-search-dialog
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current = document.activeElement as HTMLElement | null;
          pendingEntry.current = null;
          inputRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (returnFocus.current?.isConnected) returnFocus.current.focus();
          // Restore the original trigger before the article captures it. No timeout race.
          if (pendingEntry.current) { openEntry(pendingEntry.current); pendingEntry.current = null; }
        }}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <DialogTitle className="text-sm font-semibold"><UiLabel k="v.nav.search" /></DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("v.search.close")}><IconClose className="size-4" /></Button>
          </DialogClose>
        </div>
        <DialogDescription className="px-5 pb-3 text-xs text-neutral-600"><UiLabel k="v.search.description" /></DialogDescription>
        <Command label={t("v.nav.search")} shouldFilter={false} loop vimBindings={false}
          onKeyDownCapture={(event) => {
            if ((event.target as HTMLElement).closest("button") && ["Enter", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) event.stopPropagation();
            // Korean/Japanese IME confirmation must not open the selected result.
            if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.stopPropagation();
          }}
        >
          <div className="mx-4 mb-3 flex items-center gap-3 rounded-xl border border-black/15 px-3 focus-within:border-neutral-700 focus-within:ring-2 focus-within:ring-neutral-200">
            <IconSearch className="size-5 shrink-0 text-neutral-600" />
            <CommandInput ref={inputRef} value={q} onValueChange={(value) => { setQ(value); setLimit(PAGE); }}
              placeholder={t("v.search.placeholder")} aria-label={t("v.nav.search")} translate={fixedLabel("v.search.placeholder", target) ? "no" : undefined} autoComplete="off" spellCheck={false} />
            {q && <Button variant="ghost" size="icon" onClick={() => { setQ(""); setLimit(PAGE); inputRef.current?.focus(); }} aria-label={t("v.search.clear")}><IconClose className="size-4" /></Button>}
          </div>
          <div role="group" aria-label={t("v.search.filter")} className="flex shrink-0 flex-wrap gap-1.5 border-b border-black/[0.06] px-4 pb-3">
            {(Object.keys(kindLabel) as (Kind | "all")[]).map((k) => (
              <Button key={k} size="sm" variant={kind === k ? "default" : "outline"} aria-pressed={kind === k}
                onClick={() => { setKind(k); setLimit(PAGE); }}>{kindLabel[k]}</Button>
            ))}
          </div>
          <CommandList label={t("v.search.results")}>
            {results.map((h) => (
              <CommandItem key={`${h.kind}-${h.id}`} value={`${h.kind}-${h.id}`} data-search-kind={h.kind}
                onSelect={() => { pendingEntry.current = h.entry; onClose(); }}>
                <span className="mt-0.5 shrink-0"><Pill tone={KIND_TONE[h.kind]}>{kindLabel[h.kind]}</Pill></span>
                <span className="min-w-0 flex-1">
                  <span data-search-title className="block text-[14px] font-medium leading-snug"><EntryText entry={h.entry} field="title" /></span>
                  <span className="mt-1 line-clamp-1 text-xs text-neutral-600"><EntryText entry={h.entry} field="summary" /></span>
                  <span className="mt-1 block text-caption text-neutral-600">{h.meta}</span>
                </span>
                <IconArrow className="mt-1 size-4 shrink-0 text-neutral-600" />
              </CommandItem>
            ))}
          </CommandList>
          {matches.length === 0 && (
            <div className="px-5 py-7 text-center">
              <p className="text-sm font-medium"><UiLabel k="v.search.empty" /></p>
              <p className="mt-2 text-xs text-neutral-600"><UiLabel k="v.search.emptyHint" /></p>
              <Button variant="outline" size="sm" className="mt-4" onClick={reset}><UiLabel k="v.search.reset" /></Button>
            </div>
          )}
          {matches.length > limit && <Button variant="ghost" size="sm" className="mx-4 my-2" onClick={() => setLimit((n) => n + PAGE)}><UiLabel k="v.search.more" /></Button>}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-black/[0.07] bg-ink-950 px-5 py-3 text-xs text-neutral-600">
            <span role="status" aria-live="polite" aria-atomic="true">{results.length} / {matches.length} <UiLabel k="v.search.results" /></span>
            <span className="hidden sm:inline">↑↓ <UiLabel k="v.search.navigate" /> · Enter <UiLabel k="v.search.open" /> · Esc <UiLabel k="v.search.close" /></span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
