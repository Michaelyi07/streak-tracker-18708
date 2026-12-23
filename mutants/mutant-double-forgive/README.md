# mutant-double-forgive

Incomplete/defective variant of the reference solution, used to prove the
verifier rejects wrong implementations (AC4).

**Defect:** the forgiveness window rule is missing — `evaluateCover()` no
longer rejects a second cover within the rolling 7-local-day window, so
**two missed days inside one window can both be covered** (second cover
returns 201 instead of 409).

**Expected verifier result (22 cases, pytest) — measured:**

- RED: `tests/test_round2.py::test_cover_within_7_day_window_conflict_409`
  (covers two misses 3 days apart; correct behavior is 409 on the second)
- All other cases pass (21 passed / 1 failed, see `../../evidence/04_*`).

**Run:**

```bash
npm install --omit=dev
npm start        # API only, port 3000
```

Then point the verifier at it: `BASE_URL=http://127.0.0.1:3000 python -m pytest`
(see `../../verifier/`).
