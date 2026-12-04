/** Playback controls for the theatre (watching a game back). */
import { useSyncExternalStore } from 'react';
import { REPLAY_SPEEDS, type ReplaySession } from '../session/replay';
import { Select } from './Select';

const INK = '#3a2a1c';

function Glyph({ d, title }: { d: string; title: string }) {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
      <title>{title}</title>
      <path d={d} fill={INK} />
    </svg>
  );
}

const START = 'M 5 4 h 3 v 16 h -3 Z M 20 4 v 16 L 9 12 Z';
const END = 'M 16 4 h 3 v 16 h -3 Z M 4 4 v 16 L 15 12 Z';
const BACK = 'M 18 4 v 16 L 6 12 Z';
const FWD = 'M 6 4 v 16 L 18 12 Z';
const PLAY = 'M 6 3 v 18 L 21 12 Z';
const PAUSE = 'M 5 4 h 5 v 16 h -5 Z M 14 4 h 5 v 16 h -5 Z';

export function TheatreBar({ session }: { session: ReplaySession }) {
  const snap = useSyncExternalStore(session.subscribe, session.getSnapshot);
  if (!snap) return null;
  const pos = session.position;
  const len = session.length;
  return (
    <div className="theatre">
      <div className="theatre-row">
        <button title="Previous turn" onClick={() => session.turnStep(-1)}>
          <Glyph d={START} title="Previous turn" />
        </button>
        <button title="Step back" onClick={() => session.step(-1)} disabled={pos === 0}>
          <Glyph d={BACK} title="Step back" />
        </button>
        <button
          className="theatre-play"
          title={session.isPlaying ? 'Pause' : 'Play'}
          onClick={() => (session.isPlaying ? session.pause() : session.play())}
        >
          <Glyph d={session.isPlaying ? PAUSE : PLAY} title={session.isPlaying ? 'Pause' : 'Play'} />
        </button>
        <button title="Step forward" onClick={() => session.step(1)} disabled={pos === len}>
          <Glyph d={FWD} title="Step forward" />
        </button>
        <button title="Next turn" onClick={() => session.turnStep(1)}>
          <Glyph d={END} title="Next turn" />
        </button>
        <input
          className="theatre-scrub"
          type="range"
          min={0}
          max={len}
          value={pos}
          onChange={(e) => {
            session.pause();
            session.seek(Number(e.target.value));
          }}
        />
      </div>
      <div className="theatre-row small">
        <span>
          Turn {snap.view.turn.number} · move {pos} of {len}
        </span>
        <label>
          Speed{' '}
          <Select value={session.stepMs} onChange={(e) => session.setSpeed(Number(e.target.value))}>
            {REPLAY_SPEEDS.map((ms, i) => (
              <option key={ms} value={ms}>
                {['Slow', 'Normal', 'Fast', 'Very fast'][i]}
              </option>
            ))}
          </Select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={session.revealHands}
            onChange={(e) => session.setReveal(e.target.checked)}
          />{' '}
          Show every hand
        </label>
        {session.brokenAt !== null && <span className="error">Log stops at move {session.brokenAt}</span>}
      </div>
    </div>
  );
}
