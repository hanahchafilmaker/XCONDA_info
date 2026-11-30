/**
 * `src/content/currentGuides.js` (현재 가이드 색인 정책 · 주소 · 메타) 의 타입 선언.
 * 구현은 `.js` 한 곳에만 두고, TypeScript 쪽에는 이 선언만 제공합니다.
 */

export const CURRENT_GUIDES_DIR: string;
export const CURRENT_GUIDE_LANGS: { folder: "ko" | "en" | "ja" | "zh"; code: "ko" | "en" | "ja" | "zh" }[];

export function currentGuideUrl(siteUrl: string, folder: string, slug?: string): string;
export function currentGuideAlternates(
  siteUrl: string,
  slug?: string,
  folders?: string[]
): { hreflang: string; href: string }[];
export function currentGuideSitemapEntries(
  siteUrl: string,
  manifest: { updated?: string; docs?: { lang: string; slug: string }[] } | null
): { loc: string; lastmod?: string }[];
export function guideDescription(raw: unknown, max?: number): string;
export function currentGuideImage(siteUrl: string, folder: string, override?: string): string;
export function currentGuideHeadTags(input: {
  siteUrl: string;
  folder: string;
  slug?: string;
  title: string;
  description?: string;
  updated?: string;
  folders?: string[];
  image?: string;
}): string;
export function currentGuideJsonLd(input: {
  siteUrl?: string;
  folder?: string;
  url: string;
  name: string;
  description?: string;
  image?: string;
  updated?: string;
  steps?: { name: string; text?: string }[];
}): Record<string, unknown>;
