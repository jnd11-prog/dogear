import { z } from "zod";
import { MAX_CHARS } from "../../shared/limits.mjs";

/** The journal lives in the reader's browser. Nothing here talks to a server. */
export const STORAGE_KEY = "dogear-journal";
const RECENT_DAYS = 90;
const MIN_SIDE = 3; // entries needed on each side before we call anything a change
const MIN_SHIFT = 0.25;

const isRealDay = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d);
};

const themeSchema = z.object({
  name: z.string().trim().toLowerCase().min(1).max(40),
  /** The reader's own words that show the theme. Null when they added the theme by hand. */
  quote: z.string().max(200).nullable(),
});

const entrySchema = z.object({
  id: z.string().min(1).max(64),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealDay),
  kind: z.enum(["read", "wrote"]),
  title: z.string().max(300),
  author: z.string().max(200),
  text: z.string().max(MAX_CHARS),
  themes: z.array(themeSchema).max(12),
  feeling: z.enum(["loved", "fine", "no"]).nullable(),
  /** Open Library cover id. Optional, so journals saved before covers still open. */
  cover: z.number().int().positive().optional(),
});

export type Theme = z.infer<typeof themeSchema>;
export type Entry = z.infer<typeof entrySchema>;

const fileSchema = z.object({
  dogear: z.literal("journal"),
  version: z.literal(1),
  entries: z.array(entrySchema),
});

export const toFile = (entries: Entry[]) =>
  JSON.stringify({ dogear: "journal", version: 1, entries }, null, 2);

/** Reads a saved or exported journal. Returns null if it isn't one, so callers never overwrite with junk. */
export function fromFile(json: string): Entry[] | null {
  try {
    const parsed = fileSchema.safeParse(JSON.parse(json));
    return parsed.success ? sortEntries(parsed.data.entries) : null;
  } catch {
    return null;
  }
}

/** Newest first. */
export const sortEntries = (entries: Entry[]) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

/** Adds imported entries. An entry already here wins over the copy in the file. */
export function merge(current: Entry[], incoming: Entry[]) {
  const byId = new Map(incoming.map((e) => [e.id, e]));
  for (const e of current) byId.set(e.id, e);
  return sortEntries([...byId.values()]);
}

/** Today where the reader is, not in UTC. */
export function localDay(d = new Date()) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function daysBefore(day: string, days: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

const has = (e: Entry, theme: string) => e.themes.some((t) => t.name === theme);

export function themeCounts(entries: Entry[]) {
  const counts = new Map<string, number>();
  for (const e of entries)
    for (const name of new Set(e.themes.map((t) => t.name)))
      counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every month from the first entry to the last, at most `max`, ending with the latest. */
export function monthsOf(entries: Entry[], max = 12) {
  if (!entries.length) return [];
  const all = entries.map((e) => e.date.slice(0, 7)).sort();
  const months: string[] = [];
  let [y, m] = all.at(-1)!.split("-").map(Number) as [number, number];
  while (months.length < max) {
    const month = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
    if (month < all[0]!) break;
    months.unshift(month);
    if (--m === 0) [y, m] = [y - 1, 12];
  }
  return months;
}

type Count = { hits: number; of: number };
export type Change = { theme: string; now: Count; before: Count };
export type Insights = {
  /** How many more entries each side needs before changes can be shown. Both 0 when ready. */
  need: { recent: number; earlier: number };
  rising: Change[];
  fading: Change[];
  /** Written about at least twice and never read about. */
  unread: { theme: string; times: number }[];
  loves: { theme: string; loved: number; of: number }[];
};

/** Counting only, no AI, so every sentence on the page can be traced to entries. */
export function insights(entries: Entry[], today = localDay()): Insights {
  // An entry nobody has found themes for says nothing about a theme being absent.
  const told = entries.filter((e) => e.themes.length > 0 && e.date <= today);
  const cut = daysBefore(today, RECENT_DAYS);
  const recent = told.filter((e) => e.date > cut);
  const earlier = told.filter((e) => e.date <= cut);
  const need = {
    recent: Math.max(0, MIN_SIDE - recent.length),
    earlier: Math.max(0, MIN_SIDE - earlier.length),
  };
  const names = themeCounts(told).map((t) => t.name);
  const count = (list: Entry[], theme: string) => list.filter((e) => has(e, theme)).length;

  const shifts =
    need.recent || need.earlier
      ? []
      : names.map((theme) => {
          const now = { hits: count(recent, theme), of: recent.length };
          const before = { hits: count(earlier, theme), of: earlier.length };
          return { theme, now, before, shift: now.hits / now.of - before.hits / before.of };
        });
  const top = (dir: 1 | -1) =>
    shifts
      .filter((s) => s.shift * dir >= MIN_SHIFT && (dir > 0 ? s.now : s.before).hits >= 2)
      .sort((a, b) => (b.shift - a.shift) * dir)
      .slice(0, 2)
      .map(({ theme, now, before }) => ({ theme, now, before }));

  const read = told.filter((e) => e.kind === "read");
  const wrote = told.filter((e) => e.kind === "wrote");
  const rated = read.filter((e) => e.feeling);
  return {
    need,
    rising: top(1),
    fading: top(-1),
    unread: names
      .map((theme) => ({ theme, times: count(wrote, theme) }))
      .filter((t) => t.times >= 2 && count(read, t.theme) === 0)
      .sort((a, b) => b.times - a.times)
      .slice(0, 2),
    loves: names
      .map((theme) => ({
        theme,
        loved: rated.filter((e) => e.feeling === "loved" && has(e, theme)).length,
        of: count(rated, theme),
      }))
      .filter((t) => t.of >= 3 && t.loved / t.of >= 2 / 3)
      .slice(0, 2),
  };
}
