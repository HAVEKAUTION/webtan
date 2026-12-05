/**
 * The fresh start before launch (owner 2026-12-05: "wipe the test accounts, riannaj and tdQau are keeps"; D274).
 * Removes every account except the kept friend codes; everything tied to an account goes with it (friends, sign-ins,
 * Discord links, rewards, progress, maps, reports: all ON DELETE CASCADE). Ranked starts over for everyone, kept
 * accounts included (ratings, match history, abandons, bans, reliability, cup runs, collusion flags), since those came
 * from test games. Kept accounts keep their profile, rewards, progress, maps and their friendship with each other.
 *
 * `planFreshStart` only looks; `freshStart` refuses unless every kept code exists, and first returns a full copy of
 * the database in the import format (admin.ts importData) for the caller to store as a backup.
 */
import { inTransaction, type Db } from '../db';
import type { ImportBody, JsonCell } from '../admin';

/** Ranked and test-game history cleared for everyone (not tied to removed accounts alone). */
const RANKED_TABLES = [
  'ratings',
  'ranked_matches',
  'ranked_abandons',
  'ranked_bans',
  'reliability',
  'cup_runs',
  'collusion',
];

export interface FreshStartPlan {
  keep: { name: string; friendCode: string }[];
  remove: { name: string; friendCode: string; created: string; discord: boolean }[];
  /** Kept codes that match no account: nothing happens while any are missing. */
  missing: string[];
  /** Rows cleared from the ranked tables. */
  ranked: Record<string, number>;
}

const hasTable = (db: Db, t: string) =>
  !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);

export function planFreshStart(db: Db, keepCodes: string[]): FreshStartPlan {
  const rows = db
    .prepare(
      `SELECT a.id, a.name, a.friend_code AS friendCode, a.created,
         (SELECT COUNT(*) FROM discord_links l WHERE l.account_id = a.id) AS discord
       FROM accounts a ORDER BY a.created`,
    )
    .all() as { id: string; name: string; friendCode: string; created: number; discord: number }[];
  const keep = new Set(keepCodes.map((c) => c.trim().toUpperCase()));
  const ranked: Record<string, number> = {};
  for (const t of RANKED_TABLES)
    if (hasTable(db, t)) ranked[t] = (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  return {
    keep: rows.filter((r) => keep.has(r.friendCode)).map((r) => ({ name: r.name, friendCode: r.friendCode })),
    remove: rows
      .filter((r) => !keep.has(r.friendCode))
      .map((r) => ({
        name: r.name,
        friendCode: r.friendCode,
        created: new Date(r.created).toISOString().slice(0, 10),
        discord: r.discord > 0,
      })),
    missing: [...keep].filter((c) => !rows.some((r) => r.friendCode === c)),
    ranked,
  };
}

/** Every table's rows, parents first (creation order), blobs as base64: importable into an empty server. */
export function dumpAll(db: Db): ImportBody {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
    )
    .all() as { name: string }[];
  return {
    tables: tables.map(({ name }) => ({
      name,
      rows: (db.prepare(`SELECT * FROM ${name}`).all() as Record<string, unknown>[]).map((r) => {
        const out: Record<string, JsonCell> = {};
        for (const [k, v] of Object.entries(r))
          out[k] =
            v instanceof Uint8Array
              ? { $b64: btoa(String.fromCharCode(...v)) }
              : typeof v === 'bigint'
                ? Number(v)
                : (v as JsonCell);
        return out;
      }),
    })),
    files: {},
  };
}

export function freshStart(
  db: Db,
  keepCodes: string[],
): { ok: false; error: string } | { ok: true; plan: FreshStartPlan; backup: ImportBody } {
  const plan = planFreshStart(db, keepCodes);
  if (!keepCodes.length) return { ok: false, error: 'Name at least one account to keep.' };
  if (plan.missing.length) return { ok: false, error: `No account with code ${plan.missing.join(', ')}.` };
  const backup = dumpAll(db);
  const keep = plan.keep.map((k) => k.friendCode);
  try {
    inTransaction(db, () => {
      db.prepare(`DELETE FROM accounts WHERE friend_code NOT IN (${keep.map(() => '?').join(', ')})`).run(
        ...keep,
      );
      for (const t of RANKED_TABLES) if (hasTable(db, t)) db.exec(`DELETE FROM ${t}`);
    });
  } catch (e) {
    return { ok: false, error: `Nothing changed: ${String(e)}` };
  }
  return { ok: true, plan, backup };
}
