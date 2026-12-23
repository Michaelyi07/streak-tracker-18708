# Task: Habit Streak Tracker with Heatmap (React + Node, feature development, hard)

## Business background

FitLoop, a fictional fitness-coaching startup, wants a habit streak tracker.
Users create habits (for example "Morning Reading" or "Evening Run"), check
in daily, and see a GitHub-style heatmap of their history plus their current
streak. Because people travel and live in different timezones, a day is a
**user-local calendar day**, never a UTC day. Missed days can sometimes be
"covered" (forgiveness / make-up check) under a strict quota, so an
occasional lapse does not destroy a long streak.

You are given a working skeleton: an Express + SQLite API whose
streak/calendar logic has been removed (`server/streak.js` — stubs marked
TODO), and a React 18 client. Route handlers, the SQLite schema, the seed
data and the configuration are final. You implement the missing logic over
three rounds. Every round must not break the behavior of earlier rounds
(keep-lists below; the verifier reruns earlier-round cases after each later
round).

## Environment and dependencies (all pinned)

- Node >= 20 (verified on Node 22), npm
- express 4.21.2, better-sqlite3 11.10.0
- React 18.3.1 + react-dom 18.3.1, built with Vite 5.4.11
  (@vitejs/plugin-react 4.3.4)
- Verifier: Python 3.11+ with pytest 8.3.4, requests 2.32.3, tzdata 2024.2

One-command start (from `workspace/`):

```bash
npm install && npm start
```

`npm start` builds the React client and starts the Express server on
`http://[::1]:3000`, serving the API and the built client together.
`GET /health` -> `200 {"status":"ok"}`. The SQLite database (`data/app.db`)
is created and seeded idempotently on first start.

## API contract

| Method | Path | Request | Success | Errors |
|---|---|---|---|---|
| GET | `/health` | – | 200 `{"status":"ok"}` | – |
| GET | `/api/habits` | – | 200 `[habit]` | – |
| POST | `/api/habits` | `{name, tz?, createdAt?}` | 201 habit | 400 missing name / bad instant / invalid tz |
| PATCH | `/api/habits/:id` | `{tz}` | 200 habit | 400 invalid tz, 404 |
| POST | `/api/habits/:id/check` | `{at?}` ISO instant, default now | 201 `{habitId, date, streak}` | 400 bad `at`, 404 |
| POST | `/api/habits/:id/cover` | `{date}` YYYY-MM-DD | 201 `{habitId, date, streak}` | 400 (future/invalid/checked/already covered/before start), 409 (forgiveness window), 404 |
| GET | `/api/habits/:id/streak` | – | 200 `{habitId, streak, lastDate}` | 404 |
| GET | `/api/habits/:id/heatmap` | – | 200 `{habitId, tz, startDate, today, days:[{date,status}]}` | 404 |

`habit = {id, name, tz, createdAt, startDate}`. `status ∈ {check, covered,
miss, open}` (`open` = today, not yet checked). Days go from the habit's
start date through today, so **the heatmap cell count equals days elapsed**.

### Calendar semantics (the heart of the task)

- Node 20 + Express + SQLite; all day boundaries are computed from the
  **IANA tz database** (e.g. the `Intl` API) — manual UTC-offset arithmetic
  is not acceptable.
- **streak = consecutive user-local days with check or covered miss**,
  ending at the local calendar date of the most recent activity, never
  extending before the habit start date.
- A check's calendar date is **frozen at check time** (stored with the
  check). Changing the habit timezone later must not rewrite history.
- boundary: a check at **23:59 local and 00:01 local are different days**.
- DST gap day handled by the **local calendar**, not the UTC offset: the
  spring-forward day (e.g. America/New_York 2026-03-08, 02:00→03:00) exists
  as one ordinary local calendar day.
- A traveler changing timezone from UTC+14 (`Pacific/Kiritimati`) to UTC-10
  (`Pacific/Honolulu`) keeps an unbroken streak.
- Multiple checks on the same local day count once.

### Client (React 18)

- Heatmap grid **53×7** (columns = weeks, rows = days) rendered from the
  API's day cells, with a **tooltip** per cell showing the date and status.
- Streak counter with **optimistic update**: the click increments the
  displayed streak immediately; the server response reconciles it; failures
  roll back.

## Rounds

### Round 1 — basic streak + heatmap rendering

Implement in `server/streak.js`: `deriveCheckDate` (round 1 uses UTC days),
`todayFor`, `shiftLocalDay` (UTC), `computeStreak`, `buildHeatmapDays`.

Keep-list (must keep working):
- `GET /health`, habit listing/creation, idempotent seed
- the seeded habits ("Morning Reading", "Evening Run") and their check rows
- server starts with one command in the hollowed-out state you received

Verifier: `round1` cases (10).

### Round 2 — covered miss (forgiveness) + tooltip

Implement `evaluateCover` + the behavior of `POST /api/habits/:id/cover`:
cover a missed local day; a covered day counts toward the streak like a
check; the response is 201, rejections are 400 (future day, day with an
existing check, already covered, before start, invalid format) and **409**
when the rolling **7-local-day window** already contains another covered
day (any two covered days must be ≥ 7 calendar days apart). Upgrade the
client heatmap cells to a rich tooltip (date + status).

Keep-list (must keep working):
- everything in round 1 (the verifier reruns round-1 cases)
- exact heatmap cell count and status semantics

Verifier: `round2` cases (6).

### Round 3 — timezone robustness (traveler / DST) + optimistic update

Implement `localDate`, tz-aware `deriveCheckDate` / `todayFor` /
`shiftLocalDay`, and `isValidTz` (IANA validation via the tz database).
Habits carry an IANA timezone (default `UTC`); `POST /api/habits` accepts
`tz`, `PATCH /api/habits/:id` updates it. All day boundaries become local
calendar days; check dates stay frozen at check time. Add the optimistic
streak update to the client.

Keep-list (must keep working):
- everything in rounds 1 and 2 (the verifier reruns all earlier cases)
- UTC habits behave exactly as in rounds 1–2 (UTC is the default tz)

Verifier: `round3` cases (6), including the DST spring-forward case
(America/New_York, 2026-03-08) and the traveler case (UTC+14 → UTC-10).

## Verifier

```bash
cd verifier
BASE_URL=http://[::1]:3000 ./run.sh     # or run.ps1
```

22 pytest cases; correctness assertions check concrete payloads and status
codes; `run.sh` runs four stages (round1 → round1+2 → full suite → browser
interaction cases via Playwright) so earlier-round cases are rerun after
later rounds (regression). A correct implementation passes all 22 cases in
the final stage; the two provided mutants (UTC-day streak, unlimited
forgiveness) each fail their named cases.
