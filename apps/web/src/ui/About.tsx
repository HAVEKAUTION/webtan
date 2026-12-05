/**
 * Credits, privacy and fair play in plain words (docs/RELEASE_PLAN.md stage 1). Keep this honest: when what we
 * store changes (accounts, comments), this page changes in the same commit.
 */
import { useState } from 'react';
import { ENGINE_VERSION } from '@webtan/engine';
import { DISCORD_SERVER_INVITE } from '../links';
import { CloseButton } from './CloseButton';

export type AboutTab = 'credits' | 'privacy' | 'conduct' | 'terms';
const TABS: [AboutTab, string][] = [
  ['credits', 'Credits'],
  ['privacy', 'Privacy'],
  ['conduct', 'Fair play'],
  ['terms', 'Terms'],
];

/**
 * The same pages at their own addresses (/privacy, /terms, /fair-play, /credits), for Discord's app review and for
 * linking from the Discord server: one text, so the page and the in-game About can never disagree.
 */
export const ABOUT_PATHS: Record<string, AboutTab> = {
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/fair-play': 'conduct',
  '/credits': 'credits',
};
const PATH_OF: Record<AboutTab, string> = {
  privacy: '/privacy',
  terms: '/terms',
  conduct: '/fair-play',
  credits: '/credits',
};

export function AboutPage({ tab }: { tab: AboutTab }) {
  return (
    <main className="about-page">
      <div className="dialog about">
        <h3>
          <a href="/">Webtan</a>: {TABS.find(([id]) => id === tab)![1]}
        </h3>
        <nav className="about-tabs">
          {TABS.map(([id, label]) => (
            <a
              key={id}
              href={PATH_OF[id]}
              className={tab === id ? 'on' : ''}
              aria-current={tab === id ? 'page' : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="about-body">
          {tab === 'credits' && <Credits />}
          {tab === 'privacy' && <Privacy />}
          {tab === 'conduct' && <Conduct />}
          {tab === 'terms' && <Terms />}
        </div>
        <p>
          <a className="about-play" href="/">
            Play Webtan
          </a>
        </p>
      </div>
    </main>
  );
}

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
          {tab === 'terms' && <Terms />}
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
        <li>
          Music: "The Governor's Court" and "Seaside Hymn", original tracks by the Webtan owner, made with
          Suno.
        </li>
        <li>Sound effects, waves and wind: made in code, no recordings.</li>
        <li>Board, pieces, icons, calling cards and emblems: drawn in code for Webtan.</li>
        <li>Lettering: Fraunces and Nunito (SIL Open Font License), bundled with the game.</li>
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
        We count visits and games anonymously (below).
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
      <h4>Where it is kept</h4>
      <p>
        The game and everything above that leaves your device are hosted on Cloudflare, which runs the servers
        for us. Everything travels over an encrypted connection. Nothing is shared with anyone else.
      </p>
      <h4>Accounts</h4>
      <p>
        If you create an account, we store your display name, your profile (showcase, progress and stats),
        your friends list and your sign-in keys. Online play adds your ranked rating, weekly cup results and
        how often you finish the online games you start (your reliability mark); maps you publish are kept
        with your name; and reports players make about each other are kept for moderation. Sign-in uses
        passkeys, so we never see or store a password. You can delete your account at any time from your
        profile; that removes everything above for good (the daily backup copies are gone within 14 days).
        Signing in with Discord stores only your Discord id and display name, nothing else from Discord.
      </p>
      <h4>Bug and crash reports</h4>
      <p>
        If the game crashes, it sends the error message, your browser type and the app version, nothing else.
        If you send a bug report, we get what you wrote, your device type, screen size and, if you ticked it,
        a record of that game (names and moves). If you're signed in, the report is linked to your account so
        a fix can earn you a reward; your name is only shown with it if you said we may contact you. Reports
        are deleted from the server 14 days after their last change.
      </p>
      <h4>In our Discord server</h4>
      <p>
        The Webtan bot answers /bug, /status, /profile and /mark there. A report sent with /bug keeps your
        Discord id, so the bot can message you when it is fixed. If your Discord is linked to a Webtan
        account, the bot gives you the server roles your rewards earn, and remembers which roles it gave. It
        reads no messages and sees nothing else about you.
      </p>
      <h4>Play counts</h4>
      <p>
        To see how the game is doing, each visit sends a count: that you opened the game, whether it hit an
        error, and when a game starts or ends, with only whether you're in Discord, on a phone or on a
        computer. We keep daily totals and nothing else: no name, account, address or anything that tells one
        player from another.
      </p>
      <p>
        To see whether players come back, your browser remembers the day you first opened Webtan. A few times
        ever it sends a count filed under that day: your first visit, your first game, finishing it, a second
        game, and coming back a day, a week or a month later. The day stays a plain date in a daily total; it
        never says who you are.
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

/**
 * Terms of use in plain words (RELEASE_PLAN 2c, D184). A draft by Claude for the owner to read and change; not legal
 * advice. Keep it short, true and in step with what the game actually does.
 */
function Terms() {
  return (
    <>
      <p>
        By playing Webtan you agree to these terms. They're short on purpose. If anything here changes, we'll
        say so in the game and on our Discord server.
      </p>
      <h4>The game</h4>
      <p>
        Webtan is free to play and is a hobby project. It's provided as it is: we work hard to keep it running
        and fair, but we can't promise it will always be available or free of bugs, and we may change
        features, reset test data or stop the game.
      </p>
      <h4>Who can play</h4>
      <p>
        You need to be 13 or older to create an account (the same as Discord). Younger players can play
        without an account with a parent or guardian's permission.
      </p>
      <h4>Your account</h4>
      <p>
        Keep your sign-in to yourself; you're responsible for what happens on your account. You can delete it
        any time from your profile, which removes it for good.
      </p>
      <h4>Playing fair</h4>
      <p>
        Follow the Fair play rules (the tab before this one). No cheating, no exploiting bugs (please report
        them instead), no teaming up in ranked, no abuse. If you break the rules we may reset your name,
        remove you from ranked, or delete your account. Ratings, levels and rewards have no money value and
        can't be sold.
      </p>
      <h4>What you send us</h4>
      <p>
        Names, bug reports and anything else you send must be yours to share and follow the rules. We may use
        bug reports and game records to fix and improve the game, as the Privacy tab explains.
      </p>
      <h4>The rules of the game</h4>
      <p>
        Webtan is our own game, made from scratch. It is not affiliated with or endorsed by the makers of any
        other game.
      </p>
      <h4>Contact</h4>
      <p>
        Questions, problems or a request about your data: find us on the Webtan Discord server,{' '}
        {DISCORD_SERVER_INVITE}.
      </p>
    </>
  );
}
