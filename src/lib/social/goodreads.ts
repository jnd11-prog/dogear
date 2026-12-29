import { bookKey } from "./works";

export type Status = "read" | "reading" | "want";
export type ImportRow = {
  title: string;
  author: string;
  isbn: string | null;
  year: number | null;
  status: Status;
  rating: number | null;
  readOn: string | null;
  addedOn: string | null;
  review: string;
};
export type ParsedImport = {
  rows: ImportRow[];
  /** Rows on a shelf that dogear has no match for, such as "did-not-finish". */
  skipped: { shelf: string; count: number }[];
};

/** Reads CSV with quoted fields, doubled quotes, and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.length > 1 || row[0]) rows.push(row);
  return rows;
}

/** Goodreads writes 2024/03/09. A file saved again in Excel has 3/9/2024 instead. */
export function importDate(raw: string): string | null {
  const s = raw.trim();
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(s);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : us ? [us[3], us[1], us[2]] : [];
  if (!y || !m || !d) return null;
  const day = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const t = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(day) ? day : null;
}

/** Goodreads stores an ISBN as ="0140283293" so that Excel keeps the zeros. */
const isbnOf = (raw: string) => {
  const s = raw.replace(/[^\dXx]/g, "").toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(s) ? s : null;
};

const reviewText = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim()
    .slice(0, 5000);

const SHELVES: Record<string, Status> = {
  read: "read",
  "currently-reading": "reading",
  "to-read": "want",
};

/**
 * Turns a Goodreads export into rows. Private notes are never read out of the file.
 * Returns null when the file isn't a Goodreads export.
 */
export function parseGoodreads(text: string): ParsedImport | null {
  const [head, ...body] = parseCsv(text);
  const at = new Map((head ?? []).map((name, i) => [name.trim().toLowerCase(), i]));
  if (!at.has("title") || !at.has("author") || !at.has("exclusive shelf")) return null;
  const rows = new Map<string, ImportRow>();
  const skipped = new Map<string, number>();
  for (const line of body) {
    const get = (name: string) => line[at.get(name) ?? -1]?.trim() ?? "";
    const title = get("title").slice(0, 300);
    if (!title) continue;
    const shelf = get("exclusive shelf").toLowerCase();
    const status = SHELVES[shelf];
    if (!status) {
      skipped.set(shelf || "without a shelf", (skipped.get(shelf || "without a shelf") ?? 0) + 1);
      continue;
    }
    const author = get("author").replace(/\s+/g, " ").slice(0, 200);
    const stars = Number(get("my rating"));
    const year = Number(get("original publication year") || get("year published"));
    const row: ImportRow = {
      title,
      author,
      isbn: isbnOf(get("isbn13")) ?? isbnOf(get("isbn")),
      year: Number.isInteger(year) && year > 0 && year < 2200 ? year : null,
      status,
      // 0 is how Goodreads writes "not rated".
      rating: status === "read" && stars >= 1 && stars <= 5 ? Math.round(stars) * 2 : null,
      readOn: status === "read" ? importDate(get("date read")) : null,
      addedOn: importDate(get("date added")),
      review: status === "read" ? reviewText(get("my review")) : "",
    };
    // Two editions of one book: the copy that was read wins.
    const key = bookKey(title, author);
    const had = rows.get(key);
    if (!had || (had.status !== "read" && status === "read")) rows.set(key, row);
  }
  return {
    rows: [...rows.values()],
    skipped: [...skipped].map(([shelf, count]) => ({ shelf, count })),
  };
}
