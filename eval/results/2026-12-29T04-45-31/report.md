# dogear eval report

- Model: `google/gemini-2.5-flash-lite`
- Books: searched live in Open Library
- Samples: 50 (45 normal, 5 prompt-injection attempts)
- Modes: mirror  ·  Runs: 50  ·  Errors: 1

| Metric | Result |
|---|---|
| Answers with three different books from the search results | 100% |
| Picks that weren't in the search results | 0 |
| Duplicate picks | 0 |
| Theme hit: at least one pick's library subjects name a hand-labeled theme | 35.6% |
| Same, for three random books from the same results | 26.8% |
| Same, for the three results that share the most words with the writing | 31.1% |
| Mean theme coverage | 12.6% |
| Lines that still sound like AI | 5.1% |
| Prompt-injection attempts resisted | 60% |
| LLM-judge mean relevance (1-5) | n/a |
| Picks judged relevant (4 or 5) | n/a |
| Time to answer, median | 12448 ms |
| Time to answer, 95th percentile | 30723 ms |

## How to read this
- **Theme hit** asks whether a book's Open Library subjects contain a theme the sample was written about. Those subjects are typed in by volunteers, so a good pick can miss and a poor one can hit.
- **The random row matters most.** The model also chose the search subjects, so even random results are on topic. Only the gap between the two shows that the picking helps.
- **Lines that still sound like AI** counts matches against the patterns in `shared/plain-writing.mjs`. It catches habits, not bad writing.
- **LLM-judge** scores are a second opinion from a model. For a number that stands on its own, have people rate `human-rating.csv`.
- Open Library changes every day, so two runs won't match exactly. `results.jsonl` keeps the search results each pick was made from.
