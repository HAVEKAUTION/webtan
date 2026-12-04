/**
 * The in-game menu (owner 2026-12-01: clear exits, tips on/off in the game). Opens from the rail's Menu button or
 * Esc; leaving always says what happens to the game, so nobody quits by accident.
 */
import { NetSession } from '../session/net';
import { useEffect, useState } from 'react';
import type { Session } from '../session/types';
import { CloseButton } from './CloseButton';
import { BugReport } from './BugReport';
import { CopyBoardCode, FairnessBadge } from './BoardCode';
import type { ResolvedMapDef } from '@webtan/engine';
import { FullScreenButton } from './FullScreen';
import {
  ColorBlindSwitch,
  MotionChoice,
  SoundSliders,
  AutoRollSwitch,
  TipsSwitch,
  UiSizeSlider,
} from './SettingsControls';

export function GameMenu({
  session,
  names,
  onResume,
  onRules,
  onLeave,
  blockAll,
  setBlockAll,
}: {
  session: Session;
  names: string[];
  onResume: () => void;
  onRules: () => void;
  onLeave: () => void;
  /** Block trade offers this game (moved here from the toolbar, owner 2026-12-04). */
  blockAll?: boolean;
  setBlockAll?: (on: boolean) => void;
}) {
  const [msg, setMsg] = useState('');
  const [bug, setBug] = useState(false);
  const leaveNote =
    session.mode === 'local'
      ? 'Your game is saved: Continue from the main menu.'
      : session.mode === 'net'
        ? 'A bot plays your seat until you come back with the table code.'
        : 'Back to the main menu.';

  const copyLog = async () => {
    // Names ride along so the theatre can label players; replay tools ignore the extra field.
    const text = JSON.stringify({ ...(await session.getLog()), names });
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Copied. Paste it into your bug report.');
    } catch {
      // Clipboard needs https or localhost; elsewhere download the file instead.
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = `webtan-log-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      setMsg('Downloaded. Attach the file to your bug report.');
    }
  };

  return (
    <div className="overlay" onClick={onResume}>
      <div
        className="dialog game-menu"
        role="dialog"
        aria-label="Game menu"
        onClick={(e) => e.stopPropagation()}
      >
        <CloseButton onClose={onResume} label="Back to the game" />
        <h3>Game menu</h3>
        <button className="primary" onClick={onResume} autoFocus>
          Back to the game
        </button>
        {session instanceof NetSession && (
          <button
            onClick={() => {
              session.pause('ask');
              onResume();
            }}
            title="Everyone at the table votes; a pause lasts up to 5 minutes. Two asks each per game."
          >
            Ask to pause
          </button>
        )}
        <section className="game-menu-row">
          <button onClick={onRules}>How to play</button>
          <FullScreenButton />
        </section>
        {/* Folded away (owner 2026-12-05: "too much directly in the face ... the leave button is a scroll away"):
            the menu opens short, with Leave in view; Settings and the help tools open on a tap (D235). */}
        <details className="menu-fold">
          <summary>Settings</summary>
          <div className="menu-fold-body">
            <SoundSliders />
            <MotionChoice />
            <TipsSwitch />
            <AutoRollSwitch />
            <UiSizeSlider />
            <ColorBlindSwitch />
            {setBlockAll && (
              <label
                className="check"
                title="Decline every trade offer from other players for the rest of this game"
              >
                <input type="checkbox" checked={!!blockAll} onChange={(e) => setBlockAll(e.target.checked)} />{' '}
                Block trade offers this game
              </label>
            )}
          </div>
        </details>
        <details className="menu-fold">
          <summary>Report a bug, game log and board</summary>
          <div className="menu-fold-body">
            <div className="game-menu-row">
              <button
                onClick={() => setBug(true)}
                title="Tell us what went wrong; this game's record goes with it"
              >
                Report a bug
              </button>
              <button onClick={copyLog} title="A record of this game, to send with a bug report">
                Copy game log
              </button>
              <CopyBoardCode getMap={async () => (await session.getLog()).map} />
            </div>
            <BoardRating session={session} />
          </div>
        </details>
        {msg && <p className="hint">{msg}</p>}
        {bug && (
          <BugReport
            where={`game:${session.mode}`}
            getLog={async () => ({ ...(await session.getLog()), names })}
            onClose={() => setBug(false)}
          />
        )}
        <section className="game-menu-leave">
          <button className="danger" onClick={onLeave}>
            {session.mode === 'replay' ? 'Close the replay' : 'Leave game'}
          </button>
          <small>{leaveNote}</small>
        </section>
      </div>
    </div>
  );
}

/** This game's board on the fairness meter (D213). */
function BoardRating({ session }: { session: Session }) {
  const [board, setBoard] = useState<{ map: ResolvedMapDef; players: number } | null>(null);
  useEffect(() => {
    let live = true;
    void session.getLog().then((l) => live && setBoard({ map: l.map, players: l.config.playerCount }));
    return () => {
      live = false;
    };
  }, [session]);
  return board ? <FairnessBadge map={board.map} players={board.players} /> : null;
}
