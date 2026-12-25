import { useCallback, useEffect, useState } from "react";
import Nav from "./components/Nav";
import Hero from "./components/Hero";
import PillNav from "./components/PillNav";
import StartHere from "./components/StartHere";
import Notices from "./components/Notices";
import News from "./components/News";
import Guides from "./components/Guides";
import Blog from "./components/Blog";
import Qna from "./components/Qna";
import BottomNoticeBar from "./components/BottomNoticeBar";
import Closing from "./components/Closing";
import SearchOverlay from "./components/SearchOverlay";
import ArticleModal from "./components/ArticleModal";
import ChatBot, { type ChatOpenRequest } from "./components/ChatBot";
import { Toaster } from "./components/ui/sonner";
import { ContentProvider } from "./content/ContentContext";
import { useLang } from "./i18n";
import { sectionPageFromPathname } from "./content/seo";

export default function App() {
  const { t } = useLang();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatRequest, setChatRequest] = useState<ChatOpenRequest | null>(null);

  const openSearch = useCallback((query = "") => {
    setSearchQuery(query);
    setSearchOpen(true);
  }, []);

  const openAi = useCallback((opts: Omit<ChatOpenRequest, "seq">) => {
    setChatRequest((prev) => ({ ...opts, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  /**
   * 섹션 목록 주소(`/post/` · `/notice/` · `/qna/` · `/guide/`)로 들어온 경우.
   * 이 주소는 크롤러용 정적 목록이므로, 앱이 뜨면 해당 섹션으로 이동해 화면과 주소를 맞춥니다.
   */
  useEffect(() => {
    const section = sectionPageFromPathname(window.location.pathname);
    const hash = window.location.hash.slice(1);
    const anchor = section?.anchor ?? (["notices", "news", "guides", "blog", "faq"].includes(hash) ? hash : null);
    if (!anchor) return;
    const id = window.setTimeout(() => {
      document.getElementById(anchor)?.scrollIntoView?.({ block: "start" });
    }, 250);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const focused = document.activeElement;
      if (e.defaultPrevented || e.isComposing || e.repeat || e.altKey) return;
      if (focused?.closest("input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=dialog]")) return;
      if (document.querySelector("[role=dialog]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  return (
    <ContentProvider>
      <div inert={searchOpen} className="relative min-h-screen overflow-x-clip bg-ink-950">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-volt-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink-950"
        >
          {t("a11y.skip")}
        </a>

        <Nav onSearch={() => openSearch()} />

        <Hero onOpenAi={openAi} />
        <PillNav />

        <main id="main" className="pt-[26px]">
          {/* 섹션 순서 (허브 개편 시안 2026-12-23): 공지 → 뉴스 → 블로그 → 툴사용법 → Q&A */}
          <StartHere />
          <Notices />
          <News />
          <Blog />
          <Guides />
          <Qna />
          <BottomNoticeBar />
        </main>

        <Closing />

        <SearchOverlay initialQuery={searchQuery} open={searchOpen} onClose={() => setSearchOpen(false)} />
        <ChatBot openRequest={chatRequest} />
        <ArticleModal />
        <Toaster />
      </div>
    </ContentProvider>
  );
}
