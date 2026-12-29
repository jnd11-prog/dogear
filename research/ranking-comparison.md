# Frozen-candidate ranking comparison: preliminary results

Research question: does embedding-based ranking of the same books improve thematic relevance over the original LLM? This is a ranking-only study, not an evaluation of semantic retrieval or the entire recommendation pipeline.

## Verified historical replay

Recomputed on 45 normal samples using the original archived candidate sets and original selected books. No normal samples were missing. The sole historical run error was an injection sample (not part of this ranking study).

| Ranker | Theme hit |
|---|---:|
| A: Expected random selection | 26.849% |
| B: Keyword overlap | 31.111% (14/45) |
| C: Historical LLM picks | 35.556% (16/45) |
| D: Semantic ranking | Not measured |

Historical scores match the original report after rounding. This is a reproduction from saved records, not a rerun of the live model. No real semantic embeddings or independent-reader scores were available. There is no evidence yet of improved V2 performance or security. Synthetic vector unit tests verify the implementation only.

## Reproduce

Use the original files from the immutable commit referenced in [baseline-v1](baseline-v1/README.md). Do not publish copies of private writing, vectors or raw derived outputs.

```bash
node eval/replay-rankers.mjs eval/samples.json eval/results/2026-12-29T04-45-31/results.jsonl
```

For a real semantic run, install and start a local Ollama service and select a locally installed embedding model (not a cloud model). Pass its exact model tag as MODEL:

```bash
node eval/embed-replay.mjs eval/samples.json eval/results/2026-12-29T04-45-31/results.jsonl "$MODEL" vectors.local
node eval/replay-rankers.mjs eval/samples.json eval/results/2026-12-29T04-45-31/results.jsonl vectors.local > comparison.local
```

The generator uses a loopback-only endpoint, disables redirects and does not print the writing. Keep vectors and per-sample outputs private; *.local is ignored by Git. Record model version/digest and machine, embedding generation time and any failures separately. The replay uses only the saved pool, validates unique IDs, compares the same samples, records failures, and reports both all-attempted and paired scores. Its ranking-time measure excludes embedding generation, so it is not comparable to full V1 response latency.

## Limits and next steps

- Theme matching is a noisy subject-token proxy; diversity rules are applied to semantic and historical LLM ranking, but historical random and keyword baselines are unconstrained. Add equally constrained comparators as a separate sensitivity analysis.
- Original V1 explanations and injection resistance are not comparable to ranking-only V2. Run an expanded full-pipeline attack suite before any security claim.
- Use independent, consented, blind reader judgments and a new untouched test set before claiming generalization. Publish aggregate results and regressions whether positive or negative.
