import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_QUOTE_CHARS, verifyQuote } from "../../shared/quotes.mjs";

const text =
  "My father kept every receipt in a shoebox under the stairs. I didn’t know — a florist\nin March of a year my mother says nothing happened.";

test("a real quote comes back in the writer's exact words", () => {
  assert.equal(verifyQuote(text, "every receipt in a shoebox"), "every receipt in a shoebox");
});

test("case, quote marks, dashes and line breaks are forgiven", () => {
  assert.equal(
    verifyQuote(text, "“my father kept every receipt…”"),
    "My father kept every receipt",
  );
  assert.equal(
    verifyQuote(text, "I didn't know - a florist in March"),
    "I didn’t know — a florist in March",
  );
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
  for (const junk of ["", "   ", "... ... ...", null, undefined, 42])
    assert.equal(verifyQuote(text, junk), null);
});

test("the maximum quote length is inclusive", () => {
  const prefix = "one two ";
  const atLimit = `${prefix}${"x".repeat(MAX_QUOTE_CHARS - prefix.length)}`;
  assert.equal(verifyQuote(atLimit, atLimit), atLimit);
  assert.equal(verifyQuote(`${atLimit}x`, `${atLimit}x`), null);
});

test("unusual letters don't shift the returned words", () => {
  assert.equal(
    verifyQuote("İstanbul was loud and the sea was quiet", "the sea was quiet"),
    "the sea was quiet",
  );
});

test("a quote cannot drop a combining accent or stop inside an accented word", () => {
  const cafe = "Cafe\u0301";
  assert.equal(verifyQuote("I miss " + cafe, "I miss Cafe"), null);
  assert.equal(verifyQuote("I miss " + cafe + "s", "I miss " + cafe), null);
  assert.equal(verifyQuote("I miss " + cafe + ".", "I miss " + cafe), "I miss " + cafe);
});

test("whole words include letters written with two UTF-16 code units", () => {
  const text = "📚𝑥ray was here today 𝑥ray.";
  assert.equal(verifyQuote(text, "ray was here"), null);
  assert.equal(verifyQuote(text, "was here today 𝑥"), null);
  assert.equal(verifyQuote(text, "𝑥ray was here"), "𝑥ray was here");
});
