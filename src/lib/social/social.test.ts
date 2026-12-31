import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { importDate, parseCsv, parseGoodreads, type ImportRow } from "./goodreads";
import { SCHEMA } from "./schema";
import {
  acceptInvite,
  answerFriend,
  askFriend,
  blockReader,
  blockedReaders,
  bareWorks,
  borrow,
  deleteReader,
  exportAll,
  feed,
  fillCovers,
  freeHandle,
  friendsPage,
  getMe,
  greatReads,
  importEntries,
  justLogged,
  profilePage,
  reportReader,
  saveEntry,
  saveProfile,
  setFavorite,
  setLike,
  unblockReader,
  workPage,
  type Db,
  type EntryInput,
  type Visibility,
} from "./store";
import { articleUrl, bookKey } from "./works";

let pg: PGlite;
let db: Db;

const person = async (id: string, visibility: Visibility = "friends") => {
  await db(`insert into "user" (id, name, email, "emailVerified") values ($1, $1, $1, false)`, [
    id,
  ]);
  return saveProfile(db, id, { handle: id, name: id.toUpperCase(), bio: "hello", visibility });
};
const book = (title: string, more: Partial<EntryInput> = {}): EntryInput => ({
  work: { kind: "book", title, author: "Some Author" },
  status: "read",
  themes: [],
  feelings: [],
  passOn: true,
  review: "",
  spoilers: false,
  today: "2026-03-04",
  ...more,
});
const befriend = async (a: string, b: string) => {
  await askFriend(db, a, b);
  await answerFriend(db, b, a, true);
};

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(SCHEMA);
  await pg.exec(SCHEMA); // has to be safe to run twice
  db = async (sql, params = []) => (await pg.query<Record<string, unknown>>(sql, params)).rows;
}, 30_000);
beforeEach(() => pg.exec(`truncate "user", work cascade`));

describe("picking a username", () => {
  it("tidies the name and gives it out once", async () => {
    expect(await freeHandle(db, " @Ana_Reads ")).toBe("ana_reads");
    await person("ana_reads");
    await expect(freeHandle(db, "ANA_READS")).rejects.toThrow("taken");
  });

  it.each(["ab", "a b c", "_ana", "ana@example.com", "admin"])("turns down %s", async (name) => {
    await expect(freeHandle(db, name)).rejects.toThrow(/Use 3 to 20|taken/);
  });

  it("frees the name and removes everything when the account goes", async () => {
    await person("ana", "public");
    await saveEntry(db, "ana", book("Secret"));
    await deleteReader(db, "ana");
    expect(await profilePage(db, null, "ana")).toBeNull();
    expect(await db("select 1 from entry")).toEqual([]);
    expect(await freeHandle(db, "ana")).toBe("ana");
  });
});

describe("who can see a shelf", () => {
  const look = async (viewer: string | null, owner: string) => {
    const { workId } = await saveEntry(
      db,
      owner,
      book("Secret", { review: "my words", themes: ["grief"] }),
    );
    const profile = await profilePage(db, viewer, owner);
    return {
      profile: profile && profile.open,
      words: JSON.stringify(profile ?? "").includes("my words"),
      work: Boolean(await workPage(db, viewer, workId)),
      great: (await greatReads(db, viewer, "book")).list.length > 0,
      theme: JSON.stringify(await greatReads(db, viewer, "book", "grief")).includes("grief"),
    };
  };
  const hidden = { profile: false, words: false, work: false, great: false, theme: false };
  const shown = { profile: true, words: true, work: true, great: true, theme: true };

  it("shows a public shelf to everyone", async () => {
    await person("ana", "public");
    await person("ben");
    expect(await look(null, "ana")).toEqual(shown);
    expect(await look("ben", "ana")).toEqual(shown);
  });

  it("shows a friends-only shelf to friends, and only once the request is accepted", async () => {
    await person("ana");
    await person("ben");
    expect(await look(null, "ana")).toEqual(hidden);
    expect(await look("ben", "ana")).toEqual(hidden);
    await askFriend(db, "ben", "ana");
    expect(await look("ben", "ana")).toEqual(hidden);
    await answerFriend(db, "ana", "ben", true);
    expect(await look("ben", "ana")).toEqual(shown);
  });

  it("works out what you share with each friend separately", async () => {
    for (const id of ["ana", "ben", "cat", "dee"]) await person(id);
    for (const id of ["ben", "cat", "dee"]) await befriend("ana", id);
    await saveEntry(db, "ana", book("Shared", { themes: ["home", "grief"] }));
    await saveEntry(db, "ben", book("Shared", { themes: ["grief"] }));
    await saveEntry(db, "cat", book("Another", { themes: ["home"] }));
    await saveEntry(db, "dee", book("Unrelated", { themes: ["war"] }));
    const { friends } = await friendsPage(db, "ana");
    expect(friends.map((f) => f.match)).toEqual([
      { books: 1, themes: ["grief"] },
      { books: 0, themes: ["home"] },
      null,
    ]);
  });

  it("hides a private shelf even from friends, everywhere", async () => {
    await person("ana");
    await person("ben");
    await befriend("ana", "ben");
    await saveProfile(db, "ana", { handle: "ana", name: "A", bio: "", visibility: "private" });
    expect(await look("ben", "ana")).toEqual({ ...hidden, profile: null });
    expect(await look("ana", "ana")).toEqual(shown);
    expect((await feed(db, "ben")).entries).toEqual([]);
    expect(await borrow(db, "ben")).toEqual([]);
    expect((await friendsPage(db, "ben")).friends[0]).toMatchObject({
      match: null,
      read: 0,
      covers: [],
    });
  });

  it("puts a thought on the front page only for people who may read it", async () => {
    await person("ana");
    await person("ben");
    await person("cat", "public");
    await saveEntry(db, "ana", book("Hers", { review: "for friends" }));
    await saveEntry(db, "cat", book("Open", { review: "for everyone" }));
    await saveEntry(db, "cat", book("Twist", { review: "he did it", spoilers: true }));
    await saveEntry(db, "cat", book("Quiet"));
    const front = async (viewer: string | null) =>
      (await justLogged(db, viewer)).map((e) => e.review);
    expect(await front(null)).toEqual(["for everyone"]);
    expect(await front("ben")).toEqual(["for everyone"]);
    await befriend("ana", "ben");
    expect(await front("ben")).toEqual(["for everyone", "for friends"]);
    await blockReader(db, "cat", "ben");
    expect(await front("ben")).toEqual(["for friends"]);
  });

  it("shows up to four of a friend's books, favorites first", async () => {
    await person("ana");
    await person("ben");
    await befriend("ana", "ben");
    const first = await saveEntry(db, "ana", book("One"));
    for (const t of ["Two", "Three", "Four", "Five"]) await saveEntry(db, "ana", book(t));
    await setFavorite(db, "ana", first.id, true);
    const [ana] = (await friendsPage(db, "ben")).friends;
    expect(ana?.read).toBe(5);
    expect(ana?.covers).toHaveLength(4);
    expect(ana?.covers[0]?.title).toBe("One");
  });

  it("leaves a hidden reader out of every count", async () => {
    await person("ana", "public");
    await person("ben");
    await saveEntry(db, "ana", book("Both", { themes: ["home"] }));
    await saveEntry(db, "ben", book("Hidden", { themes: ["home"] }));
    const { workId } = await saveEntry(
      db,
      "ben",
      book("Both", { themes: ["home", "war"], feelings: ["angry"] }),
    );
    expect(await workPage(db, null, workId)).toMatchObject({
      readers: 1,
      passOn: 1,
      themes: [{ name: "home", n: 1 }],
      feelings: [],
      more: null,
    });
  });

  it("doesn't let someone like or log what they can't see", async () => {
    await person("ana");
    await person("ben");
    const { id, workId } = await saveEntry(db, "ana", book("Secret"));
    await setLike(db, "ben", id, true);
    expect((await profilePage(db, "ana", "ana"))?.entries[0]?.likes).toBe(0);
    await expect(saveEntry(db, "ben", book("", { work: { workId } }))).rejects.toThrow("isn't on");
  });
});

describe("blocking and reporting", () => {
  it("hides two readers from each other everywhere, and ends the friendship", async () => {
    await person("ana", "public");
    await person("ben", "public");
    await befriend("ana", "ben");
    const { id, workId } = await saveEntry(db, "ana", book("Mine", { review: "my words" }));
    await saveEntry(db, "ben", book("His"));
    await blockReader(db, "ana", "ben");

    expect(await profilePage(db, "ben", "ana")).toBeNull();
    expect(await profilePage(db, "ana", "ben")).toMatchObject({
      relation: "blocked",
      open: false,
      entries: [],
    });
    expect(await workPage(db, "ben", workId)).toBeNull();
    expect((await greatReads(db, "ben", "book")).list.map((w) => w.title)).toEqual(["His"]);
    expect((await feed(db, "ben")).entries).toEqual([]);
    expect((await feed(db, "ana")).entries).toEqual([]);
    expect(await borrow(db, "ben")).toEqual([]);
    expect(await friendsPage(db, "ben")).toEqual({ friends: [], askedYou: [], asked: [] });
    await setLike(db, "ben", id, true);
    expect((await profilePage(db, "ana", "ana"))?.entries[0]?.likes).toBe(0);
    // Everyone else still sees both.
    expect((await greatReads(db, null, "book")).list.length).toBe(2);
  });

  it("closes the ways back in: asking, answering an old request, and invite links", async () => {
    const ana = await person("ana");
    const ben = await person("ben");
    await askFriend(db, "ben", "ana");
    await blockReader(db, "ana", "ben");
    expect(await answerFriend(db, "ana", "ben", true)).toBe(false);
    await expect(askFriend(db, "ben", "ana")).rejects.toThrow("can't find that username");
    await expect(askFriend(db, "ana", "ben")).rejects.toThrow("Unblock");
    await expect(acceptInvite(db, "ben", ana.inviteCode, false)).rejects.toThrow("replaced");
    await expect(acceptInvite(db, "ana", ben.inviteCode, false)).rejects.toThrow("Unblock");
    expect((await friendsPage(db, "ana")).friends).toEqual([]);
  });

  it("can be undone, and only by the reader who did it", async () => {
    await person("ana", "public");
    await person("ben");
    await blockReader(db, "ana", "ben");
    await unblockReader(db, "ben", "ana");
    expect(await blockedReaders(db, "ana")).toEqual([{ handle: "ben", name: "BEN" }]);
    expect(await blockedReaders(db, "ben")).toEqual([]);
    expect((await exportAll(db, "ana")).blocked).toEqual(["ben"]);
    await unblockReader(db, "ana", "ben");
    expect((await profilePage(db, "ben", "ana"))?.open).toBe(true);
    expect(await askFriend(db, "ben", "ana")).toBe("asked");
  });

  it("keeps a report without the reporter's name when they leave, and limits a day's reports", async () => {
    await person("ana");
    await person("ben");
    const report = { handle: "ben", reason: "spam" as const, details: " ads " };
    for (let i = 0; i < 10; i++) await reportReader(db, "ana", report);
    await expect(reportReader(db, "ana", report)).rejects.toThrow("tomorrow");
    await expect(reportReader(db, "ben", report)).rejects.toThrow("That's you");
    await db(`delete from "user" where id = 'ana'`);
    const rows = await db(`select reporter, reported, details from report`);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ reporter: null, reported: "ben", details: "ads" });
    await db(`delete from "user" where id = 'ben'`);
    expect(await db(`select 1 from report`)).toEqual([]);
  });
});

describe("logging", () => {
  it("dates a book the day it's first marked read, and keeps that date after an edit", async () => {
    await person("ana");
    const only = async () => {
      const { entries } = await exportAll(db, "ana");
      expect(entries).toHaveLength(1);
      return entries[0]!;
    };
    await saveEntry(
      db,
      "ana",
      book("Pachinko", { status: "reading", today: "2026-01-02", themes: ["family"] }),
    );
    expect(await only()).toMatchObject({ readOn: null, passOn: false, themes: ["family"] });
    await saveEntry(db, "ana", book("Pachinko", { today: "2026-01-20" }));
    expect((await only()).readOn).toBe("2026-01-20");
    await saveEntry(db, "ana", book("Pachinko", { today: "2026-02-01", review: "wow" }));
    expect(await only()).toMatchObject({ readOn: "2026-01-20", review: "wow" });
  });

  it("clears what was said about a book when it goes back to want", async () => {
    await person("ana");
    const said = { themes: ["war"], feelings: ["angry"], review: "wow" };
    await saveEntry(db, "ana", book("Pachinko", said));
    await saveEntry(db, "ana", book("Pachinko", { ...said, status: "want" }));
    const page = await profilePage(db, "ana", "ana", { tab: "want" });
    expect(page?.entries).toHaveLength(1);
    expect(page?.entries[0]).toMatchObject({
      themes: [],
      feelings: [],
      passOn: false,
      review: "",
      readOn: null,
    });
  });

  it("turns old four-star ratings into books to pass on, once", async () => {
    await person("ana");
    await saveEntry(db, "ana", book("Loved", { passOn: false }));
    await saveEntry(db, "ana", book("Fine", { passOn: false }));
    await pg.exec(
      "alter table entry drop column themes, drop column feelings, drop column pass_on",
    );
    await db(`update entry set rating = case when w.title = 'Loved' then 8 else 7 end
      from work w where w.id = work_id`);
    await pg.exec(SCHEMA);
    const passed = async () =>
      (await db(`select w.title from entry e join work w on w.id = e.work_id where e.pass_on`)).map(
        (r) => r["title"],
      );
    expect(await passed()).toEqual(["Loved"]);
    await db("update entry set pass_on = false");
    await pg.exec(SCHEMA);
    expect(await passed()).toEqual([]);
  });

  it("allows four favorites", async () => {
    await person("ana");
    const ids: number[] = [];
    for (const t of ["One", "Two", "Three", "Four", "Five"])
      ids.push((await saveEntry(db, "ana", book(t))).id);
    for (const id of ids.slice(0, 4)) await setFavorite(db, "ana", id, true);
    await expect(setFavorite(db, "ana", ids[4]!, true)).rejects.toThrow("four favorites");
    await setFavorite(db, "ana", ids[0]!, false);
    await setFavorite(db, "ana", ids[4]!, true);
    expect((await profilePage(db, "ana", "ana"))?.favorites).toHaveLength(4);
  });

  it("puts two links to one article on the same page and refuses unsafe links", async () => {
    await person("ana", "public");
    const article = (url: string) =>
      book("", { work: { kind: "article", title: "Essay", author: "", url } });
    const a = await saveEntry(
      db,
      "ana",
      article("https://www.example.com/essay/?utm_source=x#top"),
    );
    const b = await saveEntry(db, "ana", article("example.com/essay"));
    expect(a.workId).toBe(b.workId);
    await expect(saveEntry(db, "ana", article("javascript:alert(1)"))).rejects.toThrow("link");
    expect((await greatReads(db, null, "article")).list).toHaveLength(1);
    expect((await greatReads(db, null, "book")).list).toHaveLength(0);
  });

  it("ranks books by how many readers would pass them on, and filters them by theme", async () => {
    for (let i = 0; i < 3; i++) {
      await person(`reader${i}`, "public");
      await saveEntry(db, `reader${i}`, book("Passed around", { themes: ["love"] }));
    }
    await saveEntry(db, "reader0", book("One fan", { themes: ["love", "war"] }));
    await saveEntry(db, "reader1", book("Kept", { themes: ["war"], passOn: false }));
    const titles = async (theme?: string) =>
      (await greatReads(db, null, "book", theme)).list.map((w) => w.title);
    expect(await titles()).toEqual(["Passed around", "One fan"]);
    expect(await titles("war")).toEqual(["One fan", "Kept"]);
    expect((await greatReads(db, null, "book")).themes).toEqual([
      { name: "love", n: 4 },
      { name: "war", n: 2 },
    ]);
  });
});

describe("friends", () => {
  it("treats two people asking each other as a yes", async () => {
    await person("ana");
    await person("ben");
    expect(await askFriend(db, "ana", "@Ben")).toBe("asked");
    expect(await askFriend(db, "ben", "ana")).toBe("friends");
    expect((await friendsPage(db, "ana")).friends).toHaveLength(1);
  });

  it("can't accept your own request", async () => {
    await person("ana");
    await person("ben");
    await askFriend(db, "ana", "ben");
    expect(await answerFriend(db, "ana", "ben", true)).toBe(false);
    expect((await friendsPage(db, "ana")).friends).toHaveLength(0);
  });

  it("gives both readers a gold book once the invited one logs something", async () => {
    const ana = await person("ana");
    await person("ben");
    await acceptInvite(db, "ben", ana.inviteCode, true);
    expect((await profilePage(db, "ana", "ana"))?.gold).toEqual([]);
    await saveEntry(db, "ben", book("First"));
    expect((await profilePage(db, "ana", "ana"))?.gold).toEqual([{ name: "BEN" }]);
    expect((await profilePage(db, "ben", "ben"))?.gold).toEqual([{ name: "ANA" }]);
  });

  it("keeps a friend's name off a public shelf when strangers can't see that friend", async () => {
    const ana = await person("ana", "public");
    await person("ben");
    await acceptInvite(db, "ben", ana.inviteCode, true);
    await saveEntry(db, "ben", book("First"));
    expect((await profilePage(db, null, "ana"))?.gold).toEqual([{ name: null }]);
  });

  it("gives no gold for a second invite or an old account", async () => {
    const [ana, cam] = [await person("ana"), await person("cam")];
    await person("ben");
    await acceptInvite(db, "ben", ana.inviteCode, true);
    await acceptInvite(db, "ben", cam.inviteCode, true);
    await saveEntry(db, "ben", book("First"));
    expect((await profilePage(db, "cam", "cam"))?.gold).toEqual([]);
    await person("old");
    await db(`update profile set created_at = now() - interval '2 days' where user_id = 'old'`);
    await saveEntry(db, "old", book("First"));
    await acceptInvite(db, "old", cam.inviteCode, true);
    expect((await profilePage(db, "cam", "cam"))?.gold).toEqual([]);
  });

  it("finds what two readers share, and suggests what a friend would pass on", async () => {
    await person("ana");
    await person("ben");
    await befriend("ana", "ben");
    await saveEntry(db, "ana", book("Mine", { themes: ["home", "war"] }));
    expect((await profilePage(db, "ana", "ben"))?.match).toBeNull();
    await saveEntry(db, "ana", book("Both"));
    await saveEntry(db, "ben", book("Both", { themes: ["home"] }));
    await saveEntry(db, "ben", book("New to Ana"));
    await saveEntry(db, "ben", book("Meh", { passOn: false }));
    expect((await profilePage(db, "ana", "ben"))?.match).toEqual({ books: 1, themes: ["home"] });
    expect((await borrow(db, "ana")).map((b) => [b.title, b.from])).toEqual([
      ["New to Ana", ["BEN"]],
    ]);
  });
});

const HEAD =
  "Book Id,Title,Author,ISBN,ISBN13,My Rating,Original Publication Year,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review,Private Notes";

describe("Goodreads import", () => {
  const file = `\uFEFF${HEAD}\r
1,"The Fellowship of the Ring (The Lord of the Rings, #1)",J.R.R. Tolkien,"=""0618346252""","=""9780618346257""",5,1954,2024/03/09,2024/01/01,fantasy,read,"Loved ""it"", all<br/><br/>of it &amp; more",MY SECRET NOTE\r
2,Unrated,Some One,"=""""","=""""",0,,,2023/05/05,,read,,\r
3,Later,Some One,,,0,2001,,2023/05/06,to-read,to-read,,\r
4,Gave Up,Some One,,,2,2001,,2023/05/06,did-not-finish,did-not-finish,,\r
5,Later,Some One,,,4,2001,,2023/05/07,,read,,\r
`;

  it("reads quotes, dates, ISBNs and shelves, and never the private notes", () => {
    const out = parseGoodreads(file)!;
    expect(out.rows[0]).toEqual({
      title: "The Fellowship of the Ring (The Lord of the Rings, #1)",
      author: "J.R.R. Tolkien",
      isbn: "9780618346257",
      year: 1954,
      status: "read",
      passOn: true,
      readOn: "2024-03-09",
      addedOn: "2024-01-01",
      review: 'Loved "it", all\n\nof it & more',
    });
    expect(out.rows[1]).toMatchObject({ passOn: false, isbn: null, year: null, readOn: null });
    expect(out.rows[2]).toMatchObject({ title: "Later", status: "read", passOn: true });
    expect(out.rows).toHaveLength(3);
    expect(out.skipped).toEqual([{ shelf: "did-not-finish", count: 1 }]);
    expect(JSON.stringify(out)).not.toContain("SECRET");
  });

  it("turns down other files", () => {
    expect(parseGoodreads("name,age\nana,3")).toBeNull();
    expect(parseGoodreads("")).toBeNull();
    expect(parseCsv('a,"b\nc"\n')).toEqual([["a", "b\nc"]]);
    expect(importDate("3/9/2024")).toBe("2024-03-09");
    expect(importDate("2024/02/31")).toBeNull();
  });

  it("can run twice, keeps what's already there, and stays out of the feed", async () => {
    await person("ana");
    await person("ben");
    await befriend("ana", "ben");
    await saveEntry(db, "ana", {
      ...book("", { themes: ["power"], passOn: false }),
      work: { kind: "book", title: "Fellowship of the Ring", author: "J. R. R. Tolkien" },
    });
    const rows = parseGoodreads(file)!.rows;
    expect(await importEntries(db, "ana", rows)).toBe(2);
    expect(await importEntries(db, "ana", rows)).toBe(0);
    const page = await profilePage(db, "ana", "ana");
    expect(page?.entries).toHaveLength(3);
    expect(page?.entries.find((e) => e.title.startsWith("Fellowship"))?.themes).toEqual(["power"]);
    expect((await feed(db, "ben")).entries).toHaveLength(1);
  });

  it("fills covers only for books on the reader's own shelf", async () => {
    await person("ana");
    await person("ben");
    await importEntries(db, "ana", parseGoodreads(file)!.rows);
    const [bare] = await bareWorks(db, "ana");
    await fillCovers(db, "ben", [{ workId: bare!.workId, cover: 5 }]);
    expect(await bareWorks(db, "ana")).toHaveLength(1);
    await fillCovers(db, "ana", [{ workId: bare!.workId, cover: 5 }]);
    expect(await bareWorks(db, "ana")).toHaveLength(0);
  });

  it("takes a big library in one go", async () => {
    await person("ana");
    const rows: ImportRow[] = Array.from({ length: 200 }, (_, i) => ({
      title: `Book number ${i}`,
      author: "Many Books",
      isbn: null,
      year: null,
      status: "read",
      passOn: false,
      readOn: "2020-01-01",
      addedOn: null,
      review: "",
    }));
    expect(await importEntries(db, "ana", rows)).toBe(200);
    expect(await profilePage(db, "ana", "ana")).toMatchObject({ more: true, stats: { read: 200 } });
  });
});

describe("accounts", () => {
  it("refuses taken, reserved and odd usernames", async () => {
    await person("ana");
    await db(`insert into "user" (id, name, email, "emailVerified") values ('b', 'b', 'b', false)`);
    const as = (handle: string) =>
      saveProfile(db, "b", { handle, name: "B", bio: "", visibility: "friends" });
    await expect(as("ANA")).rejects.toThrow("taken");
    await expect(as("example")).rejects.toThrow("taken");
    await expect(as("a b")).rejects.toThrow("3 to 20");
    expect((await as("Bee")).handle).toBe("bee");
  });

  it("exports everything, and deleting the account takes it all with it", async () => {
    const ana = await person("ana");
    await person("ben");
    await acceptInvite(db, "ben", ana.inviteCode, true);
    const { id } = await saveEntry(db, "ana", book("Mine", { review: "words" }));
    await setLike(db, "ben", id, true);
    const out = await exportAll(db, "ana");
    expect(out).toMatchObject({ friends: ["ben"], entries: [{ title: "Mine", review: "words" }] });
    await db(`delete from "user" where id = 'ana'`);
    expect(await getMe(db, "ana")).toBeNull();
    for (const table of ["entry", "entry_like", "friendship"])
      expect(await db(`select 1 from ${table}`)).toHaveLength(0);
  });
});

describe("keys", () => {
  it("matches the same book written two ways, and keeps different ones apart", () => {
    expect(bookKey("Educated: A Memoir", "Tara Westover")).toBe(bookKey("Educated", "Westover"));
    expect(bookKey("Les Misérables", "Victor Hugo")).toBe(bookKey("Les Miserables", "Hugo"));
    expect(bookKey("1984", "George Orwell")).not.toBe(bookKey("1984", "Someone Else"));
    expect(bookKey("海辺のカフカ", "村上春樹")).not.toBe(bookKey("ノルウェイの森", "村上春樹"));
  });

  it("only takes web links", () => {
    for (const bad of [
      "ftp://a.com/x",
      "http://localhost/x",
      "https://u:p@a.com",
      "http://10.0.0.1/",
      "x",
    ])
      expect(articleUrl(bad)).toBeNull();
    expect(articleUrl("https://a.com/x?id=2&utm_medium=y")?.url).toBe("https://a.com/x?id=2");
  });
});

describe("words other readers will see", () => {
  // Built from parts, so the words themselves aren't in the code.
  const slur = ["ki", "ke"].join("");

  it("turns away rude usernames and names, and lets ordinary ones through", async () => {
    await expect(freeHandle(db, "big_sh1t")).rejects.toThrow("rude word");
    expect(await freeHandle(db, "scunthorpe_reader")).toBe("scunthorpe_reader");
    await person("ann");
    const me = { handle: "ann", name: "Dick Francis", bio: "", visibility: "friends" } as const;
    expect((await saveProfile(db, "ann", me)).name).toBe("Dick Francis");
    await expect(saveProfile(db, "ann", { ...me, name: "Shithead" })).rejects.toThrow("rude word");
    await expect(saveProfile(db, "ann", { ...me, bio: `a ${slur}` })).rejects.toThrow("bio");
  });

  it("lets a review swear and discuss hard subjects, but not use slurs", async () => {
    await person("ann");
    const review = "A fucking brilliant memoir about surviving rape.";
    await saveEntry(db, "ann", book("Hard", { review }));
    await expect(saveEntry(db, "ann", book("Bad", { review: `that ${slur}` }))).rejects.toThrow(
      "slurs",
    );
    expect((await exportAll(db, "ann")).entries).toHaveLength(1);
  });

  it("brings in an imported book without its review when the review has a slur", async () => {
    await person("ann");
    const row: ImportRow = {
      title: "Old",
      author: "A",
      isbn: null,
      year: null,
      status: "read",
      passOn: false,
      readOn: null,
      addedOn: null,
      review: `such a ${slur}`,
    };
    expect(await importEntries(db, "ann", [row])).toBe(1);
    const [saved] = await db("select review from entry");
    expect(saved!["review"]).toBe("");
  });
});
