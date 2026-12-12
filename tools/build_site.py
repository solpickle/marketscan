#!/usr/bin/env python3
"""Assemble the small website artifact from its app, registry and public HTML reports."""
import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = ["index.html", ".nojekyll", "data/reports.json", "assets/css/tokens.css", "assets/css/layout.css", "assets/css/components.css", "assets/js/app.js"]


def build(destination):
    destination = Path(destination).resolve()
    if destination == ROOT or ROOT in destination.parents:
        raise ValueError("Site output must be outside the source repository")
    if destination.exists(): raise FileExistsError(f"Refusing to replace existing output: {destination}")
    for relative in FILES:
        target = destination / relative; target.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(ROOT / relative, target)
    reports = destination / "reports"; reports.mkdir(exist_ok=True)
    for source in (ROOT / "reports").glob("*.html"):
        shutil.copy2(source, reports / source.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(); parser.add_argument("--out", type=Path, required=True)
    build(parser.parse_args().out)
