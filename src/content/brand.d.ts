/** `src/content/brand.js` — 사용자 노출 문구의 브랜드 표기를 한 곳에서 정규화합니다. */
import type { Block } from "./types";

/** 공식 표기 — 대문자 X 만 씁니다. */
export const BRAND_NAME: "Xconda";

/** 낱말 단위로 XCONDA/XConda/xconda → Xconda. 보호 식별자·URL·파일 이름은 그대로 둡니다. */
export function normalizeBrandText(value: unknown): string;
/** 보호 대상(주소 · 파일 이름 · 기술 식별자)을 공백으로 지운 문자열 */
export function stripProtectedBrandTokens(value: unknown): string;
/** 남은 옛 표기 목록(공식 `Xconda` · 보호 대상 제외) — 스냅샷·산출물 감사용 */
export function findLegacyBrandCase(value: unknown): string[];

export function normalizeBrandRich<T>(rich: T): T;
export function normalizeBrandLegacyRich<T>(value: T): T;
export function normalizeBrandLegacyBlock<T>(block: T): T;
export function normalizeBrandPageMap<T>(pageMap: T): T;
export function normalizeBrandPages<T>(pages: T): T;
export function normalizeBrandBlock(block: Block): Block;
export function normalizeBrandBlocks(blocks: Block[]): Block[];
export function normalizeBrandEntry<T>(entry: T): T;
export function normalizeBrandRow<T>(row: T): T;
export function normalizeBrandTranslations<T>(dict: T): T;
export function normalizeBrandTranslationsMap<T>(translations: T): T;