import { test } from "node:test";
import assert from "node:assert/strict";
import { checkReading, closeRead } from "../../shared/close-read.mjs";
import { findSpans } from "../../shared/quotes.mjs";
import { measure, pauses, repeats, sentences } from "../../shared/text-marks.mjs";

const text =
  "My father kept every receipt. He kept the florist in March, a year my mother says nothing happened.\nnothing in the totals\nI kept looking. ";
const themes = [
  { name: "Silence", means: "something goes unsaid" },
  { name: "keeping", means: "someone holds on to a thing" },
  { name: "unused", means: "never coded" },
];
const p = (quotes, more = {}) => ({
  device: "repetition",
  quotes,
  note: "it comes back",
  theme: "keeping",
  ...more,
});
const said = (r) => r.patterns.map((x) => x.marks.map(([a, b]) => text.slice(a, b)));

test("sentences end at punctuation or a line break", () => {
  assert.deepEqual(
    sentences(text).map(([a, b]) => text.slice(a, b).trim()),
    [
      "My father kept every receipt.",
      "He kept the florist in March, a year my mother says nothing happened.",
      "nothing in the totals",
      "I kept looking.",
    ],
  );
  assert.equal(sentences("ok so. i went?! then 3.5 miles").length, 3);
});

test("one word marks every repeat, and a phrase marks one place", () => {
  assert.equal(findSpans(text, "kept", { max: 5 }).length, 3);
  assert.deepEqual(said(checkReading({ themes, patterns: [p(["kept"])] }, text)), [
    ["kept", "kept", "kept"],
  ]);
});

test("invented quotes, unknown themes, odd devices and overlaps are dropped", () => {
  const r = checkReading(
    {
      themes,
      patterns: [
        p(["nothing happened", "she burned every receipt"], { theme: "silence" }),
        p(["says nothing happened"]),
        p(["every receipt"], { theme: "made up" }),
        p(["every receipt"], { device: "vibes" }),
        p([]),
        null,
      ],
    },
    text,
  );
  assert.deepEqual(said(r), [["nothing happened"]]);
  assert.equal(r.dropped, 2);
});

test("theme counts come from the marks, and unused themes go", () => {
  const r = checkReading(
    {
      themes,
      patterns: [
        p(["nothing in the totals"], { theme: "silence" }),
        p(["kept"]),
        p(["every receipt"]),
      ],
    },
    text,
  );
  assert.deepEqual(
    r.themes.map((t) => [t.name, t.passages, t.sentences]),
    [
      ["keeping", 4, 3],
      ["silence", 1, 1],
    ],
  );
  assert.equal(r.patterns[0].marks[0][0] < r.patterns[1].marks[0][0], true);
});

test("measure counts words and skips the common ones", () => {
  const m = measure(text);
  assert.equal(m.sentences, 4);
  assert.deepEqual(m.repeated[0], { word: "kept", count: 3 });
  assert.equal(
    m.repeated.some((r) => r.word === "the"),
    false,
  );
});

test("a writer who may be in danger gets no annotations", async () => {
  const answer = {
    care: true,
    themes,
    patterns: [p(["kept"])],
    headline: "",
    thesis: {},
    question: "",
  };
  assert.deepEqual(await closeRead(text, { ask: async () => answer }), { care: true });
  assert.equal(await closeRead(text, { ask: async () => ({}) }), null);
});

test("pauses and repeats are found where they stand", () => {
  const t = "I waited — then... nothing; well-made\n\nnothing, 2 - 3 Nothing’s here.\n";
  const at = (list) => list.map(([a, b]) => t.slice(a, b));
  assert.deepEqual(at(pauses(t)), ["—", "...", ";", "\n\n", "-"]);
  assert.deepEqual(at(repeats(t, ["nothing"])), ["nothing", "nothing", "Nothing’s"]);
  assert.equal(measure(t).pauses, 5);
});

test("a pause can be quoted with the words on both sides of it", () => {
  const t = "I sat sorting them — hardware stores, a diner";
  assert.deepEqual(findSpans(t, "sorting them - hardware stores"), [[6, 36]]);
});

test("a note about punctuation the text doesn't have is dropped, and so is a pause with no stop", () => {
  const pause = (quotes, note) => p(quotes, { device: "pause", note });
  const read = (...patterns) => said(checkReading({ themes, patterns }, text)).length;
  assert.equal(read(pause(["nothing happened"], "the ellipsis trails off")), 0);
  assert.equal(read(pause(["kept every"], "you stop here")), 0);
  assert.equal(read(pause(["nothing happened"], "the sentence stops short")), 1);
  assert.equal(read(pause(["nothing in the totals"], "a line break sits on both sides")), 1);
});

test("the page opens on the pattern the model picked, wherever sorting puts it", () => {
  const patterns = [
    p(["I kept looking"], { instead: "I kept looking" }),
    p(["every receipt"], { instead: "the receipts" }),
  ];
  const r = checkReading({ themes, patterns, opens: 1 }, text);
  assert.deepEqual(
    [r.opens, r.patterns[1].wrote, r.patterns[1].instead],
    [1, "I kept looking", ""],
  );
  assert.equal(r.patterns[0].instead, "the receipts");
  assert.equal(checkReading({ themes, patterns, opens: 9 }, text).opens, 0);
});

test("a note that runs on is cut to three sentences", async () => {
  const note = "One here. Two here. Three here. Four here.";
  const answer = {
    care: false,
    themes,
    patterns: [p(["kept"], { point: "It stays", note })],
    opens: 1,
  };
  const r = await closeRead(text, {
    ask: async ({ name }) => (name === "close_reading" ? answer : {}),
  });
  assert.equal(r.patterns[0].note, "One here. Two here. Three here.");
});

test("the thesis blanks fit the sentence around them, and a missing blank drops the thesis", () => {
  const thesis = {
    they: "That it is a list.",
    say: "I now think that the list is an elegy",
    because: 'because "kept" comes back',
    matters: "This matters because it moves the grief into the order.",
  };
  const read = (t) => checkReading({ themes, patterns: [p(["kept"])], thesis: t }, text).thesis;
  assert.equal(read({ ...thesis, opener: "I used to think" }).opener, "I used to think");
  assert.deepEqual(read({ ...thesis, opener: "whatever" }), {
    opener: "someone might reasonably think",
    they: "that it is a list",
    say: "that the list is an elegy",
    because: '"kept" comes back',
    matters: "it moves the grief into the order",
  });
  assert.equal(read({ ...thesis, matters: "" }), null);
  assert.equal(
    read({ ...thesis, because: 'it stops at "thank you."' }).because,
    'it stops at "thank you"',
  );
  assert.equal(read("a plain string"), null);
  const whole =
    'Although I used to think that it is a list about this text, I now think that it is an elegy because "kept" comes back. This matters because it moves the grief.';
  assert.deepEqual(read(whole), {
    opener: "I used to think",
    they: "that it is a list",
    say: "that it is an elegy",
    because: '"kept" comes back',
    matters: "it moves the grief",
  });
});
