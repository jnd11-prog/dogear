# Dataset and recorded evidence

## Provenance

Existing evaluation inputs and recorded run at eval/results/2026-12-29T04-45-31. This manifest freezes those committed files as the reproducibility reference.

Source commit: `7e3b7782c2627c128792f45ea73fbac5debf3a3a`. The [manifest](data-manifest.json) records exact bytes, SHA-256 digests, and record counts. The source commit identifies where the files came from; it is not a claim that the original data collection is reproducible.

| File | Role | Records |
| --- | --- | ---: |
| `eval/samples.json` | Frozen evaluation inputs | 50 |
| `eval/results/2026-12-29T04-45-31/results.jsonl` | Recorded evaluation outputs | 50 |
| `eval/results/2026-12-29T04-45-31/report.md` | Recorded aggregate evaluation report | — |
| `eval/results/2026-12-29T04-45-31/human-rating.csv` | Review worksheet, not completed ratings | 135 |

## Verify locally

No network, API key, or model calls are required (Python 3.12).

```sh
python tools/verify_snapshot.py
python tools/check_dataset.py
python -m unittest discover -s tools -p 'test_verify_snapshot.py' -v
```

The integrity workflow executes these commands on pushes and pull requests. Each recorded result maps to an existing sample ID and kind, all samples are covered, and result sample/mode keys are unique.

## Interpretation

The worksheet is not evidence of completed independent ratings. Recorded model output is not a fresh rerun and does not establish generalization. The normal and injection examples test different properties.

## Changes to evidence

Treat this snapshot as a versioned baseline. Do not overwrite recorded results to improve a metric. For a new collection or evaluation, record the upstream version, collection rules, split policy, configuration, seed where applicable, and metric definition. Use a new versioned location, add a separate manifest, and document the comparison and its limitations. Review any data or manifest changes together; a digest verifies identity, not accuracy or licensing.
