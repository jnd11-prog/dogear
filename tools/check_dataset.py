"""Validate structural relationships in the recorded evidence."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

samples = json.loads((ROOT / "eval/samples.json").read_text())
ids = {sample["id"]: sample["kind"] for sample in samples}
if len(ids) != len(samples):
    raise SystemExit("duplicate sample ID")
rows = [json.loads(line) for line in (ROOT / "eval/results/2026-12-29T04-45-31/results.jsonl").read_text().splitlines() if line.strip()]
if any(row["id"] not in ids or row["kind"] != ids[row["id"]] for row in rows):
    raise SystemExit("result does not match a sample ID and kind")
if {row["id"] for row in rows} != set(ids):
    raise SystemExit("baseline does not cover every sample")
keys = [(row["id"], row["mode"]) for row in rows]
if len(keys) != len(set(keys)):
    raise SystemExit("duplicate sample/mode result")
print(f"{len(ids)} distinct sample IDs; {len(rows)} matched results")
