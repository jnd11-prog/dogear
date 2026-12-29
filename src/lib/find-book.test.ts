import { expect, test } from "vitest";
import { suggestBooks, typedQuery } from "./find-book";
import { frontShelves, PER_SHELF } from "./front-shelves";
import { promptFor, startWith, withoutStarter } from "./journal-prompts";

const doc = (n: number, title: string, author: string, readers: number, more = {}) => ({
  key: `/works/OL${n}W`,
  title,
  author_name: [author],
  readinglog_count: readers,
  ...more,
});
const answer = (docs: unknown[], seen: string[] = []) =>
  (async (url: string) => {
    seen.push(new URL(url).searchParams.get("q") ?? "");
    return { ok: true, json: async () => ({ docs }) };
  }) as unknown as typeof fetch;

test("a half-typed last word matches as a beginning, and search syntax is dropped", () => {
  expect(typedQuery("The Veget")).toBe("the veget*");
  expect(typedQuery("noli me")).toBe("noli me");
  expect(typedQuery('kang" OR title:(x')).toBe("kang or title x");
  expect(typedQuery("ha")).toBe("");
  expect(typedQuery(typedQuery("murakam"))).toBe("murakam*");
});

test("suggestions put real matches first, then the most read, without repeats", async () => {
  const docs = [
    doc(1, "The Vegetable Book", "Gail Gibbons", 5),
    doc(2, "Joy of Cooking", "Irma Rombauer", 900),
    doc(3, "채식주의자", "Han Kang", 400, { editions: { docs: [{ title: "The Vegetarian" }] } }),
    doc(4, "The vegetarian", "Han Kang", 3),
    doc(5, "The Vegetarian Study Guide", "X", 999),
  ];
  const found = await suggestBooks("the veget", { fetchImpl: answer(docs) });
  expect(found.map((b) => b.title)).toEqual([
    "The Vegetarian",
    "The Vegetable Book",
    "Joy of Cooking",
  ]);
});

test("with nothing in English, the search widens to every language", async () => {
  const seen: string[] = [];
  expect(await suggestBooks("noli me", { fetchImpl: answer([], seen) })).toEqual([]);
  expect(seen).toEqual(["noli me AND language:eng", "noli me"]);
});

test("feeling starters swap until one is finished, and an unfinished one isn't saved", () => {
  const one = startWith("", "read", "homesick");
  expect(startWith(one, "read", "angry")).toBe("It left me feeling angry because ");
  expect(startWith("I cried.", "read", "seen")).toBe("I cried.\nIt left me feeling seen because ");
  expect(withoutStarter(one)).toBe("");
  expect(withoutStarter(`${one}of the soup. `)).toBe(
    "It left me feeling homesick because of the soup.",
  );
});

test("the question names the book and changes each time", () => {
  const e = { kind: "read" as const, title: "Kitchen", feeling: null };
  expect(promptFor(e, 0)).toContain("Kitchen");
  expect(promptFor(e, 0)).not.toBe(promptFor(e, 1));
  expect(promptFor({ ...e, title: "" }, 1)).toContain("this book");
  expect(promptFor({ ...e, feeling: "no" }, 0)).toContain("lose you");
});

test("the front shelves change between visits and never repeat a book", () => {
  const ids = (v: number) => frontShelves(v).map((s) => s.books.map((b) => b.id));
  expect(ids(7)).toEqual(ids(7));
  expect(ids(7)).not.toEqual(ids(8));
  for (const shelf of ids(7)) expect(new Set(shelf).size).toBe(PER_SHELF);
});
