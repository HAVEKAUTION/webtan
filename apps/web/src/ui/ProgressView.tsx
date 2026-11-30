/** The profile's progress: level, shells, lifetime stats, achievements and the last few games (Theatre). */
import { useState } from 'react';
import { ACHIEVEMENTS, levelOf } from '../progress/progress';
import { loadProgress, loadRecent } from '../progress/store';
import { ReplaySession } from '../session/replay';
import { StarIcon } from './icons';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function ProgressView({ onWatch }: { onWatch: (s: ReplaySession) => void }) {
  const [p] = useState(loadProgress);
  const [recent] = useState(loadRecent);
  const [err, setErr] = useState('');
  const lv = levelOf(p.xp);
  const s = p.stats;
  const winRate = s.played ? Math.round((100 * s.wins) / s.played) : 0;
  return (
    <div className="progress-view">
      <div className="pv-level">
        <span className="pv-badge">{lv.level}</span>
        <div>
          <b>Level {lv.level}</b>
          <div className="xp-bar" title={`${lv.into} / ${lv.need} XP to the next level`}>
            <i style={{ width: `${(100 * lv.into) / lv.need}%` }} />
          </div>
          <small>
            {lv.into} / {lv.need} XP · {p.shells} shells (for cosmetics, coming soon)
          </small>
        </div>
      </div>

      <h4>Stats</h4>
      {s.played === 0 ? (
        <p className="hint">Finish a game to start your record.</p>
      ) : (
        <dl className="pv-stats">
          <dt>Games</dt>
          <dd>{s.played}</dd>
          <dt>Wins</dt>
          <dd>
            {s.wins} ({winRate}%)
          </dd>
          <dt>Average points</dt>
          <dd>{(s.pointsTotal / s.played).toFixed(1)}</dd>
          <dt>Cities built</dt>
          <dd>{s.cities}</dd>
          <dt>Longest Road / Largest Army</dt>
          <dd>
            {s.longestRoads} / {s.largestArmies}
          </dd>
          <dt>Cards stolen / lost to robbers</dt>
          <dd>
            {s.stolen} / {s.robbed}
          </dd>
        </dl>
      )}

      <h4>
        Achievements ({Object.keys(p.achievements).length}/{ACHIEVEMENTS.length})
      </h4>
      <ul className="pv-ach">
        {ACHIEVEMENTS.map((a) => {
          const got = p.achievements[a.id];
          return (
            <li key={a.id} className={got ? 'got' : ''} title={a.how}>
              <StarIcon size={18} />
              <span>
                <b>{a.title}</b>
                <small>{a.how}</small>
              </span>
            </li>
          );
        })}
      </ul>

      <h4>Recent games</h4>
      {recent.length === 0 ? (
        <p className="hint">Your last 5 finished games will be here to watch again.</p>
      ) : (
        <ul className="pv-recent">
          {recent.map((g) => (
            <li key={g.key}>
              <span>
                <b>{ORDINAL[g.placement - 1] ?? `${g.placement}th`}</b> of {g.players}, {g.points} points
                <small>
                  {new Date(g.date).toLocaleDateString()} · {g.winner} won
                </small>
              </span>
              <button
                onClick={() => {
                  try {
                    onWatch(new ReplaySession(g.log, g.names));
                  } catch (x) {
                    setErr(x instanceof Error ? x.message : String(x));
                  }
                }}
              >
                Watch
              </button>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
