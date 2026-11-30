/** The profile's progress: level, shells, lifetime stats, achievements and the last few games (Theatre). */
import { useState } from 'react';
import { ACHIEVEMENTS, levelOf } from '../progress/progress';
import { loadProgress, loadRecent } from '../progress/store';
import { ReplaySession } from '../session/replay';
import { StarIcon } from './icons';
import { summarise, titleFor } from '../progress/summary';
import { colorById } from './theme';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function ProgressView({
  onWatch,
  name,
  color,
}: {
  onWatch: (s: ReplaySession) => void;
  /** Shown on the player card at the top. */
  name?: string;
  color?: number;
}) {
  const [p] = useState(loadProgress);
  const [recent] = useState(loadRecent);
  const [err, setErr] = useState('');
  const lv = levelOf(p.xp);
  const s = p.stats;
  const sum = summarise(p, recent);
  const shown = name?.trim() || 'Player';
  return (
    <div className="progress-view">
      <div className="pv-level">
        <span className="pv-avatar" style={{ background: colorById(color ?? 0) }} aria-hidden>
          {shown.slice(0, 1).toUpperCase()}
          <span className="pv-badge" title={`Level ${lv.level}`}>
            {lv.level}
          </span>
        </span>
        <div>
          <b>{shown}</b>
          <small className="pv-title">
            {titleFor(lv.level)} · Level {lv.level}
            {sum.style ? ` · ${sum.style}` : ''}
          </small>
          <div className="xp-bar" title={`${lv.into} / ${lv.need} XP to the next level`}>
            <i style={{ width: `${(100 * lv.into) / lv.need}%` }} />
          </div>
          <small>
            {lv.into} / {lv.need} XP · {p.shells} shells (for cosmetics, coming soon)
          </small>
        </div>
      </div>

      <h4>Record</h4>
      {s.played === 0 ? (
        <p className="hint">Finish a game to start your record.</p>
      ) : (
        <>
          <div className="pv-tiles">
            <div>
              <b>{s.played}</b>
              <small>games</small>
            </div>
            <div>
              <b>{s.wins}</b>
              <small>wins</small>
            </div>
            <div>
              <b>{sum.winRate}%</b>
              <small>win rate</small>
            </div>
            <div>
              <b>{sum.avgPoints.toFixed(1)}</b>
              <small>avg points</small>
            </div>
          </div>
          <div className="pv-finishes" aria-label="How your games finished">
            {sum.finishes.map((f) => (
              <div key={f.label} title={`${f.label}: ${f.count} games`}>
                <span>{f.label}</span>
                <i>
                  <em style={{ width: `${f.pct}%` }} />
                </i>
                <span>{f.count}</span>
              </div>
            ))}
          </div>
          {sum.form.length > 0 && (
            <div className="pv-form" title="Your last games, newest first">
              <span>Recent form</span>
              {sum.form.map((f, i) => (
                <b key={i} className={f.placement === 1 ? 'win' : ''}>
                  {ORDINAL[f.placement - 1] ?? f.placement}
                </b>
              ))}
              {sum.bestRecent !== null && <small>best {sum.bestRecent} points</small>}
            </div>
          )}
          <h4>Per game</h4>
          <dl className="pv-stats">
            {sum.perGame.map((x) => (
              <div key={x.label} style={{ display: 'contents' }}>
                <dt>{x.label}</dt>
                <dd>{x.value}</dd>
              </div>
            ))}
          </dl>
          <h4>All time</h4>
          <dl className="pv-stats">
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
        </>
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
