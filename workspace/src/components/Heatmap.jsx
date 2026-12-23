import React from 'react';

// 53 x 7 heatmap grid. Columns are weeks (7 local calendar days each),
// filled left-to-right from the API's day cells; trailing empty cells keep
// the grid a full 53x7. `tooltip` selects the tooltip strategy.
export default function Heatmap({ days, tooltip }) {
  const columns = [];
  for (let i = 0; i < days.length; i += 7) {
    columns.push(days.slice(i, i + 7));
  }
  while (columns.length < 53) columns.push([]);

  return (
    <div className="heatmap" data-testid="heatmap" role="grid" aria-label="habit heatmap">
      {columns.map((week, ci) => (
        <div className="heatmap-col" key={ci}>
          {Array.from({ length: 7 }, (_, ri) => {
            const cell = week[ri];
            if (!cell) return <div className="cell empty" key={ri} />;
            const label = `${cell.date}: ${cell.status}`;
            if (tooltip === 'rich') {
              return (
                <div className={`cell ${cell.status}`} key={ri} data-date={cell.date} data-status={cell.status}>
                  <span className="cell-label">{label}</span>
                </div>
              );
            }
            return (
              <div
                className={`cell ${cell.status}`}
                key={ri}
                data-date={cell.date}
                data-status={cell.status}
                title={label}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
