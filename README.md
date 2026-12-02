# Slip Tracker to Chankura

Static report (HTML/CSS/JS, no build, no external dependencies) of daily betting-slip results in 7-day weeks.
Week 1 = Tue 1 Dec 2026 to Mon 7 Dec 2026; week = days since 2026-12-01 // 7 + 1.

- `data/YYYY-MM-DD.json`: one daily report per day (from Money Maker)
- `data/index.json`: list of reported days (rebuilt by `update.py`)
- `update.py`: add a day

## Add a day
```
python3 update.py 2026-12-02
git add -A && git commit -m "Add 2026-12-02" && git push
```
Preview locally: `python3 -m http.server` then open http://localhost:8000
