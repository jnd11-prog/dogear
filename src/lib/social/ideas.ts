import { FEELING_WORDS } from "../journal-prompts";

/** Quick ways to say what a book was about, instead of scoring it. A fixed list, so they add up. */
export const THEMES = [
  "family",
  "love",
  "friendship",
  "growing up",
  "home",
  "loneliness",
  "grief",
  "memory",
  "identity",
  "the body",
  "faith",
  "power",
  "money",
  "work",
  "justice",
  "war",
  "nature",
  "escape",
  "ambition",
  "secrets",
];
/** The same words the journal uses. */
export const FEELINGS = FEELING_WORDS;
export const MAX_THEMES = 5;
export const MAX_FEELINGS = 3;

/** Why someone can be reported. The database checks the same list (schema.ts). */
export const REASONS = ["harassment", "hate", "sexual", "spam", "other"] as const;
export type Reason = (typeof REASONS)[number];

export const isTheme = (s: unknown): s is string => typeof s === "string" && THEMES.includes(s);

/** "family, home and grief" */
export const listed = (words: string[]) =>
  words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
