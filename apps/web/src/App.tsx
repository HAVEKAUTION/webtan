import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BugReport } from './ui/BugReport';
import { reportError } from './errorReports';
import { webSignInResult } from './ui/profile/AccountTab';
import { loadProfile } from './profile';
import { BrokenSaveError, LocalSession } from './session/local';
import { NetSession, savedName, wasAtTable } from './session/net';
import type { ReplaySession } from './session/replay';
import type { Session } from './session/types';
import { Game } from './ui/Game';
import { Lobby, NewLocalGame } from './ui/Menus';
import { MainMenu } from './ui/MainMenu';
import { Workshop } from './workshop/Workshop';
import { ProfileScreen, openProfileTab } from './ui/profile/ProfileScreen';

/** The name sent when joining (a signed-in player's account name wins on the server). */
const myName = () => loadProfile().name.trim() || 'Player';
import { discordNetOptions, isDiscord, showPresence } from './discord/discord';
import { beginDiscord } from './discord/DiscordJoin';
import { Elsewhere } from './ui/Elsewhere';
import { MapHub } from './workshop/MapHub';
import type { MapKind } from '@webtan/engine';

type Screen =
  | { kind: 'menu' }
  | { kind: 'newLocal'; code?: string; map?: MapKind }
  | { kind: 'maps' }
  | { kind: 'workshop'; openId?: string }
  | { kind: 'local'; session: LocalSession }
  | { kind: 'net'; session: NetSession }
  | { kind: 'theatre'; session: ReplaySession }
  | { kind: 'profile' };

export default function App() {
  const [notice, setNotice] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>(() => {
    // inside Discord the menu shows at once and sign-in runs behind it (D247)
    if (isDiscord()) return { kind: 'menu' };
    if (webSignInResult) {
      openProfileTab('account'); // back from Discord sign-in on the website: show how it went
      return { kind: 'profile' };
    }
    const table = wasAtTable();
    return table ? { kind: 'net', session: new NetSession(savedName(), table) } : { kind: 'menu' };
  });
  useEffect(() => beginDiscord(), []);
  // your Discord profile line for the screens outside a game (D262); games and lobbies set their own
  useEffect(() => {
    if (!isDiscord()) return;
    const at = (
      {
        menu: 'menu',
        newLocal: 'setup',
        maps: 'maps',
        workshop: 'builder',
        profile: 'profile',
        theatre: 'replay',
      } as const
    )[screen.kind as 'menu'];
    if (at) showPresence({ at });
  }, [screen.kind]);
  const toMenu = () => {
    if (screen.kind === 'local' || screen.kind === 'net' || screen.kind === 'theatre') screen.session.close();
    setScreen({ kind: 'menu' });
  };
  return (
    <CrashOverlay
      session={
        screen.kind === 'local' || screen.kind === 'net' || screen.kind === 'theatre' ? screen.session : null
      }
      onReset={toMenu}
    >
      {screen.kind === 'menu' && (
        <MainMenu
          onLocal={() => setScreen({ kind: 'newLocal' })}
          onWorkshop={() => setScreen({ kind: 'maps' })}
          onGuided={(session) => setScreen({ kind: 'local', session })}
          onNet={(name, room) =>
            setScreen({ kind: 'net', session: new NetSession(name, room, discordNetOptions()) })
          }
          onProfile={() => setScreen({ kind: 'profile' })}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
          onContinue={() => {
            try {
              const s = LocalSession.load();
              setScreen(s ? { kind: 'local', session: s } : { kind: 'newLocal' });
            } catch (e) {
              setNotice(
                e instanceof BrokenSaveError
                  ? 'Your saved game could not be opened (it may be from an older version), so it was set aside. You can download it for a bug report.'
                  : 'Your saved game could not be opened.',
              );
            }
          }}
        />
      )}
      {screen.kind === 'profile' && (
        <ProfileScreen
          onBack={toMenu}
          onWatch={(session) => setScreen({ kind: 'theatre', session })}
          onPlay={() => setScreen({ kind: 'newLocal' })}
          onJoin={(table) =>
            setScreen({ kind: 'net', session: new NetSession(myName(), table, discordNetOptions()) })
          }
        />
      )}
      {screen.kind === 'maps' && (
        <MapHub
          onBack={toMenu}
          onBuild={(openId) => setScreen({ kind: 'workshop', ...(openId ? { openId } : {}) })}
          onPlayKind={(map) => setScreen({ kind: 'newLocal', map })}
          onPlayCode={(code) => setScreen({ kind: 'newLocal', code })}
        />
      )}
      {screen.kind === 'newLocal' && (
        <NewLocalGame
          startCode={screen.code}
          startMap={screen.map}
          onStart={(session) => setScreen({ kind: 'local', session })}
          onBack={toMenu}
        />
      )}
      {screen.kind === 'workshop' && (
        <Workshop
          openId={screen.openId}
          onBack={() => setScreen({ kind: 'maps' })}
          onPlay={(code) => setScreen({ kind: 'newLocal', code })}
        />
      )}
      {screen.kind === 'local' && (
        <Game
          session={screen.session}
          onExit={toMenu}
          onWatch={(s) => setScreen({ kind: 'theatre', session: s })}
          onRematch={(s) => setScreen({ kind: 'local', session: s })}
        />
      )}
      {screen.kind === 'net' && (
        <NetScreen
          session={screen.session}
          onExit={toMenu}
          onWatch={(s) => {
            screen.session.close();
            setScreen({ kind: 'theatre', session: s });
          }}
        />
      )}
      {screen.kind === 'theatre' && <Game key="theatre" session={screen.session} onExit={toMenu} />}
      <Elsewhere
        onPlayHere={() => {
          // an online table here was closed by the server when the other place took over: rejoin it
          if (screen.kind === 'net' && screen.session.noRoom) toMenu();
        }}
      />
    </CrashOverlay>
  );
}

function NetScreen({
  session,
  onExit,
  onWatch,
}: {
  session: NetSession;
  onExit: () => void;
  onWatch: (s: ReplaySession) => void;
}) {
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const lobby = useSyncExternalStore(session.subscribe, () => session.lobby);
  // The lobby is shown over a running game only for the game it was opened from.
  const [lobbyFor, setLobbyFor] = useState<number | null>(null);
  const showLobby = lobby !== null && lobbyFor === lobby.gameId;
  const waiting = !snap || !lobby?.started;
  const people = lobby?.seats.filter((s) => s.kind === 'human' && s.clientId).length ?? 0;
  const seatsFor = lobby?.seats.filter((s) => s.kind === 'human').length ?? 0;
  const mode = lobby?.options.cup ? 'cup' : lobby?.options.ranked ? 'ranked' : 'casual';
  useEffect(() => {
    if (isDiscord() && waiting) showPresence({ at: 'lobby', mode, people, seats: seatsFor });
  }, [waiting, mode, people, seatsFor]);
  if (!snap || !lobby?.started || showLobby) {
    return (
      <>
        <Lobby session={session} onBack={onExit} />
        {snap && lobby?.started && (
          <div className="menu">
            <button className="primary" onClick={() => setLobbyFor(null)}>
              Back to the game
            </button>
          </div>
        )}
      </>
    );
  }
  return <Game session={session as Session} onExit={() => setLobbyFor(lobby.gameId)} onWatch={onWatch} />;
}

/** Any render crash shows the log so the owner can paste it (TESTING.md bug loop). */
class CrashOverlay extends Component<
  { children: ReactNode; session: Session | null; onReset: () => void },
  { error: Error | null; log: string; report: boolean }
> {
  override state = { error: null as Error | null, log: '', report: false };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override componentDidCatch(error: unknown) {
    reportError(error, 'screen');
    this.props.session
      ?.getLog()
      .then((l) => this.setState({ log: JSON.stringify(l) }))
      .catch(() => {}); // best effort: the error text alone is still shown
  }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="menu">
        <h2>Something broke</h2>
        <p>Sorry about that. Sending a report helps us fix it: this game's record goes with it.</p>
        <button className="primary" onClick={() => this.setState({ report: true })}>
          Report this
        </button>
        {this.state.report && (
          <BugReport
            where="crash"
            prefill={`Crash: ${this.state.error.message}`}
            getLog={this.state.log ? async () => JSON.parse(this.state.log) as unknown : undefined}
            onClose={() => this.setState({ report: false })}
          />
        )}
        <p className="hint">Or copy everything in the box below and send it to us.</p>
        <textarea
          readOnly
          className="crash"
          value={`${this.state.error.stack ?? this.state.error.message}\n\nLOG:\n${this.state.log}`}
          onFocus={(e) => e.target.select()}
        />
        <button
          onClick={() => {
            this.setState({ error: null, log: '', report: false });
            this.props.onReset();
          }}
        >
          Back to menu
        </button>
      </div>
    );
  }
}
