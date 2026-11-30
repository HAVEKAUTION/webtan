/**
 * The main menu (owner 2026-12-01): Solo / Online / Settings and a profile button, over a living island
 * (MenuBackdrop). Each choice opens a parchment panel beside the menu; everything still works offline.
 */
import { HelpBook } from './HelpBook';
import { motion, type MotionChoice as MotionChoiceT } from './motion';
import { CloseButton } from './CloseButton';
import { setTipsOn, tipsOn } from './Game';
import { ProgressView } from './ProgressView';
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { ENGINE_VERSION } from '@webtan/engine';
import { PLAYER_COLOR_NAMES } from '@webtan/protocol';
import { brokenSave, hasSave } from '../session/local';
import type { ReplaySession } from '../session/replay';
import { sound, type SoundSettings } from '../audio/sound';
import { loadProfile, saveProfile, type Profile } from '../profile';
import { Wordmark } from './Brand';
import { ColorPicker, TheatreOpener } from './Menus';
import { COLORBLIND_PLAYERS, colorBlind, colorById, setColorBlind } from './theme';
import { webglAvailable } from '../render/webgl';

const MenuBackdrop = lazy(() => import('../render/MenuBackdrop'));

type Panel = 'solo' | 'online' | 'settings' | 'profile' | null;

export function MainMenu({
  onLocal,
  onNet,
  onContinue,
  onTheatre,
  notice = null,
  onDismissNotice = () => {},
}: {
  /** A one-off message for the player (e.g. a save that couldn't be opened). */
  notice?: string | null;
  onDismissNotice?: () => void;
  onLocal: () => void;
  /** room: 'new' (create a table), a join code, or 'LAN' (the local-network table) */
  onNet: (name: string, room: string) => void;
  onContinue: () => void;
  onTheatre: (s: ReplaySession) => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [book, setBook] = useState(false);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const toggle = (p: Panel) => setPanel(panel === p ? null : p);
  useEffect(() => {
    sound.ambience(true);
    sound.setMusic('default');
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const editProfile = (p: Profile) => {
    setProfile(p);
    saveProfile(p);
  };

  return (
    <div className="home">
      {webglAvailable() && (
        <Suspense fallback={null}>
          <MenuBackdrop />
        </Suspense>
      )}
      <div className="home-shade" />

      <button
        className="home-profile"
        title="Your profile"
        aria-label="Your profile"
        onClick={() => toggle('profile')}
      >
        <span className="avatar" style={{ background: colorById(profile.color) }}>
          {(profile.name.trim()[0] ?? '?').toUpperCase()}
        </span>
        <span>{profile.name.trim() || 'Set your name'}</span>
      </button>

      {notice && <Notice text={notice} onDismiss={onDismissNotice} />}
      <nav className="home-nav">
        <Wordmark size={84} />
        <p className="home-tag">Settle the island. Trade. Build. Win.</p>
        <HomeButton
          on={panel === 'solo'}
          onClick={() => toggle('solo')}
          label="Solo"
          sub="You against bots, or pass-and-play"
        />
        <HomeButton
          on={panel === 'online'}
          onClick={() => toggle('online')}
          label="Online"
          sub="Play with friends"
        />
        <HomeButton
          on={panel === 'settings'}
          onClick={() => toggle('settings')}
          label="Settings"
          sub="Sound and music"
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
          {panel === 'online' && (
            <OnlinePanel profile={profile} onNet={onNet} onProfile={() => setPanel('profile')} />
          )}
          {panel === 'settings' && <SettingsPanel />}
          {panel === 'profile' && (
            <ProfilePanel profile={profile} onChange={editProfile} onWatch={onTheatre} />
          )}
        </section>
      )}

      <footer className="home-foot">
        <span>Engine {ENGINE_VERSION}</span>
        <span className="home-dedication">For Jimbob, gone fishing. Always with the boys.</span>
      </footer>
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
  const clean = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  const served = location.port !== '5173'; // the Vite dev server has no game server behind it
  const name = profile.name.trim();
  return (
    <>
      <h3>Online</h3>
      {!served ? (
        <p className="hint">
          Online play needs the game server. Start it with <code>pnpm host</code> and open the address it
          prints; there you can create a table and share its code.
        </p>
      ) : name ? (
        <>
          <p className="hint">Playing as {name}.</p>
          <button className="primary" onClick={() => onNet(name, 'new')}>
            Create a table
          </button>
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
          <button onClick={() => onNet(name, 'LAN')}>Join the local network table</button>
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

/** Music, game sounds, sea and wind, and mute: the main menu's Settings and the in-game sound panel share it. */
export function SoundSliders() {
  const s = useSyncExternalStore(
    (fn) => sound.subscribe(fn),
    () => sound.settings,
  );
  const slider = (key: 'music' | 'effects' | 'ambience', label: string) => (
    <label className="slider">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={s[key]}
        onChange={(e) => sound.set({ [key]: Number(e.target.value) } as Partial<SoundSettings>)}
      />
      <span className="slider-val">{Math.round(s[key] * 100)}</span>
    </label>
  );
  return (
    <>
      {slider('music', 'Music')}
      {slider('effects', 'Game sounds')}
      {slider('ambience', 'Sea and wind')}
      <label className="check">
        <input type="checkbox" checked={s.muted} onChange={(e) => sound.set({ muted: e.target.checked })} />{' '}
        Mute everything
      </label>
    </>
  );
}

function ProfilePanel({
  profile,
  onChange,
  onWatch,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
  onWatch: (s: ReplaySession) => void;
}) {
  return (
    <>
      <h3>Your profile</h3>
      <label className="field">
        <span>Name</span>
        <input
          value={profile.name}
          maxLength={20}
          placeholder="e.g. Sam"
          onChange={(e) => onChange({ ...profile, name: e.target.value })}
        />
      </label>
      <div className="field">
        <span>Favourite colour ({PLAYER_COLOR_NAMES[profile.color] ?? ''})</span>
        <ColorPicker value={profile.color} taken={[]} onPick={(color) => onChange({ ...profile, color })} />
      </div>
      <ProgressView onWatch={onWatch} name={profile.name} color={profile.color} />
    </>
  );
}

/** Colour-blind friendly player colours, with a preview of the seven colours. */
/** Sea, boats and animations: follow the device, always full, or still (ui/motion.ts). */
function MotionChoice() {
  const c = useSyncExternalStore(motion.subscribe, () => motion.choice);
  return (
    <div className="field">
      <label className="slider">
        <span>Motion</span>
        <select value={c} onChange={(e) => motion.set(e.target.value as MotionChoiceT)}>
          <option value="auto">Follow device</option>
          <option value="full">Full</option>
          <option value="still">Still</option>
        </select>
      </label>
      {c === 'auto' && motion.systemReduce && (
        <p className="hint">
          This device asks for less motion, so the sea and boats hold still. Pick Full to bring them to life.
        </p>
      )}
    </div>
  );
}

function ColorBlindSwitch() {
  const [on, setOn] = useState(colorBlind);
  return (
    <label
      className="check"
      title="Player colours chosen to stay distinct for red-green and blue-yellow colour blindness"
    >
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setColorBlind(e.target.checked);
          setOn(e.target.checked);
        }}
      />{' '}
      Colour-blind friendly colours
      <span className="cb-preview">
        {COLORBLIND_PLAYERS.map((c, i) => (
          <i key={i} style={{ background: on ? c : colorById(i) }} />
        ))}
      </span>
    </label>
  );
}

function TipsSwitch() {
  const [on, setOn] = useState(tipsOn);
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setTipsOn(e.target.checked);
          setOn(e.target.checked);
        }}
      />{' '}
      Beginner tips during games
    </label>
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
