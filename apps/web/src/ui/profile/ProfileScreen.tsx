/**
 * The profile as its own screen (owner 2026-12-01: "a different area ... multiple tabs", a showcase like the big
 * shooters' player cards, a battle-pass style track). Tabs: Showcase, Voyage, Achievements, Statistics, Matches.
 * Everything is local to this device for now; signing other players' profiles needs accounts (docs/RELEASE_PLAN.md).
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { account } from '../../account/account';
import { AccountTab } from './AccountTab';
import { PLAYER_COLOR_NAMES, checkText, textProblemMessage } from '@webtan/protocol';
import { ACHIEVEMENTS, levelOf } from '../../progress/progress';
import { loadProgress, loadRecent } from '../../progress/store';
import { summarise, titleFor } from '../../progress/summary';
import {
  ACHIEVEMENT_REWARDS,
  ALL_TITLES,
  CARDS,
  EMBLEMS,
  STAT_KEYS,
  STAT_NAMES,
  VOYAGE,
  claimable,
  cleanShowcase,
  rewardName,
  statValue,
  unlockHint,
  unlocks,
  type CardId,
  type EmblemId,
  type Reward,
  type Showcase,
  type StatKey,
} from '../../progress/cosmetics';
import { loadProfile, loadShowcase, saveProfile, saveShowcase, type ShowcaseSave } from '../../profile';
import { ReplaySession } from '../../session/replay';
import { sound } from '../../audio/sound';
import { CallingCard } from './CallingCard';
import { Emblem } from './Emblem';
import { ColorPicker } from '../Menus';
import { CheckIcon, StarIcon } from '../icons';
import { colorById } from '../theme';
import './profile.css';

type Tab = 'showcase' | 'voyage' | 'achievements' | 'stats' | 'matches' | 'account';
/** Which tab was open, kept across the reload that signing in causes. */
const lastTab: { current: Tab } = { current: 'showcase' };
const TABS: [Tab, string][] = [
  ['showcase', 'Showcase'],
  ['voyage', 'Voyage'],
  ['achievements', 'Achievements'],
  ['stats', 'Statistics'],
  ['matches', 'Matches'],
  ['account', 'Account'],
];
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

/** Signing in on a new device can bring progress from the account: everything below reloads when that happens. */
export function ProfileScreen(props: { onBack: () => void; onWatch: (s: ReplaySession) => void }) {
  const state = useSyncExternalStore(account.subscribe, () => account.state);
  const key = state.status === 'in' ? `in-${state.account.friendCode}` : state.status;
  return <ProfileBody key={key} {...props} signedIn={state.status === 'in'} />;
}

function ProfileBody({
  onBack,
  onWatch,
  signedIn,
}: {
  onBack: () => void;
  onWatch: (s: ReplaySession) => void;
  signedIn: boolean;
}) {
  const [profile, setProfile] = useState(loadProfile);
  const [progress] = useState(loadProgress);
  const [recent] = useState(loadRecent);
  const [save, setSave] = useState<ShowcaseSave>(loadShowcase);
  const [nameError, setNameError] = useState('');
  const [tab, setTab] = useState<Tab>(lastTab.current);
  useEffect(() => {
    lastTab.current = tab;
  }, [tab]);

  const u = unlocks(progress, save.claimed);
  const showcase = cleanShowcase(save.showcase, progress, u);
  const lv = levelOf(progress.xp);
  const toClaim = claimable(progress, save.claimed);
  const name = profile.name.trim() || 'Player';

  const store = (next: ShowcaseSave) => {
    setSave(next);
    saveShowcase(next);
  };
  const choose = (patch: Partial<Showcase>) => store({ ...save, showcase: { ...showcase, ...patch } });

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onBack]);

  return (
    <div className="profile-screen">
      <header className="pf-hero">
        <CallingCard id={showcase.card} className="pf-hero-card" />
        <div className="pf-hero-shade" />
        <button className="pf-back" onClick={onBack} title="Back to the main menu (Esc)">
          ‹ Back
        </button>
        <div className="pf-identity">
          <Emblem id={showcase.emblem} size={88} color={colorById(profile.color)} />
          <div className="pf-who">
            <h1>{name}</h1>
            <div className="pf-title">{showcase.title}</div>
            <div className="pf-level">
              <span className="pf-level-badge">{lv.level}</span>
              <div className="xp-bar" title={`${lv.into} / ${lv.need} XP to level ${lv.level + 1}`}>
                <i style={{ width: `${(100 * lv.into) / lv.need}%` }} />
              </div>
              <small>
                {lv.into} / {lv.need} XP
              </small>
            </div>
          </div>
        </div>
      </header>

      <nav className="pf-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'on' : ''}
            onClick={() => setTab(id)}
          >
            {label}
            {id === 'voyage' && toClaim.length > 0 && <span className="pf-pip">{toClaim.length}</span>}
          </button>
        ))}
      </nav>

      <main className="pf-body" role="tabpanel">
        {tab === 'showcase' && (
          <ShowcaseTab
            showcase={showcase}
            progress={progress}
            u={u}
            name={profile.name}
            color={profile.color}
            onName={(n) => {
              setNameError('');
              const p = { ...profile, name: n };
              setProfile(p);
              saveProfile(p);
            }}
            onNameDone={(n) => {
              if (!signedIn) return;
              // the account's name is checked by the server; if it says no, show why and put the old one back
              account.rename(n).catch((e: Error) => {
                setNameError(e.message);
                const back = {
                  ...profile,
                  name: account.state.status === 'in' ? account.state.account.name : n,
                };
                setProfile(back);
                saveProfile(back);
              });
            }}
            nameError={nameError}
            onColor={(c) => {
              const p = { ...profile, color: c };
              setProfile(p);
              saveProfile(p);
            }}
            choose={choose}
          />
        )}
        {tab === 'voyage' && (
          <VoyageTab
            level={lv.level}
            claimed={save.claimed}
            onClaim={(levels) => {
              store({ ...save, claimed: [...new Set([...save.claimed, ...levels])].sort((a, b) => a - b) });
              sound.play('chime');
            }}
          />
        )}
        {tab === 'achievements' && <AchievementsTab got={progress.achievements} />}
        {tab === 'stats' && <StatsTab progress={progress} recent={recent} />}
        {tab === 'matches' && <MatchesTab recent={recent} onWatch={onWatch} />}
        {tab === 'account' && <AccountTab />}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ showcase

function ShowcaseTab({
  showcase,
  progress,
  u,
  name,
  color,
  onName,
  onNameDone,
  nameError,
  onColor,
  choose,
}: {
  showcase: Showcase;
  progress: ReturnType<typeof loadProgress>;
  u: ReturnType<typeof unlocks>;
  name: string;
  color: number;
  onName: (n: string) => void;
  onNameDone: (n: string) => void;
  nameError: string;
  onColor: (c: number) => void;
  choose: (p: Partial<Showcase>) => void;
}) {
  const gotAch = ACHIEVEMENTS.filter((a) => a.id in progress.achievements);
  const problem = name.trim() ? checkText(name, 'name') : null;
  const nameProblem = problem ? textProblemMessage(problem) + ' Online, others would see "Player".' : null;
  const toggleFeatured = (id: string) => {
    const has = showcase.featured.includes(id);
    if (has) choose({ featured: showcase.featured.filter((x) => x !== id) });
    else if (showcase.featured.length < 3) choose({ featured: [...showcase.featured, id] });
  };
  const setStat = (slot: number, key: StatKey) => {
    const stats = showcase.stats.slice();
    stats[slot] = key;
    choose({ stats });
  };
  return (
    <div className="pf-showcase">
      <section className="pf-panel pf-preview">
        <h2>How others see you</h2>
        <div className="pf-stat-row">
          {showcase.stats.map((k) => (
            <div key={k} className="pf-stat">
              <b>{statValue(progress, k)}</b>
              <small>{STAT_NAMES[k]}</small>
            </div>
          ))}
        </div>
        <div className="pf-featured">
          {[0, 1, 2].map((i) => {
            const a = ACHIEVEMENTS.find((x) => x.id === showcase.featured[i]);
            return a ? (
              <div key={i} className="pf-feat got">
                <StarIcon size={26} />
                <b>{a.title}</b>
              </div>
            ) : (
              <div key={i} className="pf-feat empty">
                {gotAch.length ? 'Pick an achievement below' : 'Earn achievements to show them here'}
              </div>
            );
          })}
        </div>
      </section>

      <section className="pf-panel">
        <h2>You</h2>
        <div className="pf-you">
          <label className="field">
            <span>Name</span>
            <input
              value={name}
              maxLength={20}
              placeholder="e.g. Sam"
              aria-invalid={!!nameProblem}
              onChange={(e) => onName(e.target.value)}
              onBlur={(e) => onNameDone(e.target.value)}
            />
            {(nameProblem || nameError) && <small className="error">{nameProblem || nameError}</small>}
          </label>
          <div className="field">
            <span>Colour ({PLAYER_COLOR_NAMES[color] ?? ''})</span>
            <ColorPicker value={color} taken={[]} onPick={onColor} />
          </div>
        </div>
      </section>

      <Picker title="Calling card">
        {(Object.keys(CARDS) as CardId[]).map((id) => {
          const open = u.cards.has(id);
          return (
            <PickTile
              key={id}
              on={showcase.card === id}
              open={open}
              label={CARDS[id]}
              hint={unlockHint({ kind: 'card', id })}
              onPick={() => choose({ card: id })}
              wide
            >
              <CallingCard id={id} className="pf-mini-card" />
            </PickTile>
          );
        })}
      </Picker>

      <Picker title="Emblem">
        {(Object.keys(EMBLEMS) as EmblemId[]).map((id) => (
          <PickTile
            key={id}
            on={showcase.emblem === id}
            open={u.emblems.has(id)}
            label={EMBLEMS[id]}
            hint={unlockHint({ kind: 'emblem', id })}
            onPick={() => choose({ emblem: id })}
          >
            <Emblem id={id} size={52} color={colorById(color)} />
          </PickTile>
        ))}
      </Picker>

      <Picker title="Title">
        {ALL_TITLES.map((t) => (
          <PickTile
            key={t}
            on={showcase.title === t}
            open={u.titles.has(t)}
            label={t}
            hint={unlockHint({ kind: 'title', id: t })}
            onPick={() => choose({ title: t })}
            text
          />
        ))}
      </Picker>

      <Picker title={`Featured achievements (${showcase.featured.length}/3)`}>
        {gotAch.length === 0 && <p className="hint">Achievements you earn can be pinned here.</p>}
        {gotAch.map((a) => (
          <PickTile
            key={a.id}
            on={showcase.featured.includes(a.id)}
            open
            label={a.title}
            hint={a.how}
            onPick={() => toggleFeatured(a.id)}
            text
          />
        ))}
      </Picker>

      <section className="pf-panel">
        <h2>Featured stats</h2>
        <div className="pf-stat-pick">
          {showcase.stats.map((k, slot) => (
            <select key={slot} value={k} onChange={(e) => setStat(slot, e.target.value as StatKey)}>
              {STAT_KEYS.map((s) => (
                <option key={s} value={s}>
                  {STAT_NAMES[s]}
                </option>
              ))}
            </select>
          ))}
        </div>
      </section>
    </div>
  );
}

function Picker({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pf-panel">
      <h2>{title}</h2>
      <div className="pf-picks">{children}</div>
    </section>
  );
}

function PickTile({
  on,
  open,
  label,
  hint,
  onPick,
  children,
  wide,
  text,
}: {
  on: boolean;
  open: boolean;
  label: string;
  hint: string;
  onPick: () => void;
  children?: ReactNode;
  wide?: boolean;
  text?: boolean;
}) {
  return (
    <button
      className={`pf-pick ${on ? 'on' : ''} ${open ? '' : 'locked'} ${wide ? 'wide' : ''} ${text ? 'text' : ''}`}
      disabled={!open}
      onClick={onPick}
      title={open ? label : `${label}: ${hint}`}
      aria-pressed={on}
    >
      {children}
      <span className="pf-pick-label">{label}</span>
      {!open && <small>{hint}</small>}
      {on && (
        <span className="pf-pick-check">
          <CheckIcon size={16} />
        </span>
      )}
    </button>
  );
}

// ------------------------------------------------------------------ voyage (rewards track)

function RewardArt({ r }: { r: Reward }) {
  if (r.kind === 'card') return <CallingCard id={r.id} className="pf-mini-card" />;
  if (r.kind === 'emblem') return <Emblem id={r.id} size={54} />;
  return <span className="pf-title-art">{r.id}</span>;
}

function VoyageTab({
  level,
  claimed,
  onClaim,
}: {
  level: number;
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
      track.current.scrollLeft = Math.max(0, el.offsetLeft - track.current.offsetLeft - 14);
  }, []);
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
      <ol className="pf-track" ref={track}>
        {VOYAGE.map((v) => {
          const got = claimed.includes(v.level) && v.level <= level;
          const can = v.level <= level && !got;
          return (
            <li key={v.level} className={`pf-node ${got ? 'got' : can ? 'ready' : 'ahead'}`}>
              <span className="pf-node-level">Level {v.level}</span>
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
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ------------------------------------------------------------------ achievements

function AchievementsTab({ got }: { got: Record<string, string> }) {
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

function StatsTab({
  progress,
  recent,
}: {
  progress: ReturnType<typeof loadProgress>;
  recent: ReturnType<typeof loadRecent>;
}) {
  const s = progress.stats;
  const sum = summarise(progress, recent);
  if (s.played === 0)
    return (
      <section className="pf-panel">
        <h2>Statistics</h2>
        <p className="hint">Finish a game to start your record. Games against bots count too.</p>
      </section>
    );
  return (
    <div className="pf-stats">
      <section className="pf-panel">
        <h2>Record</h2>
        <div className="pf-stat-row">
          {(['games', 'wins', 'winRate', 'avgPoints'] as const).map((k) => (
            <div key={k} className="pf-stat">
              <b>{statValue(progress, k)}</b>
              <small>{STAT_NAMES[k]}</small>
            </div>
          ))}
        </div>
        {sum.style && (
          <p className="hint">
            Play style: <b>{sum.style}</b> · Level title: {titleFor(levelOf(progress.xp).level)}
          </p>
        )}
      </section>
      <section className="pf-panel">
        <h2>How your games finished</h2>
        <div className="pv-finishes">
          {sum.finishes.map((f) => (
            <div key={f.label}>
              <span>{f.label}</span>
              <i>
                <em style={{ width: `${f.pct}%` }} />
              </i>
              <span>{f.count}</span>
            </div>
          ))}
        </div>
        {sum.form.length > 0 && (
          <div className="pv-form">
            <span>Recent form</span>
            {sum.form.map((f, i) => (
              <b key={i} className={f.placement === 1 ? 'win' : ''}>
                {ORDINAL[f.placement - 1] ?? f.placement}
              </b>
            ))}
            {sum.bestRecent !== null && <small>best {sum.bestRecent} points</small>}
          </div>
        )}
      </section>
      <section className="pf-panel">
        <h2>Per game</h2>
        <dl className="pv-stats">
          {sum.perGame.map((x) => (
            <div key={x.label} style={{ display: 'contents' }}>
              <dt>{x.label}</dt>
              <dd>{x.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="pf-panel">
        <h2>All time</h2>
        <dl className="pv-stats">
          <dt>Settlements / cities / roads built</dt>
          <dd>
            {s.settlements} / {s.cities} / {s.roads}
          </dd>
          <dt>Development cards / Knights played</dt>
          <dd>
            {s.devCards} / {s.knights}
          </dd>
          <dt>Trades with players</dt>
          <dd>{s.trades}</dd>
          <dt>Longest Road / Largest Army at the end</dt>
          <dd>
            {s.longestRoads} / {s.largestArmies}
          </dd>
          <dt>Cards stolen / lost to robbers</dt>
          <dd>
            {s.stolen} / {s.robbed}
          </dd>
        </dl>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ matches

function MatchesTab({
  recent,
  onWatch,
}: {
  recent: ReturnType<typeof loadRecent>;
  onWatch: (s: ReplaySession) => void;
}) {
  const [err, setErr] = useState('');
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
