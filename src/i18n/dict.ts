/**
 * Xconda허브 다국어(i18n) 사전.
 *
 * - UI "크롬"(내비게이션, 섹션 제목, 버튼, 안내 문구 등)의 한/영 문구를 한곳에서 관리합니다.
 * - 샘플·툴 콘텐츠는 별도 영문 번역을 제공하며, Notion 콘텐츠는 Title EN 등
 *   언어별 보조 필드가 있을 때 해당 언어로 표시합니다.
 */

import type { Target } from "./google";
import { SITE_META } from "../content/seo";

export type Lang = "ko" | "en";

/* ------------------------------------------------------------------ *
 * 비(非) React 유틸(날짜 포맷 등)에서 현재 언어를 참조하기 위한 모듈 변수.
 * LanguageProvider 가 언어 변경 시 setCurrentLang 으로 동기화합니다.
 * ------------------------------------------------------------------ */
let _current: Lang = "ko";
export const getLang = (): Lang => _current;
export const setCurrentLang = (l: Lang) => {
  _current = l;
};

type Entry = { ko: string; en: string };
type Dict = Record<string, Entry>;

export const DICT: Dict = {
  /* ---------------------------- 공통 ---------------------------- */
  "common.all": { ko: "전체", en: "All" },
  "common.contact": { ko: "문의하기", en: "Contact" },
  "common.openStudio": { ko: "스튜디오에서 열기", en: "Open in Studio" },
  "common.openStudioTop": { ko: "Xconda 스튜디오 열기", en: "Open Xconda Studio" },
  "common.viewFullGuide": { ko: "전체 가이드 보기", en: "View full guide" },
  "common.howto": { ko: "사용법", en: "How-to" },
  "common.readMore": { ko: "자세히 보기", en: "Read more" },
  "common.read": { ko: "읽기", en: "Read" },
  "common.share": { ko: "공유", en: "Share" },
  "common.codeBlock": { ko: "코드 블록", en: "Code block" },
  "common.textCopyFailed": { ko: "텍스트를 복사하지 못했습니다. 브라우저 권한을 확인한 뒤 다시 시도해 주세요.", en: "Could not copy the text. Check browser permissions and try again." },
  "common.copyFailed": { ko: "링크를 복사하지 못했습니다. 브라우저 권한을 확인한 뒤 다시 시도해 주세요.", en: "Could not copy the link. Check browser permissions and try again." },
  "common.notifications": { ko: "알림", en: "Notifications" },
  "common.linkCopied": { ko: "링크 복사됨", en: "Link copied" },
  "common.close": { ko: "닫기", en: "Close" },
  "common.copy": { ko: "복사", en: "Copy" },
  "common.copied": { ko: "복사됨", en: "Copied" },
  "common.tool": { ko: "툴", en: "Tool" },
  "common.article": { ko: "글", en: "article" },
  "common.articles": { ko: "글", en: "articles" },
  "common.author": { ko: "작성자", en: "Author" },

  /* --------------------------- 접근성 --------------------------- */
  "a11y.skip": { ko: "본문으로 건너뛰기", en: "Skip to content" },
  "meta.title": {
    ko: "Xconda허브 — 공지사항 · 뉴스 · 툴 사용법 · 블로그 · Q&A",
    en: "Xconda Hub — Notices, News, Guides, Blog & Q&A",
  },
  "meta.description": {
    ko: "Xconda허브에서 공지사항, 타 SNS 뉴스, 툴 사용법, 블로그, Q&A를 한곳에서 확인하세요.",
    en: "Xconda Hub gathers notices, social news, tool guides, blog posts and Q&A in one place.",
  },

  /* -------------------------- 내비게이션 -------------------------- */
  "nav.primary": { ko: "주요 메뉴", en: "Primary navigation" },
  "nav.notices": { ko: "공지사항", en: "Notices" },
  "nav.news": { ko: "뉴스", en: "News" },
  "nav.start": { ko: "시작하기", en: "Get Started" },
  "nav.tools": { ko: "툴 사용법", en: "Guides" },
  "nav.blog": { ko: "블로그", en: "Blog" },
  "nav.qna": { ko: "Q&A", en: "Q&A" },
  "nav.openStudioShort": { ko: "스튜디오 열기", en: "Open Studio" },
  "nav.home": { ko: "Xconda허브 홈", en: "Xconda Hub home" },
  "nav.search": { ko: "검색", en: "Search" },
  "nav.openMenu": { ko: "메뉴 열기", en: "Open menu" },
  "nav.closeMenu": { ko: "메뉴 닫기", en: "Close menu" },
  "lang.switchAria": { ko: "언어 선택", en: "Choose language" },
  "lang.korean": { ko: "한국어", en: "Korean" },
  "lang.english": { ko: "영어", en: "English" },
  "lang.japanese": { ko: "일본어", en: "Japanese" },
  "lang.chinese": { ko: "중국어", en: "Chinese" },

  /* ---------------------------- 히어로 ---------------------------- */
  "hero.title2": { ko: "가장 빠른 소식, 가장 쉬운 사용법", en: "The fastest news, the simplest how-tos" },
  "hero.subtitle": {
    ko: "매일 새로워지는 Xconda의 공지사항과 뉴스, 툴별 사용법, 블로그를 한곳에 모았습니다. 궁금한 기능을 검색해 보세요.",
    en: "Notices, news, per-tool guides and blog posts for the ever-evolving Xconda — all in one place. Search for any feature you're curious about.",
  },
  "hero.searchLabel": { ko: "가이드 검색", en: "Search the guide" },
  "hero.searchPlaceholder": {
    ko: "공지, 사용법, 툴 이름을 검색하세요 (예: 캐릭터, 마스크, 크레딧)",
    en: "Search notices, guides, or tools (e.g. character, mask, credits)",
  },
  "hero.quickLinks": { ko: "바로가기", en: "Quick links" },
  "hero.rechargeCredits": { ko: "크레딧 충전", en: "Buy credits" },
  "hero.pinnedNotice": { ko: "고정 공지", en: "Pinned notice" },
  "hero.latestNotice": { ko: "최신 공지", en: "Latest notice" },
  "hero.latestUpdate": { ko: "최신 뉴스", en: "Latest news" },
  "hero.statNotices": { ko: "공지", en: "Notices" },
  "hero.statGuides": { ko: "가이드", en: "Guides" },
  "hero.statReleases": { ko: "릴리스", en: "Releases" },
  "hero.lastSynced": { ko: "마지막 동기화", en: "Last synced" },
  "hero.keyMove": { ko: "이동", en: "Move" },
  "hero.keyOpen": { ko: "열기", en: "Open" },
  "hero.keyClose": { ko: "닫기", en: "Close" },
  // 히어로의 AI 진입 버튼은 브랜드 이름을 그대로 씁니다(우측 하단 런처는 '질문하기').
  "hero.aiOpen": { ko: "Xconda AI에 물어보기", en: "Ask Xconda AI" },

  /* ---------------------------- 공지사항 ---------------------------- */
  "notices.titleKo": { ko: "공지사항", en: "Notices &" },
  "notices.desc": {
    ko: "서비스 공지, 점검 일정, 정책 변경, 이벤트 소식을 가장 먼저 알려드립니다.",
    en: "Be the first to hear about service notices, maintenance, policy changes, and events.",
  },
  "notices.tabAria": { ko: "공지 분류", en: "Notice categories" },
  "notices.colType": { ko: "구분", en: "Type" },
  "notices.colTitle": { ko: "제목", en: "Title" },
  "notices.colDate": { ko: "등록일", en: "Date" },
  "notices.pinned": { ko: "고정", en: "Pinned" },
  "notices.important": { ko: "중요", en: "Important" },
  "notices.empty": { ko: "등록된 공지가 없습니다.", en: "No notices yet." },
  "notices.more": { ko: "공지 더보기", en: "More notices" },
  "notices.defaultCategory": { ko: "공지", en: "Notice" },

  /* --------------------- 뉴스(타 SNS 정보) · 블로그 --------------------- */
  "news.titleKo": { ko: "뉴스", en: "News from" },
  "news.desc": {
    ko: "Xconda의 SNS·외부 채널 소식과 릴리스 노트를 한곳에서 확인하세요.",
    en: "Xconda social channel stories and release notes, all in one place.",
  },
  "blog.titleKo": { ko: "블로그", en: "From the" },
  "blog.desc": {
    ko: "제작 노트, 워크플로우 해설, 인터뷰를 카드 형태로 정리했습니다.",
    en: "Production notes, workflow deep-dives and interviews, as cards.",
  },

  /* --------------------------- 시작하기 --------------------------- */
  "guides.titleKo": { ko: "처음이라면,", en: "New here?" },
  "guides.desc": {
    ko: "가입부터 첫 스토리보드까지 4단계면 충분합니다.",
    en: "From sign-up to your first storyboard in just four steps.",
  },
  "guides.coreTitleKo": { ko: "핵심 스튜디오", en: "Core studios" },
  "guides.coreDesc": {
    ko: "Xconda의 세 가지 핵심 스튜디오를 단계별로 익혀 보세요.",
    en: "Master Xconda's three core studios step by step.",
  },
  "guides.coreTabAria": { ko: "핵심 스튜디오", en: "Core studios" },
  "guides.articles": { ko: "활용 가이드", en: "How-to articles" },

  "start.account.title": { ko: "계정 만들기", en: "Create an account" },
  "start.account.desc": {
    ko: "xconda.ai에 접속해 가입하면 바로 워크스페이스가 열립니다.",
    en: "Sign up at xconda.ai and your workspace opens right away.",
  },
  "start.credits.title": { ko: "크레딧 준비", en: "Get credits" },
  "start.credits.desc": {
    ko: "1회 결제 크레딧 팩으로 시작하세요. Starter V1은 $6.90부터입니다.",
    en: "Start with a one-time credit pack. Starter V1 begins at $6.90.",
  },
  "start.tool.title": { ko: "툴 선택", en: "Pick a tool" },
  "start.tool.desc": {
    ko: "처음이라면 Director's Cut으로 9컷 스토리보드를 만들어 보세요.",
    en: "New here? Try Director's Cut to make a 9-cut storyboard.",
  },
  "start.create.title": { ko: "시나리오 입력 → 생성", en: "Write a scenario → Generate" },
  "start.create.desc": {
    ko: "시나리오를 쓰고 생성하세요. 마음에 안 드는 컷만 다시 만들 수 있습니다.",
    en: "Write your scenario and generate. Regenerate only the cuts you don't like.",
  },
  "start.creditsLink": { ko: "크레딧 안내", en: "Credit details" },

  /* -------------------------- 툴 가이드 -------------------------- */
  "tools.titleKo": { ko: "툴별 사용법", en: "Explore the" },
  "tools.tabAria": { ko: "툴 분류", en: "Tool categories" },
  "tools.searchLabel": { ko: "툴 검색", en: "Search tools" },
  "tools.searchPlaceholder": { ko: "툴 이름 검색", en: "Search by tool name" },

  /* ------------------------------ Q&A ------------------------------ */
  "faq.titleKo": { ko: "Q&A", en: "Q&A" },
  "faq.desc": {
    ko: "가장 많이 받는 질문을 모았습니다. 원하는 답이 없다면 언제든 문의해 주세요.",
    en: "The questions we hear most. If you can't find your answer, reach out anytime.",
  },
  "faq.contact": { ko: "1:1 문의하기", en: "Contact us" },
  "faq.empty": { ko: "등록된 질문이 없습니다.", en: "No questions yet." },

  /* ------------------------------ CTA ------------------------------ */
  "cta.subtitle": {
    ko: "가이드를 다 읽으셨다면, 이제 직접 만들어 볼 차례입니다.",
    en: "Done reading the guide? Now it's your turn to create.",
  },
  "cta.adTemplate": { ko: "Ad Storyboard 템플릿", en: "Ad Storyboard template" },
  "cta.subscribe.title": { ko: "업데이트 알림 받기", en: "Get update alerts" },
  "cta.subscribe.desc": {
    ko: "새 기능과 중요 공지를 메일로 가장 먼저 받아보세요.",
    en: "Be the first to get new features and key notices by email.",
  },
  "cta.subscribe.emailLabel": { ko: "이메일", en: "Email" },
  "cta.subscribe.submit": { ko: "구독", en: "Subscribe" },
  "cta.subscribe.done": { ko: "완료", en: "Done" },
  "cta.subscribe.errHelp": { ko: "올바른 이메일을 입력해 주세요.", en: "Please enter a valid email." },
  "cta.subscribe.doneHelp": { ko: "구독이 완료되었습니다.", en: "You're subscribed." },
  "cta.subscribe.idleHelp": { ko: "언제든 구독을 해지할 수 있습니다.", en: "You can unsubscribe anytime." },
  "cta.contact.title": { ko: "원하는 답을 찾지 못하셨나요?", en: "Didn't find what you need?" },
  "cta.contact.email": { ko: "이메일 문의", en: "Email support" },
  "cta.contact.studio": { ko: "스튜디오 내 문의", en: "In-studio chat" },
  "cta.contact.studioSub": { ko: "로그인 후 채팅", en: "Chat after signing in" },

  /* ----------------------------- 푸터 ----------------------------- */
  "footer.tagline": {
    ko: "Plan, direct, and generate AI video and images in one place. Xconda의 모든 소식과 사용법을 가장 빠르게 전합니다.",
    en: "Plan, direct, and generate AI video and images in one place.",
  },
  "footer.navAria": { ko: "푸터", en: "Footer" },
  "footer.poweredNotion": { ko: "Powered by Notion", en: "Powered by Notion" },
  "footer.col.guide": { ko: "Xconda 허브", en: "Xconda Hub" },
  "footer.col.studio": { ko: "핵심 스튜디오", en: "Core Studios" },
  "footer.link.allTools": { ko: "전체 툴", en: "All tools" },
  "footer.link.openStudio": { ko: "스튜디오 열기", en: "Open Studio" },
  "footer.link.buyCredits": { ko: "크레딧 구매", en: "Buy credits" },
  "footer.link.email": { ko: "이메일", en: "Email" },

  /* -------------------------- 동기화 상태 -------------------------- */
  "sync.loading": { ko: "Notion 불러오는 중…", en: "Loading from Notion…" },
  "sync.syncing": { ko: "동기화 중…", en: "Syncing…" },
  "sync.error": { ko: "Notion 연결 오류 · 캐시 표시", en: "Notion connection error · showing cache" },
  "sync.sample": { ko: "샘플 콘텐츠 · Notion 미연결", en: "Sample content · Notion not connected" },
  "sync.now": { ko: "지금 동기화", en: "Sync now" },
  "sync.done": { ko: "동기화 완료", en: "Synced" },

  /* -------------------------- 아티클 모달 -------------------------- */
  "modal.pinnedNotice": { ko: "고정 공지", en: "Pinned notice" },
  "modal.related": { ko: "관련 글", en: "Related" },
  "modal.tryInStudio": { ko: "스튜디오에서 바로 해보기", en: "Try it in the studio" },
  "modal.visitXconda": { ko: "Xconda 바로가기", en: "Visit Xconda" },
  "modal.loadingAria": { ko: "본문 불러오는 중", en: "Loading content" },

  /* ------------------------- 툴 가이드 본문 ------------------------- */
  "toolentry.howTo": { ko: "사용 방법", en: "How to use" },
  "toolentry.tips": { ko: "팁", en: "Tips" },

  /* ------------------------- 상대 시간 ------------------------- */
  "time.justNow": { ko: "방금 전", en: "just now" },

  /* ================================================================== *
   * volt 리디자인 — 섹션/카피
   * ================================================================== */
  "v.nav.search": { ko: "통합 검색", en: "Search" },
  "v.nav.open": { ko: "Xconda 열기", en: "Open Xconda" },
  "v.nav.menu": { ko: "메뉴", en: "Menu" },
  "v.lang.ko": { ko: "한국어", en: "Korean" },
  "v.lang.en": { ko: "English", en: "English" },
  "v.lang.toggleAria": { ko: "언어 변경", en: "Change language" },

  /* Neutral editorial resource hub — visible home-page copy. */
  "home.title": { ko: "더 잘 만들기 위한,", en: "Make your next" },
  "home.titleTail": { ko: "모든 가이드.", en: "idea happen." },
  "home.description": { ko: "Xconda는 Cubeberry가 개발한 AI 비디오·이미지 제작 플랫폼입니다. 첫 장면부터 마지막 컷까지, 사용법과 새로운 소식, 제작에 필요한 답을 한곳에서 만나보세요.", en: "Xconda is an AI video and image production platform developed by Cubeberry. From your first scene to the final cut, find the guides, news and answers you need in one place." },
  "home.searchPlaceholder": { ko: "공지·뉴스·가이드·블로그 검색", en: "Search notices, news, guides and blog posts" },
  "home.searchHint": {
    ko: "검색창은 허브 글(공지·뉴스·가이드·블로그) 전용입니다. 제작 질문은 위 AI 가이드에게 물어보세요.",
    en: "Search is for hub posts (notices, news, guides, blog). For production questions, ask Xconda AI above.",
  },
  "home.quickSearch": { ko: "빠른 검색", en: "Quick search" },
  "home.startHere": { ko: "시작 가이드", en: "START HERE" },
  "home.stepByStep": { ko: "단계별 가이드", en: "STEP BY STEP" },
  "home.featuredTitle": { ko: "시나리오를 첫 스토리보드로", en: "Your script. Your first storyboard." },
  "home.featuredDescription": { ko: "FlexBoard로 장면을 나누고, 나만의 이야기를 시작하세요.", en: "Break your story into scenes and start creating with FlexBoard." },
  "home.explore": { ko: "필요한 정보부터 살펴보세요", en: "Find your next step" },
  "home.updatesTitle": { ko: "새로운 소식", en: "Latest updates" },
  "home.noticesHint": { ko: "업데이트와 서비스 안내", en: "Updates & announcements" },
  "home.newsHint": { ko: "지금 알아둘 AI 소식", en: "The latest in AI" },
  "home.guidesHint": { ko: "도구별 단계별 사용법", en: "Learn each tool, step by step" },
  "home.blogHint": { ko: "더 나은 제작을 위한 노트", en: "Ideas for better production" },
  "home.faqHint": { ko: "자주 묻는 질문과 답변", en: "Answers to your questions" },
  "home.noticesMore": { ko: "공지 더 보기", en: "More announcements" },
  "home.noticesLess": { ko: "공지 접기", en: "Fewer announcements" },
  "home.footerEyebrow": { ko: "이제, 직접 만들어볼 차례", en: "YOUR NEXT CHAPTER" },

  "v.hero.badge": { ko: "Xconda허브", en: "Xconda Hub" },
  "v.hero.lead": { ko: "아이디어가 있으면,", en: "Have an idea?" },
  "v.hero.accent": { ko: "나머지는 여기서.", en: "Find the rest here." },
  "v.hero.desc": {
    ko: "공지사항, 타 SNS 뉴스, 툴 사용법, 블로그, Q&A까지 Xconda의 모든 정보를 한 곳에 모았습니다. 검색으로 시간을 쓰지 말고, 이 페이지에서 답을 찾으세요.",
    en: "Notices, social news, tool guides, blog posts and Q&A — every Xconda resource in one place. Stop searching elsewhere; the answer is on this page.",
  },
  "v.hero.cta1": { ko: "툴 사용법 바로 보기", en: "Browse tool guides" },
  "v.hero.cta2": { ko: "통합 검색으로 찾기", en: "Search everything" },

  "v.notices.kicker": { ko: "매주 업데이트", en: "Updated weekly" },
  "v.notices.lead": { ko: "공지사항 —", en: "Notices —" },
  "v.notices.accent": { ko: "시행착오를 줄이는", en: "the fastest intel" },
  "v.notices.accentTail": { ko: "가장 빠른 정보", en: "with less trial and error." },
  "v.notices.subA": { ko: "서비스 변경, 점검 일정, 정책 개정은 이 페이지 하나로", en: "Service changes, maintenance windows and policy revisions — all on" },
  "v.notices.subB": { ko: "확인하세요. 고정 공지는 항상 상단에 유지됩니다.", en: "one page. Pinned notices always stay on top." },
  "v.notices.subStrong": { ko: "이 페이지 하나", en: "this one page" },
  "v.notices.latest": { ko: "최신", en: "LATEST" },
  "v.notices.important": { ko: "중요 공지", en: "Featured" },
  "v.notices.detail": { ko: "자세히 보기", en: "Read more" },
  "v.notices.showing": { ko: "표시 중", en: "showing" },
  "v.notices.empty": { ko: "해당 분류의 공지가 없습니다.", en: "No notices in this category." },
  "v.notices.changes": { ko: "주요 내용", en: "Key points" },

  "v.guides.kicker": { ko: "개 툴", en: "tools" },
  "v.guides.lead": { ko: "툴 사용법 —", en: "Tool guides —" },
  "v.guides.accent": { ko: "흐름이 끊기지 않는", en: "uninterrupted flow," },
  "v.guides.accentTail": { ko: "직관적 매뉴얼", en: "an intuitive manual." },
  "v.guides.subA": { ko: "단계별로, 툴별로. 어디서 막혔는지만 찾아 읽으세요. 모든 가이드에는", en: "By step, by tool — read the exact place you got stuck. Every guide includes" },
  "v.guides.subB": { ko: "실제로 통하는 프롬프트와 순서가 들어 있습니다.", en: "the prompt and sequence that actually works." },
  "v.guides.subStrong": { ko: "실제로 통하는 프롬프트 예시", en: "a working prompt example" },
  "v.guides.explorer": { ko: "툴별 상세 가이드", en: "Detailed guides by tool" },
  "v.guides.updated": { ko: "최종 수정", en: "updated" },
  "v.guides.howTo": { ko: "사용 순서", en: "How to use" },
  "v.guides.stepCount": { ko: "단계", en: "steps" },
  "v.guides.tip": { ko: "디렉터의 팁", en: "Director’s tip" },
  "v.guides.prompt": { ko: "프롬프트 예시", en: "Prompt example" },
  "v.guides.run": { ko: "실행하기", en: "Open tool" },
  "v.guides.next": { ko: "다음 툴 가이드", en: "Next tool" },
  "v.guides.openFull": { ko: "전체 가이드 열기", en: "Open full guide" },
  "v.guides.video": { ko: "공식 영상 가이드", en: "Official video guide" },
  "v.guides.watchVideo": { ko: "영상 가이드 보기", en: "Watch video guide" },
  "v.guides.videoDialogHint": {
    ko: "공식 영상 가이드를 팝업으로 재생합니다. Esc 또는 닫기 버튼으로 닫습니다.",
    en: "Plays the official video guide in a popup. Press Esc or the close button to close.",
  },
  "v.guides.footnote": {
    ko: "가이드는 실제 서비스 화면 기준으로 작성되었으며, UI 변경 시 함께 업데이트됩니다.",
    en: "Guides follow the real product screens and are updated alongside UI changes.",
  },
  "v.guides.noTip": { ko: "추가 팁이 없습니다.", en: "No extra tips for this tool." },

  /* ------------------------- 뉴스 (타 SNS 정보) ------------------------- */
  "v.news.kicker": { ko: "외부 채널 소식", en: "From our channels" },
  "v.news.readMore": { ko: "전문 보기", en: "Open story" },
  "v.news.empty": {
    ko: "아직 등록된 뉴스가 없습니다. 오른쪽 Xconda 채널에서 최신 소식을 먼저 확인해 보세요.",
    en: "No news published yet. Check the Xconda channels on the right for the latest.",
  },
  "v.news.more": { ko: "더 보기", en: "Show more" },
  "v.news.less": { ko: "접기", en: "Show less" },
  "v.news.ch.x": { ko: "짧은 소식과 릴리스 안내", en: "Short updates and release notes" },
  "v.news.ch.threads": { ko: "실시간 대화와 커뮤니티 소식", en: "Real-time discussions and updates" },
  "v.news.ch.youtube": { ko: "툴 사용법 영상과 데모", en: "Tool walkthroughs and demos" },
  "v.news.ch.instagram": { ko: "제작 결과물과 비하인드", en: "Finished work and behind the scenes" },
  "v.news.ch.facebook": { ko: "공식 소식과 커뮤니티 업데이트", en: "Official news and community updates" },
  "v.news.ch.naver": { ko: "제작 노하우와 인사이트 글", en: "Production know-how and insights" },
  "v.news.ch.notion": { ko: "이 페이지의 원본 데이터베이스", en: "The source database behind this page" },
  "v.news.ch.web": { ko: "스튜디오와 제품 정보", en: "The studio and product info" },
  "v.news.syncAria": { ko: "Notion 연동 상태", en: "Notion sync status" },
  "v.news.play": { ko: "영상 재생", en: "Play video" },

  /* ------------------------------ 블로그 ------------------------------ */
  "v.blog.kicker": { ko: "제작 노트", en: "Production notes" },
  "v.blog.read": { ko: "글 읽기", en: "Read post" },
  "v.blog.empty": {
    ko: "아직 등록된 블로그 글이 없습니다. 첫 글이 발행되면 이 곳에 표시됩니다.",
    en: "No blog posts yet. New posts will appear here as soon as they are published.",
  },
  "v.blog.more": { ko: "더 보기", en: "Show more" },
  "v.blog.less": { ko: "접기", en: "Show less" },

  "v.faq.kicker": { ko: "Q&A", en: "Q&A" },
  "v.faq.lead": { ko: "Q&A", en: "Q&A" },
  "v.faq.subA": { ko: "가이드를 읽어도 남는 질문들입니다. 여기에 없으면 하단 문의로 보내주세요 —", en: "The questions that survive reading every guide. If yours isn’t here, send it below — we answer" },
  "v.faq.subB": { ko: "영업일 기준 1일 내", en: "within one business day" },
  "v.faq.subStrong": { ko: "영업일 기준 1일 내", en: "within one business day" },
  "v.faq.count": { ko: "개 문항", en: "questions" },
  "v.faq.full": { ko: "전체 답변 보기", en: "Open full answer" },
  "v.faq.empty": { ko: "등록된 질문이 없습니다.", en: "No questions published yet." },
  "v.faq.more": { ko: "더 보기", en: "Show more" },
  "v.faq.less": { ko: "접기", en: "Show less" },

  /* --------------------- Xconda AI 가이드 (ChatBot.tsx) --------------------- */
  "chat.open": { ko: "질문하기", en: "Ask a question" },
  "chat.launcherHint": { ko: "도구 추천 · 제작 순서 · Q&A", en: "Tool picks · Next steps · Q&A" },
  "chat.heroExample": {
    ko: "15초 대화 장면, 어떤 도구부터 쓰면 좋을까요?",
    en: "Which tool should I start with for a 15-second dialogue scene?",
  },
  "chat.title": { ko: "Xconda AI 가이드", en: "Xconda AI Guide" },
  "chat.sub": { ko: "공식 가이드·공지·Q&A를 바탕으로 안내해요", en: "Guided by official Xconda guides, notices and Q&A" },
  "chat.close": { ko: "챗봇 닫기", en: "Close chat" },
  "chat.hello": {
    ko: "만들고 싶은 장면을 설명해 주세요. 어떤 도구부터 쓰면 좋을지, 다음 작업 순서와 관련 가이드를 안내해 드립니다.",
    en: "Tell me what you’re making. I’ll help you choose a tool and find the next steps.",
  },
  "chat.notFound": { ko: "허브 글에서 딱 맞는 답을 찾지 못했어요. 단어를 바꿔 다시 물어보시거나 고객센터로 문의해 주세요.", en: "I couldn’t find a matching answer in the hub. Try different words, or contact support:" },
  "chat.maybe": { ko: "혹시 이 질문인가요?", en: "Did you mean one of these?" },
  "chat.related": { ko: "관련 FAQ", en: "Related FAQ" },
  "chat.sources": { ko: "공식 가이드·공지", en: "Official guides and notices" },
  "chat.followUp": { ko: "이어서 물어보기", en: "Ask a follow-up" },
  "chat.full": { ko: "전체 보기", en: "Read the full answer" },
  "chat.input": { ko: "질문 입력", en: "Your question" },
  "chat.placeholder": {
    ko: "예: 배우는 앉아 있고 카메라만 움직이는 장면을 만들고 싶어요.",
    en: "e.g. Both actors are seated, and only the camera moves.",
  },
  "chat.send": { ko: "보내기", en: "Send" },
  "chat.disclaimer": { ko: "공식 가이드·공지를 기준으로 답합니다. 가격·크레딧은 바뀔 수 있으니 원문을 확인하세요.", en: "Answers follow official guides and notices. Prices and credits can change, so check the full article." },
  "chat.ai": { ko: "Xconda AI 가이드", en: "Xconda AI Guide" },
  "chat.aiPending": { ko: "공식 가이드를 확인하고 있어요.", en: "Checking Xconda’s official guides…" },
  "chat.aiStep1": { ko: "장면을 분석하고 있어요", en: "Reading your scene" },
  "chat.aiStep2": { ko: "맞는 도구를 고르고 있어요", en: "Picking the right tool" },
  "chat.aiStep3": { ko: "공식 가이드를 연결하고 있어요", en: "Linking the official guide" },
  "chat.stepsLabel": { ko: "바로 할 일", en: "Do this now" },
  "chat.noticeBadge": { ko: "최신 공지 기준", en: "Official notice" },
  "chat.guideOpen": { ko: "공식 가이드 열기", en: "Open official guide" },
  "chat.startersMake": { ko: "제작 · 도구 추천", en: "MAKING · TOOL PICKS" },
  "chat.startersUse": { ko: "이용 · 요금·크레딧", en: "USING · PRICING & CREDITS" },
  "chat.clarify": {
    ko: "어떤 장면을 만들고 싶으신가요? 아래에서 가장 가까운 항목을 고르시면 맞는 도구와 순서로 바로 안내해 드릴게요.",
    en: "Tell me a little more about your scene. Pick the closest option below and I’ll walk you through the right tools in order.",
  },
  "chat.aiDone": { ko: "AI 답변이 도착했어요.", en: "AI answer is ready." },
  "chat.aiError": {
    ko: "지금은 AI 답변을 불러오지 못했어요. 다시 시도하거나 관련 가이드를 확인해 주세요.",
    en: "The AI answer couldn’t load. Try again or check the related guides.",
  },
  "chat.retry": { ko: "다시 시도", en: "Try again" },
  "chat.viewGuides": { ko: "관련 가이드 보기", en: "View related guides" },
  "chat.koOnlyBadge": { ko: "한국어", en: "Korean" },
  "chat.aiNote": { ko: "공식 가이드·공지를 바탕으로 정리한 답이에요. 정확한 조건은 출처 문서를 확인하세요.", en: "Summarized from official guides and notices. Check the sources below for exact details." },
  "chat.ex1": {
    ko: "15초 대화 장면을 만들려면 어떤 도구부터 써야 하나요?",
    en: "Which tool should I start with for a 15-second dialogue scene?",
  },
  "chat.ex2": {
    ko: "한 장의 사진으로 같은 공간의 여러 앵글을 만들고 싶어요.",
    en: "How can I create several angles of the same space from one photo?",
  },
  "chat.ex3": {
    ko: "배우 위치와 카메라 이동을 영상 생성 전에 잡을 수 있나요?",
    en: "Can I plan actor positions and camera movement before generating video?",
  },
  "chat.ex4": {
    ko: "요금과 크레딧은 어디에서 확인하나요?",
    en: "Where can I check pricing and credits?",
  },

  "v.cta.kicker": { ko: "시작하세요", en: "Start now" },
  "v.cta.line1": { ko: "다음 장면은,", en: "Your next scene." },
  "v.cta.line2": { ko: "직접 만들어보세요.", en: "Make it yours." },
  "v.cta.desc": {
    ko: "가이드를 옆에 두고, 지금 바로 첫 스토리보드를 만들어 보세요.",
    en: "Keep a guide open and make your first storyboard right now.",
  },
  "v.cta.start": { ko: "Xconda 시작하기", en: "Start with Xconda" },
  "v.cta.again": { ko: "가이드 다시 보기", en: "Back to guides" },

  "v.footer.desc": {
    ko: "AI로 광고·영상을 만드는 사람들을 위한 Xconda 허브. 공지사항, 타 SNS 뉴스, 툴 사용법, 블로그, Q&A를 한 곳에서.",
    en: "Xconda Hub for people making ads and film with AI — notices, social news, tool guides, blog posts and Q&A in one place.",
  },
  "v.footer.guide": { ko: "Xconda 허브", en: "Xconda Hub" },
  "v.footer.tools": { ko: "툴", en: "Tools" },
  "v.footer.support": { ko: "지원", en: "Support" },
  "v.footer.rights": {
    ko: "© 2026 Xconda. All rights reserved. · 가이드 내용은 사전 고지 없이 업데이트됩니다.",
    en: "© 2026 Xconda. All rights reserved. · Guides may change without prior notice.",
  },
  "v.footer.backToTop": { ko: "맨 위로", en: "Back to top" },
  /**
   * 두 법인의 역할 — 푸터 하단에 한 줄로 표기합니다(의견서 §4).
   * 개발·운영은 한국 법인, Stripe 결제 판매·청구는 미국 법인이 맡습니다.
   */
  "v.footer.entities": {
    ko: "Xconda 개발·운영: 주식회사 큐브베리(한국) · Stripe 결제 판매·청구: Cubeberry Co., Ltd (Delaware, US)",
    en: "Xconda developed and operated by Cubeberry Co., Ltd. (Korea) · Stripe payments sold and billed by Cubeberry Co., Ltd (Delaware, US)",
  },
  "v.footer.terms": { ko: "이용약관", en: "Terms of Use" },
  "v.footer.privacy": { ko: "개인정보처리방침", en: "Privacy Policy" },
  "v.footer.refund": { ko: "환불 정책", en: "Refund Policy" },

  "v.search.placeholder": {
    ko: "공지 · 뉴스 · 툴 사용법 · 블로그를 검색하세요 (예: 크레딧, Kling, 컨티뉴이티)",
    en: "Search notices, news, tool guides and blog posts (try: credits, Kling, continuity)",
  },
  "v.search.empty": { ko: "검색 결과가 없습니다.", en: "No results." },
  "v.search.emptyHint": {
    ko: "‘크레딧’, ‘점검’, ‘스토리보드’, ‘업스케일’ 같은 키워드를 시도해 보세요.",
    en: "Try keywords like “credits”, “maintenance”, “storyboard” or “upscale”.",
  },
  "v.search.results": { ko: "검색 결과", en: "results" },
  "v.search.description": { ko: "공지부터 툴 사용법까지, 필요한 정보를 한곳에서 찾으세요.", en: "Find notices, guides and answers in one place." },
  "v.search.filter": { ko: "콘텐츠 종류", en: "Content type" },
  "v.search.clear": { ko: "검색어 지우기", en: "Clear search" },
  "v.search.reset": { ko: "검색어와 필터 초기화", en: "Reset search and filters" },
  "v.search.more": { ko: "검색 결과 더 보기", en: "Show more results" },
  "v.search.navigate": { ko: "이동", en: "Navigate" },
  "v.search.open": { ko: "열기", en: "Open" },
  "v.search.close": { ko: "닫기", en: "Close" },
  "v.search.all": { ko: "전체", en: "All" },

  /* 섹션 한 줄 설명 (간결 버전) */
  "v.notices.sub": { ko: "서비스 변경, 점검 일정, 정책 개정을 한곳에서 확인하세요.", en: "Service changes, maintenance and policy updates in one place." },
  "v.guides.sub": { ko: "툴을 고르면 사용 순서와 팁을 바로 볼 수 있습니다.", en: "Pick a tool to see its steps and tips." },
  "v.news.sub": {
    ko: "타 SNS·외부 채널 소식과 릴리스 노트를 최신순으로 모았습니다.",
    en: "Social channel stories and release notes, newest first.",
  },
  "v.blog.sub": {
    ko: "제작 노트, 워크플로우 해설, 인터뷰를 카드 형태로 정리했습니다.",
    en: "Production notes, workflow deep-dives and interviews, as cards.",
  },
  "v.faq.sub": { ko: "원하는 답이 없다면 메일로 문의해 주세요. 영업일 기준 1일 내 답변드립니다.", en: "Can’t find an answer? Email us — we reply within one business day." },

  "v.ticker.brand": { ko: "Xconda허브", en: "Xconda Hub" },

  /* ---------------- 허브 개편 시안 (2026-12-23, xconda-hub-final) ----------------
     시안의 하드코딩 문구를 React 소스로 옮긴 것. 내용은 Notion 데이터(공지·뉴스·
     블로그·가이드·Q&A)에서 채우고, 시안은 레이아웃·문구·색상만 제공합니다. */
  "hub.heroFirst": { ko: "무엇이", en: "What can we" },
  "hub.heroAccent": { ko: "궁금하신가요?", en: "help you find?" },
  // 히어로 아래 한 줄 소개 — 영어판만 씁니다(MHW 2026-12-24 A-5). 한국어 시안(2026-12-23)에는 없습니다.
  "hub.heroSub": {
    ko: "",
    en: "Find Xconda guides, product updates and answers about credits, Flex Board and Blocking Board.",
  },
  "hub.askPlaceholder": {
    ko: "엑스콘다 크레딧, 플렉스보드, 블로킹보드 뭐든 물어보세요",
    en: "Ask anything about Xconda credits, Flex Board, or Blocking Board",
  },
  "hub.askAria": { ko: "Xconda AI에게 질문하기", en: "Ask Xconda AI" },
  "hub.askSend": { ko: "질문 보내기", en: "Send question" },
  "hub.askPlus": { ko: "AI 가이드 열기", en: "Open the AI guide" },
  "hub.askSuggest": { ko: "추천 질문", en: "Suggested questions" },
  "hub.chip1Label": { ko: "웰컴 크레딧 500 받는 법", en: "How to get 500 welcome credits" },
  "hub.chip2Label": { ko: "플렉스보드 사용법", en: "How to use Flex Board" },
  "hub.chip3Label": { ko: "상업적 이용 가능한가요?", en: "Can I use it commercially?" },
  "hub.chip4Label": { ko: "크레딧 환불 · 유효기간", en: "Credit refunds · expiry" },
  "hub.tabNotices": { ko: "공지", en: "Notices" },
  "hub.tabNews": { ko: "뉴스", en: "News" },
  "hub.tabBlog": { ko: "블로그", en: "Blog" },
  "hub.tabGuides": { ko: "툴사용법", en: "Guides" },
  "hub.tabQna": { ko: "Q&A", en: "Q&A" },
  "hub.navAria": { ko: "허브 섹션 탭", en: "Hub section tabs" },
  "hub.searchLabel": { ko: "통합검색", en: "Search" },
  "hub.viewAll": { ko: "전체 보기 →", en: "View all →" },
  "hub.noticeCount": { ko: "최신 {n}건", en: "Latest {n}" },
  "hub.noticePinned": { ko: "고정 공지", en: "Pinned notice" },
  "hub.noticePrev": { ko: "이전 공지", en: "Previous notice" },
  "hub.noticeNext": { ko: "다음 공지", en: "Next notice" },
  "hub.noticeSlide": { ko: "{n}번째 공지로 이동", en: "Go to notice {n}" },
  "hub.noticeReadMore": { ko: "자세히 보기 ›", en: "Read more ›" },
  "hub.noticeEmpty": { ko: "등록된 공지가 없습니다.", en: "No notices yet." },
  "hub.newsCount": { ko: "업계·업데이트", en: "Industry · Updates" },
  "hub.newsSub": { ko: "AI 영상 업계 동향과 Xconda 주요 보도·행사 소식을 모았어요.", en: "AI video industry trends plus Xconda press and event news." },
  "hub.newsEmpty": { ko: "등록된 뉴스가 없습니다.", en: "No news yet." },
  "hub.blogCount": { ko: "제작 인사이트", en: "Production insights" },
  "hub.blogSub": { ko: "제작 노트, 워크플로우 해설, 인터뷰를 카드 형태로 정리했어요.", en: "Production notes, workflow explainers and interviews, as cards." },
  "hub.blogEmpty": { ko: "등록된 글이 없습니다.", en: "No posts yet." },
  "hub.guideCount": { ko: "핵심 가이드", en: "Core guides" },
  "hub.guideSub": { ko: "플렉스보드·블로킹보드·생성기 옵션까지 단계별로 정리한 실전 가이드예요.", en: "Step-by-step practical guides for Flex Board, Blocking Board and generator options." },
  "hub.guideMore": { ko: "펼치기 ↓", en: "Show more ↓" },
  "hub.guideCollapse": { ko: "접기 ↑", en: "Show less ↑" },
  "hub.fullGuide": { ko: "전체 사용자 가이드 →", en: "Full user guide →" },
  "hub.guideEmpty": { ko: "가이드가 준비 중입니다.", en: "Guides are coming soon." },
  "hub.qnaCount": { ko: "주간 인기글", en: "Weekly popular" },
  "hub.qnaSub": { ko: "원하는 답이 없다면 메일로 문의해 주세요. 영업일 기준 1일 내 답변드려요.", en: "Can’t find an answer? Email us — we reply within one business day." },
  "hub.listCount": { ko: "전체 {n}건", en: "{n} in total" },
  "hub.floatingAsk": { ko: "AI 질문", en: "Ask AI" },
  "hub.qnaFull": { ko: "전문 보기", en: "Read full answer" },
  "hub.qnaEmpty": { ko: "등록된 Q&A가 없습니다.", en: "No Q&A yet." },
  "hub.bottomNotice": { ko: "공지사항", en: "Notices" },
  "hub.bottomNoticeAll": { ko: "전체보기 ›", en: "View all ›" },
  "hub.bottomNoticeAria": { ko: "공지사항 전체 보기", en: "View all notices" },
};

/**
 * JA/ZH 고정 라벨 — 그 밖의 문구는 Google 번역 위젯이 한국어 원문을 번역하지만,
 * `툴사용법`·`전체 보기 →` 처럼 짧은 메뉴 글자는 번역되지 않고 남는 일이 있어 직접 적습니다.
 * 화면에는 `UiLabel`(src/i18n/index.tsx)로 넣어야 위젯이 다시 바꾸지 않습니다.
 */
const NAV_LABELS = {
  notices: { ja: "お知らせ", "zh-CN": "公告" },
  news: { ja: "ニュース", "zh-CN": "新闻" },
  blog: { ja: "ブログ", "zh-CN": "博客" },
  guides: { ja: "ツールの使い方", "zh-CN": "工具指南" },
  qna: { ja: "Q&A", "zh-CN": "Q&A" },
};
export const FIXED_LABELS: Record<string, { ja: string; "zh-CN": string }> = {
  "hub.tabNotices": NAV_LABELS.notices,
  "hub.tabNews": NAV_LABELS.news,
  "hub.tabBlog": NAV_LABELS.blog,
  "hub.tabGuides": NAV_LABELS.guides,
  "hub.tabQna": NAV_LABELS.qna,
  "nav.notices": NAV_LABELS.notices,
  "nav.news": NAV_LABELS.news,
  "nav.blog": NAV_LABELS.blog,
  "nav.tools": NAV_LABELS.guides,
  "nav.qna": NAV_LABELS.qna,
  "hub.viewAll": { ja: "すべて見る →", "zh-CN": "查看全部 →" },
  "hub.bottomNotice": NAV_LABELS.notices,
  "hub.bottomNoticeAll": { ja: "すべて見る ›", "zh-CN": "查看全部 ›" },
  // 첫 화면 질문창과 툴사용법 머리글
  "hub.heroFirst": { ja: "何を", "zh-CN": "你想" },
  "hub.heroAccent": { ja: "知りたいですか？", "zh-CN": "了解什么？" },
  "hub.askPlaceholder": { ja: "Xcondaのクレジット、Flex Board、Blocking Boardなど、何でも聞いてください", "zh-CN": "Xconda 积分、Flex Board、Blocking Board，什么都可以问" },
  "hub.askAria": { ja: "Xconda AIに質問する", "zh-CN": "向 Xconda AI 提问" },
  "hub.askSend": { ja: "質問を送る", "zh-CN": "发送问题" },
  "hub.askPlus": { ja: "AIガイドを開く", "zh-CN": "打开 AI 指南" },
  "hub.askSuggest": { ja: "おすすめの質問", "zh-CN": "推荐问题" },
  "hub.chip1Label": { ja: "ウェルカムクレジット500のもらい方", "zh-CN": "如何领取 500 欢迎积分" },
  "hub.chip2Label": { ja: "Flex Boardの使い方", "zh-CN": "Flex Board 使用方法" },
  "hub.chip3Label": { ja: "商用利用できますか？", "zh-CN": "可以商用吗？" },
  "hub.chip4Label": { ja: "クレジットの返金・有効期限", "zh-CN": "积分退款 · 有效期" },
  "hub.guideMore": { ja: "もっと見る ↓", "zh-CN": "展开 ↓" },
  "hub.guideCollapse": { ja: "たたむ ↑", "zh-CN": "收起 ↑" },
  "hub.fullGuide": { ja: "ユーザーガイド全体 →", "zh-CN": "完整用户指南 →" },
  "hub.guideCount": { ja: "基本ガイド", "zh-CN": "核心指南" },
  "hub.guideSub": { ja: "Flex Board、Blocking Boardから生成ツールのオプションまで、手順ごとにまとめた実践ガイドです。", "zh-CN": "从 Flex Board、Blocking Board 到生成工具的选项，按步骤整理的实用指南。" },
  // 섹션 머리글, 버튼, 푸터
  "hub.searchLabel": { ja: "検索", "zh-CN": "搜索" },
  // 통합 검색 창
  "v.nav.search": { ja: "検索", "zh-CN": "搜索" },
  "v.search.placeholder": { ja: "お知らせ・ニュース・ツールの使い方・ブログを検索（例: クレジット、Kling）", "zh-CN": "搜索公告、新闻、工具指南、博客（例如：积分、Kling）" },
  "v.search.description": { ja: "お知らせからツールの使い方まで、必要な情報をまとめて探せます。", "zh-CN": "从公告到工具指南，需要的信息都能在这里找到。" },
  "v.search.filter": { ja: "コンテンツの種類", "zh-CN": "内容类型" },
  "v.search.all": { ja: "すべて", "zh-CN": "全部" },
  "v.search.clear": { ja: "検索語を消す", "zh-CN": "清除搜索词" },
  "v.search.empty": { ja: "検索結果がありません。", "zh-CN": "没有搜索结果。" },
  "v.search.emptyHint": { ja: "別の言葉か、「Flex Board」のようなツール名で探してみてください。", "zh-CN": "请换一个词，或用“Flex Board”这样的工具名称搜索。" },
  "v.search.reset": { ja: "検索語と絞り込みを元に戻す", "zh-CN": "重置搜索词和筛选" },
  "v.search.results": { ja: "件の検索結果", "zh-CN": "条搜索结果" },
  "v.search.more": { ja: "検索結果をもっと見る", "zh-CN": "查看更多搜索结果" },
  "v.search.navigate": { ja: "移動", "zh-CN": "移动" },
  "v.search.open": { ja: "開く", "zh-CN": "打开" },
  "v.search.close": { ja: "閉じる", "zh-CN": "关闭" },
  "hub.noticeCount": { ja: "最新{n}件", "zh-CN": "最新 {n} 条" },
  "hub.noticePinned": { ja: "固定のお知らせ", "zh-CN": "置顶公告" },
  "hub.noticeReadMore": { ja: "詳しく見る ›", "zh-CN": "查看详情 ›" },
  "hub.newsCount": { ja: "業界・アップデート", "zh-CN": "行业 · 更新" },
  "hub.newsSub": { ja: "AI動画業界の動きと、Xcondaの主な報道・イベント情報を集めました。", "zh-CN": "汇集 AI 视频行业动态，以及 Xconda 的主要报道和活动消息。" },
  "hub.blogCount": { ja: "制作のヒント", "zh-CN": "制作心得" },
  "hub.blogSub": { ja: "制作ノート、作業の流れの解説、インタビューをカードにまとめました。", "zh-CN": "用卡片整理了制作笔记、工作流程讲解和访谈。" },
  "hub.qnaCount": { ja: "今週の人気", "zh-CN": "本周热门" },
  "hub.qnaSub": { ja: "探している答えがなければ、メールでお問い合わせください。1営業日以内にお返事します。", "zh-CN": "没有找到想要的答案，请发邮件咨询。我们会在 1 个工作日内回复。" },
  "hub.qnaFull": { ja: "全文を見る", "zh-CN": "查看全文" },
  "common.share": { ja: "共有", "zh-CN": "分享" },
  "v.footer.desc": { ja: "AIで広告や動画を作る人のためのXcondaハブ。お知らせ、SNSのニュース、ツールの使い方、ブログ、Q&Aをひとつにまとめました。", "zh-CN": "为用 AI 制作广告和视频的人准备的 Xconda 中心。公告、SNS 新闻、工具指南、博客和 Q&A 都在这里。" },
  "v.footer.guide": { ja: "Xcondaハブ", "zh-CN": "Xconda 中心" },
  "v.footer.tools": { ja: "ツール", "zh-CN": "工具" },
  "v.footer.rights": { ja: "© 2026 Xconda. All rights reserved. · ガイドの内容は予告なく更新されます。", "zh-CN": "© 2026 Xconda. All rights reserved. · 指南内容可能随时更新，恕不另行通知。" },
  "v.footer.terms": { ja: "利用規約", "zh-CN": "使用条款" },
  "v.footer.privacy": { ja: "プライバシーポリシー", "zh-CN": "隐私政策" },
  "v.footer.refund": { ja: "返金ポリシー", "zh-CN": "退款政策" },
  "hub.floatingAsk": { ja: "AIに質問", "zh-CN": "问 AI" },
  "chat.open": { ja: "質問する", "zh-CN": "提问" },
  "chat.launcherHint": { ja: "ツールのおすすめ・制作の順番・Q&A", "zh-CN": "工具推荐 · 制作顺序 · Q&A" },
};

export function translate(key: string, lang: Lang): string {
  const e = DICT[key];
  if (!e) return key;
  return e[lang] ?? e.ko ?? key;
}

/* ------------------------------------------------------------------ *
 * 열거형(타입/그룹) 라벨 — 값(한국어)은 필터 키로 유지하고 표시만 번역.
 * ------------------------------------------------------------------ */
export const TYPE_LABELS: Record<string, Entry> = {
  notice: { ko: "공지", en: "Notice" },
  news: { ko: "뉴스", en: "News" },
  guide: { ko: "툴 사용법", en: "Guides" },
  blog: { ko: "블로그", en: "Blog" },
  faq: { ko: "Q&A", en: "Q&A" },
};

export const GROUP_LABELS: Record<string, Entry> = {
  전체: { ko: "전체", en: "All" },
  "핵심 스튜디오": { ko: "핵심 스튜디오", en: "Core Studios" },
  스토리보드: { ko: "스토리보드", en: "Storyboard" },
  "카메라 · 앵글": { ko: "카메라 · 앵글", en: "Camera · Angle" },
  "이미지 편집": { ko: "이미지 편집", en: "Image Editing" },
  "생성 · 보정": { ko: "생성 · 보정", en: "Generate · Enhance" },
};

export const CATEGORY_LABELS: Record<string, Entry> = {
  공지: { ko: "공지", en: "Notice" },
  점검: { ko: "점검", en: "Maintenance" },
  이벤트: { ko: "이벤트", en: "Event" },
  정책: { ko: "정책", en: "Policy" },
  시작하기: { ko: "시작하기", en: "Getting Started" },
  시나리오: { ko: "시나리오", en: "Scenario" },
  캐릭터: { ko: "캐릭터", en: "Character" },
  크레딧: { ko: "크레딧", en: "Credits" },
  사용법: { ko: "사용법", en: "How-to" },
  /* 뉴스 — 릴리스/타 SNS 채널 (Notion Category 값과 일치시키면 채널 필터로 동작) */
  Release: { ko: "릴리스", en: "Release" },
  릴리스: { ko: "릴리스", en: "Release" },
  X: { ko: "X", en: "X" },
  Threads: { ko: "Threads", en: "Threads" },
  YouTube: { ko: "YouTube", en: "YouTube" },
  Instagram: { ko: "Instagram", en: "Instagram" },
  "Naver Blog": { ko: "네이버 블로그", en: "Naver Blog" },
  "네이버 블로그": { ko: "네이버 블로그", en: "Naver Blog" },
  Notion: { ko: "Notion", en: "Notion" },
  SNS: { ko: "SNS", en: "Social" },
  뉴스: { ko: "뉴스", en: "News" },
  /* 블로그 */
  "제작 가이드": { ko: "제작 가이드", en: "Production guide" },
  워크플로우: { ko: "워크플로우", en: "Workflow" },
  튜토리얼: { ko: "튜토리얼", en: "Tutorial" },
  인터뷰: { ko: "인터뷰", en: "Interview" },
  인사이트: { ko: "인사이트", en: "Insight" },
};

const CHANGE_LABELS: Record<string, Entry> = {
  New: { ko: "신규", en: "New" },
  Improved: { ko: "개선", en: "Improved" },
  Fixed: { ko: "수정", en: "Fixed" },
};

export function typeLabel(type: string, lang: Lang): string {
  return TYPE_LABELS[type]?.[lang] ?? type;
}

export function groupLabel(group: string, lang: Lang): string {
  return GROUP_LABELS[group]?.[lang] ?? group;
}

export function categoryLabel(category: string, lang: Lang): string {
  return CATEGORY_LABELS[category]?.[lang] ?? category;
}

export function changeLabel(kind: string, lang: Lang): string {
  return CHANGE_LABELS[kind]?.[lang] ?? kind;
}

/* ------------------------------------------------------------------ *
 * 문서 <title> · 메타 설명 — 언어별 4종.
 * Google 번역이 <head> 문서는 바꾸지 않으므로 LanguageProvider 가
 * 목표 언어에 맞게 직접 갱신합니다.
 * ------------------------------------------------------------------ */
/**
 * 언어별 사이트 제목 · 설명 — 값은 `src/content/seo.js` (SITE_META) 한 곳에만 있습니다.
 * index.html 의 기본 메타(빌드 스크립트)와 앱 런타임이 같은 문구를 씁니다.
 */
export const META: Record<Target, { title: string; description: string }> = SITE_META;
