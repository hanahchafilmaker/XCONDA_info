import { useMemo } from "react";
import { useContent } from "../content/ContentContext";
import type { Entry } from "../content/types";
import { useLang } from "../i18n";
import { EntryLink, HubSectionHead } from "./common";

/**
 * 영어 홈 전용 「Start here」 — 처음 온 사람이 입문 글 → Flex Board → 첫 영상 순서로 따라가는 길과
 * 실제 제작 사례 한 건 (MHW 2026-12-24 A-16). 한국어 홈은 허브 시안 그대로라 그리지 않습니다.
 *
 * 글이 하나라도 없으면 순서가 끊기므로 구역 전체를 숨깁니다.
 */
const STEPS = [
  {
    slug: "ai-video-beginner-guide",
    title: "Learn the basics",
    text: "See how a script becomes a video, even if you’re new to AI.",
  },
  {
    slug: "flexboard-storyboard-guide",
    title: "Plan it in Flex Board",
    text: "Turn your script into a storyboard and fix only the cuts that need it.",
  },
  {
    slug: "scenario-to-final-video",
    title: "Make your first video",
    text: "Follow the full workflow from script to finished video.",
  },
] as const;

/** 수치는 이 글 본문에 실린 큐브베리 자체 집계입니다. 글이 바뀌면 함께 고칩니다. */
const EXAMPLE_SLUG = "ai-video-background-consistency";

export default function StartHere() {
  const { lang } = useLang();
  const { entries, openEntry } = useContent();
  const bySlug = useMemo(() => new Map(entries.map((entry) => [entry.slug, entry])), [entries]);
  if (lang !== "en") return null;

  const steps = STEPS.map((step) => ({ ...step, entry: bySlug.get(step.slug) }));
  if (steps.some((step) => !step.entry)) return null;
  const example = bySlug.get(EXAMPLE_SLUG);

  return (
    <section id="start-here" data-start-here className="hub-shell">
      <div className="border-b border-hub-line pb-[38px] pt-[30px]">
        <HubSectionHead title="Start here" count="3 steps" sub="New to Xconda? Follow these three guides to your first video." />
        <ol className="grid grid-cols-1 gap-3.5 min-[761px]:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.slug} className="min-w-0">
              <EntryLink
                entry={step.entry as Entry}
                onOpen={() => openEntry(step.entry as Entry)}
                data-start-step={step.slug}
                className="group flex h-full min-w-0 items-start gap-3 rounded-xl border border-hub-line bg-white p-4 text-left transition duration-200 hover:shadow-[0_10px_24px_-12px_rgb(20_20_19/0.35)]"
              >
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-hub-text text-[13px] font-extrabold text-hub-accent">
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-extrabold leading-snug text-hub-text underline-offset-2 group-hover:underline">
                    {step.title}
                  </span>
                  <span className="mt-1 block text-[13.5px] leading-relaxed text-[#6b6860]">{step.text}</span>
                </span>
              </EntryLink>
            </li>
          ))}
        </ol>
        {example && (
          <EntryLink
            entry={example}
            onOpen={() => openEntry(example)}
            data-start-example
            className="group mt-3.5 flex w-full min-w-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-hub-text p-4 text-left text-white"
          >
            <span className="text-[20px] font-extrabold tracking-[-0.02em] text-hub-accent">6–7 → 3–4</span>
            <span className="min-w-0 flex-1 basis-60 text-[13.5px] leading-relaxed">
              Regenerations dropped from 6–7 to 3–4 in Cubeberry’s own production, <i>Cold Sight</i>.{" "}
              <span className="font-bold underline underline-offset-2">See how</span>
            </span>
          </EntryLink>
        )}
      </div>
    </section>
  );
}
