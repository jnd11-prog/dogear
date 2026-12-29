import type { Ask } from "./recommend-core.mjs";
import type { Measure, Span } from "./text-marks.mjs";

export type Pattern = {
  device: string;
  /** What was found, in a few words. */
  point: string;
  note: string;
  /** `wrote` said the plain way, or empty. */
  instead: string;
  wrote: string;
  theme: string;
  marks: Span[];
};
export type Code = { name: string; means: string; passages: number; sentences: number };
export type Reading = {
  care: false;
  patterns: Pattern[];
  /** The pattern the page opens on. */
  opens: number;
  themes: Code[];
  headline: string;
  /** The four blanks of the thesis sentence, or null when one is missing. */
  thesis: {
    opener: "they say" | "I used to think" | "someone might reasonably think";
    they: string;
    say: string;
    because: string;
    matters: string;
  } | null;
  question: string;
  measure: Measure;
  /** Quotes the model gave that aren't in the text. */
  dropped: number;
};

/** Reads better than the default model and costs about the same. */
export const CLOSE_MODEL: string;
export const DEVICES: string[];
export const MAX_PATTERNS: number;
export const MAX_THEMES: number;
export const READING_SCHEMA: Record<string, unknown>;
export function readingInstructions(text?: string): string;
export function checkReading(raw: unknown, text: string): Omit<Reading, "care" | "measure">;
export function closeRead(
  text: string,
  options: { ask: Ask },
): Promise<Reading | { care: true } | null>;
