"""Regression tests for the snapshot guard; no network or project dependencies."""
import hashlib
from pathlib import Path
import tempfile
import unittest

from verify_snapshot import record_count, verify


class SnapshotTests(unittest.TestCase):
    def test_valid_missing_tampered_and_duplicate(self):
        original = b'[{"id": 1}]'
        entry = {
            "path": "data.json",
            "format": "json",
            "bytes": len(original),
            "sha256": hashlib.sha256(original).hexdigest(),
            "records": 1,
        }
        manifest = {"schema_version": 1, "files": [entry]}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            file = root / entry["path"]
            file.write_bytes(original)
            self.assertEqual(verify(root, manifest), [])
            file.write_bytes(b'[{"id": 2}]')
            self.assertTrue(any("SHA-256" in e for e in verify(root, manifest)))
            file.unlink()
            self.assertTrue(verify(root, manifest))
            file.write_bytes(original)
            self.assertTrue(verify(root, {**manifest, "files": [entry, entry]}))

    def test_formats(self):
        self.assertEqual(record_count(b'{"rows":[1,2]}', {"format": "json", "record_path": ["rows"]}), 2)
        self.assertEqual(record_count(b'{"x":1}\n\n{"x":2}\n', {"format": "jsonl"}), 2)
        self.assertEqual(record_count(b'a,b\n"x,y",z\n', {"format": "csv"}), 1)
        with self.assertRaises(ValueError):
            record_count(b'a,b\n1\n', {"format": "csv"})
        with self.assertRaises(ValueError):
            record_count(b'1\n', {"format": "jsonl"})
        with self.assertRaises(ValueError):
            record_count(b'{broken', {"format": "json"})

    def test_escape(self):
        manifest = {"schema_version": 1, "files": [{"path": "../outside"}]}
        with tempfile.TemporaryDirectory() as directory:
            self.assertTrue(any("escapes" in e for e in verify(Path(directory), manifest)))


if __name__ == "__main__":
    unittest.main()
