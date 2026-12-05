/**
 * How long a bot "thinks" before each move (owner 2026-12-01: bots felt far too quick, even on Normal, and it was
 * hard to notice your own turn). Pauses depend on the step, like a person: placing a first settlement takes
 * longer than rolling. `speedMs` is the table's bot speed setting (900 = Normal); Instant stays instant.
 */
import type { GameState, PlayerId } from '@webtan/engine';

export const NORMAL_BOT_SPEED_MS = 900;
/** Speeds at or below this are "Instant" (tests, smoke runs, impatient players): no human-like pacing. */
export const INSTANT_BOT_SPEED_MS = 100;

/** Normal-speed base pause per step (ms), before the speed factor and a little variation. */
export function botBaseMs(s: GameState, who: PlayerId): number {
  const ph = s.phase;
  switch (ph.kind) {
    case 'setup':
      return ph.step === 'settlement' ? 2600 : 1500;
    case 'preRoll':
      return 1400;
    case 'discard':
    case 'bidding':
      return 2000;
    case 'moveRobber':
      return 2000;
    case 'steal':
      return 1400;
    case 'roadBuilding':
      return 1500;
    case 'specialBuild':
      return 1500; // building between turns (RULES §4.4)
    case 'main':
      if (s.tradeOffer && who !== s.turn.active) return 700; // answering an offer: quick, nobody waits on bots
      return 2400; // after the dice settle and the cards land (about 2.5 s), and between builds
    default:
      return 1000;
  }
}

export function botPauseMs(s: GameState, who: PlayerId, speedMs: number, rand: () => number): number {
  if (speedMs <= INSTANT_BOT_SPEED_MS) return speedMs;
  const jitter = 0.75 + rand() * 0.6;
  return Math.round(botBaseMs(s, who) * (speedMs / NORMAL_BOT_SPEED_MS) * jitter);
}
