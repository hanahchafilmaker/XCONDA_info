import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cardTitle, stepGuideEntry, stepGuidesFor, stepThumb } from "../content/stepGuides";
import { UiLabel, useLang } from "../i18n";
import { useContent } from "../content/ContentContext";
import { sectionPageFromPathname } from "../content/seo";
import { EntryLink, HubSectionHead, MoreToggle } from "./common";

/**
 * 홈 「툴사용법」 — 실제 화면이 움직이는 글 25개(src/content/stepGuides.ts). 카드를 누르면 글 창이 열립니다.
 * 처음에는 16개만 보이고, 카드 아래 줄을 누르면 그 자리에서 나머지가 펼쳐집니다. 다시 누르면 접힙니다.
 */
const FOLDED = 16;

export default function Guides() {
  const { target } = useLang();
  const { openTool } = useContent();
  // `/guide/` 주소로 들어온 사람은 전체 가이드를 찾는 중이므로 처음부터 펼칩니다.
  const [expanded, setExpanded] = useState(() => sectionPageFromPathname(window.location.pathname)?.anchor === "guides");
  const guides = stepGuidesFor(target);
  const more = useRef<HTMLButtonElement>(null);
  /** 접으면 화면이 짧아져 아래 구역으로 튀므로, 누른 줄이 화면의 같은 자리에 남게 맞춥니다. */
  const toggle = () => {
    const before = more.current?.getBoundingClientRect().top ?? 0;
    flushSync(() => setExpanded((value) => !value));
    const page = document.scrollingElement;
    const moved = (more.current?.getBoundingClientRect().top ?? 0) - before;
    if (expanded && page && moved) page.scrollTo?.({ top: page.scrollTop + moved, behavior: "instant" });
  };
  return (
    <section id="guides" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabGuides" />}
          count={<UiLabel k="hub.guideCount" />}
          sub={<UiLabel k="hub.guideSub" />}
        />

        <div id="guide-cards" className="grid grid-cols-1 gap-x-4 gap-y-6 min-[561px]:grid-cols-2 min-[761px]:grid-cols-4">
          {(expanded ? guides : guides.slice(0, FOLDED)).map((guide) => {
            const entry = stepGuideEntry(guide);
            return (
              <EntryLink
                key={guide.slug}
                entry={entry}
                data-guide-card={guide.slug}
                data-tool-card={guide.slug}
                lang={entry.textLang}
                translate="no"
                onOpen={() => openTool(guide.slug)}
                className="notranslate group flex min-w-0 flex-col text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
              >
                <span className="hub-guide-cover has-pic">
                  <img src={stepThumb(guide)} alt="" loading="lazy" />
                </span>
                <span className="mb-1.5 line-clamp-2 text-[14.5px] font-bold leading-[1.42] tracking-[-0.015em] text-hub-text">
                  {cardTitle(guide)}
                </span>
                <span className="text-xs text-[#5f5b54]">{guide.group}</span>
              </EntryLink>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <MoreToggle ref={more} data-guides-more aria-expanded={expanded} aria-controls="guide-cards" onClick={toggle}>
            <UiLabel k={expanded ? "hub.guideCollapse" : "hub.guideMore"} />
          </MoreToggle>
          <a
            href="/user-guide.html"
            data-full-guide-link
            className="inline-flex min-h-9 items-center rounded-full border border-hub-line bg-white px-4 text-sm font-semibold text-hub-text transition-colors hover:bg-hub-accent-soft"
          >
            <UiLabel k="hub.fullGuide" />
          </a>
        </div>
      </div>
    </section>
  );
}
