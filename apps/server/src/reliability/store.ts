/**
 * The reliability mark (audience queue item 5, D227): how many online games each signed-in player started and
 * how many they were still seated for at the end. A game the host ends early is taken back off everyone still
 * seated, so only leaving counts against you.
 */
import type { DatabaseSync } from 'node:sqlite';
import { reliabilityOf, type Reliability } from '@webtan/protocol';

export class ReliabilityStore {
  constructor(private db: DatabaseSync) {
    db.exec(`CREATE TABLE IF NOT EXISTS reliability (
      account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
      started INTEGER NOT NULL DEFAULT 0,
      finished INTEGER NOT NULL DEFAULT 0
    )`);
  }

  private bump(ids: readonly string[], col: 'started' | 'finished', by: number) {
    const up = this.db.prepare(
      `INSERT INTO reliability (account_id, ${col}) VALUES (?, MAX(0, ?))
       ON CONFLICT(account_id) DO UPDATE SET ${col} = MAX(0, ${col} + ?)`,
    );
    for (const id of new Set(ids)) up.run(id, by, by);
  }

  started(ids: readonly string[]) {
    this.bump(ids, 'started', 1);
  }
  finished(ids: readonly string[]) {
    this.bump(ids, 'finished', 1);
  }
  /** The host ended the game early: it doesn't count for anyone still seated. */
  cancelled(ids: readonly string[]) {
    this.bump(ids, 'started', -1);
  }

  get(id: string): Reliability {
    const r = this.db.prepare('SELECT started, finished FROM reliability WHERE account_id = ?').get(id) as
      { started: number; finished: number } | undefined;
    return reliabilityOf(r?.started ?? 0, r?.finished ?? 0);
  }
}
