# Streak Tracker (workspace)

Habit streak tracker with heatmap: Express + SQLite API, React 18 client.
This is your starting workspace. The **streak/calendar logic has been
removed** -- the route handlers, data model and configuration are final;
you implement `server/streak.js` over three rounds (see `../task-brief.md`).

## One-command start

```bash
npm install && npm start
```

`npm start` builds the React client (Vite) and starts the Express server on
`http://127.0.0.1:3000`, serving the API and the built client together.
Health check: `GET /health` -> `{"status":"ok"}` -- this works right now,
in the hollowed-out state. SQLite database is created and seeded
(idempotently) at `data/app.db` on first start.

Endpoints whose logic is still missing respond with HTTP 501 and an error
pointing at the round that implements them.

## What you implement (server/streak.js)

| Round | Functions |
|---|---|
| 1 | `deriveCheckDate` (UTC days), `todayFor`, `shiftLocalDay` (UTC), `computeStreak`, `buildHeatmapDays` |
| 2 | `evaluateCover` (forgiveness: at most one cover per rolling 7-local-day window) |
| 3 | `localDate` + tz-aware `deriveCheckDate` / `todayFor` / `shiftLocalDay` (IANA tz database via `Intl`; never manual UTC offsets), `isValidTz` |

Rules:

- Do not change call signatures, route handlers, or the SQLite schema
  (`server/db.js`). Everything else is yours to touch.
- `utcDate` and `dayDiff` are given utilities.
- Seeded habit rows already carry correct frozen check dates.
- A check's calendar date is **frozen** into the `checks.date` column at
  check time; later timezone changes must not rewrite history.

## API (summary)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | health check |
| GET/POST | `/api/habits` | list / create habits (`{name, tz?, createdAt?}`) |
| PATCH | `/api/habits/:id` | update habit timezone (`{tz}`) |
| POST | `/api/habits/:id/check` | record a check (`{at?}` ISO instant, defaults to now) |
| POST | `/api/habits/:id/cover` | cover a missed day (`{date}` YYYY-MM-DD) |
| GET | `/api/habits/:id/streak` | current streak |
| GET | `/api/habits/:id/heatmap` | one cell per day from habit start through today |

Streak definition: consecutive user-local calendar days with a check or a
covered miss, ending at the local calendar date of the most recent activity,
never extending before the habit start date. Checks at 23:59 and 00:01 local
belong to different days. DST gap days are handled by the local calendar
(IANA tz database), never by UTC-offset arithmetic.
