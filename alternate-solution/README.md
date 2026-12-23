# Streak Tracker

Habit streak tracker with heatmap. Express + SQLite API, React 18 client.

## One-command start

```bash
npm install && npm start
```

`npm start` builds the React client (Vite) and starts the Express server on
`http://127.0.0.1:3000`, serving the API and the built client together.
Health check: `GET /health` -> `{"status":"ok"}`. SQLite database is created
and seeded (idempotently) at `data/app.db` on first start.

## API (summary)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | health check |
| GET/POST | `/api/habits` | list / create habits |
| PATCH | `/api/habits/:id` | update habit timezone |
| POST | `/api/habits/:id/check` | record a check (`{at}` optional ISO instant) |
| POST | `/api/habits/:id/cover` | cover a missed day (`{date}` YYYY-MM-DD, at most one cover per rolling 7-local-day window) |
| GET | `/api/habits/:id/streak` | current streak |
| GET | `/api/habits/:id/heatmap` | one cell per day from habit start through today (`{date,status}`) |

Streak definition: consecutive user-local calendar days with a check or a
covered miss, ending at the most recent activity. Checks at 23:59 and 00:01
local belong to different days. DST gap days are handled by the local
calendar (IANA tz database via `Intl`), never by UTC-offset arithmetic.
