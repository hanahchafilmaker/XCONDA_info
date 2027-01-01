import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SVGProps,
} from "react";
import { cn } from "../utils/cn";
import { siteAssetUrl } from "../content/siteAssets";

/* ───────────────────────── icons ───────────────────────── */

type IconProps = SVGProps<SVGSVGElement>;

const base = (p: IconProps) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...p,
});

export const IconArrow = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const IconSearch = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
export const IconBullhorn = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1Z" />
    <path d="M14 8.5a5 5 0 0 1 0 7M17.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);
export const IconBook = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5Z" />
    <path d="M19 18v3H6.5A2.5 2.5 0 0 1 4 18.5" />
  </svg>
);
export const IconSpark = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" />
    <path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" />
  </svg>
);
export const IconClock = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </svg>
);
export const IconEye = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const IconClose = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const IconPin = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 21v-6" />
    <path d="M8 3h8l-1 6 3 3H6l3-3-1-6Z" />
  </svg>
);
export const IconChevron = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
export const IconPlus = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconCheck = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="m4.5 12.5 5 5 10-11" />
  </svg>
);
export const IconExternal = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M14 4h6v6" />
    <path d="M20 4 11 13" />
    <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
);
export const IconMenu = (p: IconProps) => (
  <svg {...base(p)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);
export const IconCoins = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="9" cy="9" r="6" />
    <path d="M15.5 6.5A6 6 0 1 1 12 18a6 6 0 0 0 3.5-11.5Z" />
  </svg>
);
export const IconGrid = (p: IconProps) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </svg>
);
export const IconGit = (p: IconProps) => (
  <svg {...base(p)}>
    <circle cx="7" cy="6" r="2.2" />
    <circle cx="7" cy="18" r="2.2" />
    <circle cx="17" cy="12" r="2.2" />
    <path d="M7 8.2v7.6M9.2 6h3.3a2.5 2.5 0 0 1 2.5 2.5v1.3" />
  </svg>
);

/* ───────────────────────── logo ───────────────────────── */

/**
 * 옐로 획(＼)의 아래·오른쪽 끝을 잇는 도안 좌표(27×32 박스).
 * 2026-11-24 대표 제공 워드마크(assets/img/logo/xconda-wordmark-official.png)의
 * X 마크를 그대로 옮겨 온 값입니다 — 각도 55.6°, 획 폭 8.5.
 */
const LOGO_YELLOW = "M0.25 0H8.75L26.75 32H18.25Z";
/** 화이트 획(／) — 옐로 획을 180° 돌린 같은 도형 */
const LOGO_WHITE = "M18.75 0H26.25L7.75 32H0.25Z";
/** 옐로 획 둘레의 틈(클리어 스페이스). stroke 로 그리므로 실제 틈은 절반입니다. */
const LOGO_GAP = 4.8;

/**
 * Xconda 공식 마크 — 옐로(＼) 획과 화이트(／) 획이 교차하며 X 를 만듭니다.
 * 화이트 획은 마스크로 잘라내 배경색과 무관하게 틈이 보입니다.
 * 에셋 원본: assets/img/logo/xconda-mark.svg (단일 파일 빌드를 위해 인라인으로도 유지)
 *
 * 2026-12-03 — brand 옐로를 공식 워드마크 색(#FDCB1D)으로 맞췄습니다.
 *   `xconda-wordmark-official.png` · `xconda-wordmark-ink.png` 의 마크 색을 그대로 뽑은 값이고
 *   아바타 영상(`xconda-ai-avatar.webm`)도 같은 색입니다. `xconda-mark.svg` · 파비콘 ·
 *   `xconda-logo-512.png` 는 아직 #FFD60A 입니다.
 */
export function LogoMark({
  className,
  title,
  variant = "mono",
}: {
  className?: string;
  title?: string;
  variant?: "mono" | "brand" | "brand-ink";
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const primaryFill = variant === "brand" ? "var(--color-hub-logo-yellow)" : variant === "brand-ink" ? "var(--color-volt-500)" : "currentColor";
  const secondaryFill = variant === "brand" ? "var(--color-hub-card)" : variant === "brand-ink" ? "var(--color-hub-logo-tile)" : "currentColor";
  return (
    <svg
      viewBox="0 0 27 32"
      className={className}
      fill="none"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <mask id={`${uid}-cut`} maskUnits="userSpaceOnUse" x="0" y="0" width="27" height="32">
          <rect width="27" height="32" fill="#fff" />
          <path d={LOGO_YELLOW} fill="#000" stroke="#000" strokeWidth={LOGO_GAP} strokeLinejoin="round" />
        </mask>
      </defs>
      {/* 화이트/잉크 획 (／) — 옐로 획 주변을 잘라냄 */}
      <path d={LOGO_WHITE} style={{ fill: secondaryFill }} mask={`url(#${uid}-cut)`} />
      {/* 옐로 획 (＼) */}
      <path d={LOGO_YELLOW} style={{ fill: primaryFill }} />
    </svg>
  );
}

const AI_AVATAR_SIZES = {
  xs: { box: "size-6 rounded-[7px]", mark: "h-3.5 w-auto" },
  sm: { box: "size-7 rounded-chip", mark: "h-4 w-auto" },
  md: { box: "size-8 rounded-[10px]", mark: "h-[18px] w-auto" },
  lg: { box: "size-9 rounded-[11px]", mark: "h-5 w-auto" },
  // 플로팅 런처(2026-12-03) — 원형 다크 판. 영상 속 X 는 판을 거의 꽉 채우므로(160px 중 123px)
  // 정적 대체 마크도 같은 비례로 키웁니다. 영상은 판에 정확히 맞춰지므로(scale 없음) 판과 검은 배경이 어긋나 보이지 않습니다.
  launcher: { box: "size-9 rounded-full", mark: "h-6 w-auto" },
} as const;

/**
 * 공식 Xconda X 로고 애니메이션 — 챗봇 시안("Xconda AI 가이드 챗봇 시안 (2).html")에
 * 쓰인 것과 동일한 파일입니다 (3초 · 160×160 · 블랙 배경 · 페이드 인/아웃, 18KB).
 * 아바타 타일(`.xconda-ai-badge`, #0b0b0b)에 object-fit: cover 로 꽉 채워 씁니다.
 */
const AI_LOGO_VIDEO = "assets/img/logo/xconda-ai-avatar.webm";

/** `prefers-reduced-motion: reduce` 이면 true — 그때는 정적 SVG 마크를 씁니다. */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return reduced;
}

/**
 * Xconda AI 화자 마크 — 공식 Xconda X 로고(애니메이션 WebM)가 직접 대화하는 아바타 배지.
 * (헤더·푸터 워드마크 검증 `[data-brand-logo]` 와 분리되어 장식용 화자 아이콘으로만 쓰입니다)
 *
 * 영상은 장식용이라 `aria-hidden` 이고, `prefers-reduced-motion: reduce` 이거나
 * 영상을 못 불러오면 정적 SVG 마크로 대체됩니다.
 */
export function XcondaAiAvatar({
  size = "xs",
  speaking = false,
  animated = true,
  className,
}: {
  size?: keyof typeof AI_AVATAR_SIZES;
  speaking?: boolean;
  /** false 이면 루프 영상 대신 정적 SVG 마크만 표시합니다 (같은 화면에 아바타가 2개 이상일 때 하나만 움직이게 하는 용도). */
  animated?: boolean;
  className?: string;
}) {
  const s = AI_AVATAR_SIZES[size];
  const [videoFailed, setVideoFailed] = useState(false);
  const reduceMotion = usePrefersReducedMotion();
  const useVideo = animated && !videoFailed && !reduceMotion;
  const videoRef = useRef<HTMLVideoElement>(null);
  // React 는 muted 를 프로퍼티로 확실히 설정하지 않아 Chrome 자동재생이 막힐 수 있어 ref 로 직접 맞춥니다.
  // ⚠️ `play()` 는 브라우저·환경에 따라 **Promise 를 돌려주지 않을 수 있습니다** — jsdom(스모크 테스트)처럼
  //    미디어를 구현하지 않은 환경에서는 `undefined` 가 되어 `undefined.catch` 로 터지고, 그 예외가
  //    React 렌더 루트까지 올라가 **앱 전체가 마운트되지 않습니다**(2026-11-30 main 빌드 실패).
  //    그래서 반환값을 확인한 뒤에만 `.catch` 를 붙입니다.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    const started = v.play();
    if (typeof started?.catch === "function") started.catch(() => setVideoFailed(true));
  }, [useVideo]);
  return (
    <span
      aria-hidden
      className={cn(
        "xconda-ai-badge relative grid shrink-0 place-items-center overflow-hidden",
        s.box,
        speaking && "xconda-ai-speaking",
        className,
      )}
    >
      {useVideo ? (
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          src={siteAssetUrl(AI_LOGO_VIDEO)}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          tabIndex={-1}
          aria-hidden="true"
          onError={() => setVideoFailed(true)}
        />
      ) : (
        <LogoMark variant="brand" className={s.mark} />
      )}
    </span>
  );
}

/** 홈 히어로의 움직이는 로고 — 시안(xconda-hub-final-20261223) 원본 GIF, 160×160 · 6.1초 루프. */
const HERO_LOGO = "assets/img/logo/xconda-hero-logo.gif";

/** 움직임 줄이기 설정이거나 GIF 를 못 불러오면 정적 마크를 씁니다. 테두리·그림자는 바깥 타일이 그립니다. */
export function HeroLogo() {
  const reduceMotion = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  if (reduceMotion || failed) return <LogoMark variant="brand" className="h-12 w-auto" />;
  return (
    <img
      src={siteAssetUrl(HERO_LOGO)}
      alt=""
      width={68}
      height={68}
      data-hero-logo
      onError={() => setFailed(true)}
      className="block h-full w-full object-cover"
    />
  );
}

/**
 * 헤더·푸터 로고 — **대표가 준 워드마크 이미지를 그대로** 씁니다(글자 모양·자간·비율 유지).
 *
 * 2026-12-01 대표님 로고 교체본으로 파일을 바꿨습니다(원본 도안 크게 수정: `xconda-wordmark-official.png`
 * 1486×314, 2026-11-30 이전 268×64 판과 도안이 다름 — 마크·글자 비율 변경).
 *
 * `xconda-wordmark-official.png` 은 투명 배경의 **흰색** 워드마크라 흰 헤더에서
 * "conda" 가 사라집니다. 그래서 같은 원본에서 글자 획만 잉크색(#0B0B0B)으로 바꾼
 * `xconda-wordmark-ink.png` 를 화면용으로 함께 두었습니다 — 옐로 마크·글자 모양·비율은
 * 원본과 1:1 로 같고, 밝은 배경에서 읽히도록 색만 바꾼 것입니다.
 *
 * 원본 그대로(흰색)를 쓰는 곳: 어두운 배경용으로 `xconda-wordmark-official.png` 를 그대로
 * 참조하면 됩니다. 파비콘·OG·구조화 데이터는 SVG 마크(xconda-mark.svg)를 씁니다.
 */
export function Logo({ className, href = "#top", tone = "ink" }: { className?: string; href?: string; tone?: "ink" | "light" }) {
  const src = siteAssetUrl("assets/img/logo/xconda-wordmark-ink.png");
  const srcLight = siteAssetUrl("assets/img/logo/xconda-wordmark-official.png");
  // width/height 는 **실제 파일 비율**(1486×314)과 맞춰야 합니다. 화면 크기는 CSS(h-6 sm:h-7)가
  // 정하고, 이 값은 브라우저가 잡는 가로세로 비율표(로딩 전 자리표시)에 쓰입니다 —
  // 예전 268×64 를 그대로 두면 비율이 어긋나 글자가 세로로 늘어납니다.
  return (
    <a
      href={href}
      aria-label={href === "#top" ? "Xconda Hub home" : "Xconda website"}
      data-brand-logo
      className={cn("flex shrink-0 items-center whitespace-nowrap", className)}
    >
      <img
        src={tone === "light" ? srcLight : src}
        alt="Xconda"
        width={1486}
        height={314}
        data-brand-wordmark
        className="h-6 w-auto select-none sm:h-7"
        draggable={false}
      />
    </a>
  );
}

/* ───────────────────────── reveal on scroll ───────────────────────── */

export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "section" | "article" | "span";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setSeen(true);
            io.disconnect();
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const Comp = Tag as "div";
  return (
    <Comp
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn("reveal", seen && "is-in", className)}
      style={{ ["--reveal-delay" as string]: `${delay}ms` }}
    >
      {children}
    </Comp>
  );
}

/* ───────────────────────── section chrome ───────────────────────── */

/** 섹션 머리: 작은 라벨 + 제목 + 한 줄 설명 (+ 우측 액션) */
export function SectionHeader({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-3 text-badge font-medium uppercase tracking-[0.14em] text-neutral-500">{eyebrow}</p>}
        <h2 className="text-[26px] font-bold leading-tight tracking-[-0.04em] text-neutral-950 sm:text-[32px]">
          {title}
        </h2>
        {sub && <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-600">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** 강조 텍스트 — 색상만 사용 (장식 바 없음) */
export function Highlight({ children }: { children: ReactNode }) {
  return <span className="text-volt-400">{children}</span>;
}

/** 필터 탭 (세그먼트) */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto pb-1">
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={cn(
            "shrink-0 rounded-lg px-3.5 py-2 text-meta font-medium transition-colors",
            value === it.id ? "bg-neutral-950 text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-black",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/* ───────────────────────── badges / chips ───────────────────────── */

const toneMap: Record<string, string> = {
  volt: "bg-volt-400/12 text-volt-600",
  zinc: "bg-black/[0.06] text-neutral-500",
  red: "bg-rose-400/10 text-rose-700",
  green: "bg-emerald-50 text-emerald-800",
  blue: "bg-blue-50 text-blue-800",
  amber: "bg-amber-50 text-amber-800",
  violet: "bg-violet-50 text-violet-800",
};

export function Pill({
  children,
  tone = "zinc",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof toneMap | string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium",
        toneMap[tone] ?? toneMap.zinc,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function FilterChip({
  active,
  children,
  count,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-label font-medium transition-all duration-300",
        active
          ? "border-volt-400 bg-black text-white"
          : "border-black/10 bg-black/[0.02] text-neutral-500 hover:border-black/25 hover:text-black",
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cn("font-mono text-badge", active ? "text-white/60" : "text-neutral-500")}>
          {String(count).padStart(2, "0")}
        </span>
      )}
    </button>
  );
}

/* ───────────────────────── buttons ───────────────────────── */

export function VoltButton({
  children,
  href,
  onClick,
  className,
  icon,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
  icon?: boolean;
}) {
  const cls = cn(
    "group inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-950 px-5 py-3 text-ui font-medium text-white transition-colors hover:bg-neutral-800 active:scale-[0.98]",
    className,
  );
  const inner = (
    <>
      <span>{children}</span>
      {icon && <IconArrow className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
    </>
  );
  return href ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function GhostButton({
  children,
  href,
  onClick,
  className,
  "aria-haspopup": ariaHasPopup,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
  "aria-haspopup"?: "dialog";
}) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-300 px-5 py-3 text-ui font-medium text-neutral-800 transition-colors hover:border-black/25 hover:bg-black/[0.04] hover:text-black active:scale-[0.98]",
    className,
  );
  return href ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={cls}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} aria-haspopup={ariaHasPopup} className={cls}>
      {children}
    </button>
  );
}

/* ───────────────────────── modal shell ───────────────────────── */

export function Modal({
  open,
  onClose,
  children,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <button aria-label="닫기" onClick={onClose} className="anim-fade absolute inset-0 bg-ink-950/85 backdrop-blur-md" />
      <div className="anim-modal relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-[26px] border border-black/10 bg-ink-900 shadow-[0_-20px_80px_-20px_rgba(0,0,0,0.9)] sm:max-h-[86vh] sm:max-w-3xl sm:rounded-[26px]">
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────── misc ───────────────────────── */

export function useCountUp(target: number, run: boolean, duration = 1200) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, duration]);
  return n;
}

/** 4자리 mono 숫자 카운터 (조회수 등) */
export function useCountUpPad(target: number, run: boolean, pad = 4, duration = 1200) {
  const n = useCountUp(target, run, duration);
  return String(n).padStart(pad, "0");
}
