/**
 * My islands and saved rule sets, kept with the account (D261). One row per account and kind holding the joined
 * list; the page sends its list, the server joins it with the stored one (protocol mergeKept) and sends the result
 * back, so every device ends up with the same list.
 */
import { mergeKept, type KeepKind, type KeptItem } from '@webtan/protocol';
import type { Db } from '../db';

export class Kept {
  constructor(private db: Db) {
    db.exec(`CREATE TABLE IF NOT EXISTS account_keep (
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      body TEXT NOT NULL,
      PRIMARY KEY (account_id, kind)
    )`);
  }

  list(accountId: string, kind: KeepKind): KeptItem[] {
    const row = this.db
      .prepare('SELECT body FROM account_keep WHERE account_id = ? AND kind = ?')
      .get(accountId, kind) as { body: string } | undefined;
    return row ? (JSON.parse(row.body) as KeptItem[]) : [];
  }

  /** Joins the page's list into the stored one and returns the joined list. */
  merge(accountId: string, kind: KeepKind, items: KeptItem[], now = Date.now()): KeptItem[] {
    const joined = mergeKept(this.list(accountId, kind), items, kind, now);
    this.db
      .prepare(
        `INSERT INTO account_keep (account_id, kind, body) VALUES (?, ?, ?)
         ON CONFLICT(account_id, kind) DO UPDATE SET body = excluded.body`,
      )
      .run(accountId, kind, JSON.stringify(joined));
    return joined;
  }
}
