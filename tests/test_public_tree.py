import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from tools.validate_public import check_tree

ROOT = Path(__file__).resolve().parents[1]


class PublicResearchTests(unittest.TestCase):
    def test_public_registry_and_reports_validate(self):
        result = subprocess.run([sys.executable, str(ROOT / "tools" / "validate_public.py"), "--tracked"], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_every_public_report_is_reachable_from_registry(self):
        registry = json.loads((ROOT / "data/reports.json").read_text(encoding="utf-8"))
        refs = {row["contentRef"] for row in registry["reports"]}
        reports = {path.relative_to(ROOT).as_posix() for path in (ROOT / "reports").glob("*.html")}
        self.assertEqual(refs, reports)
        self.assertEqual(len({row["id"] for row in registry["reports"]}), len(registry["reports"]))
        self.assertFalse(any("Synthetic" in row.get("tags", []) for row in registry["reports"]))

    def test_validator_finds_duplicate_ids_missing_files_and_broken_links(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); (root / "data").mkdir(); (root / "reports").mkdir()
            registry = {"version": 1, "reports": [
                {"id":"same", "title":"Synthetic one", "researchDate":"2026-01-01", "contentRef":"reports/2026-01-01-first.html"},
                {"id":"same", "title":"Synthetic two", "researchDate":"2026-01-02", "contentRef":"reports/2026-01-02-missing.html"},
            ]}
            (root / "data/reports.json").write_text(json.dumps(registry), encoding="utf-8")
            (root / "reports/2026-01-01-first.html").write_text('<a href="missing.html">Missing</a>', encoding="utf-8")
            problems = check_tree(["data/reports.json", "reports/2026-01-01-first.html"], source_root=root)
            self.assertTrue(any("Duplicate report id" in item for item in problems))
            self.assertTrue(any("Report HTML file is missing" in item for item in problems))
            self.assertTrue(any("Broken local report link" in item for item in problems))

    def test_reader_gate_session_and_standalone_iframe_contract(self):
        app = (ROOT / "assets/js/app.js").read_text(encoding="utf-8")
        index = (ROOT / "index.html").read_text(encoding="utf-8")
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        css = (ROOT / "assets/css/layout.css").read_text(encoding="utf-8")
        self.assertIn("sessionStorage.setItem(SESSION_KEY", app)
        self.assertIn("sessionStorage.removeItem(SESSION_KEY)", app)
        self.assertIn("Back to Library", app)
        self.assertIn("sandbox', 'allow-scripts allow-popups allow-forms", app)
        self.assertNotIn("allow-same-origin", app)
        self.assertNotIn("public files", index)
        self.assertIn("without unlocking the website", readme)
        self.assertIn("reading-mode", css)


if __name__ == "__main__": unittest.main()
