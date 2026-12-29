import { createAuthClient } from "better-auth/react";
import { fillCovers, getBare } from "./social.functions";

export const auth = createAuthClient();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Finds covers for imported books, from the browser and at Open Library's pace of one search a
 * second. Only ISBNs are sent. Books it can't match keep the cover made from their title.
 */
export async function findImportedCovers(
  say: (found: number) => void,
  { fetchImpl = fetch, pause = 1100 }: { fetchImpl?: typeof fetch; pause?: number } = {},
) {
  let after = 0;
  let found = 0;
  for (;;) {
    const books = await getBare({ data: after });
    if (!books.length) return found;
    after = books.at(-1)!.workId;
    for (let i = 0; i < books.length; i += 20) {
      const part = books.slice(i, i + 20);
      const covers = await coversByIsbn(
        part.map((b) => b.isbn!),
        fetchImpl,
      );
      const hits = part.flatMap((b) => {
        const cover = covers.get(b.isbn!);
        return cover ? [{ workId: b.workId, cover }] : [];
      });
      if (hits.length) await fillCovers({ data: hits });
      found += hits.length;
      say(found);
      await wait(pause);
    }
  }
}

export async function coversByIsbn(isbns: string[], fetchImpl: typeof fetch = fetch) {
  const q = new URLSearchParams({
    q: `isbn:(${isbns.join(" OR ")})`,
    fields: "cover_i,isbn",
    limit: String(isbns.length),
  });
  const res = await fetchImpl(`https://openlibrary.org/search.json?${q}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
  const { docs = [] } = (await res.json()) as { docs?: { cover_i?: unknown; isbn?: unknown }[] };
  const out = new Map<string, number>();
  for (const d of docs) {
    const cover = d.cover_i;
    if (typeof cover !== "number" || !Number.isInteger(cover) || cover < 1) continue;
    const all = new Set(Array.isArray(d.isbn) ? d.isbn.map(String) : []);
    for (const isbn of isbns) if (all.has(isbn)) out.set(isbn, cover);
  }
  return out;
}
