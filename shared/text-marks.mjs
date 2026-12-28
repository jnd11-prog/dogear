// What can be marked and counted in a text without a model. The page uses it to draw the pauses and
// the repeated words, and the close reading uses it for its counts.

/** Start and end of every sentence. A line break ends one too, since notes often skip the period. */
export function sentences(text) {
  const out = [];
  for (const m of text.matchAll(/[^\n]+?(?:[.!?…]+["'”’)\]]*(?=\s|$)|(?=\n)|$)/g)) {
    if (/[\p{L}\p{N}]/u.test(m[0])) out.push([m.index, m.index + m[0].length]);
  }
  return out;
}

// Words too common to say anything when they repeat.
const COMMON = new Set(
  "a about after again all also am an and any are aren't as at back be because been before being but by came can can't come could couldn't did didn't do does doesn't doing don't down each even ever every for from get gets getting go goes going gone got had has have haven't having he he's her here him his how i i'd i'll i'm i've if in into is isn't it it's its just know like made make me might mine more most much my never no not now of off oh ok on one only or other our out over own really said same say see she she's should so some something still such than that that's the their them then there there's these they they're thing things think this those though through to told too two up us very was wasn't we we're went were weren't what when where which while who why will with won't would wouldn't yeah yes yet you you're your".split(
    " ",
  ),
);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’]*/gu;
const plain = (word) =>
  word
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/'s?$/, "");

/** Plain counts about the text. */
export function measure(text) {
  const list = (text.match(WORD) ?? []).map(plain);
  const counts = new Map();
  for (const w of list) if (w.length > 2 && !COMMON.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  const each = sentences(text).map(([a, b]) => (text.slice(a, b).match(WORD) ?? []).length);
  return {
    words: list.length,
    sentences: each.length,
    pauses: pauses(text).length,
    longest: Math.max(0, ...each),
    shortest: each.length ? Math.min(...each) : 0,
    repeated: [...counts]
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([word, count]) => ({ word, count })),
  };
}

const spans = (text, re) => [...text.matchAll(re)].map((m) => [m.index, m.index + m[0].length]);

/** Where the text stops for a moment: dashes, ellipses, semicolons and line breaks. */
export function pauses(text) {
  return spans(text, /[—–]|(?<=\s)--?(?=\s)|(?<=\w)--(?=\w)|\.{2,}|…|;|\n(?:[^\S\n]*\n)*/g).filter(
    ([, end]) => end < text.length,
  );
}

/** Every place one of these words stands. The words come from measure().repeated. */
export function repeats(text, words) {
  const wanted = new Set(words);
  return spans(text, WORD).filter(([a, b]) => wanted.has(plain(text.slice(a, b))));
}
