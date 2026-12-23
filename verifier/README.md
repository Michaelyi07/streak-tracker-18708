# Verifier

22 HTTP-level pytest cases (storage-agnostic) for the habit streak tracker
task, tagged `round1` / `round2` / `round3`, **plus** 4 browser-level
Playwright interaction cases in `e2e/` (tag `ui`) that drive the real served
React client and cover the round 2 tooltip and the round 3 optimistic
streak update (including its rollback path) end to end:

- round 1 (10): health, habit creation payloads/validation, check → local
  date + streak, 23:59 vs 00:01 day boundary, consecutive-day streak,
  streak broken by a miss, zero-state, heatmap cell count equals days
  elapsed + exact statuses, seed data present.
- round 2 (6): cover a missed day (201 + heatmap status), covered day
  counts toward streak, second cover inside the rolling 7-day window → 409,
  exactly 7 days apart → allowed, cover on a checked day → 400,
  future/invalid/before-start/unknown-habit → 400/404.
- round 3 (6): DST spring-forward gap day (America/New_York 2026-03-08)
  stays one consecutive local calendar day; traveler UTC+14 → UTC-10 keeps
  streak unbroken across a timezone change (dates frozen at check time);
  PATCH tz update/validation; multiple checks on one day count once;
  heatmap "today" and cell count follow the habit timezone.

Correctness assertions check concrete payloads and status codes.

## Setup

```bash
python -m venv <venv>
pip install --isolated -i https://mirrors.aliyun.com/pypi/simple/ -r requirements.txt
```

`zoneinfo` on Windows needs the `tzdata` package (included above).

## Run

Start the server under test (workspace / reference / alternate / mutant),
then:

```bash
BASE_URL=http://[::1]:3000 ./run.sh     # or run.ps1 on Windows
```

The runner executes three stages — round1, round1+2, full suite — so
earlier-round cases are rerun after later rounds exist (regression), then a
fourth stage runs the Playwright interaction cases (`e2e/`). Exit code is
the sum of the full-suite and e2e pytest exit codes.

To run a single stage: `BASE_URL=... python -m pytest -m round1 -v`.
To run only the browser cases: `BASE_URL=... python -m pytest e2e -v`.

## Browser cases (e2e/, optional stage)

```bash
pip install -r requirements.txt          # includes pytest-playwright + playwright
playwright install chromium              # one-time browser download
BASE_URL=http://[::1]:3000 python -m pytest e2e -v
```

- `test_heatmap_renders_53_columns_of_7_cells` — the grid renders the full
  53x7 layout (week columns, 7 cells each).
- `test_tooltip_visible_on_cell_hover` — a checked cell shows its rich
  tooltip (`YYYY-MM-DD: check`) on hover, hidden otherwise (round 2).
- `test_optimistic_streak_increment_on_check_in` — with 3s of CDP-emulated
  network latency, the streak counter increments BEFORE the delayed server
  response lands (an optimistic update; a response-driven implementation
  cannot pass this), the value survives a reload, and the today cell flips
  to `check` (round 3).
- `test_failed_check_in_rolls_back_streak` — when the server rejects the
  check-in (500), the optimistic increment is rolled back (round 3).
