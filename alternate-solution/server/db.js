'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'app.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS habits (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  tz          TEXT    NOT NULL DEFAULT 'UTC',
  created_at  TEXT    NOT NULL,
  start_date  TEXT    NOT NULL
);
CREATE TABLE IF NOT EXISTS checks (
  habit_id INTEGER NOT NULL REFERENCES habits(id),
  date     TEXT    NOT NULL,
  PRIMARY KEY (habit_id, date)
);
CREATE TABLE IF NOT EXISTS covers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  habit_id   INTEGER NOT NULL REFERENCES habits(id),
  date       TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  UNIQUE (habit_id, date)
);
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

// UTC calendar day (YYYY-MM-DD) of an ISO instant. Used by the idempotent
// seed below only; business date derivation lives in server/streak.js.
//
// NOTE: this solution stores LOCAL CALENDAR DATES instead of instants in
// the checks table -- the API contract is identical (see server/index.js).
function utcDay(instantIso) {
  return new Date(instantIso).toISOString().slice(0, 10);
}

function seed() {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
  if (seeded) return;

  const now = Date.now();
  const insertHabit = db.prepare(
    'INSERT INTO habits (name, tz, created_at, start_date) VALUES (?, ?, ?, ?)'
  );
  const insertCheck = db.prepare(
    'INSERT OR IGNORE INTO checks (habit_id, date) VALUES (?, ?)'
  );

  const txn = db.transaction(() => {
    // Habit 1: "Morning Reading" (Asia/Shanghai), created 30 days ago.
    // Checks on 21 of the last 30 UTC-noon instants; UTC noon maps to the
    // same local calendar day for both UTC and UTC+8 offsets, so the stored
    // date equals the habit-local date.
    const h1 = insertHabit.run(
      'Morning Reading',
      'Asia/Shanghai',
      new Date(now - 30 * 86400000).toISOString(),
      utcDay(new Date(now - 30 * 86400000).toISOString())
    );
    const h1id = h1.lastInsertRowid;
    const misses = new Set([12, 6]); // local days (ago) with no check
    for (let ago = 30; ago >= 1; ago--) {
      if (misses.has(ago)) continue;
      const at = new Date(now - ago * 86400000);
      at.setUTCHours(12, 0, 0, 0);
      const iso = at.toISOString();
      insertCheck.run(h1id, utcDay(iso));
    }

    // Habit 2: "Evening Run" (America/New_York), created 10 days ago.
    // UTC 17:00 maps to 12:00/13:00 local (EST/EDT), always the same local
    // calendar day as the UTC day.
    const h2 = insertHabit.run(
      'Evening Run',
      'America/New_York',
      new Date(now - 10 * 86400000).toISOString(),
      utcDay(new Date(now - 10 * 86400000).toISOString())
    );
    const h2id = h2.lastInsertRowid;
    for (let ago = 3; ago >= 1; ago--) {
      const at = new Date(now - ago * 86400000);
      at.setUTCHours(17, 0, 0, 0);
      const iso = at.toISOString();
      insertCheck.run(h2id, utcDay(iso));
    }

    db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', ?)").run(
      new Date(now).toISOString()
    );
  });
  txn();
}

module.exports = { db, seed, utcDay };
