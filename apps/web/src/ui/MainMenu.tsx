/**
 * The main menu (owner 2026-12-01): Solo / Online / Settings and a profile button, over a living island
 * (MenuBackdrop). Each choice opens a parchment panel beside the menu; everything still works offline.
 */
import { RankedQueue } from './RankedQueue';
import { HelpBook } from './HelpBook';
import { CloseButton } from './CloseButton';
import { ColorBlindSwitch, MotionChoice, SoundSliders, TipsSwitch } from './SettingsControls';
import { Emblem } from './profile/Emblem';
import { cleanShowcase, unlocks } from '../progress/cosmetics';
import { loadProgress } from '../progress/store';
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { ENGINE_VERSION } from '@webtan/engine';
import { brokenSave, hasSave } from '../session/local';
import { discordStart } from '../discord/discord';
import { account, myGrants } from '../account/account';
import { friends } from '../account/friends';
import { Leaderboard } from './Leaderboard';
import { OpenTables } from './OpenTables';
import { BugReport } from './BugReport';
import { FirstGameOffer, firstGameOffered } from './FirstGame';
import type { LocalSession } from '../session/local';

/** "Sam invited you to their table": join or dismiss (account/friends.ts). Signed-in players only. */
function Invites({ onJoin }: { onJoin: (table: string) => void }) {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  if (!signedIn || !list.invites.length) return null;
  return (
    <div className="fr-invites" role="status">
      {list.invites.map((i) => (
        <div key={i.fromCode} className="fr-invite">
          <span>
            <b>{i.from}</b> invited you to their table
          </span>
          <button
            className="primary"
            onClick={() => {
              void friends.act('dismiss', i.fromCode);
              onJoin(i.table);
            }}
          >
            Join
          </button>
          <button onClick={() => void friends.act('dismiss', i.fromCode)}>Not now</button>
        </div>
      ))}
    </div>
  );
}
import type { ReplaySession } from '../session/replay';
import { sound } from '../audio/sound';
import { loadProfile, loadShowcase, type Profile } from '../profile';
import { Wordmark } from './Brand';
import { About, type AboutTab } from './About';
import { TheatreOpener } from './Menus';
import { colorById } from './theme';
import { webglAvailable } from '../render/webgl';
import { REGION_NAMES, useActivity } from '../online/activity';

/** "3 online · 1 in Oceania · 2 playing": only when the game server answers. */
function OnlineNow() {
  const a = useActivity();
  if (!a) return null;
  return (
    <p className="online-now" aria-live="polite">
      {a.online} online · {a.inRegion} in {REGION_NAMES[a.region]} · {a.playing} playing
    </p>
  );
}

const MenuBackdrop = lazy(() => import('../render/MenuBackdrop'));

type Panel = 'solo' | 'online' | 'settings' | null;

export function MainMenu({
  onLocal,
  onGuided,
  onNet,
  onContinue,
  onTheatre,
  onProfile,
  notice = null,
  onDismissNotice = () => {},
}: {
  /** A one-off message for the player (e.g. a save that couldn't be opened). */
  notice?: string | null;
  onDismissNotice?: () => void;
  onLocal: () => void;
  /** Starts the guided first game (D172). */
  onGuided: (s: LocalSession) => void;
  /** room: 'new' (create a table), a join code, or 'LAN' (the local-network table) */
  onNet: (name: string, room: string) => void;
  onContinue: () => void;
  onTheatre: (s: ReplaySession) => void;
  /** Opens the profile screen. */
  onProfile: () => void;
}) {
  const [panel, setPanel] = useState<Panel>(() => (discordStart() ? 'online' : null));
  const [book, setBook] = useState(false);
  const [about, setAbout] = useState<AboutTab | null>(null);
  const [bug, setBug] = useState(false);
  const [profile] = useState<Profile>(loadProfile);
  const [emblem] = useState(() => {
    const p = loadProgress();
    const s = loadShowcase();
    return cleanShowcase(s.showcase, p, unlocks(p, s.claimed, myGrants())).emblem;
  });
  const toggle = (p: Panel) => setPanel(panel === p ? null : p);
  const [offer, setOffer] = useState(() => !firstGameOffered() && !hasSave() && !discordStart());
  useEffect(() => {
    sound.ambience(true);
    sound.setMusic('menu');
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="home">
      {webglAvailable() && (
        <Suspense fallback={null}>
          <MenuBackdrop />
        </Suspense>
      )}
      <div className="home-shade" />

      <button className="home-profile" title="Your profile" aria-label="Your profile" onClick={onProfile}>
        {profile.name.trim() ? (
          <Emblem id={emblem} size={38} color={colorById(profile.color)} />
        ) : (
          <span className="avatar" style={{ background: colorById(profile.color) }}>
            ?
          </span>
        )}
        <span>{profile.name.trim() || 'Set your name'}</span>
      </button>

      {notice && <Notice text={notice} onDismiss={onDismissNotice} />}
      <Invites onJoin={(table) => onNet(profile.name.trim() || discordStart()?.name || 'Player', table)} />
      <nav className="home-nav">
        <Wordmark size={84} />
        <p className="home-tag">Settle the island. Trade. Build. Win.</p>
        {offer && !panel && <FirstGameOffer onStart={onGuided} onSkip={() => setOffer(false)} />}
        <HomeButton
          on={panel === 'solo'}
          onClick={() => toggle('solo')}
          label="Solo"
          sub="You against bots, or pass-and-play"
        />
        <HomeButton
          on={panel === 'online'}
          onClick={() => toggle('online')}
          label="Multiplayer"
          sub="Friends, open tables and ranked"
        />
        <HomeButton
          on={panel === 'settings'}
          onClick={() => toggle('settings')}
          label="Settings"
          sub="Sound, motion and tips"
        />
        <HomeButton
          on={book}
          onClick={() => setBook(true)}
          label="How to play"
          sub="The rules, with pictures"
        />
      </nav>
      {book && <HelpBook onClose={() => setBook(false)} />}

      {panel && (
        <section className="home-panel" key={panel}>
          <CloseButton onClose={() => setPanel(null)} />
          {panel === 'solo' && (
            <>
              <h3>Solo</h3>
              {hasSave() && (
                <button className="primary" onClick={onContinue}>
                  Continue saved game
                </button>
              )}
              <button className={hasSave() ? '' : 'primary'} onClick={onLocal}>
                New game
              </button>
              <TheatreOpener onOpen={onTheatre} />
            </>
          )}
          {panel === 'online' && <OnlinePanel profile={profile} onNet={onNet} onProfile={onProfile} />}
          {panel === 'settings' && <SettingsPanel />}
        </section>
      )}

      <OnlineNow />
      <footer className="home-foot">
        <span>
          Engine {ENGINE_VERSION} ·{' '}
          <button className="foot-link" onClick={() => setAbout('credits')}>
            Credits
          </button>{' '}
          ·{' '}
          <button className="foot-link" onClick={() => setAbout('privacy')}>
            Privacy
          </button>{' '}
          ·{' '}
          <button className="foot-link" onClick={() => setAbout('conduct')}>
            Fair play
          </button>{' '}
          ·{' '}
          <button className="foot-link" onClick={() => setAbout('terms')}>
            Terms
          </button>{' '}
          ·{' '}
          <button className="foot-link" onClick={() => setBug(true)}>
            Report a bug
          </button>
        </span>
      </footer>
      {about && <About initial={about} onClose={() => setAbout(null)} />}
      {bug && <BugReport where="menu" onClose={() => setBug(false)} />}
    </div>
  );
}

function HomeButton({
  label,
  sub,
  on,
  onClick,
}: {
  label: string;
  sub: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`home-btn ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="home-btn-label">{label}</span>
      <span className="home-btn-sub">{sub}</span>
    </button>
  );
}

function OnlinePanel({
  profile,
  onNet,
  onProfile,
}: {
  profile: Profile;
  onNet: (name: string, room: string) => void;
  onProfile: () => void;
}) {
  const [code, setCode] = useState('');
  const [board, setBoard] = useState(false);
  const [queue, setQueue] = useState(false);
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const clean = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  const served = location.port !== '5173'; // the Vite dev server has no game server behind it
  const discord = discordStart();
  const name = profile.name.trim() || discord?.name || '';
  return (
    <>
      <h3>Multiplayer</h3>
      {!served ? (
        <p className="hint">
          Online play needs the game server. Start it with <code>pnpm host</code> and open the address it
          prints; there you can create a table and share its code.
        </p>
      ) : name ? (
        <>
          <p className="hint">Playing as {discord?.name ?? name}.</p>
          {discord && (
            <button className="primary" onClick={() => onNet(name, `discord:${discord.instanceId}`)}>
              Play with this channel
            </button>
          )}
          <button className={discord ? '' : 'primary'} onClick={() => onNet(name, 'new')}>
            Create a table
          </button>
          {!discord && <OpenTables onJoin={(t) => onNet(name, t)} />}
          <form
            className="join-code"
            onSubmit={(e) => {
              e.preventDefault();
              if (clean.length === 5) onNet(name, clean);
            }}
          >
            <input
              value={clean}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Table code"
              aria-label="Table code"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <button type="submit" disabled={clean.length !== 5}>
              Join with code
            </button>
          </form>
          {signedIn ? (
            <button onClick={() => setQueue(true)}>Play ranked</button>
          ) : (
            <p className="hint">Sign in (Profile, Account) to play ranked.</p>
          )}
          {queue && (
            <RankedQueue
              onFound={(table) => {
                setQueue(false);
                onNet(name, table);
              }}
              onClose={() => setQueue(false)}
            />
          )}
          <button onClick={() => setBoard(true)}>Ranked leaderboard</button>
          {board && <Leaderboard onClose={() => setBoard(false)} />}
        </>
      ) : (
        <>
          <p className="hint">Pick a name first so your friends know who you are.</p>
          <button className="primary" onClick={onProfile}>
            Set your name
          </button>
        </>
      )}
    </>
  );
}

function SettingsPanel() {
  return (
    <>
      <h3>Settings</h3>
      <SoundSliders />
      <MotionChoice />
      <ColorBlindSwitch />
      <TipsSwitch />
      <p className="hint">Keys in a game: R roll, E end turn, 1/2/3 build. All of them are in How to play.</p>
    </>
  );
}

function Notice({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const raw = brokenSave();
  return (
    <div className="home-notice" role="alert">
      <p>{text}</p>
      <div className="pick-row">
        {raw && (
          <button
            onClick={() => {
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
              a.download = `webtan-broken-save-${Date.now()}.json`;
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            Download it
          </button>
        )}
        <button onClick={onDismiss}>OK</button>
      </div>
    </div>
  );
}
