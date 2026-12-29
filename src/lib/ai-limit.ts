import type { Db } from "./social/store";

export type AiKind = "close" | "books" | "themes" | "joins";

/** How many times one internet connection can use each AI feature, or make a profile, in a day. */
export const DAILY: Record<AiKind, { max: number; what: string }> = {
  close: { max: 5, what: "close readings" },
  books: { max: 20, what: "book searches" },
  themes: { max: 30, what: "theme searches" },
  // High enough for a dorm or a classroom that shares one connection.
  joins: { max: 40, what: "new profiles" },
};

/** The UTC date, which is when the count starts over. */
export const today = (now = new Date()) => now.toISOString().slice(0, 10);

/**
 * The part of an address that belongs to one connection. A home gets a whole block of IPv6
 * addresses, so only the first half counts, or one visitor could use a new address each time.
 */
export function connection(ip: string): string {
  const plain = ip.trim().toLowerCase().replace(/%.*$/, "");
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(plain);
  if (v4?.[1]) return v4[1];
  if (!plain.includes(":")) return plain;
  const [head, tail] = plain.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = plain.includes("::") ? Math.max(0, 8 - left.length - right.length) : 0;
  return [...left, ...Array<string>(zeros).fill("0"), ...right]
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, ""))
    .join(":");
}

/** Counts one use and says whether it's allowed. One statement, so uses at the same moment can't slip by. */
export async function countUse(db: Db, visitor: string, kind: AiKind, day: string) {
  await db("delete from ai_use where day < $1::date", [day]);
  const rows = await db(
    `insert into ai_use (day, visitor, kind, uses) values ($1::date, $2, $3, 1)
     on conflict (day, visitor, kind) do update set uses = ai_use.uses + 1
       where ai_use.uses < $4
     returning uses`,
    [day, visitor, kind, DAILY[kind].max],
  );
  return rows.length > 0;
}
