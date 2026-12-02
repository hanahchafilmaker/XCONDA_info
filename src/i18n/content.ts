import type { Entry, Tool } from "../content/types";
import type { Lang } from "./dict";
import { normalizeBrandEntry } from "../content/brand";

/**
 * Keep the source object intact so another language can be selected without
 * fetching or rebuilding the content again.
 */
export function localizeEntry(entry: Entry, lang: Lang): Entry {
  // 노션 원문 · 캐시 · 샘플 어디서 왔든 화면에 나가는 문구는 공식 표기로 맞춥니다.
  // (정규화는 URL · 파일 이름 · Slug · 기술 식별자를 보존합니다.)
  const normalized = normalizeBrandEntry(entry);
  const translated = normalized.translations?.[lang];
  return translated ? { ...normalized, ...translated } : normalized;
}

export function localizeTool(tool: Tool, lang: Lang): Tool {
  const translated = tool.translations?.[lang];
  return translated ? { ...tool, ...translated } : tool;
}
