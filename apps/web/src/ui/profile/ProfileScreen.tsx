/**
 * The profile as its own screen (owner 2026-12-01: "a different area ... multiple tabs", a showcase like the big
 * shooters' player cards, a battle-pass style track). Tabs: Showcase, Voyage, Achievements, Statistics, Matches.
 * Everything is local to this device for now; signing other players' profiles needs accounts (docs/RELEASE_PLAN.md).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { account, myGrants } from '../../account/account';
import { friends } from '../../account/friends';
import { markGrantsSeen, seenGrants } from '../collect';
import { AccountTab } from './AccountTab';
import { FriendsTab } from './FriendsTab';
import { EmotesTab } from './EmotesTab';
import { levelOf } from '../../progress/progress';
import { loadProgress, loadRecent } from '../../progress/store';
import { onChanged } from '../../progress/changes';
import { claimable, cleanShowcase, unlocks, type Showcase } from '../../progress/cosmetics';
import { loadProfile, loadShowcase, saveProfile, saveShowcase, type ShowcaseSave } from '../../profile';
import type { ReplaySession } from '../../session/replay';
import { sound } from '../../audio/sound';
import { CallingCard } from './CallingCard';
import { Emblem } from './Emblem';
import { colorById } from '../theme';
import './profile.css';
import { ShowcaseTab } from './ShowcaseTab';
import { VoyageTab, AchievementsTab, StatsTab, MatchesTab } from './ProgressTabs';

type Tab = 'showcase' | 'emotes' | 'voyage' | 'achievements' | 'stats' | 'matches' | 'friends' | 'account';
/** Which tab was open, kept across the reload that signing in causes. */
const lastTab: { current: Tab } = { current: 'showcase' };
/** Open the profile on this tab next time (coming back from Discord sign-in on the website, D160). */
export const openProfileTab = (t: Tab) => (lastTab.current = t);
const TABS: [Tab, string][] = [
  ['showcase', 'Showcase'],
  ['emotes', 'Emotes'],
  ['voyage', 'Voyage'],
  ['achievements', 'Achievements'],
  ['stats', 'Statistics'],
  ['matches', 'Matches'],
  ['friends', 'Friends'],
  ['account', 'Account'],
];

/** Signing in on a new device can bring progress from the account: everything below reloads when that happens. */
export function ProfileScreen(props: {
  onBack: () => void;
  onWatch: (s: ReplaySession) => void;
  /** Join a friend's table (its code). */
  onJoin: (table: string) => void;
  /** Start a new game (the empty Statistics and Matches tabs offer it, D234). */
  onPlay?: () => void;
}) {
  const state = useSyncExternalStore(account.subscribe, () => account.state);
  const key = state.status === 'in' ? `in-${state.account.friendCode}` : state.status;
  return <ProfileBody key={key} {...props} signedIn={state.status === 'in'} />;
}

function ProfileBody({
  onBack,
  onWatch,
  onJoin,
  onPlay,
  signedIn,
}: {
  onBack: () => void;
  onWatch: (s: ReplaySession) => void;
  onJoin: (table: string) => void;
  onPlay?: () => void;
  signedIn: boolean;
}) {
  const [profile, setProfile] = useState(loadProfile);
  const [progress] = useState(loadProgress);
  const [recent, setRecent] = useState(loadRecent);
  // matches kept with the account can arrive after the profile opens (D253)
  useEffect(() => onChanged(() => setRecent(loadRecent())), []);
  const [save, setSave] = useState<ShowcaseSave>(loadShowcase);
  const [nameError, setNameError] = useState('');
  const [tab, setTab] = useState<Tab>(lastTab.current);
  useEffect(() => {
    lastTab.current = tab;
  }, [tab]);

  const u = unlocks(progress, save.claimed, myGrants());
  const showcase = cleanShowcase(save.showcase, progress, u);
  const lv = levelOf(progress.xp);
  const toClaim = claimable(progress, save.claimed);
  const requests = useSyncExternalStore(friends.subscribe, () => friends.state.incoming.length);
  // rewards the server gave you count as "seen" once you've looked at your Showcase (owner 2026-12-04: notifications)
  const [unseen] = useState(() => myGrants().filter((g) => !seenGrants().includes(g)).length);
  useEffect(() => {
    if (tab === 'showcase') markGrantsSeen(myGrants());
  }, [tab]);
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
    <div className={`profile-screen theme-${showcase.theme}`}>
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
            {id === 'friends' && requests > 0 && <span className="pf-pip">{requests}</span>}
            {id === 'showcase' && unseen > 0 && tab !== 'showcase' && <span className="pf-pip">new</span>}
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
        {tab === 'emotes' && (
          <EmotesTab deck={showcase.emotes} owned={u.emotes} onDeck={(emotes) => choose({ emotes })} />
        )}
        {tab === 'voyage' && (
          <VoyageTab
            level={lv.level}
            into={lv.into / lv.need}
            claimed={save.claimed}
            onClaim={(levels) => {
              store({ ...save, claimed: [...new Set([...save.claimed, ...levels])].sort((a, b) => a - b) });
              sound.play('chime');
            }}
          />
        )}
        {tab === 'achievements' && <AchievementsTab got={progress.achievements} />}
        {tab === 'stats' && <StatsTab progress={progress} recent={recent} onPlay={onPlay} />}
        {tab === 'matches' && <MatchesTab recent={recent} onWatch={onWatch} onPlay={onPlay} />}
        {tab === 'friends' && <FriendsTab onJoin={onJoin} onAccount={() => setTab('account')} />}
        {tab === 'account' && <AccountTab />}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ showcase
