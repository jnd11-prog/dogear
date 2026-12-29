import { test } from "node:test";
import assert from "node:assert/strict";
import { cosineSimilarity, rankSemantic, semanticRank } from "../../shared/semantic-rank.mjs";

const books = [
  { id: "a", title: "A", author: "Writer 1", place: "Japan", subjects: ["grief"] },
  { id: "b", title: "B", author: "Writer 1", place: "Japan", subjects: ["loss"] },
  { id: "c", title: "C", author: "Writer 2", place: "France", subjects: ["memory"] },
  { id: "d", title: "D", author: "Writer 3", place: "Kenya", subjects: ["travel"] },
];
const vectors = { a: [1, 0], b: [1, 0], c: [1, 1], d: [0, 1] };
test("cosine compares direction and handles zero vectors and large magnitudes", () => {
  assert.equal(cosineSimilarity([2, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [-1, 0]), -1);
  assert.equal(cosineSimilarity([0, 0], [1, 0]), 0);
  assert.equal(cosineSimilarity([1e300, 0], [1e300, 0]), 1);
  assert.throws(() => cosineSimilarity([1], [1, 2]));
  assert.throws(() => cosineSimilarity([NaN], [1]));
});
test("semantic rank uses only candidates and preserves author/country diversity", () => {
  assert.deepEqual(
    rankSemantic([1, 0], books, vectors).map((p) => p.book.id),
    ["a", "c", "d"],
  );
});
test("ranking fails explicitly for missing vectors and duplicated IDs", () => {
  assert.throws(() => rankSemantic([1, 0], books, { a: [1, 0] }), /Missing embedding/);
  assert.throws(() => rankSemantic([1, 0], [books[0], books[0], books[1]], vectors), /unique/);
});
test("injected embedding provider gets writing and saved book metadata", async () => {
  const picks = await semanticRank("A sample", books, async (inputs) => {
    assert.equal(inputs[0], "A sample");
    assert.match(inputs[1], /grief/);
    return [[1, 0], ...books.map((b) => vectors[b.id])];
  });
  assert.equal(picks.length, 3);
  assert.equal(picks[0].book.id, "a");
});
