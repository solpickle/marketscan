#!/usr/bin/env python3
"""Check the public report registry, dated HTML reports and allowed project files."""
import argparse
import json
import re
import subprocess
import sys
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = "data/reports.json"
EXACT = {
    ".gitignore", ".nojekyll", "AGENTS.md", "README.md", "index.html", "package.json",
    ".github/workflows/pages.yml", ".github/workflows/security.yml",
    "assets/css/tokens.css", "assets/css/layout.css", "assets/css/components.css", "assets/js/app.js",
    "data/reports.json", "tools/build_site.py", "tools/validate_public.py", "tests/browser.e2e.mjs", "tests/test_public_tree.py",
}
GENERATED = {".git", "__pycache__", "node_modules", ".venv", "venv", ".pytest_cache", "test-results", "playwright-report"}
REPORT_NAME = re.compile(r"^reports/\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.html$")


class LocalLinks(HTMLParser):
    def __init__(self): super().__init__(); self.hrefs = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ("href", "src", "poster"):
            if attrs.get(key): self.hrefs.append(attrs[key])


def allowed(path):
    path = path.replace("\\", "/")
    return path in EXACT or bool(REPORT_NAME.fullmatch(path))


def index_paths():
    return subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()


def read_file(path, staged, source_root=ROOT):
    if staged and source_root == ROOT:
        result = subprocess.run(["git", "show", f":{path}"], cwd=ROOT, capture_output=True)
        if result.returncode: raise FileNotFoundError(f"Missing staged file: {path}")
        return result.stdout
    return (source_root / path).read_bytes()


def check_tree(paths, staged=False, source_root=ROOT):
    problems = []
    if REGISTRY not in paths: return ["data/reports.json is missing"]
    try:
        registry = json.loads(read_file(REGISTRY, staged, source_root).decode("utf-8"))
        if registry.get("version") != 1 or not isinstance(registry.get("reports"), list): raise ValueError("Expected a version 1 registry with a reports array")
    except Exception as exc: return [f"Invalid report registry: {exc}"]
    report_ids = set(); report_paths = set()
    for report in registry["reports"]:
        if not isinstance(report, dict): problems.append("Registry report entry is not an object"); continue
        required = ("id", "title", "researchDate", "contentRef")
        if any(not isinstance(report.get(k), str) or not report[k].strip() for k in required):
            problems.append(f"Report entry is missing one of {', '.join(required)}"); continue
        if report["id"] in report_ids: problems.append(f"Duplicate report id: {report['id']}")
        report_ids.add(report["id"])
        try: date.fromisoformat(report["researchDate"])
        except ValueError: problems.append(f"Invalid research date for report id {report['id']}")
        if report.get("publicationDate"):
            try: date.fromisoformat(report["publicationDate"])
            except (TypeError, ValueError): problems.append(f"Invalid publication date for report id {report['id']}")
        for field in ("tags", "companies", "relatedReportIds"):
            if field in report and (not isinstance(report[field], list) or not all(isinstance(value, str) for value in report[field])):
                problems.append(f"{field} must be an array of strings for report id {report['id']}")
        for field in ("category", "description"):
            if field in report and not isinstance(report[field], str): problems.append(f"{field} must be text for report id {report['id']}")
        path = report["contentRef"]
        if path in report_paths: problems.append(f"Multiple registry entries point to the same report: {path}")
        report_paths.add(path)
        if not REPORT_NAME.fullmatch(path): problems.append(f"Report path must be a descriptive, date-prefixed HTML filename: {path}"); continue
        if not path.startswith(f"reports/{report['researchDate']}-"): problems.append(f"Report filename date does not match research date: {path}")
        if path not in paths: problems.append(f"Report HTML file is missing: {path}"); continue
        try:
            source = read_file(path, staged, source_root).decode("utf-8")
            parser = LocalLinks(); parser.feed(source)
            report_disk_path = (source_root / path).resolve()
            for url in parser.hrefs:
                parsed = urlsplit(url)
                if parsed.scheme or url.startswith(("//", "#", "data:", "javascript:")): continue
                target = unquote(parsed.path)
                if not target: continue
                target_path = (report_disk_path.parent / target).resolve() if not target.startswith("/") else (source_root / target.lstrip("/")).resolve()
                if source_root not in target_path.parents and target_path != source_root: problems.append(f"Report link escapes the project: {path} -> {url}")
                elif not target_path.is_file(): problems.append(f"Broken local report link: {path} -> {url}")
        except Exception as exc: problems.append(f"Cannot read report {path}: {exc}")
    for report in registry["reports"]:
        if isinstance(report, dict):
            related = report.get("relatedReportIds", [])
            if not isinstance(related, list): problems.append(f"Related report IDs must be an array: {report.get('id', '<missing>')}")
            else:
                for related_id in related:
                    if not isinstance(related_id, str): problems.append(f"Related report ID must be text in {report.get('id', '<missing>')}")
                    elif related_id not in report_ids: problems.append(f"Unknown related report ID {related_id} in {report.get('id', '<missing>')}")
    if report_paths != {p for p in paths if REPORT_NAME.fullmatch(p)}:
        problems.append("Registry report paths do not match the available dated HTML reports")
    for path in paths:
        if not allowed(path): problems.append(f"Unexpected public file: {path}")
        if path.lower().endswith((".zip", ".png", ".jpg", ".jpeg", ".gif", ".pdf", ".docx", ".xlsx", ".csv", ".tsv", ".tmp", ".pyc")):
            problems.append(f"Unapproved public artifact type: {path}")
    return problems


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--staged", action="store_true", help="Validate files in the Git index")
    group.add_argument("--tracked", action="store_true", help="Validate tracked files plus non-ignored working-tree files")
    group.add_argument("--site", type=Path, help="Validate a deployable site directory")
    args = parser.parse_args()
    if args.site:
        site = args.site.resolve(); paths = [p.relative_to(site).as_posix() for p in site.rglob("*") if p.is_file()]
        problems = check_tree(paths, staged=False, source_root=site)
        deployed = {"index.html", ".nojekyll", "data/reports.json", "assets/css/tokens.css", "assets/css/layout.css", "assets/css/components.css", "assets/js/app.js"}
        if set(paths) != deployed | {p for p in paths if REPORT_NAME.fullmatch(p)}: problems.append("Deploy artifact contains unauthorized or missing app files")
    else:
        paths = index_paths()
        if not args.staged:
            paths = sorted(set(paths + [p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*") if p.is_file() and not any(x in GENERATED for x in p.relative_to(ROOT).parts)]))
        problems = check_tree(paths, staged=args.staged)
    if problems:
        print("MarketScan validation failed:\n" + "\n".join(f"- {problem}" for problem in problems), file=sys.stderr); return 1
    print("MarketScan registry, report files, links and public paths are valid.")
    return 0


if __name__ == "__main__": raise SystemExit(main())
