# mutant-utc-streak

Incomplete/defective variant of the reference solution, used to prove the
verifier rejects wrong implementations (AC4).

**Defect:** all calendar days are computed as **UTC days** — `localDate()`
ignores the habit timezone instead of converting the instant to the
user-local calendar day (IANA tz database). The stored check date is the
UTC date of the check instant.

**Expected verifier result (22 cases, pytest) — measured:**

- RED: `tests/test_round3.py::test_traveler_utc_plus14_to_utc_minus10_streak_preserved`
  (UTC-day math loses a day when the traveler crosses from UTC+14 to UTC-10)
- RED: `tests/test_round3.py::test_dst_spring_forward_gap_day_consecutive`
  (23:59 local on the eve of a spring-forward gap and 03:30 local after the
  gap collapse onto the same UTC day)
- RED: `tests/test_round3.py::test_dst_day_is_single_calendar_cell_in_heatmap`
- RED: `tests/test_round3.py::test_heatmap_today_follows_habit_timezone`
  ("today" and the heatmap cell count follow UTC instead of the habit
  timezone) — an additional red consistent with the same defect
- All other cases pass (18 passed / 4 failed, see `../../evidence/03_*`).

**Run:**

```bash
npm install --omit=dev
npm start        # API only, port 3000
```

Then point the verifier at it: `BASE_URL=http://127.0.0.1:3000 python -m pytest`
(see `../../verifier/`).
