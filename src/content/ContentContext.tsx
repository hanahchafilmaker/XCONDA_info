import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Entry } from "./types";
import { SAMPLE_ENTRIES } from "./sample";
import { readCache, resolveEndpoint, syncFromNotion } from "../notion";
import { addressTarget, localizeEntry, useLang } from "../i18n";
import { loadApprovedCards, withApprovedCard } from "./approvedCards";
import type { ChatTranslations } from "./chatI18n";
import { findStepGuide, isStepEntry, stepGuideEntry, stepGuidePath, withNoticeGuides, withStepGuides, type StepGuide } from "./stepGuides";
import { parseRoute, routePathFor, routePrefixFor } from "./seo";
import { applyArticleMeta, applySiteMeta, hubBase } from "../seo";

/**
 * 자동 폴링 주기.
 * 스냅샷은 Actions 가 **콘텐츠가 바뀔 때만** 커밋하고(1시간 하트비트 제거, 2026-11-10),
 * GitHub schedule 자체가 2~8시간 간격으로 돕니다. 즉 3분마다 다시 읽어도 새로 받을 내용이
 * 거의 없고, 그때마다 스냅샷(1.9MB)을 다시 확인하는 비용만 늘어납니다.
 * 탭이 다시 보일 때의 재확인(30초 임계)은 그대로 두어, 오래 열어 둔 화면도 새 소식을 받습니다.
 */
const POLL_MS = 10 * 60 * 1000;

type Status = "loading" | "ready" | "syncing" | "error";

type Lists = Record<"notices" | "news" | "guides" | "blogs" | "faqs", Entry[]>;

type Ctx = {
  entries: Entry[];
  notices: Entry[];
  news: Entry[];
  guides: Entry[];
  blogs: Entry[];
  faqs: Entry[];
  /** 노션 원문 그대로의 목록 — 챗봇은 원문 낱말로 찾고 번역은 따로 붙입니다. */
  original: Lists;
  source: "notion" | "sample";
  status: Status;
  syncedAt: number | null;
  endpoint?: string;
  refresh: (force?: boolean, manual?: boolean) => void;
  openEntry: (e: Entry) => void;
  openTool: (slug: string) => void;
  closeEntry: () => void;
  active: Entry | null;
  /** The tool card's full-guide dialog, distinct from an ordinary article. */
  activeToolSlug: string | null;
};

const ContentCtx = createContext<Ctx | null>(null);

const byDateDesc = (a: Entry, b: Entry) => +new Date(b.date) - +new Date(a.date);
const byOrder = (a: Entry, b: Entry) => (a.order ?? 999) - (b.order ?? 999) || byDateDesc(a, b);

/** 섹션별 목록 */
const listsOf = (entries: Entry[]): Lists => ({
  notices: entries
    .filter((entry) => entry.type === "notice")
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || byDateDesc(a, b)),
  news: entries.filter((entry) => entry.type === "news").sort(byDateDesc),
  guides: entries.filter((entry) => entry.type === "guide").sort(byOrder),
  blogs: entries.filter((entry) => entry.type === "blog").sort(byDateDesc),
  faqs: entries.filter((entry) => entry.type === "faq").sort(byOrder),
});

export function ContentProvider({ children }: { children: ReactNode }) {
  const { lang, target, hasSaved } = useLang();
  const endpoint = useMemo(() => resolveEndpoint(), []);
  const cached = useMemo(() => (endpoint ? readCache() : null), [endpoint]);

  const [entries, setEntries] = useState<Entry[]>(cached?.entries ?? (endpoint ? [] : SAMPLE_ENTRIES));
  const [source, setSource] = useState<"notion" | "sample">(cached ? "notion" : "sample");
  const [syncedAt, setSyncedAt] = useState<number | null>(cached?.syncedAt ?? (endpoint ? null : Date.now()));
  const [status, setStatus] = useState<Status>(endpoint && !cached ? "loading" : "ready");
  const [active, setActive] = useState<Entry | null>(null);
  const [activeToolSlug, setActiveToolSlug] = useState<string | null>(null);
  // 영어 화면에서만 받는 검수된 제목 · 요약
  const [cards, setCards] = useState<ChatTranslations | null>(null);
  useEffect(() => {
    if (lang !== "en" || cards) return;
    let alive = true;
    void loadApprovedCards().then((map) => alive && map.size && setCards(map));
    return () => {
      alive = false;
    };
  }, [lang, cards]);
  const inflight = useRef<AbortController | null>(null);
  const syncedAtRef = useRef(syncedAt);
  syncedAtRef.current = syncedAt;

  /**
   * @param force   브라우저/스냅샷 캐시를 무효화하고 다시 읽는다 (자동 폴링·가시성 복귀 포함)
   * @param manual  사용자가 "지금 동기화" 버튼을 직접 눌렀다 — 공개 프록시 실시간 조회를 먼저 시도
   */
  const refresh = useCallback((force = true, manual = false) => {
    if (!endpoint) return;
    inflight.current?.abort();
    const ctrl = new AbortController();
    inflight.current = ctrl;
    setStatus((s) => (s === "loading" ? "loading" : "syncing"));
    syncFromNotion(endpoint, ctrl.signal, force, manual)
      .then((p) => {
        setEntries(p.entries);
        setSource("notion");
        setSyncedAt(p.syncedAt);
        setStatus("ready");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        console.warn("[Xconda허브] Notion 동기화 실패:", err);
        setEntries((prev) => (prev.length ? prev : SAMPLE_ENTRIES));
        setSource((s) => (cached ? s : "sample"));
        setStatus("error");
      });
  }, [endpoint, cached]);

  // 최초 동기화 + 주기적 폴링 + 탭 복귀 시 재동기화
  useEffect(() => {
    if (!endpoint) return;
    refresh(false); // 초기 로드는 캐시 허용
    const id = window.setInterval(() => document.visibilityState === "visible" && refresh(true), POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible" && syncedAtRef.current && Date.now() - syncedAtRef.current > 30_000) {
        refresh(true);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      inflight.current?.abort();
    };
  }, [endpoint, refresh]);

  /* ---------------- 모달 & 글 주소 (/post/{slug}/ 등 · 예전 #post=ID) ---------------- */
  /** 실제 화면이 움직이는 툴사용법 글(stepGuides.ts). 글마다 자기 주소(/guide/{slug}/)가 있습니다. */
  const openStepGuide = useCallback((guide: StepGuide) => {
    setActive(stepGuideEntry(guide));
    setActiveToolSlug(guide.slug);
    try {
      history.replaceState(null, "", `${hubBase()}${stepGuidePath(guide)}${location.search}`);
    } catch {
      /* noop */
    }
  }, []);

  const openEntry = useCallback((entry: Entry) => {
    const guide = isStepEntry(entry) ? findStepGuide(entry.id.slice(5), target) : undefined;
    if (guide) {
      openStepGuide(guide);
      return;
    }
    // Components receive localized entries; keep the source entry in state so
    // switching back to Korean can always recover the original fields.
    const source = entries.find((item) => item.id === entry.id) ?? entry;
    setActiveToolSlug(null);
    setActive(source);
    try {
      // 주소가 있는 글은 글 주소로 바꿉니다(새로고침·공유해도 그 글이 열림). 없으면 예전 방식 #post=ID.
      const path = source.slug ? routePathFor(source.type, source.slug) : null;
      const next = path ? `${hubBase()}${path}${location.search}` : `${hubBase()}${location.search}#post=${encodeURIComponent(source.id)}`;
      history.replaceState(null, "", next);
    } catch {
      /* noop */
    }
  }, [entries, target, openStepGuide]);

  const closeEntry = useCallback(() => {
    setActive(null);
    setActiveToolSlug(null);
    try {
      const onRoute = parseRoute(location.pathname) !== null;
      if (onRoute || location.hash.startsWith("#post=")) history.replaceState(null, "", `${hubBase()}${location.search}`);
    } catch {
      /* noop */
    }
  }, []);

  const openTool = useCallback(
    (slug: string) => {
      const guide = findStepGuide(slug, target);
      if (guide) openStepGuide(guide);
    },
    [target, openStepGuide]
  );

  /**
   * 처음 열린 주소로 글 열기.
   *  - /post/{slug}/ · /notice/{slug}/ · /qna/{slug}/ · /guide/{slug}/ → 해당 글
   *  - 예전 링크 #post={글ID} → 주소가 있는 글이면 새 주소로 바로 이동(공유 링크가 깨지지 않게)
   * 글 목록이 아직 없으면(캐시 전 등) 목록이 바뀔 때 다시 확인합니다.
   */
  useEffect(() => {
    if (active) return;
    const route = parseRoute(location.pathname);
    if (route) {
      const guide = findStepGuide(route.slug, target);
      if (guide && stepGuidePath(guide) === `${route.prefix}/${route.slug}/`) {
        openStepGuide(guide);
        return;
      }
      const hit = entries.find((e) => e.slug === route.slug && routePrefixFor(e.type) === route.prefix);
      if (hit) setActive(hit);
      return;
    }
    const m = location.hash.match(/^#post=(.+)$/);
    if (!m) return;
    const id = decodeURIComponent(m[1]);
    if (id.startsWith("tool-")) {
      const guide = findStepGuide(id.slice(5), target);
      if (guide) {
        openStepGuide(guide); // 예전 주소(#post=tool-…)로 와도 글이 열리고, 주소는 새 주소로 바뀝니다.
        return;
      }
    }
    const hit = entries.find((e) => e.id === id);
    if (hit?.slug && routePathFor(hit.type, hit.slug)) {
      window.location.replace(`${hubBase()}${routePathFor(hit.type, hit.slug)}${location.search}`);
      return;
    }
    if (hit) setActive(hit);
  }, [entries, lang, target, openStepGuide]);

  /* 페이지 메타 — 글을 열면 글별 값, 홈이면 언어별 사이트 값 (빌드된 HTML 의 기본값과 같은 규칙) */
  // 첫 로딩 동안 서버가 만든 글 JSON-LD는 보존하고, 글을 닫을 때만 정리합니다.
  const hadActiveRef = useRef(false);
  useEffect(() => {
    if (active) {
      hadActiveRef.current = true;
      applyArticleMeta(localizeEntry(active, lang));
    } else {
      // 검색용 메타는 주소가 정한 언어 → 사용자가 직접 고른 언어 → 한국어 순서입니다.
      // (자동 감지한 브라우저 언어는 반영하지 않습니다 — 같은 주소의 메타가 흔들립니다)
      const addressLang = addressTarget();
      applySiteMeta(addressLang ?? (hasSaved ? target : "ko"), { dropArticleLd: hadActiveRef.current, addressLang });
      hadActiveRef.current = false;
    }
  }, [active, target, lang, hasSaved]);

  const value = useMemo<Ctx>(() => {
    const localized = entries.map((entry) => localizeEntry(entry, lang));
    const shown = (entry: Entry) => (lang === "en" ? withApprovedCard(entry, cards) : entry);
    const visible = localized.map(shown);
    const lists = listsOf(visible);
    return {
      entries: visible,
      ...lists,
      notices: withNoticeGuides(lists.notices, target),
      guides: withStepGuides(lists.guides, target),
      original: listsOf(localized),
      source,
      status,
      syncedAt,
      endpoint,
      refresh,
      openEntry,
      openTool,
      closeEntry,
      active: active ? shown(localizeEntry(active, lang)) : null,
      activeToolSlug,
    };
  }, [entries, lang, target, cards, source, status, syncedAt, endpoint, refresh, openEntry, openTool, closeEntry, active, activeToolSlug]);

  return <ContentCtx.Provider value={value}>{children}</ContentCtx.Provider>;
}

export function useContent() {
  const ctx = useContext(ContentCtx);
  if (!ctx) throw new Error("useContent must be used within ContentProvider");
  return ctx;
}
