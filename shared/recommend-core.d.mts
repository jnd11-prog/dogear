import type { Book } from "./open-books.mjs";

export type Mode = "mirror" | "challenge" | "surprise";
export type Ask = (prompt: {
  name: string;
  instructions: string;
  text: string;
  schema: Record<string, unknown>;
}) => Promise<unknown>;
export const DEFAULT_MODEL: string;
export const MIN_CHARS: number;
export const MAX_CHARS: number;
export const MAX_EXCLUDE: number;
export function recommend(
  input: { text: string; mode: Mode; exclude?: string[] },
  deps: { ask: Ask; fetchImpl?: typeof fetch; random?: () => number },
): Promise<{
  themes: string[];
  voice: string;
  trend: { id: string; label: string };
  picks: { book: Book; why: string }[];
  subjects: string[];
  writers: { name: string; place: string }[];
  candidates: Book[];
}>;
