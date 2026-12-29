import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { DAILY, connection, countUse, today } from "./ai-limit";
import { SCHEMA } from "./social/schema";
import type { Db } from "./social/store";

let pg: PGlite;
const db: Db = async (sql, params = []) =>
  (await pg.query(sql, params)).rows as Awaited<ReturnType<Db>>;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(SCHEMA);
});
beforeEach(() => pg.exec("delete from ai_use"));

it("stops at the limit, separately for each visitor and feature", async () => {
  const uses = await Promise.all(
    Array.from({ length: DAILY.close.max + 3 }, () => countUse(db, "a", "close", "2026-12-29")),
  );
  expect(uses.filter(Boolean)).toHaveLength(DAILY.close.max);
  expect(await countUse(db, "a", "close", "2026-12-29")).toBe(false);
  expect(await countUse(db, "b", "close", "2026-12-29")).toBe(true);
  expect(await countUse(db, "a", "books", "2026-12-29")).toBe(true);
});

it("starts over the next day and deletes the old counts", async () => {
  for (let i = 0; i <= DAILY.close.max; i++) await countUse(db, "a", "close", "2026-12-29");
  expect(await countUse(db, "a", "close", "2026-12-30")).toBe(true);
  expect(await db("select visitor, uses from ai_use")).toEqual([{ visitor: "a", uses: 1 }]);
});

it("changes the day at midnight UTC", () => {
  expect(today(new Date("2026-12-29T23:59:59Z"))).toBe("2026-12-29");
  expect(today(new Date("2026-12-30T00:00:00Z"))).toBe("2026-12-30");
});

it("treats one home's addresses as one connection", () => {
  expect(connection("203.0.113.7")).toBe("203.0.113.7");
  expect(connection("::ffff:203.0.113.7")).toBe("203.0.113.7");
  expect(connection("2001:0db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
  expect(connection("2001:db8:1:2:bbbb:1:2:3")).toBe("2001:db8:1:2");
  expect(connection("2001:db8::1")).toBe("2001:db8:0:0");
  expect(connection("2001:db8:1:3::1")).not.toBe(connection("2001:db8:1:2::1"));
});
