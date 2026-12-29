import { latinAuthors } from "../../shared/author-names.mjs";

export type FoundBook = {
  key: string;
  title: string;
  author: string;
  year: number | null;
  cover: number | null;
};

const coverId = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null);

/** Looks a title up on Open Library, straight from the browser. Sends the title, and the writer if given. */
export async function findBook(
  title: string,
  fetchImpl: typeof fetch = fetch,
  author = "",
): Promise<FoundBook[]> {
  const q = new URLSearchParams({
    title: title.trim(),
    ...(author.trim() && { author: author.trim() }),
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

/** The cover for a logged book. The catalog matches the writer too, and knows other scripts. */
export async function findCover(
  title: string,
  author: string,
  fetchImpl: typeof fetch = fetch,
): Promise<number | null> {
  const books = await findBook(title, fetchImpl, author);
  return books.find((b) => b.cover)?.cover ?? null;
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

/** What was typed, as plain search words. Empty until there is enough to look up. */
export function typedQuery(typed: string) {
  const parts = typed.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return parts.join("").length < 3 ? "" : parts.join(" ");
}

type Options = { fetchImpl?: typeof fetch; signal?: AbortSignal };
async function getJson(url: string, { fetchImpl = fetch, signal }: Options) {
  const res = await fetchImpl(url, { ...(signal && { signal }) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return (await res.json()) as unknown;
}

// Kinds of written work on Wikidata: literary work, written work, book, novel, novella, short story,
// story collection, poem, poetry collection, essay, manga, comic book, play.
const KINDS =
  "Q7725634 Q47461344 Q571 Q8261 Q149537 Q49084 Q1279564 Q5185279 Q12106333 Q35760 Q21198342 Q1004 Q25379";
type Page = {
  title?: string;
  index?: number;
  entityterms?: { label?: string[]; description?: string[] };
};

const WRITER = /\b(?:writer|novelist|poet|author|essayist|playwright|journalist|memoirist)\b/i;
const WRITTEN =
  /\b(?:novels?|novella|books?|memoir|autobiography|biography|stor(?:y|ies)|poems?|poetry|essays?|plays?|manga|comics?|literary|written)\b/i;

/** "1988 novel by Banana Yoshimoto" holds the writer and the year. */
function fromDescription(key: string, title: string, about: string): FoundBook[] {
  const author = /\bby ([^,;()]+)/.exec(about)?.[1]?.trim();
  if (!title || !author || !WRITTEN.test(about)) return [];
  const year = /\b(1\d{3}|20\d{2})\b/.exec(about)?.[1];
  return [
    {
      key,
      title: title.slice(0, 300),
      author: author.slice(0, 200),
      year: year ? Number(year) : null,
      cover: null,
    },
  ];
}

/**
 * Books on Wikidata, which takes a half-typed word and answers in a blink. One lookup matches the
 * start of a title or a writer's name, the other finds later words. It has no covers.
 */
export async function suggestBooks(typed: string, options: Options = {}): Promise<FoundBook[]> {
  const query = typedQuery(typed);
  if (!query) return [];
  const ask = (params: Record<string, string>) =>
    getJson(
      `https://www.wikidata.org/w/api.php?${new URLSearchParams({ ...params, format: "json", origin: "*" })}`,
      options,
    );
  const [titles, anywhere] = await Promise.allSettled([
    ask({
      action: "wbsearchentities",
      search: query,
      language: "en",
      uselang: "en",
      type: "item",
      limit: "30",
    }),
    ask({
      action: "query",
      generator: "search",
      gsrsearch: `${query}* haswbstatement:${KINDS.split(" ")
        .map((k) => `P31=${k}`)
        .join("|")}`,
      gsrlimit: "12",
      prop: "entityterms",
      wbetterms: "label|description",
      wbetlanguage: "en",
    }),
  ]);
  if (titles.status === "rejected" && anywhere.status === "rejected") throw titles.reason;
  const starts =
    titles.status === "fulfilled"
      ? ((titles.value as { search?: { id: string; label?: string; description?: string }[] })
          .search ?? [])
      : [];
  const inOrder = (body: unknown) =>
    Object.values((body as { query?: { pages?: Record<string, Page> } }).query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 0) - (b.index ?? 0),
    );
  const pages = anywhere.status === "fulfilled" ? inOrder(anywhere.value) : [];
  const fromPages = (list: Page[]) =>
    list.flatMap((p) =>
      fromDescription(
        p.title ?? "",
        p.entityterms?.label?.[0] ?? "",
        p.entityterms?.description?.[0] ?? "",
      ),
    );
  const found = [
    ...starts.flatMap((x) => fromDescription(x.id, x.label ?? "", x.description ?? "")),
    ...fromPages(pages),
  ];
  // "toni mor" names a writer, so fetch what they wrote.
  const writers = starts
    .filter((x) => WRITER.test(x.description ?? "") && !/\bby /.test(x.description ?? ""))
    .slice(0, 2);
  if (!writers.length) return found;
  const works = await ask({
    action: "query",
    generator: "search",
    gsrsearch: `haswbstatement:${writers.map((w) => `P50=${w.id}`).join("|")}`,
    gsrlimit: "20",
    prop: "entityterms",
    wbetterms: "label|description",
    wbetlanguage: "en",
  }).catch(() => ({}));
  return [...found, ...fromPages(inOrder(works))];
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

/** Books in Open Library, the most read first. It's far bigger and has covers, but it's slow. */
export async function searchCatalog(typed: string, options: Options = {}): Promise<FoundBook[]> {
  const query = typedQuery(typed);
  if (!query) return [];
  const params = new URLSearchParams({
    q: query,
    // Shows a translated book under the English title when there is one.
    lang: "en",
    limit: "20",
    fields:
      "key,title,author_name,author_key,first_publish_year,cover_i,readinglog_count,editions,editions.title,editions.cover_i",
  });
  const body = await getJson(`https://openlibrary.org/search.json?${params}`, options);
  const { docs = [] } = body as { docs?: Doc[] };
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
      },
    ];
  });
  return (await latinAuthors(found, { fetchImpl: options.fetchImpl ?? fetch, max: 3 }))
    .sort((a, b) => b.readers - a.readers)
    .map(({ key, title, author, year, cover }) => ({ key, title, author, year, cover }));
}

/**
 * One list from both sources, best matches first. The same book appears once, and the quick answer
 * keeps its place when the slow one arrives, so nothing moves under the reader's finger.
 */
export function mergeBooks(typed: string, quick: FoundBook[], slow: FoundBook[], max = 6) {
  const wanted = words(typed);
  const fits = (b: FoundBook) => {
    const has = words(`${b.title} ${b.author}`);
    return wanted.every((w) => has.some((h) => h.startsWith(w)));
  };
  const same = (b: FoundBook) => `${words(b.title).join(" ")}/${words(b.author).at(-1) ?? ""}`;
  const books = new Map<string, FoundBook>();
  for (const b of [...quick.filter(fits), ...slow.filter(fits)]) {
    const id = same(b);
    const kept = books.get(id);
    if (!kept) books.set(id, b);
    else books.set(id, { ...kept, cover: kept.cover ?? b.cover, year: kept.year ?? b.year });
  }
  return [...books.values()].slice(0, max);
}
