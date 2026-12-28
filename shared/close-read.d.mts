import type { Ask } from "./recommend-core.mjs";

export type Span = [start: number, end: number];
export type Pattern = { device: string; note: string; theme: string; marks: Span[] };
export type Code = { name: string; means: string; passages: number; sentences: number };
export type Measure = {
  words: number;
  sentences: number;
  longest: number;
  shortest: number;
  repeated: { word: string; count: number }[];
};
export type Reading = {
  care: false;
  patterns: Pattern[];
  themes: Code[];
  claim: string;
  other: string;
  question: string;
  measure: Measure;
  /** Quotes the model gave that aren't in the text. */
  dropped: number;
};

export const DEVICES: string[];
export const MAX_PATTERNS: number;
export const MAX_THEMES: number;
export const READING_SCHEMA: Record<string, unknown>;
export function readingInstructions(): string;
export function sentences(text: string): Span[];
export function measure(text: string): Measure;
export function checkReading(raw: unknown, text: string): Omit<Reading, "care" | "measure">;
export function closeRead(
  text: string,
  options: { ask: Ask },
): Promise<Reading | { care: true } | null>;
