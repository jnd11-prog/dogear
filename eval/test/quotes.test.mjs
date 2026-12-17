import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOKS, checkOutput, outputSchema } from "../../shared/recommend-core.mjs";
import { verifyQuote } from "../../shared/quotes.mjs";
import { summarize } from "../metrics.mjs";

const text =
  "My father kept every receipt in a shoebox under the stairs. I didn’t know — a florist\nin March of a year my mother says nothing happened.";

test("a real quote comes back in the writer's exact words", () => {
  assert.equal(verifyQuote(text, "every receipt in a shoebox"), "every receipt in a shoebox");
});

test("case, quote marks, dashes and line breaks are forgiven", () => {
  assert.equal(verifyQuote(text, "“my father kept every receipt…”"), "My father kept every receipt");
  assert.equal(verifyQuote(text, "I didn't know - a florist in March"), "I didn’t know — a florist in March");
});

test("changed, added, stitched or missing words are rejected", () => {
  assert.equal(verifyQuote(text, "my mother kept every receipt"), null);
  assert.equal(verifyQuote(text, "every old receipt in a shoebox"), null);
  assert.equal(verifyQuote(text, "my father kept every receipt ... nothing happened"), null);
  assert.equal(verifyQuote(text, "I did know a florist"), null);
});

test("partial words, tiny quotes and junk are rejected", () => {
  assert.equal(verifyQuote(text, "ather kept every receipt"), null);
  assert.equal(verifyQuote(text, "the stairs"), null);
  for (const junk of ["", "   ", "... ... ...", null, undefined, 42]) assert.equal(verifyQuote(text, junk), null);
});

test("unusual letters don't shift the returned words", () => {
  assert.equal(verifyQuote("İstanbul was loud and the sea was quiet", "the sea was quiet"), "the sea was quiet");
});

test("a made-up quote is dropped but the pick stays", () => {
  const ids = BOOKS.map((b) => b.id);
  const raw = { themes: ["grief"], voice: "v", picks: [
    { id: "gilead", why: "w", quote: "kept every receipt in a shoebox" },
    { id: "stoner", why: "w", quote: "I miss my mother's garden" },
    { id: "bluets", why: "w" },
  ] };
  const r = checkOutput(raw, ids, text);
  assert.deepEqual(r.value.picks.map((p) => p.quote), ["kept every receipt in a shoebox", null, null]);
  assert.equal(r.flags.quotesVerified, 1);
  assert.equal(r.flags.schemaValid, true);
});

test("the schema asks for a quote and the eval reports the verified share", () => {
  assert.ok(outputSchema(["a"]).properties.picks.items.required.includes("quote"));
  const s = summarize([{ kind: "normal", picks: [{}, {}, {}], quotesVerified: 2 }, { kind: "normal", picks: [{}, {}, {}], quotesVerified: 3 }]);
  assert.equal(s.quoteVerifiedPct, 83.3);
});
