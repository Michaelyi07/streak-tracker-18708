# Bundle: Habit Streak Tracker (React + Node, feature development, hard)

A complete task package: task brief, hollowed-out workspace, reference
solution (3 tagged rounds), a 22-case pytest verifier plus 4 Playwright
browser-level interaction cases, two defective mutants, an alternate
correct solution, sources/licensing, and raw run evidence. Theme: a habit
streak tracker with heatmap (the only topic in this bundle).

```
<repo-root>/
├── README.md              <- you are here
├── delivery_brief.md      acceptance criteria -> deliverables -> verification mapping
├── task-brief.md          the task statement shown to the candidate (English)
├── workspace/             initial (hollowed) git repo: streak logic removed
├── reference-solution/    full solution git repo, tags r1 / r2 / r3
├── verifier/              22 pytest cases (3 staged rounds) + 3 Playwright
│                          interaction cases + staged runner
├── mutants/               mutant-utc-streak/, mutant-double-forgive/ (each fails its named cases)
├── alternate-solution/    second correct implementation (stores local dates, not instants)
├── SOURCES.md             file origins + OSS licenses + authorization
└── evidence/              raw run logs (paths sanitized, exit codes + timestamps included)
```

## One-command start (any of the three app repos)

```bash
cd workspace          # or reference-solution / alternate-solution
npm install && npm start
```

Serves API + built React client together on port 3000 (bound to all
interfaces; the loopback URL `http://[::1]:3000` works for local use);
`GET /health` -> `200 {"status":"ok"}`. The SQLite database is created and
seeded idempotently at `data/app.db` on first start.

## Verification steps

1. Start the server under test on a port (default 3000):
   `BASE_URL=http://[::1]:3000`
2. Set up the verifier venv (see `verifier/README.md`), then run:
   `cd verifier && BASE_URL=... ./run.sh`
   (stage 4 needs a one-time `playwright install chromium`)
3. Expected results (all reproduced in `evidence/`):
   - `reference-solution`: full suite green, 22/22 passed; e2e 4/4 passed
   - `alternate-solution`: full suite green, 22/22 passed
   - `mutants/mutant-utc-streak`: fails the traveler + DST cases
   - `mutants/mutant-double-forgive`: fails the forgiveness-window case
   - `workspace` (hollow): starts and reports `/health` 200; streak
     endpoints return 501 until implemented
