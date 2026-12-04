/**
 * Someone else's player card (D144): their calling card, emblem, name, title, level, four stats and featured
 * achievements, as they chose them in their profile. Loaded by friend code from GET /api/players/<code>.
 * What they show is checked against what their progress unlocks (cleanShowcase), as on your own profile.
 */
import { RELIABILITY_MIN_GAMES, type Reliability } from '@webtan/protocol';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { account, call } from '../../account/account';
import { ACHIEVEMENTS, emptyProgress, levelOf, type Progress } from '../../progress/progress';
import { STAT_NAMES, cleanShowcase, statValue, unlocks, type Showcase } from '../../progress/cosmetics';
import type { ShowcaseSave } from '../../profile';
import { CallingCard } from './CallingCard';
import { Emblem } from './Emblem';
import { StarIcon } from '../icons';
import { colorById } from '../theme';
import './profile.css';
import { Select } from '../Select';

interface Card {
  name: string;
  friendCode: string;
  card: {
    color?: number;
    showcase?: ShowcaseSave;
    progress?: Partial<Progress>;
    grants?: string[];
  } | null;
  /** Counted by the server from ranked games (D148). */
  ranked?: { rating: number; games: number; wins: number };
  /** The reliability mark (D227): online games finished out of started. */
  reliability?: Reliability;
}

export function PlayerCard({ code, onClose }: { code: string; onClose: () => void }) {
  const [data, setData] = useState<Card | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    call<Card>(`/api/players/${encodeURIComponent(code)}`).then(
      (d) => live && setData(d),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load this player.'),
    );
    return () => {
      live = false;
    };
  }, [code]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  let body: React.ReactNode = <p className="hint">{error ?? 'Loading…'}</p>;
  if (data) {
    const base = emptyProgress();
    const p = data.card?.progress;
    const progress: Progress = {
      ...base,
      xp: typeof p?.xp === 'number' ? p.xp : 0,
      stats: { ...base.stats, ...(p?.stats ?? {}) },
      achievements: p?.achievements && typeof p.achievements === 'object' ? p.achievements : {},
    };
    const save = data.card?.showcase;
    const s: Showcase = cleanShowcase(
      save?.showcase,
      progress,
      unlocks(progress, save?.claimed ?? [], Array.isArray(data.card?.grants) ? data.card.grants : []),
    );
    const lv = levelOf(progress.xp);
    body = (
      <>
        <div className={`pc-themed theme-${s.theme}`}>
          <header className="pc-hero">
            <CallingCard id={s.card} className="pf-hero-card" />
            <div className="pf-hero-shade" />
            <div className="pf-identity">
              <Emblem id={s.emblem} size={72} color={colorById(data.card?.color ?? 0)} />
              <div className="pf-who">
                <h2>{data.name}</h2>
                <div className="pf-title">{s.title}</div>
                <div className="pf-level">
                  <span className="pf-level-badge">{lv.level}</span>
                </div>
              </div>
            </div>
          </header>
          <div className="pf-stat-row">
            {s.stats.map((k) => (
              <div key={k} className="pf-stat">
                <b>{statValue(progress, k)}</b>
                <small>{STAT_NAMES[k]}</small>
              </div>
            ))}
          </div>
        </div>
        {data.ranked && data.ranked.games > 0 && (
          <div className="pc-ranked">
            Ranked rating <b>{data.ranked.rating}</b> · {data.ranked.games} game
            {data.ranked.games > 1 ? 's' : ''}, {data.ranked.wins} won
          </div>
        )}
        {data.reliability && <ReliabilityMark r={data.reliability} />}
        <p className="hint pc-counted">
          Level, stats and achievements from online games, counted by the server.
        </p>
        {s.featured.length > 0 && (
          <div className="pf-featured">
            {s.featured.map((id) => {
              const a = ACHIEVEMENTS.find((x) => x.id === id);
              return a ? (
                <div key={id} className="pf-feat got">
                  <StarIcon size={22} />
                  <b>{a.title}</b>
                </div>
              ) : null;
            })}
          </div>
        )}
      </>
    );
  }
  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="dialog player-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Player card"
      >
        {body}
        {data && <ReportPlayer friendCode={data.friendCode} name={data.name} />}
        <div className="pick-row">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

const REASONS: [string, string][] = [
  ['name', 'Offensive name'],
  ['cheating', 'Cheating or teaming up'],
  ['abuse', 'Abuse or harassment'],
  ['other', 'Something else'],
];

/** Report this player (D163): signed-in players only, never on your own card. The owner reviews every report. */
function ReportPlayer({ friendCode, name }: { friendCode: string; name: string }) {
  const me = useSyncExternalStore(account.subscribe, () =>
    account.state.status === 'in' ? account.state.account.friendCode : null,
  );
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | string>('idle');
  if (!me || me === friendCode) return null;
  if (state === 'sent') return <p className="hint">Thanks. Your report about {name} was sent.</p>;
  if (!open)
    return (
      <button className="link-btn" onClick={() => setOpen(true)}>
        Report {name}
      </button>
    );
  return (
    <form
      className="report-form"
      onSubmit={(e) => {
        e.preventDefault();
        setState('sending');
        call('/api/reports', { friendCode, reason, note }).then(
          () => setState('sent'),
          (err: unknown) => setState(err instanceof Error ? err.message : 'Could not send the report.'),
        );
      }}
    >
      <label>
        Why?
        <Select value={reason} onChange={(e) => setReason(e.target.value)} required>
          <option value="" disabled>
            Pick a reason
          </option>
          {REASONS.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Select>
      </label>
      <label>
        What happened? (optional)
        <textarea value={note} maxLength={300} rows={3} onChange={(e) => setNote(e.target.value)} />
      </label>
      {state !== 'idle' && state !== 'sending' && <p className="error">{state}</p>}
      <div className="pick-row">
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button className="primary" type="submit" disabled={!reason || state === 'sending'}>
          Send report
        </button>
      </div>
    </form>
  );
}

/** "Finishes 96% of online games", in green, amber or red (D227); "New: N of 5 games" before it counts. */
export function ReliabilityMark({ r }: { r: Reliability }) {
  if (r.percent === null)
    return (
      <div className="pc-reliable new" title="Shown after 5 online games">
        New player: {r.started} of {RELIABILITY_MIN_GAMES} online games
      </div>
    );
  return (
    <div
      className={`pc-reliable ${r.band}`}
      title={`Still at the table at the end of ${r.finished} of ${r.started} online games`}
    >
      <i aria-hidden /> Finishes <b>{r.percent}%</b> of online games
    </div>
  );
}

/** The mark as a small dot beside a name (lobbies, open tables); nothing until it counts (D227). */
export function ReliabilityDot({ r }: { r?: Reliability }) {
  if (!r || r.percent === null) return null;
  return (
    <span
      className={`rel-dot ${r.band}`}
      title={`Finishes ${r.percent}% of online games`}
      aria-label={`Finishes ${r.percent}% of online games`}
    />
  );
}
