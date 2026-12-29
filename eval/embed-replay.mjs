#!/usr/bin/env node
// Opt-in, loopback-only embedding generation for the frozen replay.
// Run a local Ollama server with an embedding model installed first.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { bookEmbeddingText } from "../shared/semantic-rank.mjs";

export async function buildReplayVectors(samples, rows, embed) {
  const byId = new Map(samples.map((s) => [s.id, s]));
  const vectors = Object.create(null);
  const failed = [];
  for (const row of rows) {
    if (row.mode !== "mirror" || row.kind !== "normal" || row.error || row.candidates?.length < 3)
      continue;
    try {
      const sample = byId.get(row.id);
      const batch = [sample.text, ...row.candidates.map(bookEmbeddingText)];
      const values = await embed(batch);
      if (
        !Array.isArray(values) ||
        values.length !== batch.length ||
        values.some(
          (v) =>
            !Array.isArray(v) ||
            !v.length ||
            !v.every(Number.isFinite) ||
            v.length !== values[0].length,
        )
      ) {
        throw new Error("Invalid embedding response");
      }
      vectors[row.id] = {
        query: values[0],
        books: Object.fromEntries(row.candidates.map((b, i) => [b.id, values[i + 1]])),
      };
    } catch {
      failed.push(row.id); // do not log writing or provider error bodies
    }
  }
  return { vectors, failed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [samplesPath, rowsPath, model, output] = process.argv.slice(2);
  if (!samplesPath || !rowsPath || !model || !output?.endsWith(".local")) {
    throw new Error(
      "Usage: node eval/embed-replay.mjs samples.json results.jsonl local-model vectors.local",
    );
  }
  const samples = JSON.parse(readFileSync(samplesPath, "utf8"));
  const rows = readFileSync(rowsPath, "utf8").trim().split("\n").map(JSON.parse);
  const embed = async (input) => {
    const data = await fetch("http://127.0.0.1:11434/api/embed", {
      method: "POST",
      headers: { "content-type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({ model, input, truncate: false }),
    });
    if (!data.ok) throw new Error("Local embedding request failed");
    return (await data.json()).embeddings;
  };
  const { vectors, failed } = await buildReplayVectors(samples, rows, embed);
  // Ignore *.local in Git and refuse to overwrite an existing file.
  writeFileSync(output, JSON.stringify({ model, vectors, failed }) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log(
    "Embedded " + Object.keys(vectors).length + " samples; " + failed.length + " failed.",
  );
  if (failed.length) process.exitCode = 1;
}
