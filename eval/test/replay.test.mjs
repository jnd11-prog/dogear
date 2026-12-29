import { test } from "node:test";
import assert from "node:assert/strict";
import { compareRankers } from "../replay-rankers.mjs";
const books = ["a", "b", "c"].map((id) => ({ id, title: id, author: id, subjects: ["grief"] }));
const samples = [
  { id: "1", kind: "normal", text: "grief", intended_themes: ["grief"] },
  { id: "2", kind: "normal", text: "grief", intended_themes: ["grief"] },
];
const rows = [
  {
    id: "1",
    kind: "normal",
    mode: "mirror",
    candidates: books,
    picks: books.map((book) => ({ book })),
  },
  { id: "2", kind: "normal", mode: "mirror", error: "offline" },
];
test("replay reports unavailable historical rows and does not invent semantic scores", () => {
  const r = compareRankers(samples, rows);
  assert.equal(r.comparableV1Runs, 1);
  assert.equal(r.missing.length, 1);
  assert.equal(r.historical.v1Hit, 1);
  assert.equal(r.semantic, null);
});
test("missing vectors are counted as failed attempts instead of silently dropped", () => {
  const r = compareRankers(samples, rows, {});
  assert.equal(r.semantic.attempted, 1);
  assert.equal(r.semantic.succeeded, 0);
  assert.equal(r.semantic.hitAllAttempted, 0);
  assert.equal(r.semantic.paired.semanticHit, null);
});
test("supplied vectors yield an actual paired result", () => {
  const r = compareRankers(samples, rows, { 1: { query: [1], books: { a: [1], b: [1], c: [1] } } });
  assert.equal(r.semantic.paired.count, 1);
  assert.equal(r.semantic.paired.semanticHit, 1);
});

test("embedding generation preserves sample identity and records failed requests", async () => {
  const { buildReplayVectors } = await import("../embed-replay.mjs");
  const completed = await buildReplayVectors(samples, rows, async (inputs) =>
    inputs.map(() => [1, 0]),
  );
  assert.deepEqual(Object.keys(completed.vectors), ["1"]);
  assert.deepEqual(completed.failed, []);
  const failed = await buildReplayVectors(samples, rows, async () => {
    throw new Error("offline");
  });
  assert.deepEqual(failed.failed, ["1"]);
  assert.deepEqual(Object.keys(failed.vectors), []);
});
