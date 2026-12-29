/** What two copies of the same book or article have in common, so readers' logs meet on one page. */

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Goodreads writes "The Fellowship of the Ring (The Lord of the Rings, #1)" and often adds a
 * subtitle after a colon. Open Library usually has neither, so the key leaves both out.
 */
export function bookKey(title: string, author: string) {
  const bare = title.replace(/\s*\([^()]*\)\s*$/, "").trim() || title;
  const main = plain(bare.split(/:\s/)[0] ?? bare) || plain(bare) || title.trim().toLowerCase();
  const last =
    plain(author.replace(/,?\s+(jr|sr|ii|iii)\.?$/i, ""))
      .split(" ")
      .at(-1) ?? "";
  return `book:${main.replace(/^(the|a|an) (?=.)/, "")}|${last}`.slice(0, 400);
}

const TRACKING = /^(utm_.*|fbclid|gclid|mc_cid|mc_eid|igshid|si|ref|ref_src|smid|cmpid|share_id)$/i;

export type ArticleUrl = { url: string; site: string; key: string };

/** A link people can safely click: http or https, a public-looking host, without tracking codes. */
export function articleUrl(raw: string): ArticleUrl | null {
  const text = raw.trim();
  if (!text || text.length > 2000) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || !/\.[a-z][a-z\d-]+$/i.test(u.hostname)) return null;
  u.hash = "";
  for (const name of [...u.searchParams.keys()])
    if (TRACKING.test(name)) u.searchParams.delete(name);
  const site = u.hostname.replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "");
  u.searchParams.sort();
  return { url: u.href, site, key: `url:${site}${path}${u.search}` };
}

/** 7 is three and a half stars. Ratings are kept as whole numbers from 1 to 10. */
export const starWords = (rating: number) => {
  const n = rating / 2;
  return `${n} ${n === 1 ? "star" : "stars"}`;
};

export const HANDLE = /^[a-z0-9](?:[a-z0-9_]{1,18})[a-z0-9]$/;
export const RESERVED = new Set([
  "admin",
  "api",
  "dogear",
  "example",
  "help",
  "me",
  "settings",
  "support",
]);
export const cleanHandle = (s: string) => s.trim().toLowerCase().replace(/^@/, "");
