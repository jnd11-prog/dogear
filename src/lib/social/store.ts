import type { ImportRow, Status } from "./goodreads";
import type { Reason } from "./ideas";
import { HANDLE, RESERVED, articleUrl, bookKey, cleanHandle } from "./works";
import { cleanAsName, cleanAsReview } from "./kind";

/**
 * Everything dogear keeps about accounts, in one place. Each function takes the viewer's id, and
 * every read of someone else's shelf goes through sees(), so privacy is decided in the query.
 */
// Rows come straight from SQL, so their shape is only known where each query is written.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
export type Db = (sql: string, params?: unknown[]) => Promise<Row[]>;

export type Visibility = "public" | "friends" | "private";
export type Person = { handle: string; name: string };
export type Me = Person & { bio: string; visibility: Visibility; inviteCode: string };
export type Work = {
  workId: number;
  kind: "book" | "article";
  title: string;
  author: string;
  year: number | null;
  cover: number | null;
  url: string | null;
  site: string | null;
};
export type EntryCard = Work & {
  id: number;
  status: Status;
  themes: string[];
  feelings: string[];
  /** The reader would hand it to a friend. */
  passOn: boolean;
  review: string;
  spoilers: boolean;
  readOn: string | null;
  loggedAt: string;
  favorite: boolean;
  by: Person;
  likes: number;
  liked: boolean;
};
/** What two readers have in common: books on both shelves, and themes they both keep picking. */
export type Match = { books: number; themes: string[] };
export type Count = { name: string; n: number };
export type Relation = "self" | "friends" | "asked" | "asked-you" | "blocked" | "none";

/** A message that's safe to show to the reader as it is. */
export class Say extends Error {}

export const PAGE = 48;
const FEED_PAGE = 30;
const MAX_ENTRIES = 20_000;
const MAX_OPEN_ASKS = 50;
const MAX_REPORTS_A_DAY = 10;

/** True when `viewer` may see the shelf of the profile aliased `p`. */
const sees = (p: string, viewer: string) => `(${p}.user_id = ${viewer}::text
  or (not ${apart(`${p}.user_id`, `${viewer}::text`)} and (${p}.visibility = 'public'
    or (${p}.visibility = 'friends' and ${areFriends(`${p}.user_id`, `${viewer}::text`)}))))`;

/** True when either one has blocked the other. */
const apart = (a: string, b: string) => `exists (select 1 from block x
  where (x.blocker = ${a} and x.blocked = ${b}) or (x.blocker = ${b} and x.blocked = ${a}))`;

const areFriends = (a: string, b: string) => `exists (select 1 from friendship f where f.accepted
  and ((f.asker = ${a} and f.answerer = ${b}) or (f.asker = ${b} and f.answerer = ${a})))`;

const CARD = `e.id, e.status, e.themes, e.feelings, e.pass_on as "passOn", e.review, e.spoilers, e.read_on::text as "readOn",
  e.logged_at as "loggedAt", e.favorite, w.id as "workId", w.kind, w.title, w.author, w.year,
  w.cover, w.url, w.site, p.handle, p.name,
  (select count(*)::int from entry_like l where l.entry_id = e.id) as likes,
  exists (select 1 from entry_like l where l.entry_id = e.id and l.user_id = $1::text) as liked`;
const WORK = `w.id as "workId", w.kind, w.title, w.author, w.year, w.cover, w.url, w.site`;
const FROM = `from entry e join work w on w.id = e.work_id join profile p on p.user_id = e.user_id`;

const card = ({ handle, name, loggedAt, ...r }: Row) =>
  ({
    ...r,
    loggedAt: new Date(loggedAt).toISOString(),
    by: { handle, name },
  }) as EntryCard;

// ---- Profiles ----

const code = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(12)),
    (n) => "abcdefghjkmnpqrstuvwxyz23456789"[n % 31],
  ).join("");

const ME = `handle, name, bio, visibility, invite_code as "inviteCode"`;

export async function getMe(db: Db, userId: string) {
  const [row] = await db(`select ${ME} from profile where user_id = $1`, [userId]);
  return (row as Me | undefined) ?? null;
}

export type ProfileInput = { handle: string; name: string; bio: string; visibility: Visibility };

function goodHandle(typed: string) {
  const handle = cleanHandle(typed);
  if (!HANDLE.test(handle))
    throw new Say(
      "Use 3 to 20 letters, numbers or underscores, with a letter or number at each end.",
    );
  if (RESERVED.has(handle)) throw new Say("That username is taken. Try another one.");
  if (!cleanAsName(handle)) throw new Say("Pick a different username. That one has a rude word.");
  return handle;
}

/** The username someone asked for, if they can have it. */
export async function freeHandle(db: Db, typed: string) {
  const handle = goodHandle(typed);
  if ((await db("select 1 from profile where handle = $1", [handle])).length)
    throw new Say("That username is taken. Try another one.");
  return handle;
}

/** Removes the account and everything that hangs off it. */
export async function deleteReader(db: Db, userId: string) {
  await db(`delete from "user" where id = $1`, [userId]);
}

export async function saveProfile(db: Db, userId: string, input: ProfileInput): Promise<Me> {
  const handle = goodHandle(input.handle);
  if (!cleanAsName(input.name)) throw new Say("Pick a different name. That one has a rude word.");
  if (!cleanAsReview(input.bio)) throw new Say("Take the slur out of your bio, then save again.");
  try {
    const [row] = await db(
      `insert into profile (user_id, handle, name, bio, visibility, invite_code)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (user_id) do update
         set handle = $2, name = $3, bio = $4, visibility = $5
       returning ${ME}`,
      [userId, handle, input.name.trim(), input.bio.trim(), input.visibility, code()],
    );
    return row as Me;
  } catch (e) {
    if ((e as { constraint?: string }).constraint === "profile_handle_key")
      throw new Say("That username is taken. Try another one.");
    throw e;
  }
}

export async function newInviteCode(db: Db, userId: string) {
  const [row] = await db(
    `update profile set invite_code = $2 where user_id = $1 returning invite_code as c`,
    [userId, code()],
  );
  return row?.["c"] as string;
}

export type ProfilePage = Person & {
  bio: string;
  relation: Relation;
  /** False when the shelf is for friends and the viewer isn't one yet. The rest is then empty. */
  open: boolean;
  stats: { read: number; thisYear: number; articles: number; want: number; friends: number };
  /** What this reader's books are about and how they felt, most often first. */
  themes: Count[];
  feelings: Count[];
  favorites: EntryCard[];
  /** People who joined because of this reader, or who brought them. */
  gold: { name: string | null }[];
  match: Match | null;
  tab: Status | "reviews";
  entries: EntryCard[];
  more: boolean;
};

export async function profilePage(
  db: Db,
  viewer: string | null,
  rawHandle: string,
  { tab = "read" as ProfilePage["tab"], page = 0, year = new Date().getUTCFullYear() } = {},
): Promise<ProfilePage | null> {
  const [p] = await db(
    `select p.user_id, p.handle, p.name, p.bio, p.visibility, ${sees("p", "$2")} as open,
       (select case when f.accepted then 'friends' when f.asker = $2::text then 'asked'
          else 'asked-you' end
        from friendship f where (f.asker = p.user_id and f.answerer = $2::text)
          or (f.asker = $2::text and f.answerer = p.user_id)) as relation,
       exists (select 1 from block x where x.blocker = $2::text and x.blocked = p.user_id) as shut,
       exists (select 1 from block x where x.blocker = p.user_id and x.blocked = $2::text) as "shutOut"
     from profile p where p.handle = $1`,
    [cleanHandle(rawHandle), viewer],
  );
  // A private profile, or one that blocked the viewer, looks the same as one that doesn't exist.
  // Someone the viewer blocked still shows up by name, so the block can be undone.
  if (!p || p["shutOut"]) return null;
  if (p["visibility"] === "private" && p["user_id"] !== viewer && !p["shut"]) return null;
  const owner = p["user_id"] as string;
  const base = {
    handle: p["handle"] as string,
    name: p["name"] as string,
    relation: (owner === viewer
      ? "self"
      : p["shut"]
        ? "blocked"
        : (p["relation"] ?? "none")) as Relation,
    tab,
  };
  if (!p["open"])
    return {
      ...base,
      open: false,
      bio: "",
      stats: { read: 0, thisYear: 0, articles: 0, want: 0, friends: 0 },
      themes: [],
      feelings: [],
      favorites: [],
      gold: [],
      match: null,
      entries: [],
      more: false,
    };

  const filter =
    tab === "reviews"
      ? `e.review <> ''`
      : `e.status = '${tab === "want" || tab === "reading" ? tab : "read"}'`;
  const [stats, themes, feelings, favorites, gold, match, entries] = await Promise.all([
    db(
      `select count(*) filter (where e.status = 'read' and w.kind = 'book')::int as read,
         count(*) filter (where e.status = 'read' and w.kind = 'article')::int as articles,
         count(*) filter (where extract(year from e.read_on) = $2::int)::int as "thisYear",
         count(*) filter (where e.status = 'want')::int as want,
         (select count(*)::int from friendship f
           where f.accepted and $1::text in (f.asker, f.answerer)) as friends
       from entry e join work w on w.id = e.work_id where e.user_id = $1::text`,
      [owner, year],
    ),
    counts(db, "themes", "e.user_id = $1::text", [owner]),
    counts(db, "feelings", "e.user_id = $1::text", [owner]),
    db(`select ${CARD} ${FROM} where e.user_id = $2 and e.favorite order by w.title limit 4`, [
      viewer,
      owner,
    ]),
    goldBooks(db, viewer, owner),
    viewer && viewer !== owner ? inCommon(db, viewer, owner) : null,
    db(
      `select ${CARD} ${FROM} where e.user_id = $2 and ${filter}
       order by e.read_on desc nulls last, e.logged_at desc, e.id desc
       limit ${PAGE + 1} offset $3`,
      [viewer, owner, page * PAGE],
    ),
  ]);
  return {
    ...base,
    open: true,
    bio: p["bio"],
    stats: stats[0] as ProfilePage["stats"],
    themes: themes.slice(0, 6),
    feelings: feelings.slice(0, 4),
    favorites: favorites.map(card),
    gold,
    match,
    entries: entries.slice(0, PAGE).map(card),
    more: entries.length > PAGE,
  };
}

/**
 * A gold book for each friend who came through an invite, once the new reader has logged something
 * they read. Both people get one. The name shows only to people who can see that friend's shelf.
 */
async function goldBooks(db: Db, viewer: string | null, owner: string) {
  const rows = await db(
    `select case when ${sees("o", "$1")} then o.name end as name
     from friendship f
     join profile o on o.user_id = case when f.asker = $2 then f.answerer else f.asker end
     where f.accepted and f.brought and $2 in (f.asker, f.answerer)
       and exists (select 1 from entry e where e.user_id = f.answerer and e.status = 'read')
     order by f.created_at limit 24`,
    [viewer, owner],
  );
  return rows as { name: string | null }[];
}

/** How often each word was picked in the entries that `where` lets through. */
async function counts(db: Db, column: "themes" | "feelings", where: string, params: unknown[]) {
  return (await db(
    `select word as name, count(*)::int as n ${FROM} cross join unnest(e.${column}) as word
     where ${where} group by word order by n desc, word`,
    params,
  )) as Count[];
}

/** Null until two readers share a book or a theme. */
export async function inCommon(db: Db, a: string, b: string): Promise<Match | null> {
  return (await inCommonWith(db, a, [b])).get(b) ?? null;
}

/** The same for many readers at once. Someone with nothing in common is left out. */
async function inCommonWith(db: Db, reader: string, others: string[]): Promise<Map<string, Match>> {
  if (!others.length) return new Map();
  const [books, themes] = await Promise.all([
    db(
      `select y.user_id, count(*)::int as n from entry x join entry y on y.work_id = x.work_id
       where x.user_id = $1 and y.user_id = any($2::text[]) and x.status = 'read' and y.status = 'read'
       group by y.user_id`,
      [reader, others],
    ),
    db(
      `with used as (select user_id, word, count(*) as n
         from (select user_id, unnest(themes) as word from entry
           where user_id = $1 or user_id = any($2::text[])) t
         group by user_id, word)
       select user_id, word from (select y.user_id, y.word,
           row_number() over (partition by y.user_id order by x.n + y.n desc, y.word) as place
         from used x join used y on y.word = x.word and y.user_id <> x.user_id
         where x.user_id = $1) t
       where place <= 3 order by user_id, place`,
      [reader, others],
    ),
  ]);
  const found = new Map<string, Match>();
  const match = (id: string) => {
    const m = found.get(id) ?? { books: 0, themes: [] };
    found.set(id, m);
    return m;
  };
  for (const r of books) match(r["user_id"]).books = r["n"];
  for (const r of themes) match(r["user_id"]).themes.push(r["word"]);
  return found;
}

// ---- Logging ----

export type EntryInput = {
  work:
    | { workId: number }
    | {
        kind: "book";
        title: string;
        author: string;
        year?: number | null | undefined;
        cover?: number | null | undefined;
      }
    | { kind: "article"; title: string; author: string; url: string };
  status: Status;
  themes: string[];
  feelings: string[];
  passOn: boolean;
  review: string;
  spoilers: boolean;
  /** The reader's own date today. It counts only the first time something is marked as read. */
  today: string;
};

async function workFor(db: Db, viewer: string, w: EntryInput["work"]): Promise<number> {
  if ("workId" in w) {
    if (!(await reachable(db, viewer, w.workId))) throw new Say("That book isn't on dogear.");
    return w.workId;
  }
  const link = w.kind === "article" ? articleUrl(w.url) : null;
  if (w.kind === "article" && !link)
    throw new Say("That link doesn't look right. Copy it from your browser's address bar.");
  const [row] = await db(
    // An existing page keeps its title. A later reader can only fill in a missing cover or year.
    `insert into work (key, kind, title, author, year, cover, url, site)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (key) do update set cover = coalesce(work.cover, excluded.cover),
       year = coalesce(work.year, excluded.year)
     returning id`,
    [
      link?.key ?? bookKey(w.title, w.author),
      w.kind,
      w.title.trim(),
      w.author.trim(),
      w.kind === "book" ? (w.year ?? null) : null,
      w.kind === "book" ? (w.cover ?? null) : null,
      link?.url ?? null,
      link?.site ?? null,
    ],
  );
  return row!["id"];
}

/** A page exists for someone only when an entry they're allowed to see is on it. */
async function reachable(db: Db, viewer: string | null, workId: number) {
  const rows = await db(`select 1 ${FROM} where w.id = $2 and ${sees("p", "$1")} limit 1`, [
    viewer,
    workId,
  ]);
  return rows.length > 0;
}

async function room(db: Db, viewer: string, adding: number) {
  const [r] = await db(`select count(*)::int as n from entry where user_id = $1`, [viewer]);
  if (r!["n"] + adding > MAX_ENTRIES)
    throw new Say(
      `A shelf holds ${MAX_ENTRIES.toLocaleString("en-US")} things, and yours is full.`,
    );
}

export async function saveEntry(db: Db, viewer: string, input: EntryInput) {
  if (!cleanAsReview(input.review))
    throw new Say("Dogear doesn't publish slurs, even in a quote. Take it out, then save again.");
  await room(db, viewer, 1);
  const workId = await workFor(db, viewer, input.work);
  const read = input.status === "read";
  const [row] = await db(
    // Editing something that's already read keeps its date, even when that date isn't known.
    `insert into entry
       (user_id, work_id, status, themes, feelings, pass_on, review, spoilers, read_on)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (user_id, work_id) do update set status = $3, themes = $4, feelings = $5,
       pass_on = $6, review = $7, spoilers = $8, imported = false, logged_at = now(),
       rating = case when $3 = 'read' then entry.rating end,
       read_on = case when $3 = 'read' and entry.status = 'read' then entry.read_on else $9 end,
       favorite = entry.favorite and $3 = 'read'
     returning id`,
    [
      viewer,
      workId,
      input.status,
      input.status === "want" ? [] : input.themes,
      input.status === "want" ? [] : input.feelings,
      read && input.passOn,
      read ? input.review.trim() : "",
      read && input.spoilers,
      read ? input.today : null,
    ],
  );
  return { id: row!["id"] as number, workId };
}

export async function deleteEntry(db: Db, viewer: string, id: number) {
  await db(`delete from entry where id = $1 and user_id = $2`, [id, viewer]);
}

export async function setFavorite(db: Db, viewer: string, id: number, on: boolean) {
  const rows = await db(
    `update entry set favorite = $3 where id = $1 and user_id = $2 and status = 'read'
       and (not $3 or (select count(*) from entry where user_id = $2 and favorite and id <> $1) < 4)
     returning id`,
    [id, viewer, on],
  );
  if (!rows.length && on) throw new Say("You have four favorites. Take one off first.");
}

export async function setLike(db: Db, viewer: string, entryId: number, on: boolean) {
  if (!on)
    await db(`delete from entry_like where user_id = $1 and entry_id = $2`, [viewer, entryId]);
  else
    await db(
      `insert into entry_like (user_id, entry_id)
       select $1::text, e.id from entry e join profile p on p.user_id = e.user_id
       where e.id = $2 and p.user_id <> $1::text and ${sees("p", "$1")}
       on conflict do nothing`,
      [viewer, entryId],
    );
}

export async function importEntries(db: Db, viewer: string, rows: ImportRow[]) {
  await room(db, viewer, rows.length);
  const byKey = new Map(rows.map((r) => [bookKey(r.title, r.author), r]));
  const list = JSON.stringify(
    [...byKey].map(([key, r]) => ({ key, ...r, review: cleanAsReview(r.review) ? r.review : "" })),
  );
  await db(
    `insert into work (key, kind, title, author, year, isbn)
     select key, 'book', title, author, year, isbn
     from jsonb_to_recordset($1::jsonb) as r(key text, title text, author text, year int, isbn text)
     order by key
     on conflict (key) do update set isbn = coalesce(work.isbn, excluded.isbn),
       year = coalesce(work.year, excluded.year)`,
    [list],
  );
  // Something already on the shelf wins over the copy in the file, so importing twice is safe.
  const added = await db(
    `insert into entry (user_id, work_id, status, pass_on, review, read_on, imported, logged_at)
     select $2, w.id, r.status, r."passOn", r.review, r."readOn", true,
       least(coalesce(r."addedOn"::timestamptz, now()), now())
     from jsonb_to_recordset($1::jsonb) as r(key text, status text, "passOn" boolean, review text,
       "readOn" date, "addedOn" date)
     join work w on w.key = r.key
     on conflict (user_id, work_id) do nothing returning id`,
    [list, viewer],
  );
  return added.length;
}

export type Bare = { workId: number; title: string; author: string; isbn: string | null };

/** Books on the reader's own shelf that still need a cover, newest first. */
export async function bareWorks(db: Db, viewer: string, after = 0) {
  return (await db(
    `select w.id as "workId", w.title, w.author, w.isbn ${FROM}
     where e.user_id = $1 and w.kind = 'book' and w.cover is null and w.isbn is not null
       and w.id > $2 order by w.id limit 40`,
    [viewer, after],
  )) as Bare[];
}

export async function fillCovers(
  db: Db,
  viewer: string,
  covers: { workId: number; cover: number }[],
) {
  await db(
    `update work w set cover = r.cover
     from jsonb_to_recordset($1::jsonb) as r("workId" int, cover int)
     where w.id = r."workId" and w.cover is null and w.kind = 'book'
       and exists (select 1 from entry e where e.work_id = w.id and e.user_id = $2)`,
    [JSON.stringify(covers), viewer],
  );
}

// ---- Pages for one book, great reads, and the feed ----

export type WorkPage = {
  work: Work;
  mine: EntryCard | null;
  readers: number;
  passOn: number;
  themes: Count[];
  feelings: Count[];
  friends: EntryCard[];
  reviews: EntryCard[];
  /** Other things about the same theme. */
  more: { theme: string; works: Work[] } | null;
};

export async function workPage(
  db: Db,
  viewer: string | null,
  id: number,
): Promise<WorkPage | null> {
  if (!(await reachable(db, viewer, id))) return null;
  const seen = `e.work_id = $2 and ${sees("p", "$1")}`;
  const [work, score, themes, feelings, mine, friends, reviews] = await Promise.all([
    db(
      `select id as "workId", kind, title, author, year, cover, url, site from work where id = $1`,
      [id],
    ),
    // Only entries this viewer could look up one by one, so a count can't give away a hidden one.
    db(
      `select count(*) filter (where e.status = 'read')::int as readers,
         count(*) filter (where e.pass_on)::int as "passOn" ${FROM} where ${seen}`,
      [viewer, id],
    ),
    counts(db, "themes", seen, [viewer, id]),
    counts(db, "feelings", seen, [viewer, id]),
    db(`select ${CARD} ${FROM} where e.work_id = $2 and e.user_id = $1::text`, [viewer, id]),
    db(
      `select ${CARD} ${FROM} where ${seen} and ${areFriends("e.user_id", "$1::text")}
       order by e.logged_at desc limit 20`,
      [viewer, id],
    ),
    db(
      `select ${CARD} ${FROM} where ${seen} and e.review <> ''
         and e.user_id is distinct from $1::text and not ${areFriends("e.user_id", "$1::text")}
       order by likes desc, e.logged_at desc limit 30`,
      [viewer, id],
    ),
  ]);
  const theme = (mine[0]?.["themes"] as string[] | undefined)?.[0] ?? themes[0]?.name;
  const more = theme
    ? ((await db(
        `select ${WORK} ${FROM} where w.id <> $2 and $3 = any(e.themes) and ${sees("p", "$1")}
         group by w.id order by count(*) desc, w.title limit 8`,
        [viewer, id, theme],
      )) as Work[])
    : [];
  return {
    work: work[0] as Work,
    mine: mine[0] ? card(mine[0]) : null,
    readers: score[0]!["readers"],
    passOn: score[0]!["passOn"],
    themes,
    feelings,
    more: theme && more.length ? { theme, works: more } : null,
    friends: friends.map(card),
    reviews: reviews.map(card),
  };
}

export type GreatRead = Work & { passOn: number; readers: number };
export type GreatReads = { list: GreatRead[]; themes: Count[] };

/**
 * What readers would hand to a friend, out of the shelves the viewer can see. With a theme, it's
 * everything they filed under it.
 */
export async function greatReads(
  db: Db,
  viewer: string | null,
  kind: "book" | "article",
  theme: string | null = null,
): Promise<GreatReads> {
  const seen = `w.kind = $2 and ${sees("p", "$1")}`;
  const [list, themes] = await Promise.all([
    db(
      `select ${WORK}, count(*) filter (where e.pass_on)::int as "passOn",
         count(*) filter (where e.status = 'read')::int as readers
       ${FROM} where ${seen} and ($3::text is null or $3 = any(e.themes))
       group by w.id having $3::text is not null or bool_or(e.pass_on)
       order by "passOn" desc, readers desc, w.title limit 40`,
      [viewer, kind, theme],
    ),
    counts(db, "themes", seen, [viewer, kind]),
  ]);
  return { list: list as GreatRead[], themes };
}

/** The newest written thoughts the viewer may read, for the front page. Imports stay out. */
export async function justLogged(db: Db, viewer: string | null) {
  const rows = await db(
    `select ${CARD} ${FROM}
     where e.status = 'read' and e.review <> '' and not e.spoilers and not e.imported
       and ${sees("p", "$1")}
     order by e.logged_at desc limit 6`,
    [viewer],
  );
  return rows.map(card);
}

export async function feed(db: Db, viewer: string, before: string | null = null) {
  const rows = await db(
    `select ${CARD} ${FROM}
     where e.user_id <> $1::text and not e.imported and ${sees("p", "$1")}
       and ${areFriends("e.user_id", "$1::text")}
       and ($2::timestamptz is null or e.logged_at < $2::timestamptz)
     order by e.logged_at desc limit ${FEED_PAGE + 1}`,
    [viewer, before],
  );
  return { entries: rows.slice(0, FEED_PAGE).map(card), more: rows.length > FEED_PAGE };
}

export type Borrow = Work & { from: string[] };

/** What friends would pass on that the viewer hasn't logged. */
export async function borrow(db: Db, viewer: string) {
  return (await db(
    `select ${WORK}, array_agg(p.name order by p.name) as from
     ${FROM} where e.pass_on and e.user_id <> $1::text and ${sees("p", "$1")}
       and ${areFriends("e.user_id", "$1::text")}
       and not exists (select 1 from entry m where m.user_id = $1::text and m.work_id = w.id)
     group by w.id order by count(*) desc, max(e.logged_at) desc, w.title limit 14`,
    [viewer],
  )) as Borrow[];
}

// ---- Friends ----

export type Friend = Person & {
  match: Match | null;
  brought: boolean;
  /** How much they've read, and four of those: favorites first, then the latest. */
  read: number;
  covers: Work[];
};
export type FriendsPage = {
  friends: Friend[];
  askedYou: Person[];
  asked: Person[];
};

export async function friendsPage(db: Db, viewer: string): Promise<FriendsPage> {
  const rows = await db(
    `select o.user_id, o.handle, o.name, f.accepted, f.asker = $1 as mine,
       f.brought and f.asker = $1 as brought, o.visibility <> 'private' as shares
     from friendship f
     join profile o on o.user_id = case when f.asker = $1 then f.answerer else f.asker end
     where $1 in (f.asker, f.answerer) order by lower(o.name)`,
    [viewer],
  );
  const person = (r: Row): Person => ({ handle: r["handle"], name: r["name"] });
  const shelves = await db(
    `select * from (select ${WORK}, p.handle, count(*) over (partition by p.user_id)::int as read,
         row_number() over (partition by p.user_id
           order by e.favorite desc, e.read_on desc nulls last, e.logged_at desc) as place
       ${FROM} where e.status = 'read' and ${sees("p", "$1")}
         and ${areFriends("e.user_id", "$1::text")}) t
     where place <= 4 order by place`,
    [viewer],
  );
  const shelf = (handle: string) => {
    const theirs = shelves.filter((s) => s["handle"] === handle);
    return {
      read: (theirs[0]?.["read"] as number | undefined) ?? 0,
      covers: theirs.map(({ handle: _h, read: _r, place: _p, ...w }) => w as Work),
    };
  };
  const friends = rows.filter((r) => r["accepted"]);
  const matches = await inCommonWith(
    db,
    viewer,
    friends.filter((r) => r["shares"]).map((r) => r["user_id"]),
  );
  return {
    friends: friends.map((r) => ({
      ...person(r),
      brought: r["brought"],
      ...shelf(r["handle"]),
      match: matches.get(r["user_id"]) ?? null,
    })),
    askedYou: rows.filter((r) => !r["accepted"] && !r["mine"]).map(person),
    asked: rows.filter((r) => !r["accepted"] && r["mine"]).map(person),
  };
}

const userByHandle = async (db: Db, handle: string) =>
  (await db(`select user_id, visibility from profile where handle = $1`, [cleanHandle(handle)]))[0];

/** Who blocked whom: "you" when the viewer did it, "them" when the other reader did. */
async function blockBetween(db: Db, viewer: string, other: string): Promise<"you" | "them" | null> {
  const [row] = await db(
    `select blocker = $1 as mine from block
     where (blocker = $1 and blocked = $2) or (blocker = $2 and blocked = $1)
     order by mine desc limit 1`,
    [viewer, other],
  );
  return row ? (row["mine"] ? "you" : "them") : null;
}

const UNBLOCK_FIRST = "You blocked this reader. Unblock them in settings first.";

export async function askFriend(db: Db, viewer: string, handle: string): Promise<Relation> {
  const other = await userByHandle(db, handle);
  if (other?.["user_id"] === viewer) throw new Say("That's you.");
  if (!other || other["visibility"] === "private")
    throw new Say("Dogear can't find that username. Check the spelling, or send your invite link.");
  const wall = await blockBetween(db, viewer, other["user_id"]);
  if (wall === "you") throw new Say(UNBLOCK_FIRST);
  // The same words as a wrong username, so a block doesn't announce itself.
  if (wall)
    throw new Say("Dogear can't find that username. Check the spelling, or send your invite link.");
  // If they already asked you, asking back is a yes.
  if (await answerFriend(db, viewer, handle, true)) return "friends";
  const [open] = await db(
    `select count(*)::int as n from friendship where asker = $1 and not accepted`,
    [viewer],
  );
  if (open!["n"] >= MAX_OPEN_ASKS)
    throw new Say(
      `You have ${MAX_OPEN_ASKS} requests waiting. Let some of them get answered first.`,
    );
  await db(`insert into friendship (asker, answerer) values ($1, $2) on conflict do nothing`, [
    viewer,
    other["user_id"],
  ]);
  return "asked";
}

/** Says yes or no to a request. Returns false when there wasn't one waiting. */
export async function answerFriend(db: Db, viewer: string, handle: string, yes: boolean) {
  const other = await userByHandle(db, handle);
  if (!other) return false;
  const rows = await db(
    yes
      ? `update friendship set accepted = true
         where asker = $2 and answerer = $1 and not accepted returning 1`
      : `delete from friendship where asker = $2 and answerer = $1 and not accepted returning 1`,
    [viewer, other["user_id"]],
  );
  return rows.length > 0;
}

/** Ends a friendship, or takes back a request. */
export async function removeFriend(db: Db, viewer: string, handle: string) {
  const other = await userByHandle(db, handle);
  if (other)
    await db(
      `delete from friendship where (asker = $1 and answerer = $2) or (asker = $2 and answerer = $1)`,
      [viewer, other["user_id"]],
    );
}

export async function inviter(db: Db, inviteCode: string) {
  const [row] = await db(`select handle, name from profile where invite_code = $1`, [inviteCode]);
  return (row as Person | undefined) ?? null;
}

/**
 * Following an invite link makes you friends at once, because the link is the inviter's yes.
 * `joined` is true when the link is what brought this reader to dogear.
 */
export async function acceptInvite(db: Db, viewer: string, inviteCode: string, joined: boolean) {
  const [from] = await db(`select user_id, handle, name from profile where invite_code = $1`, [
    inviteCode,
  ]);
  if (!from) throw new Say("That invite link has been replaced. Ask your friend for a new one.");
  if (from["user_id"] === viewer)
    throw new Say("That's your own invite link. Send it to a friend.");
  const wall = await blockBetween(db, viewer, from["user_id"]);
  if (wall === "you") throw new Say(UNBLOCK_FIRST);
  if (wall) throw new Say("That invite link has been replaced. Ask your friend for a new one.");
  const waiting = await db(
    `update friendship set accepted = true where (asker = $1 and answerer = $2)
       or (asker = $2 and answerer = $1) returning 1`,
    [viewer, from["user_id"]],
  );
  if (!waiting.length)
    await db(
      // Only a new reader's first invite earns the gold books, whatever the browser says.
      `insert into friendship (asker, answerer, accepted, brought)
       select $2, p.user_id, true, $3 and p.created_at > now() - interval '1 hour'
         and not exists (select 1 from friendship f where f.answerer = p.user_id and f.brought)
       from profile p where p.user_id = $1
       on conflict do nothing`,
      [viewer, from["user_id"], joined],
    );
  return { handle: from["handle"], name: from["name"] } as Person;
}

// ---- Blocking and reporting ----

/** Ends any friendship or request between the two, and hides each from the other. */
export async function blockReader(db: Db, viewer: string, handle: string) {
  const other = await userByHandle(db, handle);
  if (!other) return;
  if (other["user_id"] === viewer) throw new Say("That's you.");
  // One statement, so a friendship can't outlive the block.
  await db(
    `with gone as (delete from friendship
       where (asker = $1 and answerer = $2) or (asker = $2 and answerer = $1))
     insert into block (blocker, blocked) values ($1, $2) on conflict do nothing`,
    [viewer, other["user_id"]],
  );
}

export async function unblockReader(db: Db, viewer: string, handle: string) {
  const other = await userByHandle(db, handle);
  if (other)
    await db(`delete from block where blocker = $1 and blocked = $2`, [viewer, other["user_id"]]);
}

export async function blockedReaders(db: Db, viewer: string) {
  return (await db(
    `select p.handle, p.name from block b join profile p on p.user_id = b.blocked
     where b.blocker = $1 order by lower(p.name)`,
    [viewer],
  )) as Person[];
}

export async function reportReader(
  db: Db,
  viewer: string,
  { handle, reason, details }: { handle: string; reason: Reason; details: string },
) {
  const other = await userByHandle(db, handle);
  if (!other) throw new Say("Dogear can't find that reader.");
  if (other["user_id"] === viewer) throw new Say("That's you.");
  const rows = await db(
    `insert into report (reporter, reported, reason, details)
     select $1, $2, $3, $4 where (select count(*) from report
       where reporter = $1 and created_at > now() - interval '1 day') < ${MAX_REPORTS_A_DAY}
     returning id`,
    [viewer, other["user_id"], reason, details.trim()],
  );
  if (!rows.length) throw new Say("You've sent a lot of reports today. Try again tomorrow.");
}

// ---- A reader's own copy ----

export async function exportAll(db: Db, viewer: string) {
  const [me, entries, people, blocked] = await Promise.all([
    getMe(db, viewer),
    db(`select ${CARD} ${FROM} where e.user_id = $1::text order by e.id`, [viewer]),
    friendsPage(db, viewer),
    blockedReaders(db, viewer),
  ]);
  return {
    dogear: "profile" as const,
    version: 1 as const,
    profile: me && { handle: me.handle, name: me.name, bio: me.bio, visibility: me.visibility },
    friends: people.friends.map((f) => f.handle),
    blocked: blocked.map((p) => p.handle),
    entries: entries
      .map(card)
      .map(({ by: _by, liked: _liked, id: _id, workId: _work, ...rest }) => rest),
  };
}
