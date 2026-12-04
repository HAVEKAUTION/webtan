/** "One place at a time" (D252): covers the game while the account is playing in another window or in Discord. */
import { useState } from 'react';
import { presence, usePresence } from '../account/presence';

export function Elsewhere({ onPlayHere }: { onPlayHere: () => void }) {
  const p = usePresence();
  const [busy, setBusy] = useState(false);
  if (p.status !== 'elsewhere' && p.status !== 'taken') return null;
  const place = p.where === 'discord' ? 'in Discord' : 'in another browser window';
  return (
    <div className="overlay elsewhere" role="alertdialog" aria-labelledby="elsewhere-title">
      <div className="dialog">
        <h3 id="elsewhere-title">
          {p.status === 'taken' ? 'You opened Webtan somewhere else' : 'Webtan is open somewhere else'}
        </h3>
        <p>
          {p.status === 'taken'
            ? `Your account is now playing ${place}, so this window has stopped. That way the two never get mixed up.`
            : `Your account is playing ${place} right now. You can play in one place at a time.`}
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void presence.playHere().finally(() => {
              setBusy(false);
              onPlayHere();
            });
          }}
        >
          Play here instead
        </button>
        <p className="hint">The other one stops, and your games and rewards stay with your account.</p>
      </div>
    </div>
  );
}
