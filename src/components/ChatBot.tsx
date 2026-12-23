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
import { createPortal } from "react-dom";
import type { Entry } from "../content/types";
import { RichText } from "./common";
import { useContent } from "../content/ContentContext";
import { buildChatIndex, searchChat, SCORE_GOOD, SCORE_MAYBE } from "../content/chatSearch";
import { blocksToChatChunks, buildAiAnswerText } from "../content/chatBody";
import { fetchBlocks } from "../notion";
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
import { hasSkillDownloadLinks, withSkillDownloadLinks } from "../content/skillDownloads";
import { chatDock } from "../content/chatDock";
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
  Loader2,
  Orbit,
  RefreshCw,
  RotateCcw,
  Video,
} from "lucide-react";
import { IconArrow, IconClose, Pill, XcondaAiAvatar } from "./volt";

/**
 * Xconda AI 가이드 패널 (ChatBot.tsx).
 *
 * - 홈 검색창 아래 AI 진입 행, 우측 하단 버튼, 공유용 바로 체험 링크(?ai=1 / ?ask=...)로
 *   같은 채팅 패널을 엽니다.
 * - 질문 칩(시작 질문 · 후속 질문) 클릭은 바로 질문으로 보내고, 출처가 붙은 답을 보여 줍니다.
 *   (홈 히어로의 '예시로 시작' 버튼은 입력칸만 채웁니다.)
 * - 데스크톱에서는 오른쪽에 도킹되어 본문을 밀어냅니다(허브 글 옆). 닫으면 '질문하기' 버튼으로 바뀌고,
 *   다시 열면 대화가 이어집니다. 모바일에서는 전체 화면으로 열립니다.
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
  /** true 면 패널을 열고 곧바로 prefill 을 질문으로 전송합니다(히어로 제출 · 예시 칩). */
  autoSend?: boolean;
  opener?: HTMLElement | null;
}

type Kind = "faq" | "notice" | "guide" | "blog" | "news" | "tool";

/** 분석·출처 카드용 종류 — 블로그·뉴스는 가이드로 셉니다. */
const sourceKindOf = (kind: Kind): ChatSourceKind =>
  kind === "blog" || kind === "news" ? "guide" : kind;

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
  /** 본문 청크 — 검색 색인과 AI 답변 근거에 요약과 함께 들어갑니다 (chatBody.js) */
  bodyChunks?: string[];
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
  | { id: number; who: "guide"; stepIndex: number; guideTarget?: string }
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
 *   1 브랜드 채움   로고 옐로(#FDCB1D) + 공식 마크(다크 판 위 흰/노랑 X)
 *   2 아이콘만      52px 원형, 텍스트 없음
 *   3 브랜드 외곽선 흰 바탕 + 2px 테두리
 *   4 스튜디오 흰 pill  흰 바탕(#fff) + #111 텍스트 + 공식 마크 — 2026-12-04
 *     `XCONDA_AI_직접제작_Vibe_통합_PC_시안_1204_1.html` 의 챗봇(`.chb`)과 같은 디자인.
 *     기본값입니다. 패널도 같은 시안의 다크 테마(#17171b · 노랑 사용자 말풍선)로 맞췄습니다.
 *   5 잉크 채움     #1c1c1a + 공식 마크
 *
 * 전환 방법 (배포 없이 확인):
 *   브라우저 콘솔  localStorage.setItem("xconda-launcher", "4")  → 새로고침
 *   주소에 ?launcher=4 를 붙여도 됩니다.  지우기: removeItem(...)
 * 기본값은 4번입니다(DEFAULT_LAUNCHER). 5안 모두 16px 모서리 여백과
 * 부제 텍스트·aria 를 그대로 유지해 기존 UI 테스트와 어긋나지 않습니다.
 * ─────────────────────────────────────────────────────────────────────────── */
export const LAUNCHER_VARIANTS = [1, 2, 3, 4, 5] as const;
export type LauncherVariant = (typeof LAUNCHER_VARIANTS)[number];
const DEFAULT_LAUNCHER: LauncherVariant = 4;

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

/* ─────────────────────── 사이드 패널 너비 · 미리보기 (2026-12-04) ───────────────────────
 * 시안의 사이드패널은 너비 360 / 380 / 420 을 상단에서 바꿔 볼 수 있고,
 * 대화 중 · 빈 상태 · 오류 상태도 같은 자리에서 전환할 수 있습니다.
 *   · 너비: 기본 380. 미리보기에서 고른 값은 localStorage 에 남아 다음 방문에도 유지됩니다.
 *   · 상태 전환: 실제 서비스 화면에는 두지 않습니다. 주소에 `?chat=preview` 를 붙였을 때만
 *     패널 맨 위에 전환 바가 나옵니다(오류 상태를 강제로 만들 수는 없기 때문).
 *   · 너비만 주소로 바로 지정할 수도 있습니다: `?chatWidth=360|380|420`. */
const PANEL_WIDTHS = [360, 380, 420] as const;
type PanelWidth = (typeof PANEL_WIDTHS)[number];
const DEFAULT_PANEL_WIDTH: PanelWidth = 380;
const PANEL_WIDTH_STORAGE_KEY = "xconda-chat-width";

function resolvePanelWidth(raw: string | null): PanelWidth {
  const n = Number(raw);
  return (PANEL_WIDTHS as readonly number[]).includes(n) ? (n as PanelWidth) : DEFAULT_PANEL_WIDTH;
}

function readPanelWidth(): PanelWidth {
  if (typeof window === "undefined") return DEFAULT_PANEL_WIDTH;
  try {
    const byQuery = new URLSearchParams(window.location.search).get("chatWidth");
    if (byQuery) return resolvePanelWidth(byQuery);
    return resolvePanelWidth(window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY));
  } catch {
    return DEFAULT_PANEL_WIDTH;
  }
}

function readChatPreview(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("chat") === "preview";
  } catch {
    return false;
  }
}

type PreviewState = "chat" | "empty" | "error";
const PREVIEW_STATES: { id: PreviewState; label: string }[] = [
  { id: "chat", label: "대화 중" },
  { id: "empty", label: "빈 상태" },
  { id: "error", label: "오류 상태" },
];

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
      className="min-w-0 flex-1 rounded-[8px] border border-[#3a3a42] bg-[#222228] px-[11px] py-2.5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1" aria-hidden>
          <span className="ai-dot size-1.5 rounded-full bg-[#F8F8FA]" />
          <span className="ai-dot size-1.5 rounded-full bg-[#F8F8FA]" />
          <span className="ai-dot size-1.5 rounded-full bg-[#F8F8FA]" />
        </span>
        <p className="text-[12.5px] font-medium text-[#EDEDEF]">{pendingLabel}</p>
      </div>
      <ol data-testid="chat-pending-steps" className="mt-2.5 space-y-1.5 border-t border-[#2E2E2E] pt-2.5">
        {steps.map((label, idx) => {
          const done = idx < stage;
          const active = idx === stage;
          return (
            <li key={label} className="flex items-center gap-2 text-xs">
              {done ? (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[#FDCB1D] text-[#0C0C0C]" aria-hidden>
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              ) : active ? (
                <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                  <span className="size-2 rounded-full bg-[#FDCB1D] ring-2 ring-[#FDCB1D]/40 animate-pulse" />
                </span>
              ) : (
                <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                  <span className="size-1.5 rounded-full bg-[#3a3a42]" />
                </span>
              )}
              <span className={active ? "font-semibold text-white" : done ? "font-medium text-[#B8B8BC]" : "text-[#8E8E93]"}>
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
          <p key={idx} className="whitespace-pre-line text-pretty text-[13px] leading-[1.7] text-[#EDEDEF]">
            {block.text}
          </p>
        ) : (
          <div key={idx} data-testid="chat-ai-steps" className="border-l-2 border-[#FDCB1D] py-0.5 pl-3">
            <p className="mb-2 text-[11px] font-semibold tracking-tight text-[#B8B8BC]">{stepsLabel}</p>
            <ol className="space-y-2">
              {block.items.map((item, sIdx) => (
                <li key={sIdx} className="flex items-start gap-2 text-[13px] leading-relaxed text-[#EDEDEF]">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#FDCB1D] text-[11px] font-bold text-[#0C0C0C]">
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

const toEntryDoc = (entry: Entry, kind: Exclude<Kind, "tool">, tr: ChatTranslations, target: string, bodyChunks: string[] = []): Doc => {
  const prefix = routePrefixFor(entry.type);
  const local = prefix && entry.slug ? tr.get(`${prefix}/${entry.slug}`) : undefined;
  const ko = [entry.summary, entry.seoTitle, entry.seoDescription, entry.category, ...entry.tags].filter(Boolean).join(" ");
  const rawSummary = local?.summary ?? entry.summary;
  const translated = target === "ko" ? true : Boolean(local);
  // 스킬 파일을 어디서 받는지 묻는 Q&A 에는 공식 다운로드 링크를 붙입니다.
  // (원문 요약에 URL 이 없어 챗봇이 "링크가 없다" 고 답하던 문제 — src/content/skillDownloads.js)
  const summary = withSkillDownloadLinks(entry.slug, localizeChatContact(rawSummary, target, entry.slug ?? ""), target);
  return {
    id: entry.id,
    kind,
    slug: entry.slug ?? entry.id,
    title: local?.title ?? entry.title,
    summary,
    translated,
    // 번역문과 한국어 원문을 함께 넣어, 어느 언어로 물어도 찾을 수 있게 합니다.
    // 다운로드 링크를 덧붙인 문서는 그 문장도 색인에 넣어 "다운로드 링크" 로도 찾히게 합니다.
    bodyChunks,
    text: [
      local ? `${local.summary} ${entry.title} ${ko}` : ko,
      hasSkillDownloadLinks(entry.slug) ? summary : "",
      // 본문 전체를 색인에 넣어야 표·문단 속 숫자와 표현으로도 글이 잡힙니다.
      bodyChunks.join(" "),
    ]
      .filter(Boolean)
      .join(" "),
    docUrl: entry.slug ? hubUrlFor(entry, entry.slug, translated, target) : "",
    date: entry.modified ?? entry.date,
    entry,
  };
};

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < 640;
}

/** 이 너비부터 '질문하기' 버튼을 우측 하단 대신 상단 헤더에 놓습니다(Tailwind md = 48rem, Nav.tsx 의 자리도 md:flex). */
const HEADER_LAUNCHER_MIN_WIDTH = 768;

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
 *   · label("질문하기") + hint("도구 추천 · 제작 순서 · Q&A") 를 항상 DOM 에 둡니다
 *     (2번 아이콘 전용도 sr-only 로 텍스트를 남겨 스크린리더·테스트가 읽습니다)
 *   · 16px 모서리 여백은 .chat-launcher (index.css) 가 담당 — 변형과 무관하게 유지
 *   · z-[60], data-testid="chat-open", aria-expanded/controls 그대로
 * ─────────────────────────────────────────────────────────────────────────── */

/** 변형별 버튼 껍데기. 글자·아바타 색은 여기서 정해집니다. */
const LAUNCHER_SKIN: Record<LauncherVariant, string> = {
  // 1 브랜드 채움 — 로고와 같은 옐로(#FDCB1D) + 잉크 텍스트
  1: "rounded-full gap-2.5 bg-[#FDCB1D] px-3.5 py-2 text-[#1c1c1a] shadow-[0_12px_30px_-10px_rgba(217,165,0,0.45)] hover:bg-[#FFD546] hover:shadow-[0_16px_36px_-12px_rgba(217,165,0,0.5)]",
  // 2 아이콘만 — 52px 원형. 텍스트는 sr-only
  // 크기(width/height)는 index.css 의 [data-launcher="2"] 규칙이 정합니다.
  // size-13 은 Tailwind 기본 스케일에 없어 클래스가 무효입니다 — 넣지 마세요.
  2: "justify-center rounded-full bg-[#806000] p-0 text-white shadow-[0_10px_26px_-9px_rgba(128,96,0,0.55)] hover:bg-[#6b5000]",
  // 3 브랜드 외곽선 — 흰 바탕 + 2px 테두리
  3: "rounded-full gap-2.5 border-2 border-[#806000] bg-white px-3.5 py-1.5 text-[#1c1c1a] shadow-[0_10px_26px_-12px_rgba(20,20,18,0.25)] hover:bg-[#fffaf0]",
  // 4 스튜디오 흰 pill (기본값) — 시안 `.chb` 그대로: 흰 바탕(#fff) + #111 텍스트 800 + 0 10px 30px 그림자.
  //   시안 원문은 "도움이 필요하세요?" 한 줄이지만, 허브는 label + hint 두 줄을 유지합니다(기존 UI 테스트 계약).
  4: "rounded-full gap-2.5 bg-white px-[18px] py-[11px] text-[#111111] shadow-[0_10px_30px_rgba(0,0,0,0.4)] hover:bg-[#f5f5f4]",
  // 5 잉크 채움 — 검정 + 공식 마크
  5: "rounded-full gap-2.5 bg-[#1c1c1a] px-3.5 py-2 text-white shadow-[0_12px_30px_-10px_rgba(20,20,18,0.5)] hover:bg-[#33322f]",
};

/* 마크 판(plate) — 2026-12-02 수정, 2026-12-03 애니메이션으로 교체.
 * 예전에는 노란 원 위에 X 의 노란 획 하나만 그려서, 획이 배경에 묻히고 검은 대각선만 남았습니다
 * ("챗봇 로고 이상하다" 제보). 공식 Xconda 마크는 **어두운 바탕 + 노란 획(＼) + 흰 획(／)**
 * 조합이라(대표 제공 워드마크 assets/img/logo/xconda-wordmark-official.png),
 * 상단 검색 카드의 배지와 같은 `.xconda-ai-badge`(#0b0b0b) 판을 씁니다.
 *
 * 2026-12-03 — "너무 가만히 있어서 눈에 안 보임" 제보. 정적 마크 대신 공식 애니메이션 로고
 * (`assets/img/logo/xconda-ai-avatar.webm`, 3초 루프)를 쓰는 `XcondaAiAvatar` 로 바꿨습니다.
 * 다크 판·흰/노랑 두 획은 그대로이고, 움직임을 줄이도록 설정한 사용자에게는 정적 마크로 대체됩니다. */

function ChatLauncher({
  variant,
  label,
  hint,
  onClick,
  buttonRef,
  panelId,
  inHeader = false,
}: {
  variant: LauncherVariant;
  label: string;
  hint: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  panelId: string;
  /** true 이면 우측 하단 고정이 아니라 상단 헤더의 한 줄 버튼으로 그립니다(크기·그림자는 index.css 의 .chat-launcher--header). */
  inHeader?: boolean;
}) {
  const iconOnly = variant === 2;

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-expanded={false}
      aria-controls={panelId}
      data-testid="chat-open"
      data-launcher={variant}
      data-launcher-place={inHeader ? "header" : "floating"}
      aria-label={iconOnly ? label : undefined}
      className={`chat-launcher group fixed z-[60] inline-flex items-center text-left transition-all active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#806000] ${LAUNCHER_SKIN[variant]} ${inHeader ? "chat-launcher--header" : ""}`}
    >
      {/* 공식 애니메이션 로고 — 2번에서도 유지(아이콘 역할). 다크 판 + 흰/노랑 두 획, 움직임 축소 설정 시 정적 마크 */}
      <XcondaAiAvatar size={inHeader ? "sm" : "launcher"} />

      {iconOnly ? (
        // 2번: 화면에는 안 보이지만 스크린리더·테스트가 읽도록 남깁니다.
        <span className="sr-only">
          {label} · {hint}
        </span>
      ) : (
        <span className="flex flex-col">
          {/* 시안 `.chb` 는 font-weight 800 — 허브도 4번(기본값)은 800, 그 밖은 기존 600을 유지합니다. */}
          <span className={`text-[13.5px] leading-tight tracking-[-0.015em] ${variant === 4 ? "font-extrabold" : "font-semibold"}`}>{label}</span>
          <span
            className={`mt-0.5 text-[11px] font-medium leading-tight ${
              // 11px 작은 글씨는 AA 4.5:1 이 필요합니다. white/75 는 3.20:1 이라 미달 →
              // 흰색 100%(5.85:1)로 올렸습니다. 로고 노랑·흰 바탕은 70% 검정도 5.16:1 이상으로 충분합니다.
              // 4번(기본값)은 '질문하기' 한 줄 버튼이라 설명 줄은 화면에서 숨기고 스크린리더에만 남깁니다.
              // 헤더에서도 한 줄 버튼이므로 설명 줄은 스크린리더에만 남깁니다.
              variant === 4 || inHeader ? "sr-only" : variant === 5 ? "text-white" : variant === 1 ? "text-[#1c1c1a]/70" : "text-neutral-600"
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
  const { faqs, notices, guides, blogs, news, endpoint, openEntry, openTool, active } = useContent();
  const [open, setOpen] = useState(false);
  // 사이드 패널 너비(360/380/420)와 시안 검토용 미리보기(?chat=preview) — 둘 다 첫 렌더에서 한 번만 읽습니다.
  const [panelWidth, setPanelWidth] = useState<PanelWidth>(readPanelWidth);
  const [preview] = useState(readChatPreview);
  const [previewState, setPreviewState] = useState<PreviewState>("chat");
  // 런처 스타일 변형 — 저장된 값(localStorage / ?launcher=)을 한 번만 읽습니다.
  const [launcherVariant] = useState<LauncherVariant>(readLauncherVariant);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [mobileSheet, setMobileSheet] = useState(isMobileViewport);
  // '질문하기' 버튼 위치 — 데스크톱(>= 768px)은 상단 헤더의 자리, 그 아래(모바일)는 우측 하단 고정.
  const [wideViewport, setWideViewport] = useState(() => typeof window !== "undefined" && window.innerWidth >= HEADER_LAUNCHER_MIN_WIDTH);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  const nextId = useRef(1);
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const openBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const entryPointRef = useRef<ChatEntryPoint>("floating_button");
  const draftSourceRef = useRef<ChatInputSource>("typed");
  const askRef = useRef<((raw: string, explicitSource?: ChatInputSource) => void) | null>(null);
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

  // '질문하기' 버튼을 헤더에 둘지(>= 768px) 우측 하단에 둘지 — 너비 변화에 따라 다시 판단합니다.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setWideViewport(window.innerWidth >= HEADER_LAUNCHER_MIN_WIDTH);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // 헤더의 빈 자리(Nav.tsx 의 data-chat-launcher-slot)를 찾아 그 안으로 버튼을 옮겨 붙입니다.
  // 첫 그리기 전에 옮겨야 우측 하단에 잠깐 나타났다 사라지는 깜빡임이 없습니다.
  useLayoutEffect(() => {
    setHeaderSlot(document.querySelector<HTMLElement>("[data-chat-launcher-slot]"));
  }, []);

  // 데스크톱에서 패널이 열려 있으면 본문을 그만큼 밀어냅니다(도킹 — 허브 글 옆에 패널이 놓입니다).
  // 닫힘·모바일 전체 화면에서는 0. 화면 배치는 index.css 의 --chat-dock 이, 글 상세 모달은 chatDock 저장소가 읽습니다.
  useEffect(() => {
    const root = document.documentElement;
    const dock = open && !mobileSheet ? panelWidth : 0;
    root.style.setProperty("--chat-dock", `${dock}px`);
    chatDock.set(dock);
    return () => {
      root.style.removeProperty("--chat-dock");
      chatDock.set(0);
    };
  }, [open, mobileSheet, panelWidth]);

  // 모바일(< 640px) 전체 화면 열림 시 배경 스크롤 잠금 · 데스크톱에서는 배경 스크롤 유지
  useEffect(() => {
    if (!open || !mobileSheet || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, mobileSheet]);

  // 본문 청크: 패널을 처음 열 때 전 글 본문을 읽어 색인에 넣습니다.
  // 스냅샷(notion-content.json)이 이미 내려받아져 있어 추가 네트워크 없이 파싱만 합니다.
  // 본문이 준비되기 전에는 기존처럼 요약만으로 답하고, 준비되면 색인이 다시 만들어집니다.
  const [bodyChunksById, setBodyChunksById] = useState<Record<string, string[]>>({});
  const bodyLoadKeyRef = useRef("");
  useEffect(() => {
    if (!open) return;
    const all = [...faqs, ...notices, ...guides, ...blogs, ...news];
    const key = all.map((e) => e.id).join(",");
    if (!all.length || bodyLoadKeyRef.current === key) return;
    let alive = true;
    void Promise.allSettled(
      all.map(async (entry) => {
        const blocks = entry.blocks ?? (endpoint && entry.remote ? await fetchBlocks(endpoint, entry.id) : []);
        return [entry.id, blocksToChatChunks(blocks)] as const;
      }),
    ).then((results) => {
      if (!alive) return;
      bodyLoadKeyRef.current = key;
      const next: Record<string, string[]> = {};
      for (const r of results) {
        if (r.status === "fulfilled" && r.value[1].length) next[r.value[0]] = r.value[1];
      }
      if (Object.keys(next).length) setBodyChunksById(next);
    });
    return () => {
      alive = false;
    };
  }, [open, faqs, notices, guides, blogs, news, endpoint]);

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
      ...faqs.map((e) => toEntryDoc(e, "faq", m, target, bodyChunksById[e.id])),
      ...notices.map((e) => toEntryDoc(e, "notice", m, target, bodyChunksById[e.id])),
      ...guides.map((e) => toEntryDoc(e, "guide", m, target, bodyChunksById[e.id])),
      ...blogs.map((e) => toEntryDoc(e, "blog", m, target, bodyChunksById[e.id])),
      ...news.map((e) => toEntryDoc(e, "news", m, target, bodyChunksById[e.id])),
      ...toolDocs,
    ]);
  }, [faqs, notices, guides, blogs, news, toolDocs, trMap, target, bodyChunksById]);

  const kindLabel: Record<Kind, string> = {
    faq: t("nav.qna"),
    notice: t("nav.notices"),
    guide: t("nav.tools"),
    blog: t("nav.blog"),
    news: t("nav.news"),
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
      autoSend,
      opener,
    }: {
      entryPoint: ChatEntryPoint;
      prefill?: string;
      autoSend?: boolean;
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

      // 히어로 제출(Enter·전송 버튼)·예시 칩은 패널을 열고 곧바로 질문을 보냅니다.
      // 이전 답 생성 중(busy)이면 입력칸에 채워 둔 채로 둡니다 — 사용자가 직접 보낼 수 있게.
      if (autoSend && typeof prefill === "string" && prefill.trim() && !busyRef.current) {
        setQ("");
        askRef.current?.(prefill, entryPoint === "hero_example" ? "hero_example" : "example_chip");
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
      autoSend: openRequest.autoSend,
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

  // Esc 로 닫기 — 글 상세 모달이 위에 덮여 있을 때는 모달이 먼저 닫힙니다.
  // 도킹 중에는 글 상세가 패널 옆에 나란히 있으므로, 포커스가 패널 안에 있을 때만 챗봇을 닫습니다.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // 다른 창이 이 Esc 를 이미 처리했다면(기본 동작을 막았다면) 챗봇까지 닫지 않습니다.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const fromPanel = e.target instanceof Node && Boolean(panelRef.current?.contains(e.target));
      if (!active || (fromPanel && chatDock.get() > 0)) {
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
    (
      stepIndex: number,
      customUserText?: string,
      inputSource: ChatInputSource = "beginner_guide",
      guideTarget?: string,
    ) => {
      // 가이드 카드 언어는 화면 언어가 아니라 질문 언어를 따릅니다
      // (2026-12-12 검수: 한국어 질문에 영어 가이드 카드가 떴습니다).
      const cardTarget = guideTarget ?? target;
      const guide = getBeginnerGuide(cardTarget);
      const clamped = Math.max(0, Math.min(BEGINNER_STEP_COUNT - 1, stepIndex));
      const step = guide.steps[clamped];
      const promptText = customUserText ?? guide.ui.userPrompt(step.number, step.shortTitle);
      trackChatFirstQuestion({ inputSource, lang: target, entryPoint: entryPointRef.current });
      push({ who: "user", text: promptText }, { who: "guide", stepIndex: clamped, guideTarget: cardTarget });
    },
    [push, target],
  );

  /** 특정 턴 ID에 대해 AI 요청을 실행하고 결과를 해당 턴에 반영합니다 (최초 전송·다시 시도 공용). */
  const runAiForTurn = useCallback(
    async (turnId: number, question: string, aiDocs: AiDoc[], historySnapshot: AiHistoryTurn[]) => {
      busyRef.current = true;
      setIsGenerating(true);
      setStatusAnnouncement(t("chat.aiPending"));

      // 화면 언어가 영어여도 한국어로 물으면 한국어로 답합니다 (문의처도 한국 기준).
      const answerTarget = /[가-힣]/.test(question) ? "ko" : target;
      const result = await askQnaAiDetailed(question, aiDocs, aiLangOf(answerTarget), {
        history: historySnapshot,
      });

      busyRef.current = false;
      setIsGenerating(false);

      if (result.ok) {
        const cleanAnswer = localizeChatContact(result.answer, answerTarget);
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
        showGuideStep(beginnerIntent.stepIndex, question, inputSource, /[가-힣]/.test(question) ? "ko" : target);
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
          kind: sourceKindOf(d.kind),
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
          // 요약만 보내면 본문 표의 숫자를 인용하지 못합니다 — 질문 관련 본문 청크를 함께 보냅니다.
          answer: buildAiAnswerText(d.summary, question, d.bodyChunks ?? []),
          url: d.docUrl,
          kind: d.kind === "tool" || d.kind === "blog" || d.kind === "news" ? "guide" : d.kind,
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

  // openPanel(위쪽 정의)이 최신 ask 에 닿을 수 있게 합니다.
  askRef.current = ask;

  /**
   * 질문 칩(시작 질문 · 후속 질문) 클릭 → 입력칸에 채우지 않고 바로 질문으로 보냅니다.
   * 시안의 흐름("질문 칩을 누르면 출처 붙은 답이 뜬다")과 같습니다. 홈 히어로의
   * 제출·예시 칩도 openPanel 의 autoSend 로 같은 흐름을 따릅니다.
   */
  const sendFromChip = useCallback(
    (text: string, source: ChatInputSource = "example_chip") => {
      if (busyRef.current || !text.trim()) return;
      draftSourceRef.current = "typed";
      setQ("");
      ask(text, source);
      // 데스크톱에서는 다음 질문을 바로 입력할 수 있게 입력칸으로 포커스를 돌려 줍니다(모바일은 키보드 자동 노출 방지).
      if (!isMobileViewport() && !isCoarsePointer()) {
        window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      }
    },
    [ask],
  );

  /** 미리보기(?chat=preview) — 너비를 바꾸고, 고른 값은 다음 방문에도 유지되게 저장합니다. */
  const changePanelWidth = useCallback((width: PanelWidth) => {
    setPanelWidth(width);
    try {
      window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(width));
    } catch {
      /* 저장하지 못해도 이번 화면에는 바로 적용됩니다 */
    }
  }, []);

  /** 미리보기(?chat=preview) — 대화 중 / 빈 상태 / 오류 상태를 시안 검토용으로 바로 채웁니다. */
  const applyPreviewState = useCallback(
    (state: PreviewState) => {
      setPreviewState(state);
      setQ("");
      busyRef.current = false;
      setIsGenerating(false);
      setStatusAnnouncement("");
      if (state === "empty") {
        setMsgs([{ id: nextId.current++, who: "bot", text: t("chat.hello") }]);
        return;
      }
      const question = t("chat.ex1");
      // index.docs 는 ChatDoc[] 과 Doc[] 의 교차 타입이라 filter 콜백이 ChatDoc 로 풀립니다. 먼저 Doc[] 로 받습니다.
      const docs: Doc[] = index.docs;
      const toolDocs = docs.filter(
        (d) => d.kind === "tool" && (d.toolSlug === "blocking-board" || d.toolSlug === "flexboard"),
      );
      const sources: SourceLink[] = toolDocs.slice(0, 2).map((d) => ({
        id: d.id,
        kind: "tool",
        slug: d.toolSlug ?? d.slug,
        title: d.title,
        url: d.docUrl,
        translated: d.translated,
        toolSlug: d.toolSlug,
        entry: d.entry,
      }));
      const aiText =
        target === "en"
          ? "Block the movement in Blocking Board first, then split the shots in FlexBoard.\n1. Place both actors and the camera path in Blocking Board\n2. Create the image for each shot in FlexBoard"
          : "Blocking Board에서 동선을 먼저 잡은 뒤 FlexBoard로 컷을 나누세요.\n1. Blocking Board에서 두 배우 위치와 카메라 경로 배치하기\n2. FlexBoard에서 컷별 이미지 만들기";
      setMsgs([
        { id: nextId.current++, who: "user", text: question },
        {
          id: nextId.current++,
          who: "turn",
          status: state === "chat" ? "success" : "error",
          question,
          aiText: state === "chat" ? aiText : undefined,
          sources,
          faqDoc: toolDocs[0],
          followUps: [t("chat.ex2"), t("chat.ex3")],
          showGuides: false,
          aiDocs: [],
          historySnapshot: [],
        },
      ]);
    },
    [index, t, target],
  );

  // 미리보기에서는 패널을 처음 열 때 '대화 중' 상태를 바로 채웁니다. 그 뒤에는 상태 버튼으로만 바꿉니다.
  const previewSeededRef = useRef(false);
  useEffect(() => {
    if (!preview || !open || previewSeededRef.current || index.docs.length === 0) return;
    previewSeededRef.current = true;
    applyPreviewState("chat");
  }, [preview, open, index, applyPreviewState]);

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

  // 시안 챗봇(`.cqs`) 스타일 질문 칩: 누르면 바로 질문으로 보내고 출처 붙은 답을 받습니다.
  //   시안 원문: border #3a3a42 · radius 999 · padding 3px 10px · font 12px.
  const FillChips = ({ items, source }: { items: string[]; source: ChatInputSource }) => (
    <div className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => sendFromChip(s, source)}
          className="rounded-full border border-[#3a3a42] px-2.5 py-[3px] text-xs leading-snug text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
        >
          <span className="break-words">{s}</span>
        </button>
      ))}
    </div>
  );

  /** 대표 공식 가이드 액션 카드(#1) + 번호 출처 배지(#2~4) — 시안 다크 테마(`.csrc` · `.lnk` 대응) */
  const SourcesList = ({ sources }: { sources: SourceLink[] }) => {
    if (sources.length === 0) return null;
    const [primary, ...rest] = sources;
    const primaryKoOnlyOnEn = target === "en" && !primary.translated;
    return (
      <div data-testid="chat-sources">
        <p className="mb-1.5 text-[11px] font-semibold tracking-tight text-[#B8B8BC]">{t("chat.sources")}</p>
        <button
          type="button"
          data-testid="chat-source-link"
          data-source-slug={primary.slug}
          onClick={() => openSource(primary)}
          className="group flex w-full items-center gap-2.5 rounded-[8px] border border-[#3a3a42] bg-[#222228] px-3 py-2.5 text-left transition hover:border-[#FDCB1D] active:scale-[0.99]"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-[#FDCB1D] text-[#0C0C0C]" aria-hidden>
            <BookOpen className="size-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-semibold text-[#B8B8BC]">{t("chat.guideOpen")}</span>
            <span
              className={`mt-0.5 block truncate text-xs font-semibold text-white${primary.translated && target !== "ko" ? " notranslate" : ""}`}
              lang={primary.translated && target !== "ko" ? target : undefined}
            >
              {primary.title}
            </span>
          </span>
          {primaryKoOnlyOnEn && (
            <span
              data-testid="chat-source-lang-badge"
              className="shrink-0 rounded bg-[#2E2E2E] px-1.5 py-0.5 text-[9px] font-semibold text-[#EDEDEF]"
            >
              {t("chat.koOnlyBadge")}
            </span>
          )}
          <ArrowUpRight className="size-4 shrink-0 text-[#B8B8BC] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" aria-hidden />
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
                  className="group inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#3a3a42] bg-[#222228] px-2.5 py-1 text-left text-[11px] font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
                >
                  <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[#2E2E2E] text-[10px] font-bold text-[#EDEDEF] group-hover:bg-[#FDCB1D] group-hover:text-[#0C0C0C]">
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
                      className="shrink-0 rounded bg-[#2E2E2E] px-1 py-0.5 text-[9px] font-semibold text-[#EDEDEF]"
                    >
                      {t("chat.koOnlyBadge")}
                    </span>
                  )}
                  <ArrowUpRight className="size-3 shrink-0 text-[#B8B8BC] group-hover:text-white" aria-hidden />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /** 보조 참고 카드 — 시안 다크 테마(`.cmsg` #222228) */
  const FaqCard = ({ doc }: { doc: Doc }) => (
    <div>
      <article data-testid="chat-answer" className="rounded-[8px] border border-[#3a3a42] bg-[#222228] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B8B8BC]">
            <BookOpen className="size-3" aria-hidden />
            {kindLabel[doc.kind]}
          </span>
          <button
            type="button"
            onClick={() =>
              openSource({
                id: doc.id,
                kind: sourceKindOf(doc.kind),
                slug: doc.toolSlug ?? doc.slug,
                title: doc.title,
                url: doc.docUrl,
                translated: doc.translated,
                toolSlug: doc.toolSlug,
                entry: doc.entry,
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EDEDEF] transition-colors hover:text-white"
          >
            {t("chat.full")} <IconArrow className="h-3 w-3" />
          </button>
        </div>
        <div className={doc.translated && target !== "ko" ? "notranslate" : undefined} lang={doc.translated && target !== "ko" ? target : undefined}>
          <h3 className="mt-1 text-[12.5px] font-semibold leading-snug text-white">{doc.title}</h3>
          <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-pretty text-xs leading-relaxed text-[#B8B8BC]">
            <RichText value={doc.summary} />
          </p>
        </div>
      </article>
    </div>
  );

  const inHeader = wideViewport && headerSlot !== null;
  const launcher = (
    <ChatLauncher
      variant={launcherVariant}
      label={t("chat.open")}
      hint={t("chat.launcherHint")}
      onClick={(e) => openPanel({ entryPoint: inHeader ? "header_button" : "floating_button", opener: e.currentTarget })}
      buttonRef={openBtnRef}
      panelId={panelId}
      inHeader={inHeader}
    />
  );

  return (
    <>
      {/* 데스크톱은 헤더의 자리로, 모바일은 우측 하단 고정으로. 패널이 열려 있으면 버튼은 없습니다(헤더 ✕ 로 닫기). */}
      {!open && (wideViewport && headerSlot ? createPortal(launcher, headerSlot) : launcher)}

      {open && (
        <section
          ref={panelRef}
          id={panelId}
          tabIndex={-1}
          role="dialog"
          aria-label={t("chat.title")}
          data-testid="chat-panel"
          data-chat-lang={trMap && trMap.size ? target : "ko"}
          /* 데스크톱은 오른쪽 가장자리에 도킹되는 전체 높이 사이드패널 — 본문을 밀어내고 허브 글 옆에 놓입니다.
             모바일(< 640px)은 전체 화면입니다. 위치·높이·너비는 .chat-panel (index.css) 이 담당합니다. */
          className="chat-panel ai-panel-in fixed z-[70] flex flex-col overflow-hidden bg-[#17171b] text-[#F8F8FA] outline-none sm:border-l sm:border-[#3a3a42]"
        >
          {/* 시안 검토용 미리보기(?chat=preview) — 너비 360/380/420 · 상태(대화 중/빈 상태/오류 상태) 전환 */}
          {preview && (
            <div
              lang="ko"
              translate="no"
              className="notranslate flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#2E2E2E] bg-[#0C0C0C] px-3 py-2 text-[11px] text-[#B8B8BC]"
            >
              <div role="group" aria-label="패널 너비" className="flex items-center gap-1">
                <span className="mr-0.5 font-semibold text-[#8E8E93]">너비</span>
                {PANEL_WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={panelWidth === w}
                    onClick={() => changePanelWidth(w)}
                    className={`rounded-full px-2 py-0.5 font-semibold transition ${
                      panelWidth === w ? "bg-[#FDCB1D] text-[#0C0C0C]" : "bg-[#222228] text-[#EDEDEF] hover:bg-[#2E2E2E]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="패널 상태" className="flex items-center gap-1">
                <span className="mr-0.5 font-semibold text-[#8E8E93]">상태</span>
                {PREVIEW_STATES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={previewState === s.id}
                    onClick={() => applyPreviewState(s.id)}
                    className={`rounded-full px-2 py-0.5 font-semibold transition ${
                      previewState === s.id ? "bg-[#FDCB1D] text-[#0C0C0C]" : "bg-[#222228] text-[#EDEDEF] hover:bg-[#2E2E2E]"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 스크린 리더 상태 안내 (생성 중 · 완료 · 오류) */}
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="chat-live-status">
            {statusAnnouncement}
          </div>

          {/* 시안 `.chh` 헤더 — 제목 + "허브 글을 읽고 답해요" 부제 + 닫기. 허브 부제는 chat.sub 를 씁니다. */}
          <header className="relative flex shrink-0 items-center justify-between gap-2 border-b border-[#2E2E2E] bg-[#17171b] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <XcondaAiAvatar size="sm" animated={false} />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold tracking-[-0.02em] text-white">{t("chat.title")}</p>
                <p className="truncate text-[11px] leading-tight text-[#B8B8BC]">{t("chat.sub")}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => showGuideStep(0, undefined, "beginner_guide")}
                data-testid="chat-header-guide"
                className={`inline-flex items-center gap-1 rounded-full border border-[#3a3a42] bg-[#222228] px-2.5 py-1 text-[11px] font-semibold text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white${target === "ko" ? "" : " notranslate"}`}
                lang={target === "ko" ? undefined : target}
              >
                <BookOpen className="size-3 text-[#B8B8BC]" aria-hidden />
                {beginnerGuide.ui.headerBtn}
              </button>
              <button
                type="button"
                onClick={closePanel}
                aria-label={t("chat.close")}
                data-testid="chat-close"
                className="grid size-8 shrink-0 place-items-center rounded-full text-[#B8B8BC] transition hover:bg-[#222228] hover:text-white"
              >
                <IconClose className="size-4" />
              </button>
            </div>
          </header>

          <div ref={logRef} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#17171b]">
            <div className="flex grow flex-col gap-4 px-3 py-3">
              {msgs.map((m, idx) =>
                m.who === "user" ? (
                  <p
                    key={m.id}
                    data-msg={m.id}
                    data-testid="chat-user-msg"
                    className="ai-msg-in max-w-[90%] self-end break-words whitespace-pre-line rounded-[8px] bg-[#FDCB1D] px-[11px] py-2 text-[13px] font-medium leading-relaxed text-[#0C0C0C]"
                  >
                    {m.text}
                  </p>
                ) : m.who === "bot" ? (
                  msgs.length === 1 && idx === 0 && !m.clarify && !m.options?.length ? (
                    /* 초기 웰컴 인사 — 시안 `.cmsg`("사용법을 물어보세요.")와 같은 다크 말풍선 */
                    <div key={m.id} data-msg={m.id} className="ai-msg-in max-w-[90%] rounded-[8px] bg-[#222228] px-[11px] py-2">
                      <p className="whitespace-pre-line text-pretty text-[13px] leading-[1.7] text-[#EDEDEF]">
                        {m.text}
                      </p>
                    </div>
                  ) : (
                    <div key={m.id} data-msg={m.id} className="ai-msg-in flex max-w-[90%] flex-col gap-2 rounded-[8px] bg-[#222228] px-[11px] py-2">
                      <div
                        data-testid={m.clarify ? "chat-clarify" : undefined}
                        className="min-w-0 text-[13px] leading-[1.7] text-[#EDEDEF]"
                      >
                        <p className="whitespace-pre-line">
                          {m.text}
                          {m.text === t("chat.notFound") && (
                            <>
                              {"\n"}
                              <span className="select-all font-semibold text-white">{supportEmail}</span>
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
                                className="group flex w-full items-center justify-between gap-2 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-3 py-2 text-left text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white disabled:opacity-50"
                              >
                                <span className="min-w-0 flex-1 break-words">{opt}</span>
                                <ArrowRight className="size-3.5 shrink-0 text-[#B8B8BC] transition-transform group-hover:translate-x-0.5 group-hover:text-white" aria-hidden />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {!m.clarify && m.options && m.options.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-[11px] font-semibold text-[#B8B8BC]">{t("chat.maybe")}</p>
                          <FillChips items={m.options} source="follow_up_chip" />
                        </div>
                      )}
                    </div>
                  )
                ) : m.who === "turn" ? (
                  <div key={m.id} data-msg={m.id} data-testid="chat-turn" data-turn-status={m.status} className="ai-msg-in flex flex-col gap-3">
                    {m.status === "pending" && (
                      <ThinkingProgressCard
                        pendingLabel={t("chat.aiPending")}
                        steps={[t("chat.aiStep1"), t("chat.aiStep2"), t("chat.aiStep3")]}
                      />
                    )}

                    {m.status === "success" && (() => {
                      const isNoticePrimary = m.sources[0]?.kind === "notice";
                      return (
                        <>
                          <div
                            data-testid="chat-ai"
                            data-notice-highlight={isNoticePrimary ? "true" : undefined}
                            className={
                              isNoticePrimary
                                ? "rounded-[8px] border border-[#6b5a14] bg-[#2b2610] px-[11px] py-2.5"
                                : "rounded-[8px] bg-[#222228] px-[11px] py-2.5"
                            }
                          >
                            {isNoticePrimary && (
                              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FDCB1D] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0C0C0C]">
                                <span className="size-1.5 rounded-full bg-[#0C0C0C]" aria-hidden />
                                {t("chat.noticeBadge")}
                              </span>
                            )}
                            <AiAnswerBody
                              text={m.aiText ?? ""}
                              stepsLabel={t("chat.stepsLabel")}
                              notranslate={target !== "ko"}
                            />
                            <p className="mt-2.5 text-[11px] text-[#B8B8BC]">{t("chat.aiNote")}</p>
                          </div>
                          <SourcesList sources={m.sources} />
                          {m.faqDoc && <FaqCard doc={m.faqDoc} />}
                          {m.followUps.length > 0 && (
                            <div data-testid="chat-followups">
                              <p className="mb-1 text-[11px] font-semibold text-[#B8B8BC]">{t("chat.followUp")}</p>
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
                          <div data-testid="chat-followups">
                            <p className="mb-1 text-[11px] font-semibold text-[#B8B8BC]">{t("chat.followUp")}</p>
                            <FillChips items={m.followUps} source="follow_up_chip" />
                          </div>
                        )}
                      </>
                    )}

                    {m.status === "error" && (
                      <>
                        <div data-testid="chat-error" className="rounded-[8px] border border-[#7f1d1d] bg-[#2a1215] px-[11px] py-2.5">
                          <p className="text-[13px] font-medium leading-relaxed text-[#fecdd3]">{t("chat.aiError")}</p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-testid="chat-retry"
                              disabled={isGenerating}
                              onClick={() => retryTurn(m.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#FDCB1D] px-3.5 py-1.5 text-xs font-semibold text-[#0C0C0C] transition hover:bg-[#FFD546] disabled:opacity-50"
                            >
                              <RefreshCw className="size-3.5" aria-hidden />
                              {t("chat.retry")}
                            </button>
                            {m.faqDoc && !m.showGuides && (
                              <button
                                type="button"
                                data-testid="chat-view-guides"
                                onClick={() => revealGuidesForTurn(m.id)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#7f1d1d] bg-[#222228] px-3.5 py-1.5 text-xs font-semibold text-[#EDEDEF] transition hover:bg-[#2a2a30]"
                              >
                                <BookOpen className="size-3.5" aria-hidden />
                                {t("chat.viewGuides")}
                              </button>
                            )}
                          </div>
                        </div>
                        {/* 공식 가이드가 조회된 경우 실패 상태에서도 별도 출처 링크로 제공합니다 (§04) */}
                        <SourcesList sources={m.sources} />
                        {m.showGuides && m.faqDoc && <FaqCard doc={m.faqDoc} />}
                      </>
                    )}
                  </div>
                ) : (() => {
                  const guideTarget = m.guideTarget ?? target;
                  const beginnerGuide = getBeginnerGuide(guideTarget);
                  const step = beginnerGuide.steps[m.stepIndex] ?? beginnerGuide.steps[0];
                  const nextStep = beginnerGuide.steps[m.stepIndex + 1];
                  const isIntl = guideTarget !== "ko";
                  return (
                    <div
                      key={m.id}
                      data-msg={m.id}
                      className={`flex flex-col gap-2${isIntl ? " notranslate" : ""}`}
                      lang={isIntl ? guideTarget : undefined}
                    >
                      <article
                        data-testid="chat-guide"
                        data-step={step.number}
                        className="rounded-[8px] border border-[#3a3a42] bg-[#222228] px-4 py-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Pill tone="amber">{beginnerGuide.ui.badge}</Pill>
                          <span className="text-xs font-semibold text-[#B8B8BC]">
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
                                onClick={() => !activeStep && showGuideStep(idx, undefined, "beginner_guide", guideTarget)}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                                  activeStep
                                    ? "bg-[#FDCB1D] text-[#0C0C0C]"
                                    : "bg-[#2E2E2E] text-[#EDEDEF] hover:bg-[#3a3a42]"
                                }`}
                              >
                                {s.number}. {s.shortTitle}
                              </button>
                            );
                          })}
                        </div>

                        <h3 className="mt-3 text-[15px] font-semibold leading-snug text-white">
                          {step.title}
                        </h3>
                        <p className="mt-1.5 text-pretty text-sm leading-relaxed text-[#B8B8BC]">
                          {step.intro}
                        </p>

                        <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#EDEDEF]">
                          {step.actions.map((action, idx) => (
                            <li key={idx} className="flex gap-2">
                              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#2E2E2E] text-[11px] font-semibold text-white">
                                {idx + 1}
                              </span>
                              <span className="min-w-0 flex-1 text-pretty">{action}</span>
                            </li>
                          ))}
                        </ol>

                        <p className="mt-3 rounded-[8px] border border-[#6b5a14] bg-[#2b2610] px-3 py-2 text-xs leading-relaxed text-[#FDE68A]">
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
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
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
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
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
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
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
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
                            >
                              <BookOpen className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.openDocGuide(step.secondaryGuideDocName)}
                            </a>
                          )}
                          <a
                            href={wwwUrl(step.studioPath, "bottom")}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
                          >
                            {beginnerGuide.ui.tryStudio(step.studioLabel)}
                            <ArrowUpRight className="size-3.5" aria-hidden />
                          </a>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#2E2E2E] pt-3">
                          {m.stepIndex > 0 ? (
                            <button
                              type="button"
                              onClick={() => showGuideStep(m.stepIndex - 1, undefined, "beginner_guide", guideTarget)}
                              data-testid="chat-guide-prev"
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#3a3a42] bg-[#17171b] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] transition hover:border-[#FDCB1D] hover:text-white"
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
                              onClick={() => showGuideStep(m.stepIndex + 1, undefined, "beginner_guide", guideTarget)}
                              data-testid="chat-guide-next"
                              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FDCB1D] px-3 py-1.5 text-xs font-semibold text-[#0C0C0C] transition hover:bg-[#FFD546]"
                            >
                              {beginnerGuide.ui.next(nextStep.shortTitle)}
                              <ArrowRight className="size-3.5" aria-hidden />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => showGuideStep(0, undefined, "beginner_guide", guideTarget)}
                              data-testid="chat-guide-restart"
                              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FDCB1D] px-3 py-1.5 text-xs font-semibold text-[#0C0C0C] transition hover:bg-[#FFD546]"
                            >
                              <RotateCcw className="size-3.5" aria-hidden />
                              {beginnerGuide.ui.restart}
                            </button>
                          )}
                        </div>
                      </article>

                      {!nextStep && (
                        <>
                          <p className="text-xs font-medium text-[#B8B8BC]">{beginnerGuide.ui.followUpTitle}</p>
                          <FillChips items={beginnerGuide.ui.followUps} source="follow_up_chip" />
                        </>
                      )}
                    </div>
                  );
                })(),
              )}
            </div>

            {msgs.length <= 1 && (
              <div data-testid="chat-examples" className="flex flex-col gap-2.5 px-3 pb-3">
                <div className="grid grid-cols-2 gap-2">
                  {STARTER_PROMPTS.map(({ key, group, Icon }) => {
                    const text = t(key);
                    const isMake = group === "make";
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => sendFromChip(text, "example_chip")}
                        className="group flex flex-col justify-between gap-2.5 rounded-[8px] border border-[#3a3a42] bg-[#222228] p-3 text-left transition hover:border-[#FDCB1D]"
                      >
                        <span className="flex w-full items-center justify-between" aria-hidden>
                          <span
                            className={`grid size-6 place-items-center rounded-[8px] transition-colors group-hover:bg-[#FDCB1D] group-hover:text-[#0C0C0C] ${
                              isMake ? "bg-[#FDCB1D] text-[#0C0C0C]" : "bg-[#2E2E2E] text-[#EDEDEF]"
                            }`}
                          >
                            <Icon className="size-3.5" />
                          </span>
                          <ArrowUpRight className="size-3.5 text-[#8E8E93] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                        </span>
                        <span className="text-[12px] font-medium leading-[1.45] text-[#EDEDEF] group-hover:text-white">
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
                  className={`group flex w-full items-center justify-between gap-2 rounded-[8px] border border-[#FDCB1D] bg-[#222228] px-3.5 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-[#2a2a30]${target === "ko" ? "" : " notranslate"}`}
                  lang={target === "ko" ? undefined : target}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-[8px] bg-[#FDCB1D] text-[#0C0C0C]" aria-hidden>
                      <BookOpen className="size-3.5" />
                    </span>
                    <span className="truncate">{beginnerGuide.ui.chip}</span>
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-[#B8B8BC] transition-transform group-hover:translate-x-0.5 group-hover:text-white" aria-hidden />
                </button>
              </div>
            )}
          </div>

          {/* 시안 `.chi` 컴포저 — 상단 테두리(#2E2E2E) + 다크 입력 + 노랑 전송(.btn.y) */}
          <div className="chat-composer flex shrink-0 flex-col gap-1.5 border-t border-[#2E2E2E] bg-[#17171b] px-3 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] sm:pb-3">
            <form
              onSubmit={submit}
              className="flex items-end gap-2 rounded-[8px] border border-[#3a3a42] bg-[#222228] py-1.5 pl-3 pr-1.5 transition focus-within:border-[#FDCB1D]"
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
                className="max-h-24 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[16px] leading-snug text-white outline-none placeholder:text-[#8E8E93] focus-visible:outline-none sm:pointer-fine:text-sm"
              />
              <button
                type="submit"
                disabled={isGenerating || !q.trim()}
                aria-label={t("chat.send")}
                data-testid="chat-send"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-[#FDCB1D] text-[#0C0C0C] transition hover:bg-[#FFD546] disabled:cursor-not-allowed disabled:bg-[#2E2E2E] disabled:text-[#8E8E93]"
              >
                {isGenerating ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ArrowUp className="size-4" strokeWidth={2.4} aria-hidden />
                )}
              </button>
            </form>
            <p className="px-1 text-center text-[10.5px] leading-snug text-[#8E8E93]">{t("chat.disclaimer")}</p>
          </div>
        </section>
      )}
    </>
  );
}
