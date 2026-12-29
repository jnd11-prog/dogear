import { expect, test } from "vitest";
import { mergeBooks, searchCatalog, suggestBooks, typedQuery } from "./find-book";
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

test("search syntax is dropped, and very short input waits", () => {
  expect(typedQuery('Kang" OR title:(x')).toBe("kang or title x");
  expect(typedQuery("ha")).toBe("");
});

test("Wikidata's descriptions give the writer and the year, in order, and paintings drop out", async () => {
  const page = (index: number, label: string, description: string) => ({
    index,
    title: `Q${index}`,
    entityterms: { label: [label], description: [description] },
  });
  const pages = {
    7: page(2, "Kitchen", "1988 novel by Banana Yoshimoto"),
    8: page(1, "Smaller and Smaller Circles", "2002 novel by Felisa Batacan (Philippines)"),
    9: page(3, "The Formation of Vegetarianism", "scientific article"),
  };
  const search = [
    { id: "Q1", label: "kitchen", description: "space for preparing food" },
    { id: "Q2", label: "Kitchen", description: "1930 painting by Someone" },
    { id: "Q3", label: "Kitchen Table", description: "poetry collection by A. Poet" },
  ];
  const fetchImpl = (async (url: string) => ({
    ok: true,
    json: async () => (url.includes("wbsearchentities") ? { search } : { query: { pages } }),
  })) as unknown as typeof fetch;
  const found = await suggestBooks("kitchen", { fetchImpl });
  expect(found.map((b) => [b.title, b.author, b.year])).toEqual([
    ["Kitchen Table", "A. Poet", null],
    ["Smaller and Smaller Circles", "Felisa Batacan", 2002],
    ["Kitchen", "Banana Yoshimoto", 1988],
  ]);
});

test("half a writer's name brings back what they wrote", async () => {
  const fetchImpl = (async (url: string) => ({
    ok: true,
    json: async () => {
      if (url.includes("wbsearchentities"))
        return { search: [{ id: "Q9", label: "Toni Morrison", description: "American novelist" }] };
      if (!url.includes("P50%3DQ9")) return {};
      const entityterms = { label: ["Beloved"], description: ["novel by Toni Morrison"] };
      return { query: { pages: { 1: { index: 1, title: "Q1", entityterms } } } };
    },
  })) as unknown as typeof fetch;
  const found = await suggestBooks("toni mor", { fetchImpl });
  expect(found.map((b) => [b.title, b.author])).toEqual([["Beloved", "Toni Morrison"]]);
});

test("the catalog puts the most read first, in English, without study guides", async () => {
  const seen: string[] = [];
  const docs = [
    doc(1, "The Vegetarian Epicure", "Anna Thomas", 5),
    doc(3, "채식주의자", "Han Kang", 400, { editions: { docs: [{ title: "The Vegetarian" }] } }),
    doc(5, "The Vegetarian Study Guide", "X", 999),
  ];
  const found = await searchCatalog("The Vegetarian", { fetchImpl: answer(docs, seen) });
  expect(found.map((b) => b.title)).toEqual(["The Vegetarian", "The Vegetarian Epicure"]);
  expect(seen).toEqual(["the vegetarian"]);
});

test("both sources make one list: a repeat only adds its cover, and poor matches drop out", () => {
  const book = (key: string, title: string, author: string, cover: number | null = null) => ({
    key,
    title,
    author,
    cover,
    year: null,
  });
  const quick = [book("Q1", "Kitchen", "Banana Yoshimoto"), book("Q2", "1Q84", "Haruki Murakami")];
  const slow = [
    book("a", "Kitchen Confidential", "Anthony Bourdain", 2),
    book("b", "kitchen.", "Yoshimoto", 9),
  ];
  expect(mergeBooks("kitch", quick, slow).map((b) => [b.key, b.cover])).toEqual([
    ["Q1", 9],
    ["a", 2],
  ]);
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
