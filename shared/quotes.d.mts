export const MIN_QUOTE_WORDS: number;
export const MAX_QUOTE_CHARS: number;
export function verifyQuote(text: string, quote: unknown): string | null;

/** Every place `quote` stands in `text` as whole words, as [start, end] positions. */
export function findSpans(
  text: unknown,
  quote: unknown,
  options?: { max?: number },
): [number, number][];
