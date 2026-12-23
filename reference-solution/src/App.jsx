import React, { useEffect, useState } from 'react';
import Heatmap from './components/Heatmap.jsx';

export default function App() {
  const [habits, setHabits] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null); // { habit, streak, heatmap }
  const [error, setError] = useState('');

  async function loadHabits() {
    const res = await fetch('/api/habits');
    const list = await res.json();
    setHabits(list);
    if (list.length > 0) {
      setSelectedId((cur) => (cur !== null ? cur : list[0].id));
    }
  }

  async function loadDetail(id) {
    if (id === null) {
      setDetail(null);
      return;
    }
    const [streakRes, heatRes] = await Promise.all([
      fetch(`/api/habits/${id}/streak`),
      fetch(`/api/habits/${id}/heatmap`),
    ]);
    const streak = await streakRes.json();
    const heatmap = await heatRes.json();
    const habit = habits.find((h) => h.id === id) || { id, name: `Habit #${id}` };
    setDetail({ habit, streak, heatmap });
  }

  useEffect(() => {
    loadHabits().catch(() => setError('failed to load habits'));
  }, []);

  useEffect(() => {
    loadDetail(selectedId).catch(() => setError('failed to load detail'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  async function checkIn() {
    if (!selectedId || !detail) return;
    const prevStreak = detail.streak.streak;
    // Round 3: optimistic update -- increment the streak immediately,
    // reconcile with the server response (rollback on failure).
    setDetail({ ...detail, streak: { ...detail.streak, streak: prevStreak + 1 } });
    try {
      const res = await fetch(`/api/habits/${selectedId}/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ at: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error('check-in failed');
      const payload = await res.json(); // {habitId, date, streak}
      setDetail((cur) =>
        cur ? { ...cur, streak: { ...cur.streak, streak: payload.streak } } : cur
      );
      setError('');
      await loadDetail(selectedId);
    } catch (e) {
      setDetail((cur) =>
        cur ? { ...cur, streak: { ...cur.streak, streak: prevStreak } } : cur
      );
      setError(String(e.message || e));
    }
  }

  return (
    <div className="app">
      <h1>Streak Tracker</h1>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="habit-list">
        {habits.map((h) => (
          <button
            key={h.id}
            className={h.id === selectedId ? 'habit active' : 'habit'}
            onClick={() => setSelectedId(h.id)}
          >
            {h.name} ({h.tz})
          </button>
        ))}
      </div>
      {detail && (
        <section className="detail">
          <h2>{detail.habit.name}</h2>
          <div className="streak" data-testid="streak-count">
            Current streak: <strong>{detail.streak.streak}</strong> day(s)
          </div>
          <button className="check-in" onClick={checkIn}>
            Check in
          </button>
          <Heatmap days={detail.heatmap.days} tooltip="rich" />
          <div className="legend">
            <span className="cell check" /> check
            <span className="cell covered" /> covered miss
            <span className="cell miss" /> miss
            <span className="cell open" /> today
          </div>
        </section>
      )}
    </div>
  );
}
