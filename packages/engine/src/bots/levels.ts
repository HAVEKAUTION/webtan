/**
 * Bot difficulty (owner request: set separately from bot speed). Four levels (owner 2026-12-05: "even the easy
 * ones are relatively hard"): Easy is new and gentle; the old Easy, Normal and Hard moved up one step to Normal,
 * Hard and Expert. Measured with `npx tsx tools/bench-levels.ts` (a Hard-strength player against three bots of a
 * level; see DECISIONS D195).
 */
import type { Bot } from './common';
import { me } from './common';
import { hardBot } from './hard';
import { heuristicBot } from './heuristic';
import { randomBot } from './random';

/**
 * Easy: a beginner. Places its first settlements more or less anywhere, often ends its turn without building
 * what it could, and robs at random. Discards and answers trades sensibly, so it never feels broken, only new.
 */
export const easyBot: Bot = (view, legal, rng) => {
  if (legal.canBid || legal.discardCount > 0 || legal.canRespondToTrade)
    return heuristicBot(view, legal, rng);
  const ph = view.phase;
  if (ph.kind === 'setup')
    return rng.int(100) < 30 ? heuristicBot(view, legal, rng) : randomBot(view, legal, rng);
  if (ph.kind === 'main' && !view.tradeOffer && legal.canEndTurn && rng.int(100) < 35) {
    return { type: 'endTurn', player: me(view) };
  }
  return rng.int(100) < 30 ? heuristicBot(view, legal, rng) : randomBot(view, legal, rng);
};

/** Normal: plays sensibly about half the time and makes casual, random choices otherwise (the old Easy). */
export const normalBot: Bot = (view, legal, rng) =>
  rng.int(100) < 50 ? randomBot(view, legal, rng) : heuristicBot(view, legal, rng);

export const BOT_LEVELS = {
  easy: easyBot,
  normal: normalBot,
  hard: heuristicBot,
  expert: hardBot,
} as const satisfies Record<string, Bot>;
export type BotLevel = keyof typeof BOT_LEVELS;
export const BOT_LEVEL_NAMES: Record<BotLevel, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  expert: 'Expert',
};

export function isBotLevel(x: unknown): x is BotLevel {
  return typeof x === 'string' && Object.hasOwn(BOT_LEVELS, x);
}
