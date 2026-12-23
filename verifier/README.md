# Verifier

22 pytest cases (HTTP-level, storage-agnostic) for the habit streak tracker
task, tagged `round1` / `round2` / `round3`:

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
BASE_URL=http://127.0.0.1:3000 ./run.sh     # or run.ps1 on Windows
```

The runner executes three stages — round1, round1+2, full suite — so
earlier-round cases are rerun after later rounds exist (regression). Exit
code is the final (full-suite) pytest exit code.

To run a single stage: `BASE_URL=... python -m pytest -m round1 -v`.
