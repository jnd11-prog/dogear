// Finds real books in Open Library (https://openlibrary.org), including the free
// Project Gutenberg classics it lists. Only short subject words are ever sent there,
// never the writing: cleanSubjects() is the gate they all pass through.

const SEARCH_URL = "https://openlibrary.org/search.json";
const FIELDS = "key,title,author_name,first_publish_year,subject,ebook_access,cover_i";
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

/** One Open Library search. Answers are kept in memory for an hour, as Open Library asks. */
const cache = new Map();
async function search(q, limit, fields, fetchImpl) {
  const url = `${SEARCH_URL}?${new URLSearchParams({ q, limit: String(limit), fields, lang: "en" })}`;
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.docs;
  const contact = globalThis.process?.env?.OPEN_LIBRARY_CONTACT;
  const res = await fetchImpl(url, {
    headers: { "User-Agent": contact ? `BookPicker (${contact})` : "BookPicker" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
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

function toBook(doc, wanted) {
  const id = /^\/works\/(OL\d+W)$/.exec(doc?.key ?? "")?.[1];
  const author = doc?.author_name?.[0];
  if (!id || !doc.title || !author) return null;
  // The subjects we searched for come first, then the book's other short ones.
  const all = (doc.subject ?? []).filter((s) => s.length <= 32 && !/[:=_/]/.test(s));
  const matches = (s) => wanted.some((w) => s.toLowerCase().includes(w));
  const subjects = [...new Set([...all.filter(matches), ...all].map((s) => s.toLowerCase()))].slice(0, 8);
  return {
    id,
    title: doc.title,
    author,
    year: doc.first_publish_year ?? null,
    subjects,
    free: doc.ebook_access === "public",
    cover: coverId(doc.cover_i),
  };
}

/** Up to 40 books on these subjects: ones people read now, plus free classics. */
export async function findBooks(subjects, { exclude = [], fetchImpl = fetch } = {}) {
  if (!subjects.length) return [];
  const run = async (list) => {
    const about = `${anySubject(list)} AND language:eng AND readinglog_count:[20 TO *]`;
    const found = await Promise.allSettled([
      search(`${about} AND -subject:"juvenile fiction"`, 32, FIELDS, fetchImpl),
      search(`${about} AND id_project_gutenberg:*`, 8, FIELDS, fetchImpl),
    ]);
    if (found.every((r) => r.status === "rejected")) throw found[0].reason;
    const books = new Map();
    for (const doc of found.flatMap((r) => (r.status === "fulfilled" ? r.value : []))) {
      const book = toBook(doc, list);
      if (book && !exclude.includes(book.id) && !books.has(book.id)) books.set(book.id, book);
    }
    return [...books.values()];
  };
  const books = await run(subjects);
  if (books.length >= 3) return books;
  // Too narrow, such as "receipts in a shoebox": try the single words instead.
  const words = [...new Set(subjects.flatMap((s) => s.split(/[ -]/)))].filter((w) => w.length > 3);
  return words.length ? run(words) : books;
}

/** Open Library lists a translated book under its first title. Swap in the English one, and its cover. */
export async function withEnglishTitles(books, { fetchImpl = fetch } = {}) {
  try {
    const keys = books.map((b) => `"/works/${b.id}"`).join(" OR ");
    const docs = await search(
      `key:(${keys}) AND language:eng`,
      books.length,
      "key,title,editions,editions.title,editions.cover_i",
      fetchImpl,
    );
    const editions = new Map(docs.map((d) => [d.key, d.editions?.docs?.[0]]));
    return books.map((b) => {
      const english = editions.get(`/works/${b.id}`);
      return { ...b, title: english?.title ?? b.title, cover: coverId(english?.cover_i) ?? b.cover ?? null };
    });
  } catch {
    return books;
  }
}
