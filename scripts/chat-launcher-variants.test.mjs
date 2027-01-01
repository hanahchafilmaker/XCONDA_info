/**
 * 챗봇 런처 5가지 변형 — 회귀 테스트 (2026-12-01).
 *
 * 배경: "챗봇 버튼이 눈에 안 띈다" = 디자인 문제.
 *   사이트 배경 #f4f3f0  vs  기존 버튼 white/90 → #fefefe (채널 차이 14)
 *
 * 지켜야 할 계약(기존 UI 테스트가 고정):
 *   · label "질문하기" / hint "도구 추천 · 제작 순서 · Q&A" 가 DOM 에 있어야 함
 *     → 아이콘 전용(2번)도 sr-only 로 남깁니다. 안 그러면 chat.spec.ts:34,404 가 깨집니다.
 *   · 16px 모서리 여백 (chat.spec.ts:430-431)
 *   · data-testid="chat-open", aria-expanded, aria-controls
 *   · 모든 변형이 WCAG AA 대비를 넘겨야 함 (chat.spec.ts:413 axe)
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC = fs.readFileSync(path.join(ROOT, "src/components/ChatBot.tsx"), "utf8");
const VOLT = fs.readFileSync(path.join(ROOT, "src/components/volt.tsx"), "utf8");
const CSS = fs.readFileSync(path.join(ROOT, "src/index.css"), "utf8");
const SPEC = fs.readFileSync(path.join(ROOT, "scripts/ui/chat.spec.ts"), "utf8");
// 런처 컴포넌트 본문만 잘라 씁니다(파일 끝까지 자르면 패널 쪽 코드가 섞입니다).
const LAUNCHER = SRC.slice(SRC.indexOf("function ChatLauncher({"), SRC.indexOf("export default function ChatBot"));

/* ── 1) 변형 정의 ── */
test("변형은 1~6 이고 기본값은 허브 개편 시안의 큰 X(6번)이다", () => {
  assert.match(SRC, /export const LAUNCHER_VARIANTS = \[1, 2, 3, 4, 5, 6\] as const/);
  assert.match(SRC, /const DEFAULT_LAUNCHER: LauncherVariant = 6;/);
});

test("잘못된 저장값은 기본값으로 떨어진다", () => {
  // resolveLauncherVariant 는 순수 함수 — 구현 규칙을 소스로 고정합니다.
  assert.match(SRC, /LAUNCHER_VARIANTS as readonly number\[\]\)\.includes\(n\)/);
  assert.match(SRC, /return \(LAUNCHER_VARIANTS as readonly number\[\]\)\.includes\(n\) \? \(n as LauncherVariant\) : DEFAULT_LAUNCHER;/);
});

test("배포 없이 바꿀 수 있다 — localStorage + ?launcher=", () => {
  assert.match(SRC, /localStorage\.getItem\("xconda-launcher"\)/);
  assert.match(SRC, /URLSearchParams\(window\.location\.search\)\.get\("launcher"\)/);
});

/* ── 2) 다섯 스킨이 모두 정의돼 있다 ── */
test("여섯 변형 모두 스킨과 아바타 색이 정의돼 있다", () => {
  for (const n of [1, 2, 3, 4, 5, 6]) {
    assert.match(SRC, new RegExp(`^\\s{2}${n}: "`, "m"), `${n}번 스킨 없음`);
  }
  // 브랜드 채움·노랑 강조는 로고색(#FDCB1D), 아이콘 전용·외곽선은 황토
  assert.match(SRC, /bg-volt-400/, "브랜드 황토색 토큰이 없음");
  assert.match(SRC, /bg-hub-logo-yellow/, "로고 노랑 토큰이 없음");
  assert.match(SRC, /border-2 border-volt-400/, "외곽선 변형이 없음");
});

/* ── 3) 기존 UI 테스트 계약 ── */
test("2번(아이콘 전용)도 label·hint 를 sr-only 로 남긴다", () => {
  // 화면에는 안 보이지만 DOM 에 남지 않으면 chat.spec.ts:34,404 가 실패합니다.
  assert.match(SRC, /<span className="sr-only">\s*\{label\} · \{hint\}\s*<\/span>/);
});

test("2번에 aria-label 이 있어 스크린리더가 읽는다", () => {
  assert.match(SRC, /aria-label=\{iconOnly \? label : undefined\}/);
});

test("모든 변형이 공통 계약(data-testid·aria)을 유지한다", () => {
  const launcher = SRC.slice(SRC.indexOf("function ChatLauncher({"));
  for (const attr of ['data-testid="chat-open"', "aria-expanded={false}", "aria-controls={panelId}"]) {
    assert.ok(launcher.includes(attr), `ChatLauncher 에 ${attr} 가 없습니다`);
  }
});

test("16px 모서리 여백 규칙은 그대로다 (변형과 무관)", () => {
  assert.match(CSS, /\.chat-launcher \{[^}]*right: calc\(16px \+ env\(safe-area-inset-right, 0px\)\)/s);
  assert.match(CSS, /\.chat-launcher \{[^}]*bottom: calc\(16px \+ env\(safe-area-inset-bottom, 0px\)\)/s);
});

test("2번 원형은 Tailwind 에 없는 size-13 에 의존하지 않는다", () => {
  // size-13 은 기본 스케일(1~12, 14~)에 없어 클래스가 아예 생성되지 않습니다.
  // 크기는 index.css 규칙이 담당합니다.
  // 주석은 무시하고 실제 코드(className 문자열)만 봅니다.
  const code = SRC.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  assert.doesNotMatch(code, /\bsize-13\b/, "size-13 은 무효 클래스입니다 — index.css 규칙을 쓰세요");
});

test("2번 원형은 터치 권장 크기(44px) 이상이고 텍스트 여백을 덮지 않는다", () => {
  const m = CSS.match(/\.chat-launcher\[data-launcher="2"\] \{[^}]*width: ([\d.]+)rem/s);
  assert.ok(m, "2번 크기 규칙이 없습니다");
  assert.ok(Number(m[1]) * 16 >= 44, `2번 지름 ${Number(m[1]) * 16}px 는 44px 미만입니다`);
});

/* ── 4) 대비 (정적 계산) ── */
test("다섯 변형의 글자 대비가 WCAG AA(4.5:1)를 넘는다", () => {
  const lum = (hex) => {
    const h = hex.replace("#", "");
    const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  // 제목 + **부제(11px 작은 글씨)** 둘 다 확인합니다.
  // 2026-12-01: white/75 를 썼다가 3.20:1 로 AA 미달이어서 white 100% 로 고쳤습니다.
  // 2026-12-03: 1번 바탕이 로고 노랑(#FDCB1D)이었습니다. 반투명 부제(text-[#1c1c1a]/70)는
  //             눈대중 색이 아니라 실제 합성색으로 계산합니다.
  // 2026-12-04: 4번(기본값)이 스튜디오 시안 `.chb` 흰 pill(#fff + #111)로 바뀌었습니다.
  const over = (fg, bg, alpha) => {
    const ch = (h, i) => parseInt(h.slice(i, i + 2), 16);
    return "#" + [1, 3, 5].map((i) => Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha)).toString(16).padStart(2, "0")).join("");
  };
  const cases = [
    ["1 제목", "#1c1c1a", "#FDCB1D"],
    ["1 부제", over("#1c1c1a", "#FDCB1D", 0.7), "#FDCB1D"],
    ["3 제목", "#1c1c1a", "#ffffff"],
    ["4 제목", "#111111", "#ffffff"],
    ["4 부제", over("#1c1c1a", "#ffffff", 0.7), "#ffffff"],
    ["5 제목", "#ffffff", "#1c1c1a"],
    ["5 부제", "#ffffff", "#1c1c1a"],
  ];
  for (const [name, fg, bg] of cases) {
    const r = ratio(fg, bg);
    assert.ok(r >= 4.5, `${name}: ${r.toFixed(2)}:1 — AA(4.5) 미만`);
  }
});

test("부제에 반투명 흰색(AA 미달)을 다시 쓰지 않는다", () => {
  // white/75 = 3.20:1 → 11px 글씨는 AA(4.5:1) 미달입니다.
  assert.doesNotMatch(SRC, /text-white\/7[05]/, "text-white/75 는 1·5번 부제에서 대비 미달입니다");
});

/* ── 5) 기존 스펙이 실제로 이 계약을 요구하는지 ── */
test("chat.spec.ts 가 부제·모서리 여백을 실제로 검사한다 (계약 근거)", () => {
  assert.match(SPEC, /toContainText\("도구 추천 · 제작 순서 · Q&A"\)/);
  assert.match(SPEC, /toBeCloseTo\(16, 0\)/);
  assert.match(SPEC, /getByTestId\("chat-open"\)/);
});

/* ── 6) 런처 마크 (2026-12-02) ──
 * 제보: "챗봇 로고 이상하다" — 노란 원 위에 X 의 **노란 획 하나**만 그려서 획이 배경에 묻히고
 * 검은 대각선 하나만 남았습니다. 공식 마크는 어두운 바탕 + 노란 획 + 흰 획이므로,
 * 런처도 상단 검색 카드 배지와 같은 다크 판(.xconda-ai-badge) 위의 brand 마크를 씁니다.
 * 2026-12-03 부터는 정적 마크 대신 같은 판·같은 마크를 쓰는 공식 애니메이션 아바타입니다. */
test("런처 마크는 다크 판 위 흰+노랑 두 획이다", () => {
  const launcher = LAUNCHER;
  assert.ok(launcher.length > 0, "ChatLauncher 를 찾지 못했습니다");
  // 2026-12-24: 기본값 6번은 허브 개편 시안의 큰 X(brand 마크), 1~5번은 공식 아바타를 유지합니다.
  assert.match(launcher, /variant === 6 \? <LogoMark variant="brand" className="chat-launcher-x" \/> : <XcondaAiAvatar size="launcher" \/>/, "런처 마크 구성이 다릅니다");
  // 한 획짜리 인라인 SVG 로 되돌아가지 않게 — 예전 구현은 markFill + 단일 path 였습니다.
  assert.doesNotMatch(launcher, /fill=\{markFill\}/, "한 획짜리 마크가 다시 들어갔습니다");
  assert.match(SRC, /import \{[^}]*\bXcondaAiAvatar\b[^}]*\} from "\.\/volt"/, "XcondaAiAvatar 를 import 하지 않습니다");
  // 아바타 자체가 다크 배지(#0b0b0b) 위의 brand 마크(흰+노랑)입니다.
  assert.match(VOLT, /"xconda-ai-badge relative grid shrink-0 place-items-center overflow-hidden"/, "아바타가 다크 배지가 아닙니다");
  assert.match(VOLT, /<LogoMark variant="brand" className=\{s\.mark\} \/>/, "아바타의 정적 대체 마크가 brand 가 아닙니다");
  assert.match(CSS, /\.xconda-ai-badge \{\s*background: var\(--color-hub-logo-tile\);/, "배지 배경이 로고 타일 토큰이 아닙니다");
  assert.match(CSS, /--color-hub-logo-tile: #0b0b0b;/, "로고 타일 토큰 값이 #0b0b0b 가 아닙니다");
});

/* ── 7) 움직이는 로고 (2026-12-03) ──
 * 제보: "webm 파일 로고 써서 움직이게 해줘. 너무 가만히 있어서 눈에 안 보임".
 * 런처는 공식 애니메이션 로고(xconda-ai-avatar.webm)를 루프로 재생하고,
 * prefers-reduced-motion 이면 정적 마크로 대체됩니다. */
test("1~5번 런처 로고는 공식 webm 애니메이션으로 움직인다", () => {
  const launcher = LAUNCHER;
  assert.doesNotMatch(launcher, /animated=\{false\}/, "런처 로고가 정적으로 고정돼 있습니다");
  assert.match(VOLT, /const AI_LOGO_VIDEO = "assets\/img\/logo\/xconda-ai-avatar\.webm"/, "공식 로고 영상이 아닙니다");
  assert.match(VOLT, /const useVideo = animated && !videoFailed && !reduceMotion/, "움직임 축소 설정에서 정적 마크로 바뀌지 않습니다");
  assert.match(VOLT, /launcher: \{ box: "size-9 rounded-full"/, "런처용 원형 아바타 크기가 없습니다");
  assert.match(VOLT, /autoPlay\s+loop\s+muted\s+playsInline/, "영상이 자동 재생·루프되지 않습니다");
});

/* ── 7) 로고 노랑 (2026-12-03)
 * "챗봇 버튼 색 = 로고 노랑색" 요청. 공식 워드마크(xconda-wordmark-official.png · -ink.png)의
 * 마크 색은 #FDCB1D 이고, 런처·brand 마크가 모두 그 색을 써야 합니다. */
test("런처와 마크의 노랑은 공식 워드마크 색(#FDCB1D)이다", () => {
  assert.match(VOLT, /variant === "brand" \? "var\(--color-hub-logo-yellow\)"/, "brand 마크가 로고 노랑 토큰이 아닙니다");
  const skin = SRC.slice(SRC.indexOf("const LAUNCHER_SKIN"), SRC.indexOf("const LAUNCHER_PLATE"));
  assert.ok(skin.length > 0, "LAUNCHER_SKIN 을 찾지 못했습니다");
  assert.match(skin, /bg-hub-logo-yellow/, "런처가 로고 노랑 토큰을 쓰지 않습니다");
  assert.doesNotMatch(skin, /bg-\[#FFD60A\]/, "런처에 이전 노랑(#FFD60A)이 남아 있습니다");
});

/* ── 8) 패널 안의 노랑 (2026-12-03)
 * 런처만 바꾸면 챗봇을 열었을 때 전송 버튼·진행 점·단계 줄이 예전 노랑(#FFD60A)으로 남아
 * 노랑이 두 가지로 보입니다. 패널의 채움·선도 같은 로고 노랑을 씁니다. */
test("패널 안의 노랑도 로고 노랑(#FDCB1D)이다", () => {
  assert.doesNotMatch(SRC, /#FFD60A/, "챗봇에 이전 노랑(#FFD60A)이 남아 있습니다");
  const send = SRC.slice(SRC.indexOf('data-testid="chat-send"'));
  assert.match(send, /bg-hub-logo-yellow/, "전송 버튼이 로고 노랑 토큰을 쓰지 않습니다");
  assert.match(send, /hover:bg-chat-accent-hover/, "전송 버튼 hover 토큰이 런처와 다릅니다");
});

/* -- 9) studio prototype dark theme (2026-12-04)
 * `XCONDA_AI_..._1204_1.html` chatbot (`.chb` / `.chp` / `.cmsg` / `.cqs` / `.chi`) same design.
 *   launcher .chb  #fff + #111 + radius 999 + padding 11px 18px + 800 + shadow 0 10px 30px #000a
 *   panel .chp     #17171b + border #3a3a42 + radius 8 + shadow 0 20px 60px #000c
 *   bubbles .cmsg  #222228 / user .cmsg.u #FDCB1D + #0C0C0C
 *   chips .cqs     border #3a3a42 + radius 999 + padding 3px 10px + 12px
 *   input .chi     border-top #2E2E2E + yellow send (.btn.y)
 * Hub keeps copy (chat.sub); colors, corners and bubbles follow the prototype.
 * 2026-12-04: 데스크톱 패널은 플로팅 카드(400x620)에서 오른쪽 도킹 사이드패널(너비 360/380/420)로 바뀌었습니다. */
test("launcher 4 is the prototype white pill (.chb)", () => {
  const skin4 = SRC.slice(SRC.indexOf("  // 4 "), SRC.indexOf("  // 5 "));
  assert.ok(skin4.length > 0, "skin 4 not found");
  assert.match(skin4, /bg-white/, "skin 4 is not white");
  assert.match(skin4, /text-\[#111111\]/, "skin 4 text is not #111");
  assert.match(skin4, /px-\[18px\] py-\[11px\]/, "skin 4 padding is not prototype 11px 18px");
  assert.match(skin4, /shadow-\[0_10px_30px_rgba\(0,0,0,0\.4\)\]/, "skin 4 shadow is not prototype 0 10px 30px");
  assert.match(SRC, /variant === 4 \? "font-extrabold" : "font-semibold"/, "skin 4 label is not 800");
});

test("panel is the prototype dark (.chp) - #17171b + #3a3a42 left edge", () => {
  const panel = SRC.slice(SRC.indexOf('data-testid="chat-panel"'));
  assert.match(panel, /bg-chat-panel/, "panel bg is not chat-panel token");
  assert.match(panel, /sm:border-l sm:border-chat-line/, "panel border is not the chat-line left edge");
  assert.doesNotMatch(panel, /sm:shadow-/, "docked panel must not cast an overlay shadow onto the page");
  assert.doesNotMatch(panel, /sm:rounded-\[8px\]/, "docked sidebar must not keep the floating card radius");
  assert.doesNotMatch(panel, /sm:border sm:border-/, "docked sidebar must not draw a border on all four sides");
  assert.match(panel, /border-chat-raised/, "header/composer border is not chat-raised token");
  assert.match(panel, /\{t\("chat\.sub"\)\}/, "header subtitle is not chat.sub");
});

test("UI 토큰 값은 기존 하드코딩과 동일하다 (2027-01-01 토큰화)", () => {
  // 토큰 이름만 바꾸고 값이 달라지면 시각이 바뀝니다 — 값을 여기서 고정합니다.
  for (const [name, value] of [
    ["--color-chat-panel", "#17171b"],
    ["--color-chat-surface", "#222228"],
    ["--color-chat-raised", "#2e2e2e"],
    ["--color-chat-line", "#3a3a42"],
    ["--color-chat-text", "#ededef"],
    ["--color-chat-muted", "#b8b8bc"],
    ["--color-chat-faint", "#8e8e93"],
    ["--color-chat-accent-hover", "#ffd546"],
    ["--color-hub-logo-yellow", "#fdcb1d"],
    ["--color-hub-logo-ink", "#0c0c0c"],
    ["--radius-chip", "8px"],
    ["--text-caption", "11px"],
    ["--text-ui", "13px"],
    ["--spacing-chip-x", "11px"],
  ]) {
    assert.match(CSS, new RegExp(`${name}: ${value};`), `${name} 값이 ${value} 가 아닙니다`);
  }
});

/* -- 10) 오른쪽 도킹 사이드패널 (2026-12-04)
 * 패널은 더 이상 플로팅 카드가 아니라 오른쪽 가장자리에 도킹되어 본문을 밀어냅니다(허브 글 옆).
 *   · 위치·높이: .chat-panel (index.css) — 보이는 뷰포트 상단부터 하단까지
 *   · 너비: --chat-dock (360 / 380 / 420, 기본 380) — 본문은 body padding-right 로 그만큼 줄어듭니다
 *   · 고정 요소(상단 네비·글 상세 모달)는 .chat-dock-offset 로 같은 선에서 끝납니다
 *   · 여는 방법: 우측 하단 '질문하기' 버튼(chat-open), 닫는 방법: 헤더 ✕(chat-close) / Esc
 *   · 모바일(< 640px): 전체 화면, 도킹 없음 */
test("desktop panel docks to the right edge at full viewport height", () => {
  const panel = SRC.slice(SRC.indexOf('data-testid="chat-panel"'));
  assert.doesNotMatch(panel, /sm:w-\[400px\]/, "panel width must follow --chat-dock, not a fixed 400px");

  const base = CSS.slice(CSS.indexOf(".chat-panel {"), CSS.indexOf("@media (min-width: 40rem) {\n  .chat-panel {"));
  assert.ok(base.length > 0, ".chat-panel base rule not found");
  assert.match(base, /inset: var\(--chat-view-top\) 0 auto;/, "base panel is not full-width from the visible top");
  assert.match(base, /height: var\(--chat-view-height\);/, "base panel height is not the visible viewport height");

  const desktop = CSS.slice(CSS.indexOf("@media (min-width: 40rem) {\n  .chat-panel {"));
  const desktopRule = desktop.slice(0, desktop.indexOf("}\n}") + 3);
  assert.ok(desktopRule.length > 0, ".chat-panel desktop rule not found");
  assert.match(desktopRule, /inset: var\(--chat-view-top\) 0 auto auto;/, "desktop panel is not docked top/right");
  assert.match(desktopRule, /width: var\(--chat-dock, 380px\);/, "desktop panel width does not follow --chat-dock");
  assert.doesNotMatch(desktopRule, /min\(620px/, "floating card height cap is still applied on desktop");
  assert.doesNotMatch(desktopRule, /80rem/, "sidebar must not be aligned to the content grid margin");

  // 런처는 열려 있는 동안 숨겨지고, 헤더 ✕ 로 닫습니다. (닫혀 있을 때는 우측 하단에 놓입니다)
  assert.match(SRC, /\{!open && launcher\}/, "launcher must render only while the panel is closed");
  assert.match(SRC, /data-testid="chat-close"/, "close button is missing");
});

test("open panel pushes the page: body padding and fixed elements follow --chat-dock", () => {
  assert.match(
    CSS,
    /@media \(min-width: 40rem\) \{\s*body \{ padding-right: var\(--chat-dock, 0px\); \}\s*\}/,
    "body does not reserve the dock width on desktop",
  );
  assert.match(CSS, /\.chat-dock-offset \{ right: var\(--chat-dock, 0px\); \}/, "fixed elements do not follow the dock line");
  // 도킹 값: 데스크톱에서 열렸을 때만 너비, 닫힘·모바일은 0
  assert.match(SRC, /const dock = open && !mobileSheet \? panelWidth : 0;/, "dock width must be 0 when closed or on mobile");
  assert.match(SRC, /root\.style\.setProperty\("--chat-dock", `\$\{dock\}px`\);/, "--chat-dock is not written to the document root");
  assert.match(SRC, /chatDock\.set\(dock\);/, "dock store is not updated for the article modal");
  // 상단바는 고정이 아니라 본문 흐름에 있어 body 여백을 그대로 따릅니다(허브 개편 시안). 다시 고정하면 도킹 선을 벗어납니다.
  const nav = fs.readFileSync(path.join(ROOT, "src/components/Nav.tsx"), "utf8");
  assert.match(nav, /<header data-hub-header className="hub-topbar">/, "top bar must stay in the page flow");
  const modal = fs.readFileSync(path.join(ROOT, "src/components/ArticleModal.tsx"), "utf8");
  assert.match(modal, /"chat-dock-offset fixed inset-0 z-\[80\]/, "article modal does not sit beside the docked panel");
  assert.match(modal, /aria-modal=\{chatDocked \? undefined : "true"\}/, "article modal stays aria-modal while it covers the panel");
});

test("panel width is 360 / 380 / 420 (default 380) and the pill launcher copy is kept", () => {
  assert.match(SRC, /const PANEL_WIDTHS = \[360, 380, 420\] as const;/, "panel widths are not 360/380/420");
  assert.match(SRC, /const DEFAULT_PANEL_WIDTH: PanelWidth = 380;/, "default panel width is not 380");
  const dict = fs.readFileSync(path.join(ROOT, "src/i18n/dict.ts"), "utf8");
  assert.match(dict, /"chat\.open": \{ ko: "질문하기", en: "Ask a question" \}/, "closed launcher copy is not 질문하기");
  // 4번은 한 줄 버튼 — 설명 줄은 스크린리더에만 남깁니다.
  assert.match(SRC, /variant === 4 \? "sr-only" : variant === 5/, "launcher 4 hint is not hidden from sight");
});

test("preview mode (?chat=preview) exposes width and state switches at the top", () => {
  assert.match(SRC, /get\("chat"\) === "preview"/, "preview mode is not enabled by ?chat=preview");
  assert.match(SRC, /\{ id: "chat", label: "대화 중" \}/, "in-conversation preview state is missing");
  assert.match(SRC, /\{ id: "empty", label: "빈 상태" \}/, "empty preview state is missing");
  assert.match(SRC, /\{ id: "error", label: "오류 상태" \}/, "error preview state is missing");
  const toolbar = SRC.slice(SRC.indexOf("{preview && ("), SRC.indexOf("{/* 스크린 리더 상태 안내"));
  assert.ok(toolbar.length > 0, "preview toolbar not found");
  assert.match(toolbar, /PANEL_WIDTHS\.map/, "preview toolbar has no width switch");
  assert.match(toolbar, /PREVIEW_STATES\.map/, "preview toolbar has no state switch");
});

test("question chips send immediately so the answer arrives with sources", () => {
  assert.doesNotMatch(SRC, /fillInputOnly/, "chips still only fill the input");
  assert.match(SRC, /const sendFromChip = useCallback/, "sendFromChip is missing");
  const chips = SRC.slice(SRC.indexOf("const FillChips"), SRC.indexOf("const SourcesList"));
  assert.match(chips, /onClick=\{\(\) => sendFromChip\(s, source\)\}/, "follow-up chips do not send");
  const examples = SRC.slice(SRC.indexOf('data-testid="chat-examples"'));
  assert.match(examples, /onClick=\{\(\) => sendFromChip\(text, "example_chip"\)\}/, "starter chips do not send");
});

test("bubbles are the prototype (.cmsg) - bot #222228, user yellow #FDCB1D", () => {
  assert.match(SRC, /bg-chat-surface/, "bot bubble is not chat-surface token");
  const user = SRC.slice(SRC.indexOf('data-testid="chat-user-msg"'));
  assert.match(user, /bg-hub-logo-yellow/, "user bubble is not logo yellow token");
  assert.match(user, /text-hub-logo-ink/, "user bubble text is not hub-logo-ink token");
  assert.match(user, /rounded-chip/, "user bubble radius is not chip token");
});

test("follow-up chips are the prototype (.cqs) - pill + #3a3a42 border", () => {
  const chips = SRC.slice(SRC.indexOf("const FillChips"), SRC.indexOf("const SourcesList"));
  assert.ok(chips.length > 0, "FillChips not found");
  assert.match(chips, /rounded-full border border-chat-line/, "chips are not prototype pills");
  assert.match(chips, /px-2\.5 py-\[3px\] text-xs/, "chip padding/font is not prototype 3px 10px / 12px");
  assert.doesNotMatch(chips, /divide-y/, "chips reverted to hairline list");
});

/* -- 11) 플로팅 'AI 질문' (2026-12-24)
 * 2026-12-04 에 데스크톱 버튼을 헤더로 옮겼지만, 허브 개편 시안(2026-12-23)은 모든 너비에서
 * 우측 하단의 큰 X + 'AI 질문' 라벨입니다. 헤더에는 검색과 언어 전환만 둡니다. */
test("기본 런처는 모든 너비에서 우측 하단에 떠 있는 큰 X 다", () => {
  const nav = fs.readFileSync(path.join(ROOT, "src/components/Nav.tsx"), "utf8");
  assert.doesNotMatch(nav, /data-chat-launcher-slot/, "헤더에 챗봇 버튼 자리가 남아 있습니다");
  assert.match(SRC, /data-launcher-place="floating"/);
  assert.match(CSS, /\.chat-launcher-x \{\s*width: 87px;\s*height: 105px;/, "X 크기가 시안(87×105)과 다릅니다");
  const dict = fs.readFileSync(path.join(ROOT, "src/i18n/dict.ts"), "utf8");
  assert.match(dict, /"hub\.floatingAsk": \{ ko: "AI 질문", en: "Ask AI" \}/);
});

test("큰 X 라벨은 밝은 본문 위에서도 읽히도록 잉크색 칩 위 흰 글자다", () => {
  const rule = CSS.match(/\.chat-launcher-label \{[^}]*\}/s)?.[0] ?? "";
  assert.match(rule, /background: var\(--color-hub-text\);/);
  assert.match(rule, /color: #ffffff;/);
});
