/** Profile > Voyage, Achievements, Statistics and Matches. Split out of ProfileScreen.tsx (D270). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EmptyPanel } from './EmptyPanel';
import { ACHIEVEMENTS, levelOf } from '../../progress/progress';
import type { loadProgress, loadRecent } from '../../progress/store';
import { summarise, titleFor } from '../../progress/summary';
import { ACHIEVEMENT_REWARDS, VOYAGE, rewardName } from '../../progress/cosmetics';
import { ReplaySession } from '../../session/replay';
import {
  ChartIcon,
  CheckIcon,
  CityIcon,
  KnightIcon,
  LargestArmyIcon,
  LongestRoadIcon,
  RoadIcon,
  ScrollIcon,
  SettlementIcon,
  StarIcon,
  TradeIcon,
} from '../icons';
import { RewardArt } from './ShowcaseTab';

export const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

export function VoyageTab({
  level,
  into,
  claimed,
  onClaim,
}: {
  level: number;
  /** How far into the current level (0..1), for the progress line. */
  into: number;
  claimed: number[];
  onClaim: (levels: number[]) => void;
}) {
  const ready = VOYAGE.filter((v) => v.level <= level && !claimed.includes(v.level)).map((v) => v.level);
  const last = VOYAGE[VOYAGE.length - 1]!.level;
  const track = useRef<HTMLOListElement>(null);
  // open the track where it matters: the first reward to claim, or else the next one ahead
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>('.pf-node.ready, .pf-node.ahead');
    if (el && track.current)
      track.current.scrollLeft = Math.max(0, el.offsetLeft - track.current.offsetLeft - 60);
  }, []);
  const scrollBy = (dir: number) =>
    track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  // The line under the cards: full up to your level, then part of the way to the next reward.
  const fill = (v: { level: number }, i: number) => {
    const prev = i === 0 ? 1 : VOYAGE[i - 1]!.level;
    if (level >= v.level) return 1;
    if (level < prev) return 0;
    return Math.min(1, (level - prev + into) / (v.level - prev));
  };
  return (
    <div className="pf-voyage">
      <section className="pf-panel pf-voyage-head">
        <div>
          <h2>The Voyage</h2>
          <p className="hint">
            Every game earns XP. Each level on the way to {last} has a reward to claim: calling cards, emblems
            and titles. Free for everyone, always.
          </p>
        </div>
        {ready.length > 0 && (
          <button className="primary" onClick={() => onClaim(ready)}>
            Claim {ready.length === 1 ? 'reward' : `all ${ready.length}`}
          </button>
        )}
      </section>
      <div className="pf-track-wrap">
        <button className="pf-track-arrow left" aria-label="Earlier rewards" onClick={() => scrollBy(-1)}>
          ‹
        </button>
        <ol className="pf-track" ref={track}>
          {VOYAGE.map((v, i) => {
            const got = claimed.includes(v.level) && v.level <= level;
            const can = v.level <= level && !got;
            return (
              <li key={v.level} className={`pf-node ${got ? 'got' : can ? 'ready' : 'ahead'}`}>
                <span className="pf-node-level">{v.level}</span>
                <div className="pf-node-art">
                  <RewardArt r={v.reward} />
                </div>
                <span className="pf-node-name">{rewardName(v.reward)}</span>
                {got ? (
                  <span className="pf-node-state">
                    <CheckIcon size={16} /> Claimed
                  </span>
                ) : can ? (
                  <button className="primary" onClick={() => onClaim([v.level])}>
                    Claim
                  </button>
                ) : (
                  <span className="pf-node-state">
                    {v.level - level === 1 ? 'Next level' : `${v.level - level} levels to go`}
                  </span>
                )}
                <span className="pf-node-line" aria-hidden>
                  <i style={{ width: `${fill(v, i) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ol>
        <button className="pf-track-arrow right" aria-label="Later rewards" onClick={() => scrollBy(1)}>
          ›
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ achievements

export function AchievementsTab({ got }: { got: Record<string, string> }) {
  const n = Object.keys(got).length;
  return (
    <div>
      <section className="pf-panel">
        <h2>
          Achievements: {n} of {ACHIEVEMENTS.length}
        </h2>
        <div className="xp-bar pf-ach-bar">
          <i style={{ width: `${(100 * n) / ACHIEVEMENTS.length}%` }} />
        </div>
      </section>
      <ul className="pf-ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const when = got[a.id];
          const r = ACHIEVEMENT_REWARDS[a.id];
          return (
            <li key={a.id} className={when ? 'got' : ''}>
              <span className="pf-ach-icon">
                <StarIcon size={34} />
              </span>
              <div>
                <b>{a.title}</b>
                <p>{a.how}</p>
                <small>
                  {when ? `Earned ${new Date(when).toLocaleDateString()}` : 'Not yet'}
                  {r ? ` · Unlocks ${rewardName(r).replace(/^Title: /, 'the title ')}` : ''}
                </small>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ statistics

/**
 * Statistics (owner 2026-12-01: "very in your face with weird writing and data"). A plain sentence first, then
 * a few labelled tiles with pictures: how games finished, a typical game, and all-time totals.
 */
export function StatsTab({
  progress,
  recent,
  onPlay,
}: {
  progress: ReturnType<typeof loadProgress>;
  recent: ReturnType<typeof loadRecent>;
  onPlay?: () => void;
}) {
  const s = progress.stats;
  const sum = summarise(progress, recent);
  if (s.played === 0)
    return (
      <EmptyPanel
        title="Statistics"
        art={<ChartIcon size={64} />}
        lead="No games yet"
        text="Finish a game to start your record: wins, your best numbers, what you build most. Games against bots count too."
        onPlay={onPlay}
      />
    );
  const per = Object.fromEntries(sum.perGame.map((x) => [x.label, x.value]));
  const finishNames: Record<string, string> = {
    '1st': 'Won',
    '2nd': 'Second',
    '3rd': 'Third',
    '4th+': 'Fourth or lower',
  };
  return (
    <div className="pf-stats">
      <section className="pf-panel pf-stats-intro">
        <p>
          You have played <b>{s.played}</b> {s.played === 1 ? 'game' : 'games'} and won <b>{s.wins}</b> (
          {sum.winRate}%). You usually finish with about <b>{sum.avgPoints}</b> points.
        </p>
        {sum.style && (
          <p className="hint">
            Your play style: <b>{sum.style}</b>. {STYLE_WHY[sum.style] ?? ''} Level title:{' '}
            {titleFor(levelOf(progress.xp).level)}.
          </p>
        )}
      </section>

      <section className="pf-panel">
        <h2>How your games ended</h2>
        <div className="pv-finishes">
          {sum.finishes.map((f) => (
            <div key={f.label}>
              <span>{finishNames[f.label] ?? f.label}</span>
              <i>
                <em style={{ width: `${f.pct}%` }} />
              </i>
              <span>
                {f.count} <small>({f.pct}%)</small>
              </span>
            </div>
          ))}
        </div>
        {sum.form.length > 0 && (
          <div className="pv-form">
            <span>
              Your last {sum.form.length === 1 ? 'game' : `${sum.form.length} games`}, newest first:
            </span>
            {sum.form.map((f, i) => (
              <b
                key={i}
                className={f.placement === 1 ? 'win' : ''}
                title={`Finished ${ORDINAL[f.placement - 1] ?? f.placement} of ${f.players}`}
              >
                {ORDINAL[f.placement - 1] ?? f.placement}
              </b>
            ))}
          </div>
        )}
      </section>

      <section className="pf-panel">
        <h2>In a typical game you…</h2>
        <div className="pf-tiles">
          <StatTile icon={<RoadIcon size={30} />} value={per['Roads']} label="roads built" />
          <StatTile
            icon={<SettlementIcon size={30} />}
            value={per['Settlements']}
            label="settlements built"
          />
          <StatTile icon={<CityIcon size={30} />} value={per['Cities']} label="cities built" />
          <StatTile
            icon={<ScrollIcon size={30} />}
            value={per['Development cards']}
            label="development cards bought"
          />
          <StatTile icon={<KnightIcon size={30} />} value={per['Knights played']} label="Knights played" />
          <StatTile icon={<TradeIcon size={30} />} value={per['Trades']} label="trades with players" />
        </div>
      </section>

      <section className="pf-panel">
        <h2>All time</h2>
        <div className="pf-tiles">
          <StatTile icon={<SettlementIcon size={30} />} value={s.settlements} label="settlements" />
          <StatTile icon={<CityIcon size={30} />} value={s.cities} label="cities" />
          <StatTile icon={<RoadIcon size={30} />} value={s.roads} label="roads" />
          <StatTile
            icon={<LongestRoadIcon size={30} />}
            value={s.longestRoads}
            label="games ended holding Longest Road"
          />
          <StatTile
            icon={<LargestArmyIcon size={30} />}
            value={s.largestArmies}
            label="games ended holding Largest Army"
          />
          <StatTile
            icon={<KnightIcon size={30} />}
            value={s.stolen}
            label="cards you stole with the robber"
          />
          <StatTile icon={<KnightIcon size={30} />} value={s.robbed} label="cards robbers took from you" />
        </div>
      </section>
    </div>
  );
}

export const STYLE_WHY: Record<string, string> = {
  'Road builder': 'You build more roads than most players.',
  'City planner': 'You lean on cities more than most players.',
  'Card player': 'You buy and play more development cards than most players.',
  Trader: 'You trade with other players more than most.',
};

export function StatTile({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="pf-tile">
      <span className="pf-tile-icon">{icon}</span>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

// ------------------------------------------------------------------ matches

export function MatchesTab({
  recent,
  onWatch,
  onPlay,
}: {
  recent: ReturnType<typeof loadRecent>;
  onWatch: (s: ReplaySession) => void;
  onPlay?: () => void;
}) {
  const [err, setErr] = useState('');
  if (recent.length === 0)
    return (
      <EmptyPanel
        title="Recent matches"
        art={<ScrollIcon size={64} />}
        lead="Nothing to watch yet"
        text="Your last 5 finished games appear here, ready to watch again in the Theatre, move by move."
        onPlay={onPlay}
      />
    );
  return (
    <section className="pf-panel">
      <h2>Recent matches</h2>
      {recent.length === 0 ? (
        <p className="hint">Your last 5 finished games appear here, ready to watch again in the Theatre.</p>
      ) : (
        <ul className="pf-matches">
          {recent.map((g) => (
            <li key={g.key} className={g.placement === 1 ? 'won' : ''}>
              <span className="pf-place">{ORDINAL[g.placement - 1] ?? `${g.placement}th`}</span>
              <span className="pf-match-main">
                <b>
                  {g.points} points · {g.players} players
                </b>
                <small>
                  {new Date(g.date).toLocaleDateString()} ·{' '}
                  {g.placement === 1 ? 'You won' : `${g.winner} won`}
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
    </section>
  );
}
