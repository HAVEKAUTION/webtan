/**
 * The main menu (owner 2026-12-01): Solo / Online / Settings and a profile button, over a living island
 * (MenuBackdrop). Each choice opens a parchment panel beside the menu; everything still works offline.
 */
import { QUICK_POINTS, quickSession } from './quickGame';
import { RANKED_MIN_GAMES } from '@webtan/protocol';
import { FriendsPlay, useNewestInvite } from './FriendsPlay';
import { InviteList, InvitePopup } from './InvitePopup';
import { PATCH_NOTES } from '../patchNotes';
import { markNotesSeen, unseenNotes } from '../patchNotesSeen';
import { RankedQueue } from './RankedQueue';
import { FeaturedMap } from './FeaturedMap';
import { CupPanel } from './CupPanel';
import { HelpBook } from './HelpBook';
import { CloseButton } from './CloseButton';
import {
  ColorBlindSwitch,
  MotionChoice,
  SoundSliders,
  AutoRollSwitch,
  TipsSwitch,
  UiSizeSlider,
} from './SettingsControls';
import { Emblem } from './profile/Emblem';
import { cleanShowcase, unlocks } from '../progress/cosmetics';
import { loadProgress } from '../progress/store';
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { BookIcon, GearIcon, ScrollIcon, SettlementIcon, TradeIcon } from './icons';
import { ENGINE_VERSION } from '@webtan/engine';
import { brokenSave, hasSave } from '../session/local';
import { discordStart, isDiscord, openCommunity, openLink } from '../discord/discord';
import { DiscordStatusStrip, useDiscordStatus } from '../discord/DiscordJoin';
import { DISCORD_SERVER_INVITE } from '../links';
import { account, myGrants } from '../account/account';
import { friends } from '../account/friends';
import { Leaderboard } from './Leaderboard';
import { OpenTables } from './OpenTables';
import { BugReport } from './BugReport';
import { FirstGameOffer, firstGameOffered } from './FirstGame';
import { collectNote, countCollectables, seenGrants } from './collect';
import { openProfileTab } from './profile/ProfileScreen';
import type { LocalSession } from '../session/local';

/** The red count on the profile button and a note under it when something waits there (owner 2026-12-04). */
function useCollectables() {
  const acct = useSyncExternalStore(account.subscribe, () => account.state);
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  const p = loadProgress();
  const s = loadShowcase();
  const grants = acct.status === 'in' ? (acct.account.grants ?? []) : [];
  return countCollectables(p, s.claimed, grants, seenGrants(), list.incoming.length);
}

import { sound } from '../audio/sound';
import { loadProfile, loadShowcase, type Profile } from '../profile';
import { Wordmark } from './Brand';
import { About, type AboutTab } from './About';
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

import { MenuBackdrop } from './Backdrop';

type Panel = 'solo' | 'online' | 'settings' | null;

export function MainMenu({
  onLocal,
  onWorkshop,
  onGuided,
  onNet,
  onContinue,
  onProfile,
  notice = null,
  onDismissNotice = () => {},
}: {
  /** A one-off message for the player (e.g. a save that couldn't be opened). */
  notice?: string | null;
  onDismissNotice?: () => void;
  onLocal: () => void;
  onWorkshop: () => void;
  /** Starts the guided first game (D172). */
  onGuided: (s: LocalSession) => void;
  /** room: 'new' (create a table), a join code, or 'LAN' (the local-network table) */
  onNet: (name: string, room: string) => void;
  onContinue: () => void;
  /** Opens the profile screen. */
  onProfile: () => void;
}) {
  // nothing opened for you, in Discord too (bug d7dc3d917d): Solo is one click, the channel's table is under Online
  const [panel, setPanel] = useState<Panel>(null);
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
  const waiting = useCollectables();
  const invite = useNewestInvite();
  const [mpTab, setMpTab] = useState<MpTab>('Casual');
  const note = collectNote(waiting);
  const [offer, setOffer] = useState(() => !firstGameOffered() && !hasSave() && !isDiscord());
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
        {waiting.total > 0 && (
          <b className="collect-pip" aria-label={`${waiting.total} waiting in your profile`}>
            {waiting.total}
          </b>
        )}
      </button>

      {notice && <Notice text={notice} onDismiss={onDismissNotice} />}
      <nav className="home-nav">
        <Wordmark size={84} />
        <p className="home-tag">Settle the island. Trade. Build. Win.</p>
        {note && !panel && (
          <button
            className="collect-note"
            onClick={() => {
              openProfileTab(note.tab);
              onProfile();
            }}
          >
            {note.text} ›
          </button>
        )}
        <DiscordStatusStrip />
        {offer && !panel && <FirstGameOffer onStart={onGuided} onSkip={() => setOffer(false)} />}
        <HomeButton
          on={panel === 'solo'}
          onClick={() => toggle('solo')}
          label="Solo"
          icon={<SettlementIcon size={34} />}
          sub="You against bots, or pass-and-play"
        />
        <HomeButton
          on={panel === 'online'}
          onClick={() => toggle('online')}
          label="Multiplayer"
          icon={<TradeIcon size={34} />}
          sub="Friends, open tables and ranked"
          pip={!!invite}
        />
        <HomeButton
          on={false}
          onClick={onWorkshop}
          label="Map workshop"
          icon={<ScrollIcon size={34} />}
          sub="This week's maps, players' islands, build your own"
        />
        <HomeButton
          on={panel === 'settings'}
          onClick={() => toggle('settings')}
          label="Settings"
          icon={<GearIcon size={34} />}
          sub="Sound, display, help and news"
        />
        <HomeButton
          on={book}
          onClick={() => setBook(true)}
          label="How to play"
          icon={<BookIcon size={34} />}
          sub="The rules, with pictures"
        />
      </nav>
      {book && <HelpBook onClose={() => setBook(false)} />}

      {panel && (
        <section className="home-panel" key={panel}>
          <CloseButton onClose={() => setPanel(null)} />
          {/* phones: the panel is a full sheet over the menu, with a plain way back (audit 02 proposal 4) */}
          <button className="sheet-back" onClick={() => setPanel(null)}>
            ‹ Back
          </button>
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
              {/* one click to a short game (D273); onGuided just opens the session it is given */}
              <button
                className="quick-game"
                onClick={() => onGuided(quickSession())}
                title={`You and 3 bots, first to ${QUICK_POINTS} points, fast bots`}
              >
                Quick game <small>{hasSave() ? 'replaces your saved game' : 'about 20 minutes'}</small>
              </button>
            </>
          )}
          {panel === 'online' && (
            <OnlinePanel
              profile={profile}
              onNet={onNet}
              onProfile={onProfile}
              tab={mpTab}
              setTab={setMpTab}
            />
          )}
          {panel === 'settings' && <SettingsPanel onAbout={(t) => setAbout(t)} onBug={() => setBug(true)} />}
        </section>
      )}

      {panel !== 'online' && (
        <InvitePopup
          onJoin={(table) => {
            const name = profile.name.trim() || discordStart()?.name || '';
            if (name) onNet(name, table);
            else setPanel('online'); // asks for a name first
          }}
          onMore={() => {
            setMpTab('Friends');
            setPanel('online');
          }}
        />
      )}
      <OnlineNow />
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
  pip,
  icon,
}: {
  label: string;
  sub: string;
  on: boolean;
  onClick: () => void;
  pip?: boolean;
  /** A picture in a round brass frame on the left (style overhaul, D234). */
  icon?: ReactElement;
}) {
  return (
    <button className={`home-btn ${on ? 'on' : ''} ${icon ? 'with-icon' : ''}`} onClick={onClick}>
      {icon && (
        <span className="home-btn-icon" aria-hidden>
          {icon}
        </span>
      )}
      <span className="home-btn-label">{label}</span>
      <span className="home-btn-sub">{sub}</span>
      {pip && <span className="collect-pip home-btn-pip" aria-label="something waiting" />}
    </button>
  );
}

type MpTab = 'Casual' | 'Ranked' | 'Cup' | 'Friends';

/**
 * Multiplayer in three tabs (owner 2026-12-04: it felt "semi jank ... trying to find what you need"): Casual (make or
 * join a table, open tables), Friends (who is online, their invites on their own row), Ranked (queue, leaderboard).
 */
function OnlinePanel({
  profile,
  onNet,
  onProfile,
  tab,
  setTab,
}: {
  profile: Profile;
  onNet: (name: string, room: string) => void;
  onProfile: () => void;
  tab: MpTab;
  setTab: (t: MpTab) => void;
}) {
  const [code, setCode] = useState('');
  const [board, setBoard] = useState(false);
  const [queue, setQueue] = useState(false);
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const invite = useNewestInvite();
  const clean = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  const served = location.port !== '5173'; // the Vite dev server has no game server behind it
  const ds = useDiscordStatus();
  const discord = ds.kind === 'in' ? ds.start : null;
  const name = profile.name.trim() || discord?.name || '';
  // inside Discord, online play waits for the sign-in (so you sit down as yourself, with your account)
  if (ds.kind === 'connecting' || ds.kind === 'failed')
    return (
      <>
        <h3>Multiplayer</h3>
        <DiscordStatusStrip />
      </>
    );
  if (!served)
    return (
      <>
        <h3>Multiplayer</h3>
        <p className="hint">
          Online play needs the game server. Start it with <code>pnpm host</code> and open the address it
          prints; there you can create a table and share its code.
        </p>
      </>
    );
  if (!name)
    return (
      <>
        <h3>Multiplayer</h3>
        <p className="hint">Pick a name first so your friends know who you are.</p>
        <button className="primary" onClick={onProfile}>
          Set your name
        </button>
      </>
    );
  return (
    <>
      <h3>Multiplayer</h3>
      <div className="settings-tabs" role="tablist">
        {(['Casual', 'Ranked', 'Cup', 'Friends'] as MpTab[]).map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>
            {t}
            {t === 'Friends' && invite && <span className="collect-pip" aria-label="an invite" />}
          </button>
        ))}
      </div>
      <div className="settings-body mp-body" role="tabpanel" aria-label={tab}>
        {tab !== 'Friends' && <InviteList onJoin={(t) => onNet(name, t)} />}
        {tab === 'Casual' && (
          <>
            <p className="hint">Playing as {discord?.name ?? name}.</p>
            {discord && (
              <button className="primary" onClick={() => onNet(name, `discord:${discord.instanceId}`)}>
                Play with this channel
              </button>
            )}
            {/* Quick play (D273): a seat at once with whoever is around; bots fill the rest after 45 s */}
            <button className={discord ? '' : 'primary'} onClick={() => onNet(name, 'quick')}>
              Quick play <small>with whoever is around</small>
            </button>
            <button onClick={() => onNet(name, 'new')}>Create a table</button>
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
            {!discord && <OpenTables onJoin={(t) => onNet(name, t)} />}
          </>
        )}
        {tab === 'Cup' && <CupPanel signedIn={signedIn} onTable={(t) => onNet(name, t)} />}
        {tab === 'Friends' && <FriendsPlay onJoin={(t) => onNet(name, t)} onProfile={onProfile} />}
        {tab === 'Ranked' && (
          <>
            <p className="hint">
              Matched with players near your rating; wins and losses move it. Opens after {RANKED_MIN_GAMES}{' '}
              finished online games.
            </p>
            <FeaturedMap />
            {signedIn ? (
              <button className="primary" onClick={() => setQueue(true)}>
                Play ranked
              </button>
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
        )}
      </div>
    </>
  );
}

type SettingsTab = 'Sound' | 'Display' | 'Game' | 'Help' | 'News';
const SETTINGS_TABS: SettingsTab[] = ['Sound', 'Display', 'Game', 'Help', 'News'];

/** Settings in tabs (owner 2026-12-04: "separating the settings area between tabs"), with the patch notes. */
function SettingsPanel({ onAbout, onBug }: { onAbout: (t: AboutTab) => void; onBug: () => void }) {
  const [tab, setTab] = useState<SettingsTab>('Sound');
  const [fresh, setFresh] = useState(unseenNotes);
  const open = (t: SettingsTab) => {
    setTab(t);
    if (t === 'News') {
      markNotesSeen();
      setFresh(false);
    }
  };
  return (
    <>
      <h3>Settings</h3>
      <div className="settings-tabs" role="tablist">
        {SETTINGS_TABS.map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} onClick={() => open(t)}>
            {t}
            {t === 'News' && fresh && <span className="collect-pip" aria-label="new" />}
          </button>
        ))}
      </div>
      <div className="settings-body" role="tabpanel" aria-label={tab}>
        {tab === 'Sound' && <SoundSliders />}
        {tab === 'Display' && (
          <>
            <UiSizeSlider />
            <MotionChoice />
            <ColorBlindSwitch />
          </>
        )}
        {tab === 'Game' && (
          <>
            <TipsSwitch />
            <AutoRollSwitch />
            <p className="hint">
              Keys in a game: R roll, E end turn, 1/2/3 build. All of them are in How to play.
            </p>
          </>
        )}
        {tab === 'Help' && (
          <>
            {/* moved here from the bottom of the screen (owner 2026-12-04: the links there couldn't be tapped) */}
            <div className="settings-links">
              <button onClick={onBug}>Report a bug</button>
              <button onClick={() => openLink(DISCORD_SERVER_INVITE)}>Join our Discord</button>
              <button onClick={() => openCommunity('knownIssues', DISCORD_SERVER_INVITE)}>
                Known issues
              </button>
              <button onClick={() => onAbout('credits')}>Credits</button>
              <button onClick={() => onAbout('privacy')}>Privacy</button>
              <button onClick={() => onAbout('conduct')}>Fair play</button>
              <button onClick={() => onAbout('terms')}>Terms</button>
            </div>
            <p className="hint">
              Our Discord server is where to find players, suggest ideas and see what is being fixed.
            </p>
            <p className="hint">
              Webtan engine {ENGINE_VERSION}, build {import.meta.env.VITE_APP_VERSION ?? 'dev'}
            </p>
          </>
        )}
        {tab === 'News' && (
          <div className="patch-notes">
            {PATCH_NOTES.map((n) => (
              <section key={`${n.date} ${n.title}`}>
                <h4>
                  {n.title} <small>{n.date}</small>
                </h4>
                <ul>
                  {n.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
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
