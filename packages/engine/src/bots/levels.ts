/** Bot difficulty (owner request: set separately from bot speed). */
import type { Bot } from './common';
import { hardBot } from './hard';
import { heuristicBot } from './heuristic';
import { randomBot } from './random';

/** Easy: plays sensibly about half the time and makes casual, random choices otherwise. */
export const easyBot: Bot = (view, legal, rng) =>
  rng.int(100) < 50 ? randomBot(view, legal, rng) : heuristicBot(view, legal, rng);

export const BOT_LEVELS = { easy: easyBot, normal: heuristicBot, hard: hardBot } as const satisfies Record<
  string,
  Bot
>;
export type BotLevel = keyof typeof BOT_LEVELS;
export const BOT_LEVEL_NAMES: Record<BotLevel, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

export function isBotLevel(x: unknown): x is BotLevel {
  return x === 'easy' || x === 'normal' || x === 'hard';
}
