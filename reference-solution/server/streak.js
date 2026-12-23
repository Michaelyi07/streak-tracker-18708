'use strict';

// Pure calendar + streak logic.
//
// Round 1 and round 2 operate on UTC calendar days: every habit lives in
// UTC, a "day" is the UTC date of the check instant. Round 3 introduces
// IANA timezones and local-calendar semantics (see task-brief.md).

const DAY_MS = 86400000;

// YYYY-MM-DD (UTC calendar day) of an instant given in milliseconds.
function utcDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// Local calendar day of an instant. Round 1/2: habits are always UTC, so
// this is simply the UTC date. (Round 3 replaces the body with Intl-based
// IANA timezone conversion.)
function localDate(ms, tz) {
  return utcDate(ms);
}

// Calendar-day difference b - a between two YYYY-MM-DD strings. Pure
// calendar arithmetic, independent of DST.
function dayDiff(a, b) {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return (Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / DAY_MS;
}

// Shift a YYYY-MM-DD local calendar date by `delta` days in timezone `tz`.
// Round 1/2: UTC-only arithmetic (all habits are UTC).
function shiftLocalDay(dateStr, tz, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d) + delta * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

// Validate an IANA timezone identifier (e.g. "Asia/Shanghai"). Round 1/2
// accept only "UTC"; round 3 accepts any IANA zone via the tz database.
function isValidTz(tz) {
  return typeof tz === 'string' && tz === 'UTC';
}

// The calendar date a check instant belongs to, frozen at check time.
// Round 1/2: UTC calendar day of the instant.
function deriveCheckDate(atMs, habit) {
  return utcDate(atMs);
}

// "Today" for a habit. Round 1/2: current UTC calendar day.
function todayFor(habit) {
  return utcDate(Date.now());
}

// Current streak for a habit: the maximal run of consecutive local calendar
// days that have a check or a covered miss, ending at the local calendar
// date of the most recent activity, and not extending before the habit's
// start date. checkDates/coveredDates are YYYY-MM-DD strings.
function computeStreak(habit, checkDates, coveredDates) {
  const active = new Set([...checkDates, ...coveredDates]);
  let latest = null;
  for (const d of active) {
    if (latest === null || d > latest) latest = d;
  }
  if (latest === null) return { streak: 0, lastDate: null };

  let streak = 0;
  let d = latest;
  while (active.has(d) && dayDiff(habit.start_date, d) >= 0) {
    streak += 1;
    d = shiftLocalDay(d, habit.tz, -1);
  }
  return { streak, lastDate: latest };
}

// Heatmap cells: one per local calendar day from the habit start date
// through today, inclusive. Status: "check" | "covered" | "miss" | "open"
// ("open" = today, not yet checked).
function buildHeatmapDays(habit, checkDates, coveredDates) {
  const start = habit.start_date;
  const today = todayFor(habit);
  if (dayDiff(start, today) < 0) return [];
  const checks = new Set(checkDates);
  const covered = new Set(coveredDates);
  const days = [];
  for (let d = start; d <= today; d = shiftLocalDay(d, habit.tz, 1)) {
    let status = 'miss';
    if (checks.has(d)) status = 'check';
    else if (covered.has(d)) status = 'covered';
    else if (d === today) status = 'open';
    days.push({ date: d, status });
  }
  return days;
}

// Forgiveness rule for covering a missed day (round 2): at most ONE covered
// day per rolling 7-local-day window, i.e. any two covered days must be at
// least 7 calendar days apart (|diff| >= 7).
const COVER_WINDOW_DAYS = 7;

// Evaluate a cover request for `candidate` (YYYY-MM-DD). Returns
// {ok: true} or {ok: false, status: 400|409, error: "..."}.
function evaluateCover(habit, candidate, checkDates, coveredDates) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    return { ok: false, status: 400, error: 'invalid `date`, expected YYYY-MM-DD' };
  }
  const today = todayFor(habit);
  if (dayDiff(today, candidate) > 0) {
    return { ok: false, status: 400, error: 'cannot cover a future day' };
  }
  if (dayDiff(candidate, habit.start_date) > 0) {
    return { ok: false, status: 400, error: 'date is before the habit start' };
  }
  if (checkDates.includes(candidate)) {
    return { ok: false, status: 400, error: 'date already has a check' };
  }
  if (coveredDates.includes(candidate)) {
    return { ok: false, status: 400, error: 'date is already covered' };
  }
  for (const c of coveredDates) {
    const diff = dayDiff(c, candidate);
    if (diff !== 0 && Math.abs(diff) < COVER_WINDOW_DAYS) {
      return {
        ok: false,
        status: 409,
        error: `forgiveness window: covered day ${c} is within ${COVER_WINDOW_DAYS} days of ${candidate}`,
      };
    }
  }
  return { ok: true };
}

module.exports = {
  utcDate,
  localDate,
  dayDiff,
  shiftLocalDay,
  isValidTz,
  deriveCheckDate,
  todayFor,
  computeStreak,
  buildHeatmapDays,
  evaluateCover,
};
