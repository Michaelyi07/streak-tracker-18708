'use strict';

// Pure calendar + streak logic.
//
// Round 3: IANA-timezone-aware local-calendar semantics. All conversions
// go through the IANA tz database via the Intl API -- never manual UTC
// offsets. A "day" is a local calendar day in the habit's timezone; the
// timezone a check was made in is frozen with the check (stored date), so
// changing the habit timezone later does not rewrite history.

const DAY_MS = 86400000;

const dateFmt = (tz) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

const wallFmt = (tz) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

// YYYY-MM-DD local calendar day of an instant (ms) in IANA timezone `tz`.
//
// MUTANT DEFECT: days are computed as UTC days instead of user-local days
// (`tz` is ignored). Traveler (UTC+14 -> UTC-10) and DST-gap cases break.
function localDate(ms, tz) {
  return utcDate(ms);
}

// Offset (ms) of timezone `tz` at instant `ms`: wall-clock-as-UTC minus instant.
function offsetMs(tz, ms) {
  const parts = wallFmt(tz).formatToParts(new Date(ms));
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - ms;
}

// Instant (ms) of a local wall time (dateStr + hour:minute) in `tz`.
// Two-pass offset correction handles DST transitions.
function instantFromLocal(tz, dateStr, hour, minute) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const naive = Date.UTC(y, m - 1, d, hour, minute);
  let guess = naive - offsetMs(tz, naive);
  guess = naive - offsetMs(tz, guess);
  return guess;
}

function utcDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// Calendar-day difference b - a between two YYYY-MM-DD strings. Pure
// calendar arithmetic, independent of DST.
function dayDiff(a, b) {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return (Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / DAY_MS;
}

// Shift a local calendar date by `delta` days in `tz`. Uses local noon as
// the pivot: noon +/- 24h never lands on a DST transition hour (transitions
// happen around 01:00-03:00 local), so the result is always exactly the
// adjacent calendar day even across spring-forward gaps and fall-back
// repeats.
function shiftLocalDay(dateStr, tz, delta) {
  const noon = instantFromLocal(tz, dateStr, 12, 0);
  return localDate(noon + delta * DAY_MS, tz);
}

// Validate an IANA timezone identifier using the tz database (Intl API).
// Manual UTC-offset style ids are not IANA zones and are rejected.
function isValidTz(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  if (/^(UTC|GMT)?[+-]\d/.test(tz)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch (_e) {
    return false;
  }
}

// The calendar date a check instant belongs to, in the habit's timezone at
// check time (frozen into the stored date).
function deriveCheckDate(atMs, habit) {
  return localDate(atMs, habit.tz);
}

// "Today" for a habit: current local calendar day in the habit's timezone.
function todayFor(habit) {
  return localDate(Date.now(), habit.tz);
}

// Current streak for a habit: the maximal run of consecutive local calendar
// days that have a check or a covered miss, ending at the local calendar
// date of the most recent activity, and not extending before the habit's
// start date. checkDates/coveredDates are YYYY-MM-DD strings (frozen local
// dates recorded at activity time).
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
// through today (today in the habit's current timezone), inclusive.
// Status: "check" | "covered" | "miss" | "open" ("open" = today, not yet
// checked). Cell count therefore equals days elapsed.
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
