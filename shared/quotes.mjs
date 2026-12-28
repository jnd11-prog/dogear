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

const isWordChar = (c) => c !== undefined && /[\p{L}\p{N}]/u.test(c);

/**
 * Finds `quote` in `text` and returns the writer's exact words, or null if it isn't there.
 * Forgives case, curly quotes, dashes and spacing. Never forgives a changed, added or missing word.
 */
export function verifyQuote(text, quote) {
  if (typeof text !== "string" || typeof quote !== "string") return null;
  const needle = fold(quote)
    .out.replace(/^[\s"'.…]+|[\s"'.…,;:]+$/g, "");
  if (needle.split(" ").filter((w) => /[\p{L}\p{N}]/u.test(w)).length < MIN_QUOTE_WORDS) return null;
  if (needle.length > MAX_QUOTE_CHARS) return null;
  const { out, at } = fold(text);
  for (let i = out.indexOf(needle); i !== -1; i = out.indexOf(needle, i + 1)) {
    const end = i + needle.length;
    // Whole words only: "he art" must not match inside "the artist".
    if (isWordChar(needle[0]) && isWordChar(out[i - 1])) continue;
    if (isWordChar(needle.at(-1)) && isWordChar(out[end])) continue;
    return text.slice(at[i], at[end - 1] + 1).replace(/\s+/g, " ");
  }
  return null;
}
