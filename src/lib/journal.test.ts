import { describe, expect, test } from "vitest";
import { exampleEntries } from "./journal-example";
import {
  daysBefore,
  fromFile,
  insights,
  localDay,
  merge,
  monthsOf,
  toFile,
  type Entry,
} from "./journal";

const TODAY = "2026-12-28";
let n = 0;
const entry = (ago: number, themes: string[], more: Partial<Entry> = {}): Entry => ({
  id: `e${n++}`,
  date: daysBefore(TODAY, ago),
  kind: "wrote",
  title: "",
  author: "",
  text: "",
  feeling: null,
  themes: themes.map((name) => ({ name, quote: null })),
  ...more,
});

describe("saving", () => {
  test("a journal survives export and import", () => {
    const list = [entry(1, ["home"]), entry(9, [])];
    expect(fromFile(toFile(list))).toEqual(list);
  });

  test("a cover is optional, so older journals still open", () => {
    const list = [entry(1, [], { cover: 8044605 }), entry(9, [])];
    expect(fromFile(toFile(list))).toEqual(list);
  });

  test("anything that isn't a journal is refused whole", () => {
    const bad = (e: object) => toFile([{ ...entry(1, []), ...e } as Entry]);
    for (const junk of [
      "",
      "{}",
      "[]",
      "not json",
      bad({ date: "2026-02-31" }),
      bad({ date: "yesterday" }),
      bad({ kind: "ate" }),
    ])
      expect(fromFile(junk)).toBeNull();
  });

  test("importing twice adds nothing, and keeps edits made since the export", () => {
    const old = entry(3, ["work"]);
    const edited = { ...old, title: "Edited" };
    expect(merge([edited], [old])).toEqual([edited]);
    expect(merge([edited], [old, entry(5, [])])).toHaveLength(2);
  });
});

test("the day is the reader's own day", () => {
  expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});

test("months run without gaps, across a new year, and stop at the limit", () => {
  const at = (date: string) => ({ ...entry(0, []), date });
  expect(monthsOf([at("2027-02-01"), at("2026-11-30")])).toEqual([
    "2026-11",
    "2026-12",
    "2027-01",
    "2027-02",
  ]);
  expect(monthsOf([at("2020-01-01"), at("2026-12-01")])).toHaveLength(12);
  expect(monthsOf([])).toEqual([]);
});

describe("insights", () => {
  test("claims no change until both sides have three entries with themes", () => {
    const r = insights([entry(1, ["home"]), entry(2, ["home"]), entry(200, [])], TODAY);
    expect(r.need).toEqual({ recent: 1, earlier: 3 });
    expect(r.rising).toEqual([]);
  });

  test("reports a rise and a fall with the counts behind them", () => {
    const r = insights(
      [
        ...[1, 2, 3].map((d) => entry(d, ["home"])),
        entry(4, ["work"]),
        ...[100, 110, 120].map((d) => entry(d, ["work"])),
      ],
      TODAY,
    );
    expect(r.rising).toEqual([
      { theme: "home", now: { hits: 3, of: 4 }, before: { hits: 0, of: 3 } },
    ]);
    expect(r.fading).toEqual([
      { theme: "work", now: { hits: 1, of: 4 }, before: { hits: 3, of: 3 } },
    ]);
  });

  test("one entry is not a trend, and a steady theme is not a change", () => {
    const steady = [1, 2, 3, 100, 101, 102].map((d) => entry(d, ["home"]));
    const r = insights([...steady, entry(5, ["rain", "home"])], TODAY);
    expect(r.rising).toEqual([]);
    expect(r.fading).toEqual([]);
  });

  test("day 90 counts as older, and future entries don't count", () => {
    const r = insights([entry(89, ["a"]), entry(90, ["a"]), entry(-5, ["a"])], TODAY);
    expect(r.need).toEqual({ recent: 2, earlier: 2 });
  });

  test("a theme written about and never read about is a gap", () => {
    const wrote = [entry(1, ["home"]), entry(2, ["home"])];
    expect(insights(wrote, TODAY).unread).toEqual([{ theme: "home", times: 2 }]);
    expect(insights([...wrote, entry(3, ["home"], { kind: "read" })], TODAY).unread).toEqual([]);
  });

  test("taste needs three rated books and mostly loved ones", () => {
    const book = (feeling: Entry["feeling"]) => entry(1, ["sea"], { kind: "read", feeling });
    expect(insights([book("loved"), book("loved")], TODAY).loves).toEqual([]);
    expect(insights([book("loved"), book("no"), book("fine")], TODAY).loves).toEqual([]);
    expect(insights([book("loved"), book("loved"), book("no"), book(null)], TODAY).loves).toEqual([
      { theme: "sea", loved: 2, of: 3 },
    ]);
  });
});

test("the example is a valid journal whose quotes are really in its entries", () => {
  const list = exampleEntries(TODAY);
  expect(fromFile(toFile(list))).toEqual(list);
  for (const e of list) for (const t of e.themes) expect(e.text).toContain(t.quote);
  const r = insights(list, TODAY);
  expect(r.rising.length).toBeGreaterThan(0);
  expect(r.fading.length).toBeGreaterThan(0);
});
