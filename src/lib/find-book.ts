import { latinAuthors } from "../../shared/author-names.mjs";

export type FoundBook = {
  key: string;
  title: string;
  author: string;
  year: number | null;
  cover: number | null;
};

const coverId = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null);

/** Looks a title up on Open Library, straight from the browser. Only the title is sent. */
export async function findBook(
  title: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FoundBook[]> {
  const q = new URLSearchParams({
    title: title.trim(),
    fields: "key,title,author_name,first_publish_year,cover_i",
    limit: "5",
  });
  const res = await fetchImpl(`https://openlibrary.org/search.json?${q}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
  const body = (await res.json()) as { docs?: Record<string, unknown>[] };
  return (body.docs ?? []).flatMap((d) =>
    typeof d["key"] === "string" && typeof d["title"] === "string"
      ? [
          {
            key: d["key"],
            title: d["title"].slice(0, 300),
            author: Array.isArray(d["author_name"])
              ? String(d["author_name"][0] ?? "").slice(0, 200)
              : "",
            year: typeof d["first_publish_year"] === "number" ? d["first_publish_year"] : null,
            cover: coverId(d["cover_i"]),
          },
        ]
      : [],
  );
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The cover for a logged book. With an author, only a match by that author counts. */
export async function findCover(
  title: string,
  author: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number | null> {
  const last = plain(author).trim().split(/\s+/).at(-1) ?? "";
  const books = await findBook(title, fetchImpl);
  return books.find((b) => b.cover && plain(b.author).includes(last))?.cover ?? null;
}

/** Covers for books saved before dogear showed them. Sends the Open Library ids, gets cover ids. */
export async function findCovers(ids: string[], fetchImpl: typeof fetch = fetch) {
  const q = new URLSearchParams({
    q: `key:(${ids.map((id) => `"/works/${id}"`).join(" OR ")})`,
    fields: "key,cover_i",
    limit: String(ids.length),
  });
  const res = await fetchImpl(`https://openlibrary.org/search.json?${q}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
  const body = (await res.json()) as { docs?: { key?: string; cover_i?: unknown }[] };
  return new Map(
    (body.docs ?? []).map((d) => [String(d.key).replace("/works/", ""), coverId(d.cover_i)]),
  );
}

const words = (s: string) => plain(s).match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * What to ask the catalog while someone is still typing. The last word may be half finished, so it
 * matches as a beginning once it has four letters: shorter ones are too slow to look up.
 */
export function typedQuery(typed: string) {
  const parts = typed.match(/[\p{L}\p{N}]+/gu) ?? [];
  const last = parts.at(-1);
  if (!last || parts.join("").length < 3) return "";
  return [...parts.slice(0, -1), last.length > 3 ? `${last}*` : last].join(" ").toLowerCase();
}

type Doc = {
  key?: string;
  title?: string;
  author_name?: string[];
  author_key?: string[];
  first_publish_year?: number;
  cover_i?: number;
  readinglog_count?: number;
  editions?: { docs?: { title?: string; cover_i?: number }[] };
};

/** Books whose title or writer matches what has been typed so far, the most read first. */
export async function suggestBooks(
  typed: string,
  { fetchImpl = fetch, signal }: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<FoundBook[]> {
  const query = typedQuery(typed);
  if (!query) return [];
  const search = async (q: string) => {
    const params = new URLSearchParams({
      q,
      lang: "en",
      limit: "20",
      fields:
        "key,title,author_name,author_key,first_publish_year,cover_i,readinglog_count,editions,editions.title,editions.cover_i",
    });
    const res = await fetchImpl(`https://openlibrary.org/search.json?${params}`, {
      ...(signal && { signal }),
    });
    if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
    return ((await res.json()) as { docs?: Doc[] }).docs ?? [];
  };
  // English editions first, so a translated book shows the title an English reader knows.
  let docs = await search(`${query} AND language:eng`);
  if (!docs.length) docs = await search(query);

  const found = docs.flatMap((d) => {
    const edition = d.editions?.docs?.[0];
    const title = edition?.title ?? d.title;
    if (!d.key || !title || /\bstudy guide\b/i.test(title)) return [];
    return [
      {
        key: d.key,
        title: title.slice(0, 300),
        author: (d.author_name?.[0] ?? "").slice(0, 200),
        authorKey: d.author_key?.[0],
        year: d.first_publish_year ?? null,
        cover: coverId(edition?.cover_i) ?? coverId(d.cover_i),
        readers: d.readinglog_count ?? 0,
        first: d.title ?? "",
      },
    ];
  });
  const wanted = words(typed);
  const fits = (b: { title: string; first: string; author: string }) => {
    const has = words(`${b.title} ${b.first} ${b.author}`);
    return wanted.every((w) => has.some((h) => h.startsWith(w)));
  };
  const seen = new Set<string>();
  return (await latinAuthors(found, { fetchImpl, max: 3 }))
    .map((b) => ({ ...b, fits: fits(b) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || b.readers - a.readers)
    .filter((b) => {
      const same = words(`${b.title} ${b.author}`).join(" ");
      return !seen.has(same) && seen.add(same);
    })
    .slice(0, 6)
    .map(({ key, title, author, year, cover }) => ({ key, title, author, year, cover }));
}
