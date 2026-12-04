/**
 * The end-of-game screen (owner 2026-12-01: "needs to be polished a whole heap", "no way out"). Full screen:
 * the winner up top (with your own calling card and emblem when the winner is you), the standings, then tabs
 * for your progress, the story, the dice and the fairness proof. The buttons sit in a bar that is always on
 * screen, and "See the board" folds the screen away to look at the final island.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { PlayerView } from '@webtan/engine';
import { loadProgress } from '../progress/store';
import { cleanShowcase, unlocks } from '../progress/cosmetics';
import { loadProfile, loadShowcase } from '../profile';
import { CallingCard } from './profile/CallingCard';
import { Emblem } from './profile/Emblem';
import { LargestArmyIcon, LongestRoadIcon, StarIcon } from './icons';
import { colorById, playerColor } from './theme';
import './profile/profile.css';
import { myGrants } from '../account/account';

type Tab = 'progress' | 'story' | 'stats' | 'dice' | 'fair';

export function Victory({
  view,
  names,
  me,
  story,
  stats,
  progress,
  dice,
  fair,
  actions,
}: {
  view: PlayerView;
  names: (p: number) => string;
  /** Your seat, when known (decides whose showcase is shown and whether there is a progress tab). */
  me: number | null;
  story: ReactNode;
  /** End-of-game stats (D225). */
  stats: ReactNode;
  progress: ReactNode;
  dice: ReactNode;
  fair: ReactNode | null;
  /** Buttons for the bar (rematch, replay, back). */
  actions: ReactNode;
}) {
  const winner = view.winner!;
  const [tab, setTab] = useState<Tab>(me !== null ? 'progress' : 'story');
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !folded) {
        e.stopPropagation();
        setFolded(true);
      }
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [folded]);

  if (folded)
    return (
      <div className="vic-folded">
        <button className="primary" onClick={() => setFolded(false)}>
          <StarIcon size={22} /> Results
        </button>
      </div>
    );

  const order = [...view.turnOrder].sort(
    (a, b) => points(view, b) - points(view, a) || (a === winner ? -1 : b === winner ? 1 : 0),
  );
  const youWon = me === winner;
  const mine = me !== null ? <YourCard /> : null;
  const tabs: [Tab, string][] = [
    ...(me !== null ? ([['progress', 'Your progress']] as [Tab, string][]) : []),
    ['story', 'Story'],
    ['stats', 'Stats'],
    ['dice', 'Dice'],
    ...(fair ? ([['fair', 'Fair dice']] as [Tab, string][]) : []),
  ];

  return (
    <div className="victory" role="dialog" aria-label={`${names(winner)} wins`}>
      <header className="vic-hero" style={{ ['--pc' as string]: playerColor(winner) }}>
        {youWon && <ShowcaseBackdrop />}
        <div className="vic-hero-shade" />
        <div className="vic-hero-body">
          <StarIcon size={72} />
          <div>
            <div className="vic-kicker">{youWon ? 'Victory' : 'Game over'}</div>
            <h1>{youWon ? 'You win!' : `${names(winner)} wins!`}</h1>
            <div className="vic-sub">
              {points(view, winner)} victory points in {view.turn.number} turns
            </div>
            {view.endReason === 'stalemate' && (
              <div className="vic-sub">
                Nobody could score any more (every road and city used, no development cards left), so the most
                points won.
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="vic-body">
        <section className="vic-standings">
          <h2>Standings</h2>
          <ol>
            {order.map((p, i) => (
              <li
                key={p}
                className={p === winner ? 'won' : ''}
                style={{ ['--pc' as string]: playerColor(p) }}
              >
                <span className="vic-place">{i + 1}</span>
                <span className="vic-swatch" />
                <span className="vic-name">
                  {names(p)}
                  {p === me && <small> (you)</small>}
                </span>
                {view.awards.longestRoad === p && (
                  <span className="vic-award" title="Longest Road">
                    <LongestRoadIcon size={22} />
                  </span>
                )}
                {view.awards.largestArmy === p && (
                  <span className="vic-award" title="Largest Army">
                    <LargestArmyIcon size={22} />
                  </span>
                )}
                <b className="vic-points">{points(view, p)}</b>
              </li>
            ))}
          </ol>
          {mine}
        </section>

        <section className="vic-detail">
          <div className="vic-tabs" role="tablist">
            {tabs.map(([t, label]) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? 'on' : ''}
                onClick={() => setTab(t)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="vic-panel">
            {/* all stay mounted (hidden when not chosen): the progress panel records this game's XP */}
            <div hidden={tab !== 'progress'}>{progress}</div>
            <div hidden={tab !== 'story'}>{story}</div>
            <div hidden={tab !== 'stats'}>{stats}</div>
            <div hidden={tab !== 'dice'}>{dice}</div>
            {fair && <div hidden={tab !== 'fair'}>{fair}</div>}
          </div>
        </section>
      </main>

      <footer className="vic-actions">
        <button onClick={() => setFolded(true)} title="Look at the final island (Esc)">
          See the board
        </button>
        {actions}
      </footer>
    </div>
  );
}

function points(view: PlayerView, p: number): number {
  const pl = view.players[p]!;
  return pl.totalPoints ?? pl.publicPoints;
}

/** Your calling card behind the winner banner. */
function ShowcaseBackdrop() {
  const [card] = useState(() => {
    const progress = loadProgress();
    const save = loadShowcase();
    return cleanShowcase(save.showcase, progress, unlocks(progress, save.claimed, myGrants())).card;
  });
  return <CallingCard id={card} className="vic-hero-card" />;
}

/** Your profile in a small banner: calling card, emblem, name and title. */
function YourCard() {
  const [data] = useState(() => {
    const progress = loadProgress();
    const save = loadShowcase();
    const profile = loadProfile();
    return {
      showcase: cleanShowcase(save.showcase, progress, unlocks(progress, save.claimed, myGrants())),
      name: profile.name.trim() || 'Player',
      color: profile.color,
    };
  });
  return (
    <div className="vic-you">
      <CallingCard id={data.showcase.card} className="vic-you-card" />
      <div className="vic-you-shade" />
      <div className="vic-you-body">
        <Emblem id={data.showcase.emblem} size={52} color={colorById(data.color)} />
        <div>
          <b>{data.name}</b>
          <div className="vic-you-title">{data.showcase.title}</div>
        </div>
      </div>
    </div>
  );
}
