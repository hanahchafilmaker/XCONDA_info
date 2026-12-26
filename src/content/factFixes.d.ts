export const FACT_FIXES: { slug: string; from: string; to: string }[];
export function applyFactFixes<T extends { rows?: unknown[]; pages?: Record<string, unknown> }>(snapshot: T): T;
