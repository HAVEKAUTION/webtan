/**
 * Vote to pause (D165): the vote banner (Yes / No for everyone but the asker) and, once paused, a cover with who
 * paused, a countdown to when play carries on by itself, and Resume.
 */
import { useEffect, useState } from 'react';
import type { NetSession } from '../session/net';
import type { Snapshot } from '../session/types';

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function PauseBar({
  pause,
  me,
  name,
  session,
}: {
  pause: NonNullable<Snapshot['pause']>;
  me: number | null;
  name: (p: number) => string;
  session: NetSession;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = mmss(pause.until - now);
  if (pause.state === 'paused')
    return (
      <div className="pause-cover" role="dialog" aria-label="Game paused">
        <div className="pause-card">
          <h3>Game paused</h3>
          <p>
            {name(pause.by)} asked for a pause. Play carries on by itself in <b>{left}</b>.
          </p>
          {me !== null && (
            <button className="primary" onClick={() => session.pause('resume')}>
              Resume now
            </button>
          )}
        </div>
      </div>
    );
  const mine = me === pause.by;
  const voted = me !== null && pause.yes.includes(me);
  return (
    <div className="pause-vote" role="status">
      <span>
        {mine ? 'You asked' : `${name(pause.by)} asks`} to pause the game ({left})
      </span>
      {me !== null && !voted && (
        <>
          <button className="primary mini" onClick={() => session.pause('yes')}>
            Yes
          </button>
          <button className="mini" onClick={() => session.pause('no')}>
            No
          </button>
        </>
      )}
      {voted && <span className="hint">Waiting for the others…</span>}
    </div>
  );
}
