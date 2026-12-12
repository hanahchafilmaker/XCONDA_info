import type { Block, Rich } from "./types";

export function richPlainText(rich: Rich): string;
export function blocksToChatChunks(blocks: Block[], options?: { maxChunk?: number }): string[];
export function pickRelevantChunks(
  question: string,
  chunks: string[],
  options?: { limit?: number; maxChars?: number },
): string[];
export function stripMasterPackMentions(text: string, question?: string): string;
export function buildAiAnswerText(
  summary: string,
  question: string,
  chunks: string[],
  options?: { maxChars?: number },
): string;
