import type { EntryCard, ProfilePage } from "./store";

const by = { handle: "example", name: "Robin Example" };

type Row = {
  title: string;
  author: string;
  cover: number;
  readOn: string;
  themes: string[];
  feelings?: string[];
  passOn?: boolean;
  review?: string;
};
// Invented picks and reviews, so people can see a profile before they make one.
const BOOKS: Row[] = [
  {
    title: "Pachinko",
    author: "Min Jin Lee",
    cover: 8044605,
    readOn: "2026-12-14",
    themes: ["family", "home", "money"],
    feelings: ["tender", "homesick"],
    passOn: true,
    review:
      "Four generations, and I still wanted more of Sunja. I called my grandmother after the last chapter.",
  },
  {
    title: "Severance",
    author: "Ling Ma",
    cover: 10622831,
    readOn: "2026-11-30",
    themes: ["work", "memory", "home"],
    feelings: ["restless", "seen"],
    passOn: true,
    review: "She keeps going to the office after the world ends. I read it on the subway to work.",
  },
  {
    title: "Convenience Store Woman",
    author: "Sayaka Murata",
    cover: 10286242,
    readOn: "2026-11-08",
    themes: ["work", "identity"],
    feelings: ["seen"],
    passOn: true,
  },
  {
    title: "Klara and the Sun",
    author: "Kazuo Ishiguro",
    cover: 10648686,
    readOn: "2026-10-19",
    themes: ["loneliness", "love"],
  },
  {
    title: "Beloved",
    author: "Toni Morrison",
    cover: 8261367,
    readOn: "2026-09-27",
    themes: ["memory", "family", "grief"],
    feelings: ["wrecked"],
    passOn: true,
  },
  {
    title: "Brooklyn",
    author: "Colm Tóibín",
    cover: 5722548,
    readOn: "2026-08-16",
    themes: ["home", "love"],
    feelings: ["homesick"],
    passOn: true,
  },
  {
    title: "Normal People",
    author: "Sally Rooney",
    cover: 8794265,
    readOn: "2026-07-22",
    themes: ["love", "growing up"],
    feelings: ["restless"],
    review: "Everyone needed to have one conversation.",
  },
  {
    title: "Minor Feelings",
    author: "Cathy Park Hong",
    cover: 9298725,
    readOn: "2026-06-11",
    themes: ["identity", "family"],
    feelings: ["seen", "angry"],
    passOn: true,
  },
  {
    title: "White Teeth",
    author: "Zadie Smith",
    cover: 14896222,
    readOn: "2026-05-02",
    themes: ["family", "identity"],
    feelings: ["lighter"],
  },
  {
    title: "Things Fall Apart",
    author: "Chinua Achebe",
    cover: 14553587,
    readOn: "2026-03-15",
    themes: ["power", "home"],
    passOn: true,
  },
];

const tally = (words: string[]) =>
  [...new Set(words)]
    .map((name) => ({ name, n: words.filter((w) => w === name).length }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

const entries: EntryCard[] = BOOKS.map((b, i) => ({
  id: -1 - i,
  workId: -1 - i,
  kind: "book",
  title: b.title,
  author: b.author,
  cover: b.cover,
  year: null,
  url: null,
  site: null,
  status: "read",
  themes: b.themes,
  feelings: b.feelings ?? [],
  passOn: b.passOn ?? false,
  review: b.review ?? "",
  spoilers: false,
  readOn: b.readOn,
  loggedAt: `${b.readOn}T12:00:00.000Z`,
  favorite: i === 0 || i === 1 || i === 4 || i === 7,
  by,
  likes: b.review ? 3 - (i % 3) : 0,
  liked: false,
}));

export const exampleProfile = (tab: ProfilePage["tab"]): ProfilePage => {
  return {
    ...by,
    bio: "Reads on the subway. Cries at the good parts.",
    relation: "none",
    open: true,
    stats: { read: entries.length, thisYear: entries.length, articles: 0, want: 0, friends: 2 },
    themes: tally(entries.flatMap((e) => e.themes)).slice(0, 6),
    feelings: tally(entries.flatMap((e) => e.feelings)).slice(0, 4),
    favorites: entries.filter((e) => e.favorite),
    gold: [{ name: "Ben Example" }, { name: "Mia Example" }],
    match: { books: 7, themes: ["family", "home"] },
    tab,
    entries: tab === "reviews" ? entries.filter((e) => e.review) : tab === "read" ? entries : [],
    more: false,
  };
};
