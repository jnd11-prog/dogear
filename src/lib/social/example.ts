import type { EntryCard, ProfilePage } from "./store";

const by = { handle: "example", name: "Robin Example" };

type Row = [
  title: string,
  author: string,
  cover: number | null,
  rating: number,
  readOn: string,
  review?: string,
];
// Invented ratings and reviews, so people can see a profile before they make one.
const BOOKS: Row[] = [
  [
    "Pachinko",
    "Min Jin Lee",
    8044605,
    10,
    "2026-12-14",
    "Four generations, and I still wanted more of Sunja. I called my grandmother after the last chapter.",
  ],
  [
    "Severance",
    "Ling Ma",
    10622831,
    9,
    "2026-11-30",
    "She keeps going to the office after the world ends. I read it on the subway to work.",
  ],
  ["Convenience Store Woman", "Sayaka Murata", 10286242, 8, "2026-11-08"],
  ["Klara and the Sun", "Kazuo Ishiguro", 10648686, 7, "2026-10-19"],
  ["Beloved", "Toni Morrison", 8261367, 10, "2026-09-27"],
  ["Brooklyn", "Colm Tóibín", 5722548, 8, "2026-08-16"],
  [
    "Normal People",
    "Sally Rooney",
    8794265,
    6,
    "2026-07-22",
    "Everyone needed to have one conversation.",
  ],
  ["Minor Feelings", "Cathy Park Hong", 9298725, 9, "2026-06-11"],
  ["White Teeth", "Zadie Smith", 14896222, 8, "2026-05-02"],
  ["Things Fall Apart", "Chinua Achebe", 14553587, 9, "2026-03-15"],
];

const entries: EntryCard[] = BOOKS.map(([title, author, cover, rating, readOn, review], i) => ({
  id: -1 - i,
  workId: -1 - i,
  kind: "book",
  title,
  author,
  cover,
  year: null,
  url: null,
  site: null,
  status: "read",
  rating,
  review: review ?? "",
  spoilers: false,
  readOn,
  loggedAt: `${readOn}T12:00:00.000Z`,
  favorite: i === 0 || i === 1 || i === 4 || i === 7,
  by,
  likes: review ? 3 - (i % 3) : 0,
  liked: false,
}));

export const exampleProfile = (tab: ProfilePage["tab"]): ProfilePage => {
  const ratings = Array<number>(10).fill(0);
  for (const e of entries) ratings[e.rating! - 1]!++;
  return {
    ...by,
    bio: "Reads on the subway. Cries at the good parts.",
    relation: "none",
    open: true,
    stats: { read: entries.length, thisYear: entries.length, articles: 0, want: 0, friends: 2 },
    ratings,
    favorites: entries.filter((e) => e.favorite),
    gold: [{ name: "Ben Example" }, { name: "Mia Example" }],
    match: { percent: 86, shared: 7 },
    tab,
    entries: tab === "reviews" ? entries.filter((e) => e.review) : tab === "read" ? entries : [],
    more: false,
  };
};
