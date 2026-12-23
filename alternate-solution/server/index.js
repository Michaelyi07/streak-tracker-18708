'use strict';

const path = require('path');
const fs = require('fs');
const express = require('express');
const { db, seed } = require('./db');
const streak = require('./streak');

seed();

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT || 3000);

// ---------- helpers ----------

function findHabit(idRaw) {
  const id = Number(idRaw);
  if (!Number.isInteger(id)) return null;
  return db.prepare('SELECT * FROM habits WHERE id = ?').get(id) || null;
}

function habitJson(habit) {
  return {
    id: habit.id,
    name: habit.name,
    tz: habit.tz,
    createdAt: habit.created_at,
    startDate: habit.start_date,
  };
}

function habitDates(habitId) {
  const checks = db
    .prepare('SELECT date FROM checks WHERE habit_id = ?')
    .all(habitId)
    .map((r) => r.date);
  const covers = db
    .prepare('SELECT date FROM covers WHERE habit_id = ?')
    .all(habitId)
    .map((r) => r.date);
  return { checks, covers };
}

function parseInstant(value) {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

// ---------- health ----------

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ---------- habits ----------

app.get('/api/habits', (_req, res) => {
  const habits = db.prepare('SELECT * FROM habits ORDER BY id').all();
  res.json(habits.map(habitJson));
});

app.post('/api/habits', (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return res.status(400).json({ error: '`name` is required' });

  let createdAtMs = Date.now();
  if ('createdAt' in body) {
    const ms = parseInstant(body.createdAt);
    if (ms === null) return res.status(400).json({ error: 'invalid `createdAt` instant' });
    createdAtMs = ms;
  }

  // Round 3: habits carry an IANA timezone (default UTC). All day
  // boundaries are local calendar days in that timezone.
  const tz = typeof body.tz === 'string' && body.tz ? body.tz : 'UTC';
  if (!streak.isValidTz(tz)) return res.status(400).json({ error: 'invalid `tz` (expected an IANA timezone)' });

  const createdAtIso = new Date(createdAtMs).toISOString();
  const startDate = streak.localDate(createdAtMs, tz);

  const info = db
    .prepare('INSERT INTO habits (name, tz, created_at, start_date) VALUES (?, ?, ?, ?)')
    .run(name, tz, createdAtIso, startDate);
  const habit = findHabit(info.lastInsertRowid);
  res.status(201).json(habitJson(habit));
});

// ---------- habit timezone (round 3) ----------

app.patch('/api/habits/:id', (req, res) => {
  const habit = findHabit(req.params.id);
  if (!habit) return res.status(404).json({ error: 'habit not found' });

  const body = req.body || {};
  if (!('tz' in body) || typeof body.tz !== 'string' || !body.tz) {
    return res.status(400).json({ error: '`tz` is required' });
  }
  if (!streak.isValidTz(body.tz)) {
    return res.status(400).json({ error: 'invalid `tz` (expected an IANA timezone)' });
  }
  db.prepare('UPDATE habits SET tz = ? WHERE id = ?').run(body.tz, habit.id);
  res.json(habitJson(findHabit(habit.id)));
});

// ---------- checks ----------

app.post('/api/habits/:id/check', (req, res) => {
  const habit = findHabit(req.params.id);
  if (!habit) return res.status(404).json({ error: 'habit not found' });

  const body = req.body || {};
  let atMs;
  if ('at' in body) {
    atMs = parseInstant(body.at);
    if (atMs === null) return res.status(400).json({ error: 'invalid `at` instant' });
  } else {
    atMs = Date.now();
  }

  const date = streak.deriveCheckDate(atMs, habit);
  // This solution stores only the local calendar date (no instant); the
  // same local day checked twice collapses into one row.
  db.prepare('INSERT OR IGNORE INTO checks (habit_id, date) VALUES (?, ?)').run(
    habit.id,
    date
  );

  const { checks, covers } = habitDates(habit.id);
  const { streak: n } = streak.computeStreak(habit, checks, covers);
  res.status(201).json({ habitId: habit.id, date, streak: n });
});

// ---------- covers (forgiveness, round 2) ----------

app.post('/api/habits/:id/cover', (req, res) => {
  const habit = findHabit(req.params.id);
  if (!habit) return res.status(404).json({ error: 'habit not found' });

  const body = req.body || {};
  if (typeof body.date !== 'string') {
    return res.status(400).json({ error: '`date` is required' });
  }

  const { checks, covers } = habitDates(habit.id);
  const verdict = streak.evaluateCover(habit, body.date, checks, covers);
  if (!verdict.ok) return res.status(verdict.status).json({ error: verdict.error });

  db.prepare('INSERT INTO covers (habit_id, date, created_at) VALUES (?, ?, ?)').run(
    habit.id,
    body.date,
    new Date().toISOString()
  );
  const { checks: c2, covers: v2 } = habitDates(habit.id);
  const { streak: n } = streak.computeStreak(habit, c2, v2);
  res.status(201).json({ habitId: habit.id, date: body.date, streak: n });
});

// ---------- streak ----------

app.get('/api/habits/:id/streak', (req, res) => {
  const habit = findHabit(req.params.id);
  if (!habit) return res.status(404).json({ error: 'habit not found' });
  const { checks, covers } = habitDates(habit.id);
  const result = streak.computeStreak(habit, checks, covers);
  res.json({ habitId: habit.id, streak: result.streak, lastDate: result.lastDate });
});

// ---------- heatmap ----------

app.get('/api/habits/:id/heatmap', (req, res) => {
  const habit = findHabit(req.params.id);
  if (!habit) return res.status(404).json({ error: 'habit not found' });
  const { checks, covers } = habitDates(habit.id);
  const days = streak.buildHeatmapDays(habit, checks, covers);
  res.json({
    habitId: habit.id,
    tz: habit.tz,
    startDate: habit.start_date,
    today: streak.todayFor(habit),
    days,
  });
});

// ---------- static client ----------

const DIST = path.join(__dirname, '..', 'dist');
if (fs.existsSync(path.join(DIST, 'index.html'))) {
  app.use(express.static(DIST));
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

// ---------- fallbacks ----------

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  res.status(400).json({ error: String((err && err.message) || 'bad request') });
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`streak-tracker API listening on port ${PORT} (all interfaces)`);
});
