/**
 * 툴사용법 25개와 공지에 넣는 첫걸음 글 1개 — 실제 화면이 움직이는 단계별 글 (한국어, 영어, 일본어, 중국어).
 * 글: stepGuides.data.json (한국어) / 번역: stepGuides.en.json, .ja.json, .zh.json (같은 순서, 같은 단계 수)
 * 화면: assets/guides/steps/packs/*.json / 썸네일: assets/guides/steps/thumbs/*.webp
 * 한국어 글을 고치면 번역 파일의 같은 단계도 함께 고쳐야 합니다. scripts/step-guides.test.mjs 가 단계 수와 파일을 확인합니다.
 */
import raw from "./stepGuides.data.json";
import en from "./stepGuides.en.json";
import ja from "./stepGuides.ja.json";
import zh from "./stepGuides.zh.json";
import { HUB_MANUALS_BASE_URL, localizedUrl, routePathFor } from "./seo";
import { siteAssetUrl } from "./siteAssets";
import type { Entry } from "./types";

export type StepLang = "ko" | "en" | "ja" | "zh";

export interface GuideStep {
  num: string; title: string; where: string; desc: string; clip: string; pack: string;
  /** 긴 글을 나누는 구간 제목과 설명. 구간이 시작되는 단계에만 적습니다. */
  part?: string; partDesc?: string;
}
export interface StepGuide {
  slug: string; title: string; name: string; group: string; aliases: string; lead: string;
  url: string; cta?: string;
  /** 툴사용법 목록이 아니라 공지에 넣는 글 */
  notice?: boolean; bannerTitle?: string; bannerSubtitle?: string;
  steps: GuideStep[];
  /** 이 글이 적힌 언어 */
  lang?: StepLang;
}

type StepText = Partial<Omit<GuideStep, "clip" | "pack">>;
type GuideText = Partial<Omit<StepGuide, "steps" | "url" | "notice" | "lang">> & { slug: string; steps: StepText[] };
const TEXT: Record<Exclude<StepLang, "ko">, GuideText[]> = { en, ja, zh };
/** 버튼과 안내 글자. 허브의 자동 번역(Google)을 거치지 않게 직접 적습니다. */
const UI = {
  ko: { cta: "", prev: "← 이전 글", next: "다음 글 →", nav: "이전 글, 다음 글", use: "사용법", steps: "단계 사용법" },
  en: { cta: "", prev: "← Previous", next: "Next →", nav: "Previous and next guides", use: "how to use guide", steps: " steps how to use" },
  ja: { cta: "Xcondaで使ってみる", prev: "← 前の記事", next: "次の記事 →", nav: "前の記事、次の記事", use: "使い方", steps: "ステップ 使い方" },
  zh: { cta: "去 Xconda 试试", prev: "← 上一篇", next: "下一篇 →", nav: "上一篇、下一篇", use: "使用方法 怎么用", steps: "步 使用方法" },
};
/** 소개 화면 속 글자까지 언어별로 만들어 둔 장면. 묶음 이름 뒤에 -en, -ja, -zh 가 붙습니다. */
const hasLabels = (clip: string) => clip.startsWith("in_") || clip === "id_0" || clip === "b1_in" || clip === "sa_5";

/** 허브 언어(ko, en, ja, zh-CN) → 글 언어 */
export const stepLang = (target: string): StepLang =>
  target.startsWith("ko") ? "ko" : target.startsWith("ja") ? "ja" : target.startsWith("zh") ? "zh" : "en";
/** 화면 요소의 lang 속성에 쓰는 값 */
export const stepHtmlLang = (target: string) => (stepLang(target) === "zh" ? "zh-CN" : stepLang(target));

function translate(g: StepGuide, lang: StepLang): StepGuide {
  if (lang === "ko") return { ...g, lang };
  const text = TEXT[lang].find((o) => o.slug === g.slug);
  if (!text) return { ...g, lang };
  const title = text.title ?? g.title;
  return {
    ...g, ...text, lang, title,
    name: /\[([^\]]+)\]$/.exec(title)?.[1] ?? g.name,
    aliases: `${text.aliases ?? ""} ${g.aliases}`.trim(),
    cta: text.cta ?? (UI[lang].cta || undefined),
    steps: g.steps.map((s, i) => ({ ...s, ...text.steps[i], pack: hasLabels(s.clip) ? `${s.pack}-${lang}` : s.pack })),
  };
}

const made = new Map<StepLang, { all: StepGuide[]; tools: StepGuide[]; notices: StepGuide[] }>();
/** 이 언어의 글. 한 번 만든 것은 그대로 다시 씁니다. */
function guides(target: string) {
  const lang = stepLang(target);
  let hit = made.get(lang);
  if (!hit) {
    const all = (raw as StepGuide[]).map((g) => translate(g, lang));
    hit = { all, tools: all.filter((g) => !g.notice), notices: all.filter((g) => g.notice) };
    made.set(lang, hit);
  }
  return hit;
}
const UPDATED = "2026-12-30";

const BASE = "assets/guides/steps";
/** 그림 속에 글자가 있어서 언어별로 따로 만든 썸네일 */
const TEXT_THUMBS = new Set(["flexboard", "image", "blocking-board", "blocking-board-camera", "workspace", "directors-cut", "drct-seq"]);
export const stepThumb = (g: StepGuide) =>
  siteAssetUrl(`${BASE}/thumbs/${g.slug}${TEXT_THUMBS.has(g.slug) && g.lang && g.lang !== "ko" ? `-${g.lang}` : ""}.webp`);
/** 공유할 때 보이는 그림(jpg). 썸네일로 만들고, 파일 이름 규칙도 같습니다. */
const stepShareImage = (g: StepGuide) =>
  siteAssetUrl(`${BASE}/og/${g.slug}${TEXT_THUMBS.has(g.slug) && g.lang && g.lang !== "ko" ? `-${g.lang}` : ""}.jpg`);
export const stepPackUrl = (pack: string) => siteAssetUrl(`${BASE}/packs/${pack}.json`);

/** 대괄호 속 이름이 두 줄로 갈라지지 않게 합니다. */
export const cardTitle = (g: StepGuide) => g.title.replace(/\[[^\]]+\]$/, (m) => m.replace(/ /g, "\u00a0"));

/** 툴사용법 카드 25개 */
export const stepGuidesFor = (target: string): StepGuide[] => guides(target).tools;

export const findStepGuide = (slug: string | null | undefined, target: string): StepGuide | undefined =>
  slug ? guides(target).all.find((g) => g.slug === slug) : undefined;

/** 글의 자기 주소(사이트 안 경로). 페이지는 scripts/step-guide-pages.mjs 가 만듭니다. */
export const stepGuidePath = (g: Pick<StepGuide, "slug" | "notice">) => routePathFor(g.notice ? "notice" : "guide", g.slug)!;

/** 언어까지 담긴 공유 주소. 예: https://hub.xconda.ai/ja/guide/flexboard/ , 영어는 https://www.xconda.ai/hub/guide/flexboard/ */
export const stepGuideUrl = (g: Pick<StepGuide, "slug" | "notice">, target: string) =>
  localizedUrl(HUB_MANUALS_BASE_URL, stepLang(target), stepGuidePath(g));

/** 새 글인지 */
export const isStepEntry = (e: { id: string }) => e.id.startsWith("tool-");

export function stepGuideEntry(g: StepGuide): Entry {
  return {
    id: `tool-${g.slug}`, slug: g.slug, type: g.notice ? "notice" : "guide", title: g.title, summary: g.lead, category: g.group,
    date: UPDATED, tags: [g.name, g.group],
    url: g.url, tool: g.name, blocks: [], ogImage: stepShareImage(g),
    // 화면 언어로 이미 적은 글이라 Google 번역이 다시 바꾸지 않게 합니다(EntryText).
    approvedText: true, textLang: stepHtmlLang(g.lang ?? "ko"),
    /** 통합검색에서만 쓰는 다른 이름 (화면에는 나오지 않음) */
    keywords: g.aliases,
    ...(g.notice && {
      cover: `${BASE}/thumbs/${g.slug}.webp`, bannerArt: `assets/img/banners/${g.slug}.jpg`,
      bannerTitle: g.bannerTitle, bannerSubtitle: g.bannerSubtitle,
    }),
  };
}

/** 통합검색과 관련 글에 쓰는 툴사용법 목록. 노션 가이드 글도 그대로 뒤에 둡니다. */
export function withStepGuides(posts: Entry[], target: string): Entry[] {
  return [...guides(target).tools.map(stepGuideEntry), ...posts];
}

/** 공지 목록에 첫걸음 글을 넣습니다. 위에 고정한 공지 바로 다음 자리예요. 공지를 받기 전에는 넣지 않습니다(혼자 먼저 나왔다가 자리가 바뀌지 않게). */
export function withNoticeGuides(notices: Entry[], target: string): Entry[] {
  if (!notices.length) return notices;
  const at = Math.max(1, notices.filter((n) => n.pinned).length);
  return [...notices.slice(0, at), ...guides(target).notices.map(stepGuideEntry), ...notices.slice(at)];
}

/** 글 맨 아래의 이전 글, 다음 글. 카드 순서를 따르고, 첫걸음 글 다음에는 첫 번째 툴사용법이 나옵니다. */
export function stepGuideNeighbors(g: StepGuide): { side: "prev" | "next"; label: string; title: string; entry: Entry }[] {
  const { tools } = guides(g.lang ?? "ko");
  const ui = UI[g.lang ?? "ko"];
  const at = tools.findIndex((o) => o.slug === g.slug);
  const prev = at > 0 ? tools[at - 1] : undefined;
  const next = tools[at + 1];
  return [
    ...(prev ? [{ side: "prev" as const, label: ui.prev, title: cardTitle(prev), entry: stepGuideEntry(prev) }] : []),
    ...(next ? [{ side: "next" as const, label: ui.next, title: cardTitle(next), entry: stepGuideEntry(next) }] : []),
  ];
}

/** 이전 글, 다음 글 묶음의 이름 (화면 읽기 프로그램용) */
export const stepGuideNavLabel = (g: StepGuide) => UI[g.lang ?? "ko"].nav;

/** AI 질문(챗봇)이 읽는 글 */
export function stepGuideDocs(target: string) {
  const ui = UI[stepLang(target)];
  return guides(target).all.map((g) => ({
    id: `tool-${g.slug}`, kind: "tool" as const, slug: `tool:${g.slug}`, toolSlug: g.slug, title: g.title,
    summary: [g.lead, ...g.steps.map((s, i) => `${i + 1}. ${s.desc}`)].join("\n"),
    translated: true,
    // 부르는 이름과 "사용법", "n단계"로 물어봐도 찾을 수 있게 앞에 여러 번 적습니다.
    text: [
      ...Array(4).fill(`${g.name} ${g.aliases} ${ui.use}`), `${g.steps.length - 1}${ui.steps}`,
      g.title, g.lead, ...g.steps.flatMap((s) => [s.title, s.desc]),
    ].join(" "),
    docUrl: stepGuideUrl(g, target),
  }));
}
