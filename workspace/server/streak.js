'use strict';

// ============================================================================
// Calendar + streak logic -- THE PART YOU IMPLEMENT (rounds 1-3).
//
// Every function below currently returns null / false: the implementations
// were removed for this exercise. Route handlers and callers are kept
// intact, and the data model (SQLite schema in server/db.js) is final --
// do not change call signatures or the schema.
//
// Run the test suite (see task-brief.md) to check your progress.
// ============================================================================

const DAY_MS = 86400000;

// GIVEN utility: YYYY-MM-DD (UTC calendar day) of an instant in milliseconds.
function utcDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// GIVEN utility: calendar-day difference b - a between two YYYY-MM-DD
// strings. Pure calendar arithmetic, independent of DST.
function dayDiff(a, b) {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return (Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / DAY_MS;
}

// TODO(round 3): YYYY-MM-DD local calendar day of an instant (ms) in IANA
// timezone `tz`. Must go through the IANA tz database (e.g. the Intl API) --
// manual UTC-offset arithmetic is not acceptable.
function localDate(ms, tz) {
  return null;
}

// TODO(round 1, then round 3): shift a YYYY-MM-DD local calendar date by
// `delta` days in timezone `tz` (delta is +1 or -1 in current callers).
// Round 1: habits are UTC-only, plain calendar shift suffices.
// Round 3: must stay correct across DST spring-forward gaps and fall-back
// repeats (hint: pivot on local noon).
function shiftLocalDay(dateStr, tz, delta) {
  return null;
}

// TODO(round 3): validate an IANA timezone identifier (e.g. "Asia/Shanghai")
// using the tz database (e.g. the Intl API). Reject manual UTC-offset style
// ids such as "UTC+14".
function isValidTz(tz) {
  return false;
}

// TODO(round 1): the calendar date a check instant belongs to, in the
// habit's timezone at check time. Round 1: UTC calendar day of the instant.
// Round 3: local calendar day in habit.tz.
function deriveCheckDate(atMs, habit) {
  return null;
}

// TODO(round 1): "today" for a habit. Round 1: current UTC calendar day.
// Round 3: current local calendar day in habit.tz.
function todayFor(habit) {
  return null;
}

// TODO(round 1): current streak for a habit: the maximal run of consecutive
// local calendar days that have a check or a covered miss, ending at the
// local calendar date of the most recent activity, and not extending before
// the habit's start date (habit.start_date). checkDates and coveredDates are
// arrays of YYYY-MM-DD strings (dates frozen at activity time).
// Return { streak: <int>, lastDate: <YYYY-MM-DD|null> }.
function computeStreak(habit, checkDates, coveredDates) {
  return null;
}

// TODO(round 1): heatmap cells for a habit: one cell per local calendar day
// from habit.start_date through today, inclusive (cell count therefore
// equals days elapsed). Each cell is { date: "YYYY-MM-DD", status } where
// status is "check" (any check that day) | "covered" (covered miss) |
// "miss" (past day with no check) | "open" (today, not yet checked).
// Return an array of cells, or null if not implementable yet.
function buildHeatmapDays(habit, checkDates, coveredDates) {
  return null;
}

// TODO(round 2): forgiveness rule for covering a missed day: at most ONE
// covered day per rolling 7-local-day window (any two covered days must be
// at least 7 calendar days apart, |diff| >= 7).
// Evaluate a cover request for `candidate` (YYYY-MM-DD string):
//   - invalid format, future day, before habit start, day with an existing
//     check, already-covered day  -> { ok: false, status: 400, error: "..." }
//   - violates the 7-day window   -> { ok: false, status: 409, error: "..." }
//   - otherwise                   -> { ok: true }
function evaluateCover(habit, candidate, checkDates, coveredDates) {
  return null;
}

module.exports = {
  utcDate,
  dayDiff,
  localDate,
  shiftLocalDay,
  isValidTz,
  deriveCheckDate,
  todayFor,
  computeStreak,
  buildHeatmapDays,
  evaluateCover,
};
