/**
 * Saves progress and the last few games in localStorage (separate keys, so a full disk losing the big game logs
 * never loses your XP). Storage may be blocked: then nothing is remembered, and nothing breaks.
 */
import type { GameLog } from '@webtan/engine';
import {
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
