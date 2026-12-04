/**
 * Your recent matches, kept with your account (owner 2026-12-05, D253): the Matches tab's last games, replays
 * included, on every device and in Discord. The page sends each finished game it records (solo and online); the
 * server keeps the newest KEEP per account. It is your own history to watch again: ranked results and ratings
 * are worked out by the server separately and never read from here.
 */
import type { Db } from '../db';

export const KEEP = 5;
/** A long six-player game's record is well under this. */
export const MAX_GAME = 300_000;

export interface StoredMatch {
  key: string;
  date: string;
  placement: number;
  players: number;
  points: number;
  winner: string;
  names: string[];
  log: unknown;
}

const isInt = (v: unknown, lo: number, hi: number) =>
  Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isText = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;

/** A game the page sent, checked for shape and size; null if it isn't one. */
export function cleanMatch(raw: unknown): StoredMatch | null {
  const g = raw as Partial<StoredMatch> | null;
  if (!g || typeof g !== 'object') return null;
  if (!isText(g.key, 200) || !g.key || !isText(g.date, 40) || Number.isNaN(Date.parse(g.date!))) return null;
  if (!isInt(g.placement, 1, 8) || !isInt(g.players, 1, 8) || !isInt(g.points, 0, 99)) return null;
  if (!isText(g.winner, 60) || !Array.isArray(g.names) || g.names.length > 8) return null;
  if (!g.names.every((n) => isText(n, 60))) return null;
  if (!g.log || typeof g.log !== 'object' || Array.isArray(g.log)) return null;
  const m: StoredMatch = {
    key: g.key!,
    date: g.date!,
    placement: g.placement!,
    players: g.players!,
    points: g.points!,
    winner: g.winner!,
    names: g.names,
    log: g.log,
  };
  return JSON.stringify(m).length <= MAX_GAME ? m : null;
}

export class MatchHistory {
  constructor(private db: Db) {
    db.exec(`CREATE TABLE IF NOT EXISTS recent_matches (
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      at INTEGER NOT NULL,
      body TEXT NOT NULL,
      PRIMARY KEY (account_id, key)
    )`);
  }

  list(accountId: string): StoredMatch[] {
    return (
      this.db
        .prepare('SELECT body FROM recent_matches WHERE account_id = ? ORDER BY at DESC LIMIT ?')
        .all(accountId, KEEP) as { body: string }[]
    ).map((r) => JSON.parse(r.body) as StoredMatch);
  }

  /** Adds a game (a second copy of the same game changes nothing) and forgets all but the newest KEEP. */
  add(accountId: string, m: StoredMatch) {
    this.db
      .prepare('INSERT OR IGNORE INTO recent_matches (account_id, key, at, body) VALUES (?, ?, ?, ?)')
      .run(accountId, m.key, Date.parse(m.date), JSON.stringify(m));
    this.db
      .prepare(
        `DELETE FROM recent_matches WHERE account_id = ? AND key NOT IN
           (SELECT key FROM recent_matches WHERE account_id = ? ORDER BY at DESC LIMIT ?)`,
      )
      .run(accountId, accountId, KEEP);
  }
}
