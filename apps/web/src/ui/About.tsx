/**
 * Credits, privacy and fair play in plain words (docs/RELEASE_PLAN.md stage 1). Keep this honest: when what we
 * store changes (accounts, comments), this page changes in the same commit.
 */
import { useState } from 'react';
import { ENGINE_VERSION } from '@webtan/engine';
import { CloseButton } from './CloseButton';

export type AboutTab = 'credits' | 'privacy' | 'conduct';
const TABS: [AboutTab, string][] = [
  ['credits', 'Credits'],
  ['privacy', 'Privacy'],
  ['conduct', 'Fair play'],
];

export function About({ initial = 'credits', onClose }: { initial?: AboutTab; onClose: () => void }) {
  const [tab, setTab] = useState<AboutTab>(initial);
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog about" role="dialog" aria-label="About Webtan">
        <CloseButton onClose={onClose} />
        <h3>About Webtan</h3>
        <nav className="about-tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'on' : ''}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="about-body">
          {tab === 'credits' && <Credits />}
          {tab === 'privacy' && <Privacy />}
          {tab === 'conduct' && <Conduct />}
        </div>
      </div>
    </div>
  );
}

function Credits() {
  return (
    <>
      <p>
        <b>Webtan</b> is an independent fan-made game of settling, trading and building on an island. Version{' '}
        {ENGINE_VERSION}.
      </p>
      <h4>Made with</h4>
      <ul>
        <li>Music: "The Governor's Court" and "Seaside Hymn", original tracks by the Webtan owner.</li>
        <li>Sound effects, waves and wind: made in code, no recordings.</li>
        <li>Board, pieces, icons, calling cards and emblems: drawn in code for Webtan.</li>
        <li>Lettering: your device's own book fonts.</li>
        <li>
          Software: React (MIT licence), three.js (MIT licence), ws (MIT licence), and the Webtan rules engine
          written for this game.
        </li>
      </ul>
      <p className="hint">For Jimbob, gone fishing. Always with the boys.</p>
    </>
  );
}

function Privacy() {
  return (
    <>
      <p>
        Short version: we keep as little as we can, we never sell anything, and there are no ads or trackers.
      </p>
      <h4>On your device</h4>
      <p>
        Your name, colour, settings, saved game, progress, profile choices and your last few games are kept in
        this browser. Clearing the site's data removes them.
      </p>
      <h4>When you play online</h4>
      <p>
        The server sees the name you chose and your moves. A record of each online game (names and moves) is
        kept for up to 14 days so we can fix bugs, then deleted automatically. Your internet address is used
        only while you are connected, to stop abuse such as flooding, and is not stored.
      </p>
      <h4>Accounts</h4>
      <p>
        If you create an account, we store your display name, your profile (showcase, progress and stats),
        your friends list and your sign-in keys. Sign-in uses passkeys, so we never see or store a password.
        You can delete your account at any time from your profile; that removes everything above for good.
        Signing in with Discord stores only your Discord id and display name, nothing else from Discord.
      </p>
      <h4>Bug and crash reports</h4>
      <p>
        If the game crashes, it sends the error message, your browser type and the app version, nothing else.
        If you send a bug report, we get what you wrote, your device type, screen size and, if you ticked it,
        a record of that game (names and moves). If you're signed in, the report is linked to your account so
        a fix can earn you a reward; your name is only shown with it if you said we may contact you.
      </p>
      <h4>Cookies</h4>
      <p>One cookie keeps you signed in, if you have an account. Nothing else.</p>
    </>
  );
}

function Conduct() {
  return (
    <>
      <p>Webtan is for everyone. Play to win, and be good company while you do.</p>
      <ul>
        <li>
          Be kind in names and anything you write. No hate, harassment, sexual content or sharing private
          details.
        </li>
        <li>No cheating: no extra programs, no teaming up against others in a game for everyone.</li>
        <li>Don't leave games on purpose or stall them.</li>
        <li>
          Hosts can remove people from their table; we can remove names, comments and accounts that break
          these rules.
        </li>
      </ul>
      <p className="hint">
        The dice are provably fair: after each online game anyone can check the rolls were not changed.
      </p>
    </>
  );
}
