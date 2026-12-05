/**
 * A stranger's first game (RELEASE_PLAN 2.6, D172). Offered once on the main menu to someone with no saved game:
 * a guided game against two easy bots, no turn timer, slow bots, and beginner tips on, which explain each step as
 * it comes (place a settlement, a road, roll, build). Skippable; either answer means it is never offered again.
 */
import { DEFAULT_CONFIG, generateMap, mapSizeFor } from '@webtan/engine';
import { PLAYER_COLOR_NAMES } from '@webtan/protocol';
import { LocalSession, clearSave } from '../session/local';
import { secureSeed, type SeatInfo } from '../session/types';
import { loadProfile } from '../profile';
import { tips } from './prefs';
import { markGuided } from '../progress/store';
import { notifyChanged } from '../progress/changes';

const OFFERED_KEY = 'webtan.firstGameOffered';

export function firstGameOffered(): boolean {
  try {
    return localStorage.getItem(OFFERED_KEY) === '1';
  } catch {
    return true; // no storage: don't nag every visit
  }
}

function markOffered() {
  try {
    localStorage.setItem(OFFERED_KEY, '1');
    notifyChanged(); // the account remembers it too (D257)
  } catch {
    // ignore
  }
}

/** You and two easy bots, the standard rules, tips on, no clock. */
export function guidedSession(): LocalSession {
  const profile = loadProfile();
  const mine = profile.color;
  const others = PLAYER_COLOR_NAMES.map((_, i) => i).filter((i) => i !== mine);
  const colors = [mine, others[0]!, others[1]!];
  const seats: SeatInfo[] = colors.map((color, i) => ({
    name: i === 0 ? profile.name.trim() || 'You' : `${PLAYER_COLOR_NAMES[color]} bot`,
    kind: i === 0 ? 'human' : 'bot',
    connected: true,
    color,
  }));
  const seed = secureSeed();
  const config = { ...DEFAULT_CONFIG, playerCount: 3 };
  tips.set(true);
  clearSave();
  markGuided(seed); // finishing this game earns "Learned the ropes" and the First chart card
  return LocalSession.create(
    config,
    generateMap('randomConstrained', seed, { biome: 'standard', size: mapSizeFor(3) }),
    seed,
    seats,
    1400,
    'easy',
    0,
  );
}

export function FirstGameOffer({
  onStart,
  onSkip,
}: {
  onStart: (s: LocalSession) => void;
  onSkip: () => void;
}) {
  return (
    <section className="first-game" aria-label="New here?">
      <p>
        <b>New here?</b> Be first to 10 points by building on the island. A guided game shows each step as it
        comes: two easy bots, no timer.
      </p>
      <div className="first-game-row">
        <button
          className="primary"
          onClick={() => {
            markOffered();
            onStart(guidedSession());
          }}
        >
          Play a guided game
        </button>
        <button
          onClick={() => {
            markOffered();
            onSkip();
          }}
        >
          I know how to play
        </button>
      </div>
    </section>
  );
}
