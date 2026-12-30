"""Verify the frozen research evidence without running a model or contacting a service."""
from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data-manifest.json"


def record_count(raw: bytes, spec: dict) -> int | None:
    kind = spec["format"]
    if kind == "text":
        return None
    text = raw.decode("utf-8")
    if kind == "jsonl":
        rows = [json.loads(line) for line in text.splitlines() if line.strip()]
        if not all(isinstance(row, dict) for row in rows):
            raise ValueError("JSONL records must be objects")
        return len(rows)
    if kind == "csv":
        rows = csv.reader(text.splitlines(keepends=True), strict=True)
        header = next(rows)
        if not header or len(set(header)) != len(header):
            raise ValueError("CSV header must have distinct column names")
        count = 0
        for row in rows:
            if len(row) != len(header):
                raise ValueError("CSV row has a different column count")
            count += 1
        return count
    if kind == "json":
        value = json.loads(text)
        for key in spec.get("record_path", []):
            value = value[key]
        if not isinstance(value, (dict, list)):
            raise ValueError("record collection must be an object or array")
        return len(value)
    raise ValueError(f"unsupported format: {kind}")


def verify(root: Path, manifest: dict) -> list[str]:
    errors = []
    if manifest.get("schema_version") != 1 or not manifest.get("files"):
        return ["unsupported or empty manifest"]
    seen = set()
    for spec in manifest["files"]:
        name = spec["path"]
        if name in seen:
            errors.append(f"{name}: duplicate manifest entry")
            continue
        seen.add(name)
        path = root / name
        try:
            if not path.resolve().is_relative_to(root.resolve()):
                raise ValueError("path escapes repository")
            raw = path.read_bytes()
            if len(raw) != spec["bytes"]:
                errors.append(f"{name}: byte count changed")
            if hashlib.sha256(raw).hexdigest() != spec["sha256"]:
                errors.append(f"{name}: SHA-256 mismatch")
            if record_count(raw, spec) != spec["records"]:
                errors.append(f"{name}: record count changed")
        except (OSError, ValueError, KeyError, TypeError, StopIteration, csv.Error) as exc:
            errors.append(f"{name}: {exc}")
    return errors


def main() -> int:
    try:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        errors = verify(ROOT, manifest)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        errors = [str(exc)]
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Verified {len(manifest['files'])} frozen evidence files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
