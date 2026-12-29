import type { Entry } from "./journal";

/**
 * Questions that ask for one small, exact thing. "What did you think?" gets "it was good". A page, a
 * room or a person gets a memory, and the feeling comes with it.
 */
const READ = [
  (t: string) => `Which line from ${t} are you still carrying around? Get as close as you can.`,
  (t: string) => `Who did ${t} make you miss?`,
  (t: string) => `Where were you when ${t} got to you? What was in the room?`,
  (t: string) => `What did ${t} know about you that you hadn't told anyone?`,
  (t: string) => `When did you have to put ${t} down for a minute?`,
  (t: string) => `Who would you hand ${t} to, and what would you be trying to tell them?`,
  (t: string) => `Who in ${t} did you want to argue with? Say it to them here.`,
];
const DISLIKED = [
  (t: string) => `Where did ${t} lose you? Be as petty as you like.`,
  (t: string) => `What did you want ${t} to be instead?`,
  (t: string) => `What did ${t} get wrong that you know from your own life?`,
];
const WROTE = [
  () => "What did you almost say today?",
  () => "Pick one thing in the room with you. How did it get there?",
  () => "Who do you want to tell something to, and what stops you?",
  () => "What did you throw away lately that you still think about?",
  () => "What does someone in your family say all the time? Who said it first?",
  () => "What were you doing the last time you lost track of the hour?",
  () => "What small thing went right today, and who saw it?",
];

/** The question for this entry. `turn` counts up each time the reader asks for another. */
export function promptFor(entry: Pick<Entry, "kind" | "title" | "feeling">, turn: number) {
  const list = entry.kind === "wrote" ? WROTE : entry.feeling === "no" ? DISLIKED : READ;
  const title = entry.title.trim();
  return list[turn % list.length]!(title && title.length <= 60 ? title : "this book");
}

export const FEELING_WORDS = [
  "homesick",
  "seen",
  "restless",
  "angry",
  "tender",
  "jealous",
  "lighter",
  "wrecked",
];

const opener = (kind: Entry["kind"], word: string) =>
  kind === "read" ? `It left me feeling ${word} because ` : `I feel ${word} because `;
const OPENER = /(?:It left me feeling|I feel) \S+ because $/;

/** Starts a sentence with the feeling. A starter nobody has finished yet is swapped, never stacked. */
export function startWith(text: string, kind: Entry["kind"], word: string) {
  const kept = text.replace(OPENER, "").trimEnd();
  return kept ? `${kept}\n${opener(kind, word)}` : opener(kind, word);
}
/** An unfinished starter isn't something the reader said. */
export const withoutStarter = (text: string) => `${text.trimEnd()} `.replace(OPENER, "").trim();
