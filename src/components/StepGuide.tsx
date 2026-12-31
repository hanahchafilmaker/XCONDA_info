import { useEffect, useRef } from "react";
import { stepPackUrl, type StepGuide as Guide } from "../content/stepGuides";
import { mountStepGuide } from "../content/stepPlayer";

const loadPack = async (name: string) => {
  const res = await fetch(stepPackUrl(name));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return res.json();
};

/** 글 창 안의 단계별 움직이는 화면 */
export function StepGuide({ guide }: { guide: Guide }) {
  const host = useRef<HTMLDivElement | null>(null);
  useEffect(() => (host.current ? mountStepGuide(host.current, guide, loadPack) : undefined), [guide]);
  return <div ref={host} data-step-guide={guide.slug} />;
}
