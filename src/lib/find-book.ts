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
