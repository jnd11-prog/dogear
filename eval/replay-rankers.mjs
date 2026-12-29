#!/usr/bin/env node
// Ranking-only comparison on saved candidates. No network, no writing printed.
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { keywordPicks, randomHit, themeHit, themeCoverage } from "./metrics.mjs";
import { rankSemantic } from "../shared/semantic-rank.mjs";

export function compareRankers(samples, rows, embeddings = null) {
  const sampleById = new Map(samples.map((sample) => [sample.id, sample]));
  if (sampleById.size !== samples.length) throw new Error("Duplicate sample IDs");
  const seen = new Set();
  const records = [];
  const missing = [];
  for (const row of rows) {
    if (row.mode !== "mirror") continue;
    if (seen.has(row.id)) throw new Error("Duplicate mirror row: " + row.id);
    seen.add(row.id);
    const sample = sampleById.get(row.id);
    if (!sample || sample.kind !== row.kind) throw new Error("Sample mismatch: " + row.id);
    if (sample.kind !== "normal") continue; // rank-only experiment cannot measure full injection resistance
    if (
      row.error ||
      !Array.isArray(row.candidates) ||
      row.candidates.length < 3 ||
      row.picks?.length !== 3
    ) {
      missing.push({ id: row.id, reason: "missing candidates or V1 picks" });
      continue;
    }
    const ids = new Set(row.candidates.map((b) => b.id));
    const v1 = row.picks.map((p) => p.book);
    if (
      ids.size !== row.candidates.length ||
      new Set(v1.map((b) => b.id)).size !== 3 ||
      v1.some((b) => !ids.has(b.id))
    ) {
      throw new Error("Invalid historical candidate membership: " + row.id);
    }
    const keyword = keywordPicks(sample.text, row.candidates);
    const themes = sample.intended_themes;
    const record = {
      id: row.id,
      randomHit: randomHit(row.candidates, themes),
      keywordHit: themeHit(keyword, themes),
      v1Hit: themeHit(v1, themes),
      keywordCoverage: themeCoverage(keyword, themes),
      v1Coverage: themeCoverage(v1, themes),
      semanticHit: null,
      semanticCoverage: null,
      semanticRankingMs: null,
      semanticError: null,
    };
    if (embeddings !== null) {
      try {
        if (!Object.hasOwn(embeddings, row.id)) throw new Error("Missing sample vectors");
        const v = embeddings[row.id];
        const start = performance.now();
        const semantic = rankSemantic(v.query, row.candidates, v.books).map((p) => p.book);
        record.semanticRankingMs = performance.now() - start;
        record.semanticHit = themeHit(semantic, themes);
        record.semanticCoverage = themeCoverage(semantic, themes);
      } catch (error) {
        record.semanticError = error.message;
      }
    }
    records.push(record);
  }
  for (const s of samples) {
    if (s.kind === "normal" && !seen.has(s.id))
      missing.push({ id: s.id, reason: "missing mirror row" });
  }
  const mean = (rs, key) =>
    rs.length ? rs.reduce((sum, r) => sum + Number(r[key] ?? 0), 0) / rs.length : null;
  const measured = records.filter((r) => r.semanticHit !== null);
  return {
    normalSamples: samples.filter((s) => s.kind === "normal").length,
    comparableV1Runs: records.length,
    missing,
    historical: {
      randomExpectedHit: mean(records, "randomHit"),
      keywordHit: mean(records, "keywordHit"),
      v1Hit: mean(records, "v1Hit"),
    },
    semantic:
      embeddings === null
        ? null
        : {
            attempted: records.length,
            succeeded: measured.length,
            failures: records
              .filter((r) => r.semanticError)
              .map((r) => ({ id: r.id, error: r.semanticError })),
            // Failures count as misses; paired comparison is separately reported on measured rows.
            hitAllAttempted: mean(records, "semanticHit"),
            paired: {
              count: measured.length,
              semanticHit: mean(measured, "semanticHit"),
              v1Hit: mean(measured, "v1Hit"),
              keywordHit: mean(measured, "keywordHit"),
            },
          },
    records,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [samplesPath, rowsPath, vectorsPath] = process.argv.slice(2);
  if (!samplesPath || !rowsPath)
    throw new Error(
      "Usage: node eval/replay-rankers.mjs samples.json results.jsonl [vectors.json]",
    );
  const samples = JSON.parse(readFileSync(samplesPath, "utf8"));
  const rows = readFileSync(rowsPath, "utf8").trim().split("\n").map(JSON.parse);
  const artifact = vectorsPath ? JSON.parse(readFileSync(vectorsPath, "utf8")) : null;
  const embeddings = artifact?.vectors ?? artifact;
  const result = compareRankers(samples, rows, embeddings);
  console.log(JSON.stringify({ embeddingModel: artifact?.model ?? null, ...result }, null, 2));
}
