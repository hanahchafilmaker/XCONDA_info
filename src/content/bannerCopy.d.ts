export const BANNER_TITLE_MAX: number;
export const BANNER_SUB_MAX: number;
export function bannerCopy(entry?: {
  title?: string;
  summary?: string;
  bannerTitle?: string;
  bannerSubtitle?: string;
}): { title: string; subtitle: string };
