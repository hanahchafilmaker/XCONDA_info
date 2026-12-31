import { cardTitle, stepGuideEntry, stepGuidesFor, stepThumb } from "../content/stepGuides";
import { UiLabel, useLang } from "../i18n";
import { useContent } from "../content/ContentContext";
import { EntryLink, HubSectionHead } from "./common";

/**
 * 홈 「툴사용법」 — 실제 화면이 움직이는 글 25개를 언제나 모두 보여 줍니다(src/content/stepGuides.ts).
 * 모두 보여 주므로 「전체 보기」 버튼은 없습니다. 카드를 누르면 글 창이 열립니다.
 */
export default function Guides() {
  const { target } = useLang();
  const { openTool } = useContent();
  return (
    <section id="guides" className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead
          title={<UiLabel k="hub.tabGuides" />}
          count={<UiLabel k="hub.guideCount" />}
          sub={<UiLabel k="hub.guideSub" />}
        />

        <div className="grid grid-cols-1 gap-x-4 gap-y-6 min-[561px]:grid-cols-2 min-[761px]:grid-cols-4">
          {stepGuidesFor(target).map((guide) => {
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
      </div>
    </section>
  );
}
