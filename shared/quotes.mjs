// Receipts: every "why" comes with a quote from the reader's own writing, and the
// quote is only shown if it really is in there. Used by the web app, the Lambda and the eval.

export const MIN_QUOTE_WORDS = 3;
export const MAX_QUOTE_CHARS = 160;

const SAME = { "‘": "'", "’": "'", "“": '"', "”": '"', "—": "-", "–": "-" };

/** Lowercase, straighten punctuation and collapse spaces, remembering where each character came from. */
function fold(text) {
  let out = "";
  const at = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/\s/.test(c)) {
      if (out === "" || out.endsWith(" ")) continue;
      out += " ";
      at.push(i);
      continue;
    }
    const low = (SAME[c] ?? c).toLowerCase();
    // A few letters grow when lowercased; keep those as they are so positions stay aligned.
    out += low.length === 1 ? low : c;
    at.push(i);
  }
  return { out, at };
}

function splitsWord(text, offset) {
  // Keep UTF-16 offsets for slicing, but let each side include a full code point.
  const left = text.slice(Math.max(0, offset - 2), offset);
  const right = text.slice(offset, offset + 2);
  return /[\p{L}\p{N}\p{M}]$/u.test(left) && /^[\p{L}\p{N}\p{M}]/u.test(right);
}

const words = (s) => s.split(" ").filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** Every place `quote` stands in `text` as whole words, as [start, end] positions. */
export function findSpans(text, quote, { max = 1 } = {}) {
  if (typeof text !== "string" || typeof quote !== "string") return [];
  const needle = fold(quote).out.replace(/^[\s"'.…]+|[\s"'.…,;:]+$/g, "");
  if (!words(needle) || needle.length > MAX_QUOTE_CHARS) return [];
  const { out, at } = fold(text);
  const spans = [];
  for (
    let i = out.indexOf(needle);
    i !== -1 && spans.length < max;
    i = out.indexOf(needle, i + 1)
  ) {
    const end = i + needle.length;
    // Whole words only: "he art" must not match inside "the artist".
    if (splitsWord(out, i) || splitsWord(out, end)) continue;
    spans.push([at[i], at[end - 1] + 1]);
  }
  return spans;
}

/**
 * Finds `quote` in `text` and returns the writer's exact words, or null if it isn't there.
 * Forgives case, curly quotes, dashes and spacing. Never forgives a changed, added or missing word.
 */
export function verifyQuote(text, quote) {
  const [span] = findSpans(text, quote);
  if (!span || words(fold(quote).out) < MIN_QUOTE_WORDS) return null;
  return text.slice(...span).replace(/\s+/g, " ");
}
