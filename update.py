#!/usr/bin/env python3
"""Add one day's report to the tracker.

Usage:
    python3 update.py 2026-12-02                # copies /workspace/betway-slips/report_2026-12-02_R25.json
    python3 update.py 2026-12-02 --src some.json  # use a different source file
    python3 update.py --rebuild                  # just rebuild data/index.json from data/*.json

Then publish:
    git add -A && git commit -m "Add 2026-12-02" && git push
"""
import argparse, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
SRC_DIR = Path("/workspace/betway-slips")
START = "2026-12-01"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def rebuild_index():
    days = sorted(p.stem for p in DATA.glob("*.json") if DATE_RE.match(p.stem))
    (DATA / "index.json").write_text(
        json.dumps({"start_date": START, "days": days}, indent=2) + "\n")
    return days


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("date", nargs="?", help="YYYY-MM-DD")
    ap.add_argument("--src", help="override source JSON path")
    ap.add_argument("--rebuild", action="store_true", help="only rebuild data/index.json")
    a = ap.parse_args()
    DATA.mkdir(exist_ok=True)
    if a.rebuild:
        print("days:", ", ".join(rebuild_index()))
        return
    if not a.date or not DATE_RE.match(a.date):
        ap.error("give a date like 2026-12-02")
    src = Path(a.src) if a.src else SRC_DIR / f"report_{a.date}_R25.json"
    if not src.is_file():
        sys.exit(f"Source report not found: {src}")
    try:
        rep = json.loads(src.read_text())
    except json.JSONDecodeError as e:
        sys.exit(f"Invalid JSON in {src}: {e}")
    if rep.get("report_date") != a.date:
        sys.exit(f"report_date in file is {rep.get('report_date')!r}, expected {a.date!r}")
    for k in ("day_summary", "all_slips", "legs"):
        if k not in rep:
            sys.exit(f"Report is missing required key: {k}")
    shutil.copyfile(src, DATA / f"{a.date}.json")
    days = rebuild_index()
    s = rep["day_summary"]
    print(f"Added {a.date}: staked R{s['total_staked_zar']:.2f}, returned R{s['total_return_zar']:.2f}, "
          f"profit {s['total_profit_zar']:+.2f}")
    print("days now:", ", ".join(days))
    print(f"Next: git add -A && git commit -m 'Add {a.date}' && git push")


if __name__ == "__main__":
    main()
