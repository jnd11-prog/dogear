// Open Library often files a writer under their own script, such as 村上春樹. The page is in English,
// so this finds the Latin-letter name on the writer's record. If the record doesn't have one, the
// original stays.

const latin = (s) =>
  typeof s === "string" &&
  /\p{Script=Latin}/u.test(s) &&
  !/[^\p{Script=Latin}\p{M}\s.,'’-]/u.test(s);
export const needsLatin = (name) => /\p{L}/u.test(name ?? "") && !/\p{Script=Latin}/u.test(name);

/** "Murakami, Haruki" is the record's own order, so it can be turned round safely. */
export function latinName(record) {
  const names = [
    record?.personal_name,
    ...(Array.isArray(record?.alternate_names) ? record.alternate_names : []),
  ].filter(latin);
  const best = names.find((n) => /^[^,]+, [^,]+$/.test(n)) ?? names[0];
  if (!best) return null;
  const turned = best.replace(/^([^,]+), ([^,]+)$/, "$2 $1").trim();
  return turned.replace(/\p{Lu}{2,}/gu, (w) => w[0] + w.slice(1).toLowerCase()).slice(0, 200);
}

const known = new Map();
/** Looks up at most `max` writers. A lookup that fails leaves that name as it was. */
export async function latinAuthors(books, { fetchImpl = fetch, max = 4, init = {} } = {}) {
  const keys = [
    ...new Set(
      books
        .filter((b) => needsLatin(b.author) && /^OL\d+A$/.test(b.authorKey ?? ""))
        .map((b) => b.authorKey),
    ),
  ];
  await Promise.all(
    keys
      .filter((k) => !known.has(k))
      .slice(0, max)
      .map(async (k) => {
        try {
          const res = await fetchImpl(`https://openlibrary.org/authors/${k}.json`, {
            ...init,
            signal: AbortSignal.timeout(5000),
          });
          const name = res.ok ? latinName(await res.json()) : null;
          if (name) known.set(k, name);
        } catch {
          /* the original name stays */
        }
      }),
  );
  return books.map(({ authorKey, ...b }) => ({
    ...b,
    author: (needsLatin(b.author) && known.get(authorKey)) || b.author,
  }));
}
