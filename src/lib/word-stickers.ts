// Turns a text into stickers. A word keeps its first and last letter and trades the ones between
// for shapes, one square a letter. The same word always gets the same sticker, so what repeats
// shows up as a pattern. Nothing here reads meaning: it only looks at spelling and length.

const COLORS = ["red", "orange", "yellow", "green", "pink", "teal", "blue", "wine"] as const;
const SHAPES = ["dots", "bar", "spot", "check", "half"] as const;

export type Sticker =
  | {
      kind: "word";
      word: string;
      /** Where it stands in the text. */
      from: number;
      to: number;
      first: string;
      last: string;
      /** How many squares the shape covers. */
      middle: number;
      shape: (typeof SHAPES)[number];
      color: (typeof COLORS)[number];
      second: (typeof COLORS)[number];
    }
  | { kind: "stop"; from: number; to: number; size: "small" | "big" }
  | { kind: "break"; from: number; to: number };

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
};

/** Words, stops and line breaks, in order. A dash, an ellipsis or a semicolon is a big stop. */
export function stickers(text: string): Sticker[] {
  const out: Sticker[] = [];
  const parts =
    /([\p{L}\p{N}][\p{L}\p{M}\p{N}'’]*)|(\s*\n\s*)|([—–;…]|\.{2,}|(?<=\s)--?(?=\s)|--)|([.,!?:])/gu;
  for (const m of text.matchAll(parts)) {
    const from = m.index;
    const to = from + m[0].length;
    if (m[1]) {
      const word = m[1].normalize("NFC");
      const letters = [...word];
      const h = hash(word.toLowerCase().replace(/’/g, "'"));
      const color = h % COLORS.length;
      const step = 1 + (Math.floor(h / 8) % (COLORS.length - 1));
      out.push({
        kind: "word",
        word,
        from,
        to,
        first: letters[0]!,
        last: letters.length > 1 ? letters.at(-1)! : "",
        middle: Math.max(0, letters.length - 2),
        shape: SHAPES[Math.floor(h / 64) % SHAPES.length]!,
        color: COLORS[color]!,
        second: COLORS[(color + step) % COLORS.length]!,
      });
    } else if (m[2]) out.push({ kind: "break", from, to });
    else out.push({ kind: "stop", from, to, size: m[3] ? "big" : "small" });
  }
  return out;
}

/** About how many squares the stickers need with the gaps between them. */
export const squares = (list: Sticker[]) =>
  list.reduce(
    (n, s) => n + (s.kind === "word" ? [...s.word].length + 0.5 : s.kind === "stop" ? 1.3 : 3),
    0,
  );
