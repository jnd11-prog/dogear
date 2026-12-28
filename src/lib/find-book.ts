export type FoundBook = { key: string; title: string; author: string; year: number | null };

/** Looks a title up on Open Library, straight from the browser. Only the title is sent. */
export async function findBook(
  title: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FoundBook[]> {
  const q = new URLSearchParams({
    title: title.trim(),
    fields: "key,title,author_name,first_publish_year",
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
          },
        ]
      : [],
  );
}
