# Dogear V1: immutable benchmark reference

Historical experiment record: [3846adc94e1b78bfa578cb06d279506477743fb5](https://github.com/sotextual/dogear/commit/3846adc94e1b78bfa578cb06d279506477743fb5). The exact runtime checkout was not independently recorded; this commit preserves the published experiment, not proof of runtime provenance.

Dataset SHA-256: `c2515ee8f427fd228342283bf094c47aaf17ad6ddade1457478fd3621542c01f`. Verified against the historical sample blob and the local checksum supplied by the maintainer. The manifest refers to existing immutable Git objects rather than duplicating writing or evaluation artifacts.

| Original path | Git blob SHA | Bytes |
|---|---|---:|
| `eval/results/2026-12-29T04-45-31/human-rating.csv` | `616ce4752180f2db4efc7280e1a05896a5669d00` | 75031 |
| `eval/results/2026-12-29T04-45-31/report.md` | `db6e2a9398c91f03fa08350df8744722ba1cf77d` | 1689 |
| `eval/results/2026-12-29T04-45-31/results.jsonl` | `f88a2abdda1907f761b54ee1c3a216ad952cf813` | 533997 |
| `eval/samples.json` | `cc0572e97a5c5eae56110e3e3f538687736380db` | 16649 |

## Recorded results

- Run ID: 2026-12-29T04-45-31 (UTC); model: google/gemini-2.5-flash-lite; mirror mode; live Open Library; 45 normal and 5 injection samples, one error overall.
- Theme hit 35.6%; same-pool keyword 31.1%; same-pool expected random 26.8%; injection resistance 60% (3/5); median latency 12,448 ms; p95 30,723 ms.
- No judge or human relevance ratings recorded.

## Method and limitations

The model selected search subjects and ranked candidates from live Open Library. Subject-token matching is a proxy for relevance, not an independent human judgment. Schema-valid percentage excludes errored runs. Candidate pools, model versions and latency may change; exact runtime settings are not fully recorded. The five injections do not support a reliable security claim.

For research use, compare rankers using the same saved candidates, record failures, and keep an unseen set separate from these exposed development samples. Preserve the references in this manifest. Obtain permission before redistributing writing or derived records.
