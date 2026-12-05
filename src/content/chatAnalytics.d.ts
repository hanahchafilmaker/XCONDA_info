export type ChatEntryPoint =
  | "hero_button"
  | "hero_example"
  | "floating_button"
  | "header_button"
  | "direct_link"
  | "tool_guide";

export type ChatInputSource =
  | "example_chip"
  | "hero_example"
  | "direct_link_prefill"
  | "beginner_guide"
  | "follow_up_chip"
  | "typed";

export type ChatSourceKind = "tool" | "guide" | "notice" | "faq" | "manual";

export interface ChatMetricRecord {
  event: "ai_guide_open" | "ai_guide_first_question" | "ai_guide_source_click";
  params: Record<string, string | boolean>;
}

export interface ChatAnalyticsInstance {
  readonly sessionId: string;
  readonly events: ChatMetricRecord[];
  trackOpen(opts?: { entryPoint?: ChatEntryPoint; lang?: string }): ChatMetricRecord;
  trackFirstQuestion(opts?: { inputSource?: ChatInputSource; lang?: string; entryPoint?: ChatEntryPoint }): ChatMetricRecord | null;
  trackSourceClick(opts?: { sourceKind?: ChatSourceKind; sourceSlug?: string; sourceLang?: string; lang?: string }): ChatMetricRecord;
  reset(): void;
}

export declare function createChatAnalytics(win?: Window | null): ChatAnalyticsInstance;
export declare function trackChatOpen(opts?: { entryPoint?: ChatEntryPoint; lang?: string }): ChatMetricRecord;
export declare function trackChatFirstQuestion(opts?: { inputSource?: ChatInputSource; lang?: string; entryPoint?: ChatEntryPoint }): ChatMetricRecord | null;
export declare function trackChatSourceClick(opts?: { sourceKind?: ChatSourceKind; sourceSlug?: string; sourceLang?: string; lang?: string }): ChatMetricRecord;
export declare function resetChatAnalyticsForTest(): void;
