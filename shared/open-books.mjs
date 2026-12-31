// Finds real books in Open Library (https://openlibrary.org), including the free
// Project Gutenberg classics it lists. Only short subject words and the names of published writers
// are ever sent there, never the writing: cleanSubjects() and cleanWriters() are the gates.

import { latinAuthors } from "./author-names.mjs";
import { placeSubjects, sameWriter } from "./places.mjs";

const SEARCH_URL = "https://openlibrary.org/search.json";
const FIELDS =
  "key,title,author_name,author_key,first_publish_year,subject,ebook_access,cover_i,ratings_average,ratings_count,editions,editions.title,editions.cover_i";
const TIMEOUT_MS = 9000;
export const MAX_SUBJECTS = 6;

/**
 * Keeps only what a library catalogue needs: up to six short, lowercase subjects.
 * Drops anything with a name from the writing in it, meaning a word the writer only
 * ever capitalized somewhere other than the start of a sentence.
 */
export function cleanSubjects(subjects, text = "") {
  const lower = new Set(text.match(/(?<![\p{L}’'])\p{Ll}[\p{L}’']*/gu) ?? []);
  const names = new Set();
  for (const m of text.matchAll(/(?<=[\p{L},;:’'"] )\p{Lu}[\p{L}]+/gu)) {
    const word = m[0].toLowerCase();
    if (!lower.has(word)) names.add(word);
  }
  const out = [];
  for (const s of Array.isArray(subjects) ? subjects : []) {
    if (typeof s !== "string") continue;
    const clean = s
      .toLowerCase()
      .replace(/[^\p{L} -]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    const words = clean.split(" ");
    if (clean.length < 3 || clean.length > 40 || words.length > 4) continue;
    if (words.some((w) => names.has(w)) || out.includes(clean)) continue;
    out.push(clean);
  }
  return out.slice(0, MAX_SUBJECTS);
}

const anySubject = (subjects) => `(${subjects.map((s) => `subject:"${s}"`).join(" OR ")})`;

const agent = () => {
  const contact = globalThis.process?.env?.OPEN_LIBRARY_CONTACT;
  return { "User-Agent": contact ? `BookPicker (${contact})` : "BookPicker" };
};

/** One Open Library search. Answers are kept in memory for an hour, as Open Library asks. */
const cache = new Map();
async function search(q, limit, sort, fetchImpl) {
  const url = `${SEARCH_URL}?${new URLSearchParams({ q, limit: String(limit), fields: FIELDS, lang: "en", sort })}`;
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.docs;
  const res = await fetchImpl(url, { headers: agent(), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Open Library answered HTTP ${res.status}`);
  const docs = (await res.json())?.docs ?? [];
  if (fetchImpl === globalThis.fetch) {
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(url, { docs, until: Date.now() + 3600_000 });
  }
  return docs;
}

// Open Library uses -1 for "looked, found none".
const coverId = (n) => (Number.isInteger(n) && n > 0 ? n : null);

// Books to read, not manuals: "loss" also finds diets, and "memory" finds computer parts.
const LITERARY =
  "(subject:fiction OR subject:poetry OR subject:biography OR subject:essays OR subject:memoirs OR subject:literature)";
const FOR_CHILDREN = /\bjuvenile\b|children's (fiction|stories|poetry)|picture books/i;
const STUDY_AID = /\bstudy guide\b|\bsparknotes\b|\bcliffs ?notes\b|^summary of\b/i;

function toBook(doc, wanted) {
  const id = /^\/works\/(OL\d+W)$/.exec(doc?.key ?? "")?.[1];
  const author = doc?.author_name?.[0];
  // A translated book is filed under its first title, so the English edition's title and cover win.
  const english = doc.editions?.docs?.[0];
  const title = english?.title ?? doc.title;
  if (!id || !title || !author || STUDY_AID.test(title)) return null;
  if (doc.subject?.some((s) => FOR_CHILDREN.test(s))) return null;
  // Filtered here because asking the catalog to filter on ratings takes over 10 seconds and then fails.
  if (doc.ratings_count >= 5 && doc.ratings_average < MIN_RATING) return null;
  // The subjects we searched for come first, then the book's other short ones.
  const all = (doc.subject ?? []).filter((s) => s.length <= 32 && !/[:=_/]/.test(s));
  const matches = (s) =>
    wanted.some((w) => ` ${s.toLowerCase().replace(/[^\p{L}-]+/gu, " ")} `.includes(` ${w} `));
  const subjects = [...new Set([...all.filter(matches), ...all].map((s) => s.toLowerCase()))].slice(
    0,
    8,
  );
  return {
    id,
    title,
    author,
    authorKey: doc.author_key?.[0],
    year: doc.first_publish_year ?? null,
    subjects,
    free: doc.ebook_access === "public",
    cover: coverId(english?.cover_i) ?? coverId(doc.cover_i),
  };
}

const MIN_RATING = 3.5;
const PER_WRITER = 2;
const PER_PLACE = 8;
const PER_SEARCH = 20;
const FEW = 6;

/**
 * Keeps a few books by each writer we asked for, so one long career can't fill the list. A book set in
 * one of the places can be by anyone, so it stays without a place.
 */
function byPlace(books, writers) {
  const count = new Map();
  const under = (key, max) => (count.get(key) ?? 0) < max;
  let others = 0;
  return books.flatMap((b) => {
    const writer = writers.find((w) => sameWriter(w.name, b.author));
    if (!writer) return others++ < PER_PLACE ? [b] : [];
    if (!under(writer.name, PER_WRITER) || !under(writer.place, PER_PLACE)) return [];
    for (const key of [writer.name, writer.place]) count.set(key, (count.get(key) ?? 0) + 1);
    return [{ ...b, place: writer.place }];
  });
}

/**
 * A fresh handful of books each time, from the whole catalog, all on the writing's subjects: some by
 * the writers named for each place or set there, some from anywhere, and a few that also touch the
 * trend. The catalog returns them in a random order, because its usual order puts the same famous
 * books first every time.
 */
export async function findBooks(
  subjects,
  {
    writers = [],
    places = [],
    trend = "",
    exclude = [],
    fetchImpl = fetch,
    random = Math.random,
  } = {},
) {
  if (!subjects.length && !writers.length) return [];
  const sort = `random_${Math.floor(random() * 1e6)}`;
  const adult = 'language:eng AND -subject:"juvenile fiction"';
  const run = async (list, by) => {
    const about = list.length ? anySubject(list) : "";
    const there = placeSubjects(by.length ? places : []);
    const from = [
      by.length && by.map((w) => `author:"${w.name}"`).join(" OR "),
      there.length && `(subject:fiction AND ${anySubject(there)})`,
    ]
      .filter(Boolean)
      .join(" OR ");
    const searches = [
      from && [`(${from})${about && ` AND ${about}`} AND ${adult}`, 60],
      about && [`${about} AND ${LITERARY} AND ${adult} AND readinglog_count:[10 TO *]`, 40],
      about &&
        trend && [
          `${about} AND ${LITERARY} AND subject:"${trend}" AND ${adult} AND readinglog_count:[5 TO *]`,
          6,
        ],
    ].filter(Boolean);
    const ask = () =>
      Promise.allSettled(searches.map(([q, limit]) => search(q, limit, sort, fetchImpl)));
    let found = await ask();
    // The catalog drops out for a second now and then, so a total miss gets one more go.
    if (found.every((r) => r.status === "rejected")) found = await ask();
    if (found.every((r) => r.status === "rejected")) throw found[0].reason;
    // One search can fail without the reader noticing, so it has to show up in the logs.
    found.forEach(
      (r, i) =>
        r.status === "rejected" &&
        console.warn(
          `catalog search ${i + 1} of ${found.length} failed`,
          r.reason?.name === "Error" ? r.reason.message : r.reason?.name,
        ),
    );
    // Few subjects are filed under some places. Then any book by those writers will do, and the model judges the fit.
    if (from && about && found[0].status === "fulfilled" && found[0].value.length < FEW) {
      const any = await search(
        `(${by.map((w) => `author:"${w.name}"`).join(" OR ")}) AND ${LITERARY} AND ${adult} AND readinglog_count:[2 TO *]`,
        60,
        sort,
        fetchImpl,
      ).catch(() => []);
      found = [{ status: "fulfilled", value: [...found[0].value, ...any] }, ...found.slice(1)];
    }
    const seen = new Set(exclude);
    const lists = found
      .map((r) =>
        (r.status === "fulfilled" ? r.value : []).flatMap((doc) => {
          const book = toBook(doc, [...list, ...(trend ? [trend] : [])]);
          if (!book || seen.has(book.id)) return [];
          seen.add(book.id);
          return [book];
        }),
      )
      .map((books, i) => (by.length && i === 0 ? books : books.slice(0, PER_SEARCH)));
    const named = await latinAuthors(lists.flat(), { fetchImpl, init: { headers: agent() } });
    const theirs = by.length ? lists[0].length : 0;
    const books = new Map();
    // The catalog has some books twice under different ids.
    for (const b of [...byPlace(named.slice(0, theirs), by), ...named.slice(theirs)]) {
      const key = `${b.title} ${b.author}`
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
      if (!books.has(key)) books.set(key, b);
    }
    return [...books.values()];
  };
  const books = await run(subjects, writers);
  if (books.length >= 3) return books;
  // Too narrow, such as "receipts in a shoebox": try the single words instead.
  const words = [...new Set(subjects.flatMap((s) => s.split(/[ -]/)))].filter((w) => w.length > 3);
  return words.length ? run(words, []) : books;
}
