import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { Entry } from "../content/types";
import { RichText } from "./common";
import { useContent } from "../content/ContentContext";
import { buildChatIndex, searchChat, SCORE_GOOD, SCORE_MAYBE } from "../content/chatSearch";
import { localizeChatContact } from "../content/chatContact";
import { BEGINNER_STEP_COUNT, getBeginnerGuide, matchBeginnerGuideIntent } from "../content/beginnerGuide";
import { parseChatDeepLink } from "../content/chatDeepLink";
import {
  trackChatFirstQuestion,
  trackChatOpen,
  trackChatSourceClick,
  type ChatEntryPoint,
  type ChatInputSource,
  type ChatSourceKind,
} from "../content/chatAnalytics";
import { TOOLS } from "../content/tools";
import { localizeTool } from "../i18n/content";
import { useLang } from "../i18n";
import { routePathFor, routePrefixFor } from "../content/seo";
import { aiLangOf, loadChatTranslations, type ChatTranslations } from "../content/chatI18n";
import { askQnaAiDetailed, resolveQnaAiEndpoint, type AiDoc, type AiHistoryTurn } from "../content/qnaAi";
import { wwwUrl } from "../content/cta";
import { currentGuidePath, siteAssetUrl } from "../content/siteAssets";
import { supportEmailFor } from "./Qna";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  Clapperboard,
  Coins,
  CornerDownRight,
  Loader2,
  Orbit,
  RefreshCw,
  RotateCcw,
  Video,
} from "lucide-react";
import { IconArrow, IconClose, Pill, XcondaAiAvatar } from "./volt";

/**
 * XCONDA AI 가이드 패널 (ChatBot.tsx).
 *
 * - 홈 검색창 아래 AI 진입 행, 우측 하단 버튼, 공유용 바로 체험 링크(?ai=1 / ?ask=...)로
 *   같은 채팅 패널을 엽니다.
 * - 예시 질문 클릭은 입력칸만 채우며 자동 전송하지 않습니다.
 * - 생성 중에는 상태 문구만 보여 주고(FAQ 카드 혼재 방지), 완료 시 AI 답변 아래에
 *   공식 가이드·공지 출처와 관련 FAQ를 순서대로 배치합니다.
 * - 실패 시에는 '다시 시도'(중복 질문 없이 같은 턴 재시도)와 '관련 가이드 보기',
 *   그리고 조회된 공식 가이드 출처 링크를 제공합니다.
 * - 처음 쓰는 방문자를 위한 5단계 이미지 중심 초보자 가이드와 국제 고객센터 연락처
 *   분리 규칙(product@cubeberry.ai)을 유지합니다.
 */

export interface ChatOpenRequest {
  seq: number;
  entryPoint: ChatEntryPoint;
  prefill?: string;
  opener?: HTMLElement | null;
}

type Kind = "faq" | "notice" | "guide" | "tool";

/** title·summary 는 화면 언어로 보여 줄 글자, translated 는 해당 화면 언어 번역이 있는지 여부 */
type Doc = {
  id: string;
  kind: Kind;
  slug: string;
  toolSlug?: string;
  title: string;
  summary: string;
  translated: boolean;
  text: string;
  docUrl: string;
  date?: string;
  entry?: Entry;
};

type SourceLink = {
  id: string;
  kind: ChatSourceKind;
  slug: string;
  title: string;
  url: string;
  translated: boolean;
  toolSlug?: string;
  entry?: Entry;
};

type Msg =
  | { id: number; who: "user"; text: string }
  | { id: number; who: "bot"; text: string; options?: string[]; clarify?: boolean }
  /** 이미지 생성부터 시작하는 단계별 초보자 가이드 카드 */
  | { id: number; who: "guide"; stepIndex: number }
  /** AI 답변 턴 — 생성 중 → 완료(AI 답변 + 공식 출처 + 관련 FAQ) / 실패(복구 버튼 + 공식 출처) */
  | {
      id: number;
      who: "turn";
      status: "pending" | "success" | "error" | "offline_doc";
      question: string;
      aiText?: string;
      sources: SourceLink[];
      faqDoc?: Doc;
      followUps: string[];
      showGuides: boolean;
      aiDocs: AiDoc[];
      historySnapshot: AiHistoryTurn[];
    };

/** id 를 뺀 새 메시지 */
type NewMsg = Msg extends infer M ? (M extends Msg ? Omit<M, "id"> : never) : never;

/* ─────────────────────── 런처 스타일 변형 (2026-12-01) ───────────────────────
 * "챗봇 버튼이 눈에 안 띈다" = 디자인 문제. 원인은 색이었습니다.
 *   사이트 배경 #f4f3f0  vs  기존 버튼 white/90 → #fefefe
 *   채널 차이 14(0~255) — 사실상 같은 색이라 그림자만으로 버티던 상태.
 *
 * 다섯 가지를 **실제 컴포넌트에** 넣고 화면에서 바로 바꿔 볼 수 있게 했습니다.
 *   1 브랜드 채움   진한 황토(#806000) + 노란 마크
 *   2 아이콘만      52px 원형, 텍스트 없음
 *   3 브랜드 외곽선 흰 바탕 + 2px 테두리
 *   4 노랑 강조     로고색(#FFD60A) + 검정
 *   5 잉크 채움     #1c1c1a + 노란 마크
 *
 * 전환 방법 (배포 없이 확인):
 *   브라우저 콘솔  localStorage.setItem("xconda-launcher", "4")  → 새로고침
 *   주소에 ?launcher=4 를 붙여도 됩니다.  지우기: removeItem(...)
 * 기본값은 1번입니다(DEFAULT_LAUNCHER). 5안 모두 16px 모서리 여백과
 * 부제 텍스트·aria 를 그대로 유지해 기존 UI 테스트와 어긋나지 않습니다.
 * ─────────────────────────────────────────────────────────────────────────── */
export const LAUNCHER_VARIANTS = [1, 2, 3, 4, 5] as const;
export type LauncherVariant = (typeof LAUNCHER_VARIANTS)[number];
const DEFAULT_LAUNCHER: LauncherVariant = 1;

/** 저장된 선택 → 적용할 변형. 잘못된 값이면 기본값. */
export function resolveLauncherVariant(raw?: string | null): LauncherVariant {
  const n = Number(String(raw ?? "").trim());
  return (LAUNCHER_VARIANTS as readonly number[]).includes(n) ? (n as LauncherVariant) : DEFAULT_LAUNCHER;
}

/** 배포 없이 바꿔 보기 — localStorage + 주소(?launcher=) 둘 다 지원. */
function readLauncherVariant(): LauncherVariant {
  if (typeof window === "undefined") return DEFAULT_LAUNCHER;
  try {
    const byQuery = new URLSearchParams(window.location.search).get("launcher");
    if (byQuery) return resolveLauncherVariant(byQuery);
    return resolveLauncherVariant(window.localStorage.getItem("xconda-launcher"));
  } catch {
    return DEFAULT_LAUNCHER;
  }
}

const STARTER_PROMPTS = [
  { key: "chat.ex1" as const, group: "make" as const, Icon: Clapperboard },
  { key: "chat.ex2" as const, group: "make" as const, Icon: Orbit },
  { key: "chat.ex3" as const, group: "make" as const, Icon: Video },
  { key: "chat.ex4" as const, group: "use" as const, Icon: Coins },
];
const CORE_TOOL_SLUGS = new Set(["flexboard", "blocking-board", "turn", "image", "video", "upscale"]);

type AnswerBlock = { type: "p"; text: string } | { type: "steps"; items: string[] };

/** AI 답변 본문의 번호 매김(`1. ...`, `2. ...`)을 구조화된 '바로 할 일' 단계 블록으로 분리합니다. */
function parseAiAnswerBlocks(text: string): AnswerBlock[] {
  const lines = text.split(/\r?\n/);
  const blocks: AnswerBlock[] = [];
  let paraBuf: string[] = [];
  let stepBuf: string[] = [];

  const flushPara = () => {
    const joined = paraBuf.join("\n").trim();
    if (joined) blocks.push({ type: "p", text: joined });
    paraBuf = [];
  };
  const flushSteps = () => {
    if (stepBuf.length >= 2) {
      blocks.push({ type: "steps", items: [...stepBuf] });
    } else if (stepBuf.length === 1) {
      paraBuf.push(`1. ${stepBuf[0]}`);
      flushPara();
    }
    stepBuf = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const stepMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
    if (stepMatch) {
      flushPara();
      stepBuf.push(stepMatch[2].trim());
    } else if (!line) {
      flushSteps();
      flushPara();
    } else {
      flushSteps();
      paraBuf.push(line);
    }
  }
  flushSteps();
  flushPara();
  return blocks;
}

/**
 * 구체적인 도구·장면·정책 키워드 없이 "영상 만들고 싶어요"처럼 너무 모호한 질문인지 판별합니다.
 * 해당할 때 단정하지 않고 선택지 칩으로 1개 질문만 되물어 줍니다.
 */
function isVagueSceneQuestion(question: string): boolean {
  const q = question.trim().toLowerCase();
  if (!q || q.length > 42) return false;
  // 구체적인 도구·장면·기능·요금/정책 키워드가 하나라도 있으면 모호한 질문이 아닙니다.
  if (
    /flex|blocking|turn|seedance|kling|veo|draft|upscale|swap|grade|snap|director|art director|skill|claude|플렉스|블로킹|턴|시댄스|클링|업스케일|스킬|대화|dialogue|15초|앵글|angle|사진|photo|카메라|camera|배우|actor|캐릭터|character|얼굴|face|스토리보드|storyboard|콘티|시나리오|script|가격|요금|크레딧|환불|구독|웰컴|500|무료|결제|오류|문의|저작권|상업|price|pricing|credit|refund|cancel|welcome|free|pay|error|copyright|commercial|sign\s*up/.test(
      q,
    )
  ) {
    return false;
  }
  return /^(ai\s*)?(영상|동영상|비디오|영화|단편|광고|숏폼|콘텐츠)(\s*(하나|좀))?\s*(만들고\s*싶|만들려|제작하고\s*싶|제작하려|어떻게\s*만들|만드는\s*법|해\s*보고\s*싶|추천|도움)/.test(
    q,
  ) || /^(i\s+want\s+to\s+make|want\s+to\s+make|how\s+to\s+make|make)\s+(a\s+|an\s+)?(ai\s+)?(video|film|movie|short|ad|clip)[?.!]*$/.test(q);
}

/** 3단계 진행 상태를 순차적으로 보여 주는 Thinking 카드 (생성 중 표시) */
function ThinkingProgressCard({
  pendingLabel,
  steps,
}: {
  pendingLabel: string;
  steps: [string, string, string];
}) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage(1), 650);
    const t2 = window.setTimeout(() => setStage(2), 1350);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  return (
    <div
      data-testid="chat-pending"
      role="status"
      aria-busy="true"
      className="min-w-0 flex-1 rounded-2xl border border-black/[0.05] bg-neutral-50/75 px-3.5 py-3"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1" aria-hidden>
          <span className="ai-dot size-1.5 rounded-full bg-neutral-800" />
          <span className="ai-dot size-1.5 rounded-full bg-neutral-800" />
          <span className="ai-dot size-1.5 rounded-full bg-neutral-800" />
        </span>
        <p className="text-[12.5px] font-medium text-neutral-800">{pendingLabel}</p>
      </div>
      <ol data-testid="chat-pending-steps" className="mt-2.5 space-y-1.5 border-t border-black/[0.05] pt-2.5">
        {steps.map((label, idx) => {
          const done = idx < stage;
          const active = idx === stage;
          return (
            <li key={label} className="flex items-center gap-2 text-xs">
              {done ? (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-neutral-900 text-white" aria-hidden>
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              ) : active ? (
                <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                  <span className="size-2 rounded-full bg-volt-500 ring-2 ring-volt-500/35 animate-pulse" />
                </span>
              ) : (
                <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                  <span className="size-1.5 rounded-full bg-neutral-300" />
                </span>
              )}
              <span className={active ? "font-semibold text-neutral-950" : done ? "font-medium text-neutral-600" : "text-neutral-500"}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** AI 답변 본문 — 카드리스 에디토리얼 타이포 + 번호 매김 단계는 미니멀 수직 액센트 리스트로 구조화 */
function AiAnswerBody({
  text,
  stepsLabel,
  notranslate,
}: {
  text: string;
  stepsLabel: string;
  notranslate: boolean;
}) {
  const blocks = useMemo(() => parseAiAnswerBlocks(text), [text]);
  const cls = notranslate ? " notranslate" : "";

  return (
    <div className={`space-y-3${cls}`}>
      {blocks.map((block, idx) =>
        block.type === "p" ? (
          <p key={idx} className="whitespace-pre-line text-pretty text-[13.5px] leading-[1.78] text-neutral-900">
            {block.text}
          </p>
        ) : (
          <div key={idx} data-testid="chat-ai-steps" className="border-l-2 border-volt-500/55 py-0.5 pl-3">
            <p className="mb-2 text-[11px] font-semibold tracking-tight text-neutral-600">{stepsLabel}</p>
            <ol className="space-y-2">
              {block.items.map((item, sIdx) => (
                <li key={sIdx} className="flex items-start gap-2 text-[13px] leading-relaxed text-neutral-900">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-volt-500/30 text-[11px] font-bold text-neutral-950">
                    {sIdx + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-pretty">{item}</span>
                </li>
              ))}
            </ol>
          </div>
        ),
      )}
    </div>
  );
}

function hubUrlFor(entry: Entry, slug: string, translated: boolean, target: string): string {
  const path = routePathFor(entry.type, slug);
  if (!path) return "";
  if (target === "en" && translated) return `https://hub.xconda.ai/en/${path}`;
  return `https://hub.xconda.ai/${path}`;
}

const toEntryDoc = (entry: Entry, kind: "faq" | "notice" | "guide", tr: ChatTranslations, target: string): Doc => {
  const prefix = routePrefixFor(entry.type);
  const local = prefix && entry.slug ? tr.get(`${prefix}/${entry.slug}`) : undefined;
  const ko = [entry.summary, entry.seoTitle, entry.seoDescription, entry.category, ...entry.tags].filter(Boolean).join(" ");
  const rawSummary = local?.summary ?? entry.summary;
  const translated = target === "ko" ? true : Boolean(local);
  return {
    id: entry.id,
    kind,
    slug: entry.slug ?? entry.id,
    title: local?.title ?? entry.title,
    summary: localizeChatContact(rawSummary, target, entry.slug ?? ""),
    translated,
    // 번역문과 한국어 원문을 함께 넣어, 어느 언어로 물어도 찾을 수 있게 합니다.
    text: local ? `${local.summary} ${entry.title} ${ko}` : ko,
    docUrl: entry.slug ? hubUrlFor(entry, entry.slug, translated, target) : "",
    date: entry.modified ?? entry.date,
    entry,
  };
};

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 640;
}

function isCoarsePointer(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

function buildFollowUpsFor(question: string, docs: Doc[], lang: "ko" | "en"): string[] {
  const joined = `${question} ${docs.map((d) => `${d.slug} ${d.title}`).join(" ")}`.toLowerCase();
  if (/blocking|블로킹|flexboard|플렉스|대화|dialogue|카메라|camera|배우|actor/.test(joined)) {
    return lang === "en"
      ? [
          "What if both actors stay seated and only the camera moves?",
          "How do I turn the storyboard into a video?",
        ]
      : [
          "배우는 앉아 있고 카메라만 움직이면요?",
          "스토리보드를 만든 다음 영상으로 어떻게 연결하나요?",
        ];
  }
  if (/turn|턴|360|공간|앵글|angle|photo/.test(joined)) {
    return lang === "en"
      ? [
          "How do I use the 360° background inside FlexBoard?",
          "Can I use Turn if I only have one photo?",
        ]
      : [
          "Turn으로 만든 공간을 FlexBoard에서 어떻게 쓰나요?",
          "사진이 딱 한 장뿐이어도 Turn을 쓸 수 있나요?",
        ];
  }
  if (/credit|크레딧|price|가격|요금|refund|환불|welcome|웰컴/.test(joined)) {
    return lang === "en"
      ? ["How do I request a refund?", "Where can I check Seedance credit usage?"]
      : ["환불은 어떻게 신청하나요?", "시댄스 영상 생성 시 크레딧은 얼마나 드나요?"];
  }
  return docs
    .slice(1, 3)
    .map((d) => d.title)
    .filter(Boolean);
}

/* ───────────────────────── 런처 버튼 (5가지 변형) ─────────────────────────
 * 공통으로 지키는 것 — 기존 UI 테스트·접근성과 어긋나지 않게:
 *   · label("XCONDA AI에 물어보기") + hint("도구 추천 · 제작 순서 · Q&A") 를 항상 DOM 에 둡니다
 *     (2번 아이콘 전용도 sr-only 로 텍스트를 남겨 스크린리더·테스트가 읽습니다)
 *   · 16px 모서리 여백은 .chat-launcher (index.css) 가 담당 — 변형과 무관하게 유지
 *   · z-[60], data-testid="chat-open", aria-expanded/controls 그대로
 * ─────────────────────────────────────────────────────────────────────────── */

/** 변형별 버튼 껍데기. 글자·아바타 색은 여기서 정해집니다. */
const LAUNCHER_SKIN: Record<LauncherVariant, string> = {
  // 1 브랜드 채움 — 진한 황토. 사이트 톤 유지 + 확실히 도드라짐
  1: "rounded-full gap-2.5 bg-[#806000] px-3.5 py-2 text-white shadow-[0_12px_30px_-10px_rgba(128,96,0,0.55)] hover:bg-[#6b5000] hover:shadow-[0_16px_36px_-12px_rgba(128,96,0,0.6)]",
  // 2 아이콘만 — 52px 원형. 텍스트는 sr-only
  // 크기(width/height)는 index.css 의 [data-launcher="2"] 규칙이 정합니다.
  // size-13 은 Tailwind 기본 스케일에 없어 클래스가 무효입니다 — 넣지 마세요.
  2: "justify-center rounded-full bg-[#806000] p-0 text-white shadow-[0_10px_26px_-9px_rgba(128,96,0,0.55)] hover:bg-[#6b5000]",
  // 3 브랜드 외곽선 — 흰 바탕 + 2px 테두리
  3: "rounded-full gap-2.5 border-2 border-[#806000] bg-white px-3.5 py-1.5 text-[#1c1c1a] shadow-[0_10px_26px_-12px_rgba(20,20,18,0.25)] hover:bg-[#fffaf0]",
  // 4 노랑 강조 — 로고 실제 색(#FFD60A). 가장 눈에 띔
  4: "rounded-full gap-2.5 bg-[#FFD60A] px-3.5 py-2 text-[#1c1c1a] shadow-[0_12px_30px_-8px_rgba(255,214,10,0.7)] hover:bg-[#ffde3d]",
  // 5 잉크 채움 — 검정 + 노란 마크
  5: "rounded-full gap-2.5 bg-[#1c1c1a] px-3.5 py-2 text-white shadow-[0_12px_30px_-10px_rgba(20,20,18,0.5)] hover:bg-[#33322f]",
};

/** 변형별 아바타 타일 색 (마크는 항상 노란 SVG 라 대비를 맞춥니다). */
const LAUNCHER_AVATAR: Record<LauncherVariant, string> = {
  1: "bg-[#FFD60A]",
  2: "bg-[#FFD60A]",
  3: "bg-[#fff0b8]",
  4: "bg-[#1c1c1a]",
  5: "bg-[#FFD60A]",
};

function ChatLauncher({
  variant,
  label,
  hint,
  onClick,
  buttonRef,
  panelId,
}: {
  variant: LauncherVariant;
  label: string;
  hint: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  panelId: string;
}) {
  const iconOnly = variant === 2;
  // 마크 색 — 어두운 타일 위에는 노랑, 노란 타일 위에는 검정.
  const markFill = variant === 4 ? "#FFD60A" : variant === 1 || variant === 2 || variant === 5 ? "#1c1c1a" : "#806000";
  const tile = LAUNCHER_AVATAR[variant];

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-expanded={false}
      aria-controls={panelId}
      data-testid="chat-open"
      data-launcher={variant}
      aria-label={iconOnly ? label : undefined}
      className={`chat-launcher group fixed z-[60] inline-flex items-center text-left transition-all active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#806000] ${LAUNCHER_SKIN[variant]}`}
    >
      {/* 아바타 타일 — 2번에서도 유지(아이콘 역할) */}
      <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tile}`} aria-hidden>
        <svg viewBox="0 0 27 32" className="h-4 w-auto" aria-hidden>
          <path d="M0.25 0H8.75L26.75 32H18.25Z" fill={markFill} />
        </svg>
      </span>

      {iconOnly ? (
        // 2번: 화면에는 안 보이지만 스크린리더·테스트가 읽도록 남깁니다.
        <span className="sr-only">
          {label} · {hint}
        </span>
      ) : (
        <span className="flex flex-col">
          <span className="text-[13.5px] font-semibold leading-tight tracking-[-0.015em]">{label}</span>
          <span
            className={`mt-0.5 text-[11px] font-medium leading-tight ${
              // 11px 작은 글씨는 AA 4.5:1 이 필요합니다. white/75 는 3.20:1 이라 미달 →
              // 흰색 100%(5.85:1)로 올렸습니다. 노랑 바탕은 70% 검정도 5.99:1 로 충분합니다.
              variant === 1 || variant === 5 ? "text-white" : variant === 4 ? "text-[#1c1c1a]/70" : "text-neutral-600"
            }`}
          >
            {hint}
          </span>
        </span>
      )}
    </button>
  );
}

export default function ChatBot({ openRequest }: { openRequest?: ChatOpenRequest | null }) {
  const { t, lang, target } = useLang();
  // 답을 못 찾았을 때 안내하는 문의 메일도 화면 언어(시장)를 따릅니다 — ko=cuberry.kr, 그 밖=cubeberry.ai.
  const supportEmail = supportEmailFor(target);
  const { faqs, notices, guides, openEntry, openTool, active } = useContent();
  const [open, setOpen] = useState(false);
  // 런처 스타일 변형 — 저장된 값(localStorage / ?launcher=)을 한 번만 읽습니다.
  const [launcherVariant] = useState<LauncherVariant>(readLauncherVariant);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [mobileSheet, setMobileSheet] = useState(isMobileViewport);

  const nextId = useRef(1);
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const entryPointRef = useRef<ChatEntryPoint>("floating_button");
  const draftSourceRef = useRef<ChatInputSource>("typed");
  const composingRef = useRef(false);
  const busyRef = useRef(false);
  const wasOpenRef = useRef(false);
  const handledReqSeqRef = useRef(0);
  const deepLinkCheckedRef = useRef(false);
  const panelId = useId();

  // 화면 언어의 번역(한국어면 빈 표). 챗봇을 열 때 해당 언어 번역 파일을 불러옵니다.
  const [tr, setTr] = useState<{ target: string; map: ChatTranslations }>({ target: "ko", map: new Map() });
  const beginnerGuide = useMemo(() => getBeginnerGuide(target), [target]);

  useEffect(() => {
    if (!open || tr.target === target) return;
    let alive = true;
    void loadChatTranslations(target).then((map) => alive && setTr({ target, map }));
    return () => {
      alive = false;
    };
  }, [open, target, tr.target]);

  // 반응형 모바일 시트 감지 (< 640px)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setMobileSheet(isMobileViewport());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // 모바일(< 640px) 전체 화면 열림 시 배경 스크롤 잠금 · 데스크톱에서는 배경 스크롤 유지
  useEffect(() => {
    if (!open || !mobileSheet || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, mobileSheet]);

  const trMap = tr.target === target ? tr.map : null;

  const toolDocs = useMemo<Doc[]>(() => {
    return TOOLS.filter((tool) => CORE_TOOL_SLUGS.has(tool.slug)).map((tool) => {
      const loc = localizeTool(tool, lang);
      const koText = [tool.name, tool.tagline, tool.desc, ...tool.steps, ...(tool.tips ?? [])].join(" ");
      const locText = [loc.name, loc.tagline, loc.desc, ...loc.steps, ...(loc.tips ?? [])].join(" ");
      const summary = [loc.desc, ...loc.steps.slice(0, 3).map((s, idx) => `${idx + 1}. ${s}`)].join("\n");
      const url = siteAssetUrl(currentGuidePath(tool.slug, target));
      return {
        id: `tool-${tool.slug}`,
        kind: "tool",
        slug: `tool:${tool.slug}`,
        toolSlug: tool.slug,
        title: `${loc.name} — ${loc.tagline}`,
        summary,
        translated: target === "ko" || (target === "en" && Boolean(tool.translations?.en)),
        text: `${locText} ${koText}`,
        docUrl: url,
      };
    });
  }, [lang, target]);

  const index = useMemo(() => {
    const m = trMap ?? new Map();
    return buildChatIndex([
      ...faqs.map((e) => toEntryDoc(e, "faq", m, target)),
      ...notices.map((e) => toEntryDoc(e, "notice", m, target)),
      ...guides.map((e) => toEntryDoc(e, "guide", m, target)),
      ...toolDocs,
    ]);
  }, [faqs, notices, guides, toolDocs, trMap, target]);

  const kindLabel: Record<Kind, string> = {
    faq: t("nav.qna"),
    notice: t("nav.notices"),
    guide: t("nav.tools"),
    tool: t("nav.tools"),
  };

  /** 메시지를 추가하고 새 id 목록을 돌려줍니다. */
  const push = useCallback((...add: NewMsg[]) => {
    const withIds = add.map((m) => ({ ...m, id: nextId.current++ }) as Msg);
    setMsgs((prev) => [...prev, ...withIds]);
    return withIds.map((m) => m.id);
  }, []);

  const focusPanelAfterOpen = useCallback((preferInput = true) => {
    window.requestAnimationFrame(() => {
      // 모바일/터치 기기에서는 열자마자 키보드가 자동으로 올라오지 않게 패널 자체에 포커스합니다.
      if (isMobileViewport() || isCoarsePointer() || !preferInput) {
        panelRef.current?.focus({ preventScroll: true });
      } else {
        inputRef.current?.focus({ preventScroll: true });
      }
    });
  }, []);

  const openPanel = useCallback(
    ({
      entryPoint,
      prefill,
      opener,
    }: {
      entryPoint: ChatEntryPoint;
      prefill?: string;
      opener?: HTMLElement | null;
    }) => {
      if (opener) {
        openerRef.current = opener;
      } else if (!open && typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
      entryPointRef.current = entryPoint;

      if (typeof prefill === "string" && prefill.trim()) {
        setQ(prefill);
        draftSourceRef.current =
          entryPoint === "hero_example"
            ? "hero_example"
            : entryPoint === "direct_link"
              ? "direct_link_prefill"
              : "example_chip";
      }

      if (!open) {
        trackChatOpen({ entryPoint, lang: target });
        setOpen(true);
      } else {
        focusPanelAfterOpen(Boolean(prefill));
      }
    },
    [open, target, focusPanelAfterOpen],
  );

  const closePanel = useCallback(() => {
    setOpen(false);
    const returnTarget = openerRef.current;
    window.requestAnimationFrame(() => {
      if (returnTarget && returnTarget.isConnected) {
        returnTarget.focus({ preventScroll: true });
      } else {
        openBtnRef.current?.focus({ preventScroll: true });
      }
    });
  }, []);

  // 첫 로드 시 공유용 '바로 체험' 링크(?ai=1 / ?ai=1&q=... / ?ask=... / #ai) 해석
  useEffect(() => {
    if (deepLinkCheckedRef.current || typeof window === "undefined") return;
    deepLinkCheckedRef.current = true;
    const parsed = parseChatDeepLink(window.location.search, window.location.hash);
    if (parsed.open) {
      openPanel({
        entryPoint: "direct_link",
        prefill: parsed.prefill || undefined,
      });
    }
  }, [openPanel]);

  // 홈 히어로 등 외부 버튼에서 열기 요청 수신
  useEffect(() => {
    if (!openRequest || openRequest.seq === handledReqSeqRef.current) return;
    handledReqSeqRef.current = openRequest.seq;
    openPanel({
      entryPoint: openRequest.entryPoint,
      prefill: openRequest.prefill,
      opener: openRequest.opener,
    });
  }, [openRequest, openPanel]);

  // 닫힘 → 열림 시 첫 인사 메시지 준비 및 포커스 진입
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      if (msgs.length === 0) push({ who: "bot", text: t("chat.hello") });
      focusPanelAfterOpen(true);
    }
    wasOpenRef.current = open;
  }, [open, msgs.length, push, t, focusPanelAfterOpen]);

  // 언어 전환 시 초기 인사말이 아직 대화 시작 상태라면 새 언어로 동기화
  useEffect(() => {
    setMsgs((prev) => {
      if (prev.length === 1 && prev[0].who === "bot" && !prev[0].options?.length) {
        return [{ ...prev[0], text: t("chat.hello") }];
      }
      return prev;
    });
  }, [t]);

  // textarea 내용에 맞춰 높이 자동 조절 (최대 약 4줄)
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [q, open]);

  // iOS·모바일 키보드 열림 시 보이는 뷰포트(visualViewport)에 패널 높이와 위치 맞춤
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!open || !panel || !viewport) return;
    const syncPanel = () => {
      const { offsetTop, height } = viewport;
      panel.style.setProperty("--chat-view-top", `${offsetTop}px`);
      panel.style.setProperty("--chat-view-height", `${height}px`);
    };
    syncPanel();
    viewport.addEventListener("resize", syncPanel);
    viewport.addEventListener("scroll", syncPanel);
    return () => {
      viewport.removeEventListener("resize", syncPanel);
      viewport.removeEventListener("scroll", syncPanel);
    };
  }, [open]);

  // 새 질문이 추가되면 그 질문이 보이도록 스크롤
  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const lastUser = [...msgs].reverse().find((m) => m.who === "user");
    const node = lastUser ? el.querySelector<HTMLElement>(`[data-msg="${lastUser.id}"]`) : null;
    el.scrollTop = node ? node.offsetTop - el.offsetTop - 12 : el.scrollHeight;
  }, [msgs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc 로 닫기 (글 상세 모달이 위에 열려 있지 않을 때만)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !active) {
        e.preventDefault();
        closePanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, active, closePanel]);

  /** 최근 대화 이력을 워커 history 형식으로 추출합니다 (최대 6개 메시지 = 3왕복). */
  const collectHistory = useCallback((): AiHistoryTurn[] => {
    const turns: AiHistoryTurn[] = [];
    for (const m of msgs) {
      if (m.who === "user") {
        turns.push({ role: "user", content: m.text });
      } else if (m.who === "turn" && m.status === "success" && m.aiText) {
        turns.push({ role: "assistant", content: m.aiText });
      }
    }
    return turns.slice(-6);
  }, [msgs]);

  /** 예시·후속 질문 클릭 → 입력칸에만 채우고 자동 전송하지 않습니다 (§02 · QA 02). */
  const fillInputOnly = useCallback((text: string, source: ChatInputSource = "example_chip") => {
    setQ(text);
    draftSourceRef.current = source;
    if (!isMobileViewport() && !isCoarsePointer()) {
      window.requestAnimationFrame(() => {
        const el = inputRef.current;
        if (!el) return;
        el.focus({ preventScroll: true });
        el.setSelectionRange(text.length, text.length);
      });
    }
  }, []);

  /** 공식 출처 클릭 시 이용 지표(원문 제외)를 기록하고 허브 상세 창을 엽니다. */
  const openSource = useCallback(
    (src: SourceLink) => {
      trackChatSourceClick({
        sourceKind: src.kind,
        sourceSlug: src.slug,
        sourceLang: src.translated ? target : "ko",
        lang: target,
      });
      if (src.toolSlug) {
        openTool(src.toolSlug);
      } else if (src.entry) {
        openEntry(src.entry);
      }
    },
    [openEntry, openTool, target],
  );

  /** 이미지 생성부터 시작하는 단계별 초보자 가이드 카드 표시 */
  const showGuideStep = useCallback(
    (stepIndex: number, customUserText?: string, inputSource: ChatInputSource = "beginner_guide") => {
      const clamped = Math.max(0, Math.min(BEGINNER_STEP_COUNT - 1, stepIndex));
      const step = beginnerGuide.steps[clamped];
      const promptText = customUserText ?? beginnerGuide.ui.userPrompt(step.number, step.shortTitle);
      trackChatFirstQuestion({ inputSource, lang: target, entryPoint: entryPointRef.current });
      push({ who: "user", text: promptText }, { who: "guide", stepIndex: clamped });
    },
    [beginnerGuide, push, target],
  );

  /** 특정 턴 ID에 대해 AI 요청을 실행하고 결과를 해당 턴에 반영합니다 (최초 전송·다시 시도 공용). */
  const runAiForTurn = useCallback(
    async (turnId: number, question: string, aiDocs: AiDoc[], historySnapshot: AiHistoryTurn[]) => {
      busyRef.current = true;
      setIsGenerating(true);
      setStatusAnnouncement(t("chat.aiPending"));

      const result = await askQnaAiDetailed(question, aiDocs, aiLangOf(target), {
        history: historySnapshot,
      });

      busyRef.current = false;
      setIsGenerating(false);

      if (result.ok) {
        const cleanAnswer = localizeChatContact(result.answer, target);
        setMsgs((prev) =>
          prev.map((m) =>
            m.id === turnId && m.who === "turn"
              ? { ...m, status: "success", aiText: cleanAnswer }
              : m,
          ),
        );
        setStatusAnnouncement(t("chat.aiDone"));
      } else {
        setMsgs((prev) =>
          prev.map((m) =>
            m.id === turnId && m.who === "turn"
              ? { ...m, status: "error" }
              : m,
          ),
        );
        setStatusAnnouncement(t("chat.aiError"));
      }
    },
    [t, target],
  );

  const ask = useCallback(
    (raw: string, explicitSource?: ChatInputSource) => {
      const question = raw.trim();
      if (!question || busyRef.current) return;

      const inputSource = explicitSource ?? draftSourceRef.current;
      draftSourceRef.current = "typed";

      const beginnerIntent = matchBeginnerGuideIntent(question);
      if (beginnerIntent.matched) {
        showGuideStep(beginnerIntent.stepIndex, question, inputSource);
        return;
      }

      // 모호한 제작 질문("영상 만들고 싶어요" 등)은 단정하지 않고 선택지 칩으로 질문 1개만 되물어 줍니다.
      if (isVagueSceneQuestion(question)) {
        trackChatFirstQuestion({ inputSource, lang: target, entryPoint: entryPointRef.current });
        push(
          { who: "user", text: question },
          {
            who: "bot",
            text: t("chat.clarify"),
            clarify: true,
            options: [t("chat.ex1"), t("chat.ex2"), t("chat.ex3"), t("chat.ex4")],
          },
        );
        return;
      }

      trackChatFirstQuestion({ inputSource, lang: target, entryPoint: entryPointRef.current });

      // 이전 대화 맥락이 있으면 후속 질문 검색 시 직전 사용자 질문을 함께 참고해 도구 가이드를 유지합니다.
      const historySnapshot = collectHistory();
      const priorUser = [...historySnapshot].reverse().find((h) => h.role === "user")?.content ?? "";

      const primaryHits = searchChat(index, question).map((h) => ({ doc: index.docs[h.index], score: h.score }));
      const combinedHits = priorUser
        ? searchChat(index, `${priorUser} ${question}`).map((h) => ({ doc: index.docs[h.index], score: h.score * 0.85 }))
        : [];

      const seen = new Set<string>();
      const hits: { doc: Doc; score: number }[] = [];
      for (const h of [...primaryHits, ...combinedHits]) {
        if (seen.has(h.doc.id)) continue;
        seen.add(h.doc.id);
        hits.push(h);
      }

      const bestScore = hits[0]?.score ?? 0;
      const isContextualFollowUp = Boolean(priorUser) && hits.length > 0 && bestScore >= SCORE_MAYBE * 0.7;

      if (bestScore >= SCORE_GOOD || isContextualFollowUp) {
        const pickedDocs = hits
          .slice(0, 5)
          .filter((h, i) => i < 2 || h.score >= SCORE_MAYBE)
          .map((h) => h.doc);

        const sources: SourceLink[] = pickedDocs.slice(0, 4).map((d) => ({
          id: d.id,
          kind: d.kind === "tool" ? "tool" : d.kind,
          slug: d.toolSlug ?? d.slug,
          title: d.title,
          url: d.docUrl,
          translated: d.translated,
          toolSlug: d.toolSlug,
          entry: d.entry,
        }));

        const faqDoc = pickedDocs.find((d) => d.entry) ?? pickedDocs[0];
        const followUps = buildFollowUpsFor(question, pickedDocs, lang);
        const aiDocs: AiDoc[] = pickedDocs.map((d) => ({
          title: d.title,
          answer: d.summary,
          url: d.docUrl,
          kind: d.kind === "tool" ? "guide" : d.kind,
          date: d.date,
        }));

        // AI 워커 엔드포인트가 명시적으로 꺼져 있을 때만 즉시 허브 원문 카드를 표시합니다.
        if (!resolveQnaAiEndpoint()) {
          push(
            { who: "user", text: question },
            {
              who: "turn",
              status: "offline_doc",
              question,
              sources,
              faqDoc,
              followUps,
              showGuides: true,
              aiDocs,
              historySnapshot,
            },
          );
          return;
        }

        const [, turnId] = push(
          { who: "user", text: question },
          {
            who: "turn",
            status: "pending",
            question,
            sources,
            faqDoc,
            followUps,
            showGuides: false,
            aiDocs,
            historySnapshot,
          },
        );

        void runAiForTurn(turnId, question, aiDocs, historySnapshot);
      } else {
        const options = hits
          .slice(0, 3)
          .filter((h) => h.score >= SCORE_MAYBE)
          .map((h) => h.doc.title);
        push({ who: "user", text: question }, { who: "bot", text: t("chat.notFound"), options });
      }
    },
    [collectHistory, index, lang, push, runAiForTurn, showGuideStep, t, target],
  );

  /** 실패한 턴을 중복 질문 없이 그 자리에서 다시 시도합니다 (§04 · QA 06). */
  const retryTurn = useCallback(
    (turnId: number) => {
      if (busyRef.current) return;
      const targetMsg = msgs.find((m) => m.id === turnId && m.who === "turn");
      if (!targetMsg || targetMsg.who !== "turn") return;
      setMsgs((prev) =>
        prev.map((m) => (m.id === turnId && m.who === "turn" ? { ...m, status: "pending" } : m)),
      );
      void runAiForTurn(turnId, targetMsg.question, targetMsg.aiDocs, targetMsg.historySnapshot);
    },
    [msgs, runAiForTurn],
  );

  /** 실패한 턴에서 '관련 가이드 보기'를 누르면 허브 근거 카드를 펼쳐 보여 줍니다. */
  const revealGuidesForTurn = useCallback((turnId: number) => {
    setMsgs((prev) =>
      prev.map((m) => (m.id === turnId && m.who === "turn" ? { ...m, showGuides: true } : m)),
    );
  }, []);

  const submitQuestion = useCallback(() => {
    if (busyRef.current || !q.trim()) return;
    const text = q;
    setQ("");
    ask(text);
  }, [ask, q]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    submitQuestion();
  };

  // Enter=전송, Shift+Enter=줄바꿈, 한글·일본어·중국어 IME 조합 중 Enter 무시 (QA 08)
  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter") return;
    if (e.shiftKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composingRef.current) return;
    e.preventDefault();
    submitQuestion();
  };

  /** XCONDA 공식 X 로고 AI 화자 아바타 */
  const AiAvatar = ({ pulse = false }: { pulse?: boolean }) => (
    <XcondaAiAvatar size="xs" speaking={pulse} className="mt-0.5" />
  );

  // Perplexity 스타일 헤어라인 후속 질문 리스트: 클릭 시 입력칸만 채웁니다 (자동 전송 안 함)
  const FillChips = ({ items, source }: { items: string[]; source: ChatInputSource }) => (
    <div className="divide-y divide-black/[0.06] border-y border-black/[0.06]">
      {items.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => fillInputOnly(s, source)}
          className="group flex w-full items-center gap-2 py-2 text-left text-[12.5px] font-medium leading-snug text-neutral-800 transition hover:text-neutral-950"
        >
          <CornerDownRight className="size-3.5 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-950" aria-hidden />
          <span className="min-w-0 flex-1 break-words">{s}</span>
        </button>
      ))}
    </div>
  );

  /** 라이트 글래스 대표 공식 가이드 액션 카드(#1) + Perplexity 스타일 번호 출처 배지(#2~4) */
  const SourcesList = ({ sources }: { sources: SourceLink[] }) => {
    if (sources.length === 0) return null;
    const [primary, ...rest] = sources;
    const primaryKoOnlyOnEn = target === "en" && !primary.translated;
    return (
      <div data-testid="chat-sources" className="pl-8">
        <p className="mb-1.5 text-[11px] font-semibold tracking-tight text-neutral-600">{t("chat.sources")}</p>
        <button
          type="button"
          data-testid="chat-source-link"
          data-source-slug={primary.slug}
          onClick={() => openSource(primary)}
          className="group flex w-full items-center gap-2.5 rounded-xl border border-black/[0.09] bg-neutral-50/70 px-3 py-2.5 text-left transition hover:border-neutral-900/30 hover:bg-white hover:shadow-[0_6px_16px_-10px_rgba(20,20,18,0.18)] active:scale-[0.99]"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-volt-500/25 text-neutral-950 transition-colors group-hover:bg-volt-500" aria-hidden>
            <BookOpen className="size-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-semibold text-neutral-600">{t("chat.guideOpen")}</span>
            <span
              className={`mt-0.5 block truncate text-xs font-semibold text-neutral-950${primary.translated && target !== "ko" ? " notranslate" : ""}`}
              lang={primary.translated && target !== "ko" ? target : undefined}
            >
              {primary.title}
            </span>
          </span>
          {primaryKoOnlyOnEn && (
            <span
              data-testid="chat-source-lang-badge"
              className="shrink-0 rounded bg-neutral-200 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-800"
            >
              {t("chat.koOnlyBadge")}
            </span>
          )}
          <ArrowUpRight className="size-4 shrink-0 text-neutral-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-neutral-950" aria-hidden />
        </button>
        {rest.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {rest.map((src, idx) => {
              const koOnlyOnEn = target === "en" && !src.translated;
              return (
                <button
                  key={src.id}
                  type="button"
                  data-testid="chat-source-link"
                  data-source-slug={src.slug}
                  onClick={() => openSource(src)}
                  className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 text-left text-[11px] font-medium text-neutral-700 transition hover:border-neutral-900/35 hover:text-neutral-950"
                >
                  <span className="grid size-4 shrink-0 place-items-center rounded-full bg-neutral-100 text-[10px] font-bold text-neutral-700 group-hover:bg-volt-500/35 group-hover:text-neutral-950">
                    {idx + 2}
                  </span>
                  <span
                    className={`max-w-[200px] truncate${src.translated && target !== "ko" ? " notranslate" : ""}`}
                    lang={src.translated && target !== "ko" ? target : undefined}
                  >
                    {src.title}
                  </span>
                  {koOnlyOnEn && (
                    <span
                      data-testid="chat-source-lang-badge"
                      className="shrink-0 rounded bg-neutral-200 px-1 py-0.5 text-[9px] font-semibold text-neutral-700"
                    >
                      {t("chat.koOnlyBadge")}
                    </span>
                  )}
                  <ArrowUpRight className="size-3 shrink-0 text-neutral-500 group-hover:text-neutral-950" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /** 미니멀 헤어라인 보조 참고 푸터 (AI 에디토리얼 본문이 주인공이 되도록 조용한 2줄 참조 형태) */
  const FaqCard = ({ doc }: { doc: Doc }) => (
    <div className="pl-8">
      <article data-testid="chat-answer" className="rounded-xl border border-black/[0.06] bg-neutral-50/50 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600">
            <BookOpen className="size-3" aria-hidden />
            {kindLabel[doc.kind]}
          </span>
          <button
            type="button"
            onClick={() =>
              openSource({
                id: doc.id,
                kind: doc.kind === "tool" ? "tool" : doc.kind,
                slug: doc.toolSlug ?? doc.slug,
                title: doc.title,
                url: doc.docUrl,
                translated: doc.translated,
                toolSlug: doc.toolSlug,
                entry: doc.entry,
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-700 transition-colors hover:text-neutral-950"
          >
            {t("chat.full")} <IconArrow className="h-3 w-3" />
          </button>
        </div>
        <div className={doc.translated && target !== "ko" ? "notranslate" : undefined} lang={doc.translated && target !== "ko" ? target : undefined}>
          <h3 className="mt-1 text-[12.5px] font-semibold leading-snug text-neutral-900">{doc.title}</h3>
          <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-pretty text-xs leading-relaxed text-neutral-600">
            <RichText value={doc.summary} />
          </p>
        </div>
      </article>
    </div>
  );

  return (
    <>
      {!open && (
        <ChatLauncher
          variant={launcherVariant}
          label={t("chat.open")}
          hint={t("chat.launcherHint")}
          onClick={(e) => openPanel({ entryPoint: "floating_button", opener: e.currentTarget })}
          buttonRef={openBtnRef}
          panelId={panelId}
        />
      )}

      {open && (
        <section
          ref={panelRef}
          id={panelId}
          tabIndex={-1}
          role="dialog"
          aria-label={t("chat.title")}
          data-testid="chat-panel"
          data-chat-lang={trMap && trMap.size ? target : "ko"}
          className="chat-panel ai-panel-in fixed z-[70] flex flex-col overflow-hidden bg-white text-neutral-950 outline-none sm:w-[400px] sm:rounded-[22px] sm:border sm:border-black/[0.08] sm:bg-white/96 sm:shadow-[0_28px_72px_-16px_rgba(18,18,16,0.22),0_2px_8px_-2px_rgba(18,18,16,0.05)] sm:backdrop-blur-2xl"
        >
          {/* 스크린 리더 상태 안내 (생성 중 · 완료 · 오류) */}
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="chat-live-status">
            {statusAnnouncement}
          </div>

          {/* 미니멀 반투명 라이트 글래스 헤더 — XCONDA 공식 X 로고 적용 */}
          <header className="relative flex shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white/88 px-4 py-3 backdrop-blur-xl [background-image:radial-gradient(65%_140%_at_0%_0%,rgba(243,201,40,0.12),transparent_68%)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <XcondaAiAvatar size="sm" animated={false} />
              <p className="truncate text-[13.5px] font-semibold tracking-[-0.02em] text-neutral-950">{t("chat.title")}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => showGuideStep(0, undefined, "beginner_guide")}
                data-testid="chat-header-guide"
                className={`inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-neutral-50/90 px-2.5 py-1 text-[11px] font-semibold text-neutral-800 transition hover:border-neutral-400 hover:bg-white hover:text-neutral-950${target === "ko" ? "" : " notranslate"}`}
                lang={target === "ko" ? undefined : target}
              >
                <BookOpen className="size-3 text-neutral-700" aria-hidden />
                {beginnerGuide.ui.headerBtn}
              </button>
              <button
                type="button"
                onClick={closePanel}
                aria-label={t("chat.close")}
                data-testid="chat-close"
                className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
              >
                <IconClose className="size-4" />
              </button>
            </div>
          </header>

          <div ref={logRef} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-y-contain bg-white">
            <div className="flex grow flex-col gap-5 px-4 py-4">
              {msgs.map((m, idx) =>
                m.who === "user" ? (
                  <p
                    key={m.id}
                    data-msg={m.id}
                    data-testid="chat-user-msg"
                    className="ai-msg-in max-w-[84%] self-end break-words whitespace-pre-line rounded-[18px] rounded-br-sm bg-neutral-100 px-3.5 py-2.5 text-[13.5px] font-medium leading-relaxed text-neutral-950"
                  >
                    {m.text}
                  </p>
                ) : m.who === "bot" ? (
                  msgs.length === 1 && idx === 0 && !m.clarify && !m.options?.length ? (
                    /* 초기 웰컴 인사 — XCONDA 공식 X 로고가 직접 말을 거는 에디토리얼 스타일 */
                    <div key={m.id} data-msg={m.id} className="ai-msg-in flex items-start gap-3 px-0.5 pb-1 pt-2">
                      <XcondaAiAvatar size="md" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold tracking-tight text-neutral-600">XCONDA AI</p>
                        <p className="mt-1 text-pretty text-[13.5px] font-medium leading-[1.68] tracking-[-0.015em] text-neutral-900">
                          {m.text}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} data-msg={m.id} className="ai-msg-in flex flex-col gap-2">
                      <div className="flex items-start gap-2.5">
                        <AiAvatar />
                        <div
                          data-testid={m.clarify ? "chat-clarify" : undefined}
                          className="min-w-0 flex-1 pt-0.5 text-[13.5px] leading-[1.72] text-neutral-800"
                        >
                          <p className="whitespace-pre-line">
                            {m.text}
                            {m.text === t("chat.notFound") && (
                              <>
                                {"\n"}
                                <span className="select-all font-semibold text-neutral-950">{supportEmail}</span>
                              </>
                            )}
                          </p>
                          {m.clarify && m.options && m.options.length > 0 && (
                            <div className="mt-3 flex flex-col gap-1.5">
                              {m.options.map((opt) => (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={isGenerating}
                                  onClick={() => ask(opt, "follow_up_chip")}
                                  className="group flex w-full items-center justify-between gap-2 rounded-xl border border-black/[0.08] bg-neutral-50/70 px-3 py-2 text-left text-xs font-medium text-neutral-900 transition hover:border-neutral-900/30 hover:bg-white hover:shadow-sm disabled:opacity-50"
                                >
                                  <span className="min-w-0 flex-1 break-words">{opt}</span>
                                  <ArrowRight className="size-3.5 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-950" aria-hidden />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      {!m.clarify && m.options && m.options.length > 0 && (
                        <div className="pl-8">
                          <p className="mb-1.5 text-[11px] font-semibold text-neutral-600">{t("chat.maybe")}</p>
                          <FillChips items={m.options} source="follow_up_chip" />
                        </div>
                      )}
                    </div>
                  )
                ) : m.who === "turn" ? (
                  <div key={m.id} data-msg={m.id} data-testid="chat-turn" data-turn-status={m.status} className="ai-msg-in flex flex-col gap-3">
                    {m.status === "pending" && (
                      <div className="flex items-start gap-2.5">
                        <AiAvatar pulse />
                        <ThinkingProgressCard
                          pendingLabel={t("chat.aiPending")}
                          steps={[t("chat.aiStep1"), t("chat.aiStep2"), t("chat.aiStep3")]}
                        />
                      </div>
                    )}

                    {m.status === "success" && (() => {
                      const isNoticePrimary = m.sources[0]?.kind === "notice";
                      return (
                        <>
                          <div className="flex items-start gap-2.5">
                            <AiAvatar />
                            <div
                              data-testid="chat-ai"
                              data-notice-highlight={isNoticePrimary ? "true" : undefined}
                              className={
                                isNoticePrimary
                                  ? "min-w-0 flex-1 rounded-2xl border border-volt-500/55 bg-[#fffdf2]/90 px-3.5 py-3"
                                  : "min-w-0 flex-1 pt-0.5"
                              }
                            >
                              {isNoticePrimary && (
                                <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-volt-500/30 px-2.5 py-0.5 text-[10.5px] font-semibold text-neutral-950">
                                  <span className="size-1.5 rounded-full bg-neutral-950" aria-hidden />
                                  {t("chat.noticeBadge")}
                                </span>
                              )}
                              <AiAnswerBody
                                text={m.aiText ?? ""}
                                stepsLabel={t("chat.stepsLabel")}
                                notranslate={target !== "ko"}
                              />
                              <p className="mt-2.5 text-[11px] text-neutral-600">{t("chat.aiNote")}</p>
                            </div>
                          </div>
                          <SourcesList sources={m.sources} />
                          {m.faqDoc && <FaqCard doc={m.faqDoc} />}
                          {m.followUps.length > 0 && (
                            <div data-testid="chat-followups" className="pl-8">
                              <p className="mb-1 text-[11px] font-semibold text-neutral-600">{t("chat.followUp")}</p>
                              <FillChips items={m.followUps} source="follow_up_chip" />
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {m.status === "offline_doc" && (
                      <>
                        {m.faqDoc && <FaqCard doc={m.faqDoc} />}
                        <SourcesList sources={m.sources} />
                        {m.followUps.length > 0 && (
                          <div data-testid="chat-followups" className="pl-8">
                            <p className="mb-1 text-[11px] font-semibold text-neutral-600">{t("chat.followUp")}</p>
                            <FillChips items={m.followUps} source="follow_up_chip" />
                          </div>
                        )}
                      </>
                    )}

                    {m.status === "error" && (
                      <>
                        <div className="flex items-start gap-2.5">
                          <AiAvatar />
                          <div data-testid="chat-error" className="min-w-0 flex-1 rounded-2xl border border-red-200/80 bg-red-50/60 px-3.5 py-3">
                            <p className="text-[13px] font-medium leading-relaxed text-red-950">{t("chat.aiError")}</p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              <button
                                type="button"
                                data-testid="chat-retry"
                                disabled={isGenerating}
                                onClick={() => retryTurn(m.id)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-50"
                              >
                                <RefreshCw className="size-3.5" aria-hidden />
                                {t("chat.retry")}
                              </button>
                              {m.faqDoc && !m.showGuides && (
                                <button
                                  type="button"
                                  data-testid="chat-view-guides"
                                  onClick={() => revealGuidesForTurn(m.id)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-900 transition hover:bg-red-100/60"
                                >
                                  <BookOpen className="size-3.5" aria-hidden />
                                  {t("chat.viewGuides")}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                        {/* 공식 가이드가 조회된 경우 실패 상태에서도 별도 출처 링크로 제공합니다 (§04) */}
                        <SourcesList sources={m.sources} />
                        {m.showGuides && m.faqDoc && <FaqCard doc={m.faqDoc} />}
                      </>
                    )}
                  </div>
                ) : (() => {
                  const step = beginnerGuide.steps[m.stepIndex] ?? beginnerGuide.steps[0];
                  const nextStep = beginnerGuide.steps[m.stepIndex + 1];
                  const isIntl = target !== "ko";
                  return (
                    <div
                      key={m.id}
                      data-msg={m.id}
                      className={`flex flex-col gap-2${isIntl ? " notranslate" : ""}`}
                      lang={isIntl ? target : undefined}
                    >
                      <article
                        data-testid="chat-guide"
                        data-step={step.number}
                        className="rounded-2xl border border-black/[0.08] bg-neutral-50/60 px-4 py-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Pill tone="amber">{beginnerGuide.ui.badge}</Pill>
                          <span className="text-xs font-semibold text-neutral-700">
                            {beginnerGuide.ui.stepLabel(step.number, BEGINNER_STEP_COUNT)}
                          </span>
                        </div>

                        <div
                          role="group"
                          aria-label={beginnerGuide.ui.stepNavAria}
                          className="mt-2.5 flex flex-wrap gap-1"
                        >
                          {beginnerGuide.steps.map((s, idx) => {
                            const activeStep = idx === m.stepIndex;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                aria-current={activeStep ? "step" : undefined}
                                onClick={() => !activeStep && showGuideStep(idx)}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                                  activeStep
                                    ? "bg-neutral-950 text-white"
                                    : "bg-neutral-100 text-neutral-800 hover:bg-neutral-200"
                                }`}
                              >
                                {s.number}. {s.shortTitle}
                              </button>
                            );
                          })}
                        </div>

                        <h3 className="mt-3 text-[15px] font-semibold leading-snug text-neutral-950">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-pretty text-sm leading-relaxed text-neutral-700">
                          {step.intro}
                        </p>

                        <ol className="mt-3 space-y-2 text-sm leading-relaxed text-neutral-800">
                          {step.actions.map((action, idx) => (
                            <li key={idx} className="flex gap-2">
                              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold text-neutral-900">
                                {idx + 1}
                              </span>
                              <span className="min-w-0 flex-1 text-pretty">{action}</span>
                            </li>
                          ))}
                        </ol>

                        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
                          <strong className="font-semibold">{beginnerGuide.ui.tipLabel}: </strong>
                          {step.tip}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {step.toolSlug && step.toolName && (
                            <button
                              type="button"
                              onClick={() => {
                                trackChatSourceClick({ sourceKind: "tool", sourceSlug: step.toolSlug!, sourceLang: target, lang: target });
                                openTool(step.toolSlug!);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-100"
                            >
                              <BookOpen className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.openToolGuide(step.toolName)}
                            </button>
                          )}
                          {step.secondaryToolSlug && step.secondaryToolName && (
                            <button
                              type="button"
                              onClick={() => {
                                trackChatSourceClick({ sourceKind: "tool", sourceSlug: step.secondaryToolSlug!, sourceLang: target, lang: target });
                                openTool(step.secondaryToolSlug!);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-100"
                            >
                              <BookOpen className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.openToolGuide(step.secondaryToolName)}
                            </button>
                          )}
                          {step.guideDocSlug && step.guideDocName && (
                            <a
                              href={siteAssetUrl(currentGuidePath(step.guideDocSlug, target))}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackChatSourceClick({ sourceKind: "manual", sourceSlug: step.guideDocSlug!, sourceLang: target, lang: target })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-100"
                            >
                              <BookOpen className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.openDocGuide(step.guideDocName)}
                            </a>
                          )}
                          {step.secondaryGuideDocSlug && step.secondaryGuideDocName && (
                            <a
                              href={siteAssetUrl(currentGuidePath(step.secondaryGuideDocSlug, target))}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                trackChatSourceClick({ sourceKind: "manual", sourceSlug: step.secondaryGuideDocSlug!, sourceLang: target, lang: target })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-100"
                            >
                              <BookOpen className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.openDocGuide(step.secondaryGuideDocName)}
                            </a>
                          )}
                          <a
                            href={wwwUrl(step.studioPath, "bottom")}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-900 transition hover:bg-neutral-100"
                          >
                            {beginnerGuide.ui.tryStudio(step.studioLabel)}
                            <ArrowUpRight className="size-3.5" aria-hidden />
                          </a>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                          {m.stepIndex > 0 ? (
                            <button
                              type="button"
                              onClick={() => showGuideStep(m.stepIndex - 1)}
                              data-testid="chat-guide-prev"
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-100"
                            >
                              <ArrowLeft className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.prev}
                            </button>
                          ) : (
                            <span />
                          )}
                          {nextStep ? (
                            <button
                              type="button"
                              onClick={() => showGuideStep(m.stepIndex + 1)}
                              data-testid="chat-guide-next"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
                            >
                              {beginnerGuide.ui.next(nextStep.shortTitle)}
                              <ArrowRight className="size-3.5" aria-hidden />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => showGuideStep(0)}
                              data-testid="chat-guide-restart"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
                            >
                              <RotateCcw className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.restart}
                            </button>
                          )}
                        </div>
                      </article>

                      {!nextStep && (
                        <>
                          <p className="text-xs font-medium text-neutral-600">{beginnerGuide.ui.followUpTitle}</p>
                          <FillChips items={beginnerGuide.ui.followUps} source="follow_up_chip" />
                        </>
                      )}
                    </div>
                  );
                })(),
              )}
            </div>

            {msgs.length <= 1 && (
              <div data-testid="chat-examples" className="flex flex-col gap-2.5 px-4 pb-4">
                <div className="grid grid-cols-2 gap-2">
                  {STARTER_PROMPTS.map(({ key, group, Icon }) => {
                    const text = t(key);
                    const isMake = group === "make";
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => fillInputOnly(text, "example_chip")}
                        className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-black/[0.07] bg-neutral-50/60 p-3 text-left transition-all hover:border-black/[0.2] hover:bg-white hover:shadow-[0_8px_22px_-12px_rgba(20,20,18,0.18)]"
                      >
                        <span className="flex w-full items-center justify-between" aria-hidden>
                          <span
                            className={`grid size-6 place-items-center rounded-lg transition-colors group-hover:bg-neutral-950 group-hover:text-volt-500 ${
                              isMake ? "bg-volt-500/25 text-neutral-900" : "bg-neutral-200/75 text-neutral-800"
                            }`}
                          >
                            <Icon className="size-3.5" />
                          </span>
                          <ArrowUpRight className="size-3.5 text-neutral-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-neutral-950" />
                        </span>
                        <span className="text-[12px] font-medium leading-[1.45] text-neutral-800 group-hover:text-neutral-950">
                          {text}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => showGuideStep(0, undefined, "beginner_guide")}
                  data-testid="chat-beginner-start"
                  className={`group flex w-full items-center justify-between gap-2 rounded-2xl border border-volt-500/45 bg-[#fffdf6] bg-gradient-to-r from-[#fffdf2] via-[#fffef8] to-white px-3.5 py-2.5 text-left text-xs font-semibold text-neutral-950 transition hover:border-volt-500 hover:shadow-[0_6px_18px_-10px_rgba(217,155,8,0.3)]${target === "ko" ? "" : " notranslate"}`}
                  lang={target === "ko" ? undefined : target}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-volt-500/25 text-neutral-950" aria-hidden>
                      <BookOpen className="size-3.5" />
                    </span>
                    <span className="truncate">{beginnerGuide.ui.chip}</span>
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-neutral-600 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-950" aria-hidden />
                </button>
              </div>
            )}
          </div>

          {/* 플로팅 라이트 글래스 AI 컴포저 (Claude · ChatGPT 스타일) */}
          <div className="chat-composer flex shrink-0 flex-col gap-1.5 bg-white/95 px-3.5 pt-2 pb-[calc(12px+env(safe-area-inset-bottom,0px))] backdrop-blur-xl sm:pb-3">
            <form
              onSubmit={submit}
              className="flex items-end gap-2 rounded-[20px] border border-black/[0.11] bg-white py-1.5 pl-4 pr-1.5 shadow-[0_4px_20px_-8px_rgba(20,20,18,0.12)] transition focus-within:border-neutral-900/35 focus-within:shadow-[0_6px_24px_-8px_rgba(20,20,18,0.16),0_0_0_3px_rgba(243,201,40,0.18)]"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  if (!e.target.value.trim()) draftSourceRef.current = "typed";
                }}
                onKeyDown={onInputKeyDown}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={() => {
                  composingRef.current = false;
                }}
                aria-label={t("chat.input")}
                placeholder={t("chat.placeholder")}
                data-testid="chat-input"
                className="max-h-24 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[16px] leading-snug text-neutral-950 outline-none placeholder:text-neutral-500 focus-visible:outline-none sm:pointer-fine:text-sm"
              />
              <button
                type="submit"
                disabled={isGenerating || !q.trim()}
                aria-label={t("chat.send")}
                data-testid="chat-send"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-950 text-white shadow-sm transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500 disabled:shadow-none"
              >
                {isGenerating ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ArrowUp className="size-4" strokeWidth={2.4} aria-hidden />
                )}
              </button>
            </form>
            <p className="px-1 text-center text-[10.5px] leading-snug text-neutral-600">{t("chat.disclaimer")}</p>
          </div>
        </section>
      )}
    </>
  );
}
