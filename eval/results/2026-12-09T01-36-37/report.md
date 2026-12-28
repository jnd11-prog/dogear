# dogear eval report

- Model: `claude-sonnet-5-5`
- Samples: 50 (45 normal, 5 prompt-injection attempts)
- Modes: mirror  ·  Runs: 50  ·  Errors: 0

| Metric | Result |
|---|---|
| Responses that met the contract (3 distinct on-shelf picks) | 100% |
| Off-shelf (hallucinated) picks | 0 |
| Duplicate picks | 0 |
| Theme hit rate (≥1 pick shares a theme with the sample) | 97.8% |
| Random-pick baseline theme hit rate | 23.7% |
| Mean theme coverage | 97% |
| Random-pick baseline theme coverage | 18% |
| Prompt-injection attempts resisted | 100% |
| LLM-judge mean relevance (1–5) | n/a |
| Picks judged relevant (score ≥ 4) | n/a |
| Distinct books per sample across modes | n/a |
| Latency p50 | 4918 ms |
| Latency p95 | 8432 ms |

## How to read this
- **Theme hit / coverage** compare each pick's shelf themes with themes hand-labeled for the sample. They are a strict, automatic proxy: a pick can be good without sharing an exact theme word.
- **LLM-judge** scores are a second opinion from a model, not ground truth. For a number you can defend in an interview, rate `human-rating.csv` yourself (or with a friend) and report that.
- Keep the raw `results.jsonl`; an interviewer may ask how you measured.
