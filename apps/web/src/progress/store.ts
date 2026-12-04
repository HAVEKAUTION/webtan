/**
 * Saves progress and the last few games in localStorage (separate keys, so a full disk losing the big game logs
 * never loses your XP). Storage may be blocked: then nothing is remembered, and nothing breaks.
 */
import type { GameLog } from '@webtan/engine';
import {
  ACHIEVEMENTS,
  RECENT_LIMIT,
  applyResult,
  assessGame,
  emptyProgress,
  gameKey,
  type GameResult,
  type Opponent,
  type Progress,
  type RecentGame,
} from './progress';

import { notifyChanged } from './changes';

const PROGRESS_KEY = 'webtan.progress.v1';
const RECENT_KEY = 'webtan.recent.v1';

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Progress;
    if (p?.version !== 1) return emptyProgress();
    return { ...emptyProgress(), ...p, stats: { ...emptyProgress().stats, ...p.stats } };
  } catch {
    return emptyProgress();
  }
}

export function loadRecent(): RecentGame[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? (JSON.parse(raw) as RecentGame[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * Bring in games kept with the account (D253): the union of this device's and the account's, newest first, at
 * most RECENT_LIMIT. Returns true if anything new arrived.
 */
export function mergeRecent(fromAccount: RecentGame[]): boolean {
  const mine = loadRecent();
  const have = new Set(mine.map((g) => g.key));
  if (fromAccount.every((g) => have.has(g.key))) return false;
  let all = [...mine, ...fromAccount.filter((g) => !have.has(g.key))]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, RECENT_LIMIT);
  while (all.length && !save(RECENT_KEY, all)) all = all.slice(0, -1);
  notifyChanged();
  return true;
}

/** Replace progress wholesale (an account brought it from another device). */
export function replaceProgress(p: Progress) {
  save(PROGRESS_KEY, p);
}

function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Records a finished game for seat `me` once. Returns what it was worth, or null if it was already counted (a
 * reload of the win screen) or isn't a finished game.
 */
export function recordGame(
  log: GameLog,
  me: number,
  names: string[],
  opponents: Opponent[] = [],
): { result: GameResult; progress: Progress } | null {
  const before = loadProgress();
  if (before.counted.includes(gameKey(log))) return null;
  const result = assessGame(log, me, before, opponents);
  if (!result) return null;
  const date = new Date().toISOString();
  // the guided first game (FirstGame.tsx marks its seed): finishing it earns "Learned the ropes" (owner 2026-12-04)
  if (log.seed === guidedSeed() && !before.achievements.graduate) {
    const a = ACHIEVEMENTS.find((x) => x.id === 'graduate');
    if (a) result.unlocked = [...result.unlocked, a];
  }
  const progress = applyResult(before, result, date);
  save(PROGRESS_KEY, progress);

  const entry: RecentGame = {
    key: result.key,
    date,
    placement: result.placement,
    players: result.players,
    points: result.points,
    winner: names[result.winner] ?? `Player ${result.winner + 1}`,
    names,
    log,
  };
  let recent = [entry, ...loadRecent().filter((g) => g.key !== entry.key)].slice(0, RECENT_LIMIT);
  // if storage is nearly full, keep fewer replays rather than none
  while (recent.length && !save(RECENT_KEY, recent)) recent = recent.slice(0, -1);
  notifyChanged();
  return { result, progress };
}

const GUIDED_KEY = 'webtan.guidedSeed';

/** Remember which game is the guided first game, so finishing it can earn its reward. */
export function markGuided(seed: string) {
  try {
    localStorage.setItem(GUIDED_KEY, seed);
  } catch {
    /* private mode: no reward this time */
  }
}

function guidedSeed(): string | null {
  try {
    return localStorage.getItem(GUIDED_KEY);
  } catch {
    return null;
  }
}
