import { useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";
import { UiLabel, useLang } from "../i18n";

/**
 * 허브 개편 시안 (2026-12-23) 스티키 5탭 — 히어로 아래에 붙어 스크롤하면
 * 상단에 고정되고, 보고 있는 섹션을 자동으로 활성화합니다.
 */
const TABS = [
  { id: "notices", key: "hub.tabNotices" },
  { id: "news", key: "hub.tabNews" },
  { id: "blog", key: "hub.tabBlog" },
  { id: "guides", key: "hub.tabGuides" },
  { id: "faq", key: "hub.tabQna" },
] as const;

export default function PillNav() {
  const { t } = useLang();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>(TABS[0].id);
  const manualUntilRef = useRef(0);

  useEffect(() => {
    const update = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      wrap.classList.toggle("is-stuck", wrap.getBoundingClientRect().top <= 2);
      if (Date.now() < manualUntilRef.current) return;
      const sections = TABS.map((tab) => document.getElementById(tab.id)).filter(
        (el): el is HTMLElement => Boolean(el),
      );
      if (!sections.length) return;
      if (window.scrollY < 40) {
        setActive(sections[0].id);
        return;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 100) {
        setActive(sections[sections.length - 1].id);
        return;
      }
      const readLine = Math.max(wrap.offsetHeight + 80, window.innerHeight * 0.42);
      let currentId = sections[0].id;
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= readLine) currentId = sec.id;
      }
      setActive(currentId);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const go = (id: string) => {
    setActive(id);
    manualUntilRef.current = Date.now() + 650;
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={wrapRef} className="hub-pill-nav-wrap" data-pill-nav>
      <div className="mx-auto w-full max-w-[980px]">
        <nav className="hub-pill-nav" aria-label={t("hub.navAria")}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-pill-tab={tab.id}
              aria-current={active === tab.id ? "true" : undefined}
              onClick={() => go(tab.id)}
              className={cn("hub-pill-tab", active === tab.id && "is-active")}
            >
              <UiLabel k={tab.key} />
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
