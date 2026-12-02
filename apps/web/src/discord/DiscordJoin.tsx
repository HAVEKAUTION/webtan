/** First screen inside Discord: signs in through Discord, then joins this activity's table (discord.ts). */
import { useEffect, useState } from 'react';
import { askForAcceleration, startDiscord, type DiscordStart } from './discord';
import { account } from '../account/account';
import { webglAvailable } from '../render/webgl';

export function DiscordJoin({ onJoined }: { onJoined: (d: DiscordStart) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    document.documentElement.classList.add('discord');
    startDiscord().then(
      (d) => {
        // no 3D: ask Discord to switch hardware acceleration on (the flat board is used meanwhile)
        if (!webglAvailable()) askForAcceleration();
        // The account was checked when the page loaded, before this sign-in existed: check again now, or the
        // Account and Friends tabs think you're signed out (owner 2026-12-02).
        void account.refresh();
        if (live) onJoined(d);
      },
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not connect to Discord.'),
    );
    return () => {
      live = false;
    };
    // runs once per attempt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  return (
    <div className="menu discord-join" role="status">
      <h1>Webtan</h1>
      {error ? (
        <>
          <p className="error">{error}</p>
          <button
            className="primary"
            // never reload: Discord only connects to a page once, at launch (a reload is never answered)
            onClick={() => {
              setError(null);
              setAttempt(attempt + 1);
            }}
          >
            Try again
          </button>
          <p className="hint">If it keeps failing, close the activity in Discord and start it again.</p>
        </>
      ) : (
        <p>Joining your Discord activity…</p>
      )}
    </div>
  );
}
