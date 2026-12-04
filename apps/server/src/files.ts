/**
 * The server's files (D245): game logs, bug reports, saved tables, the bot's state and browser-error lines. On the
 * home server they are real files (data/ and logs/, as before, so `pnpm reports` over ssh still finds them); on
 * Cloudflare they are rows of a `files` table in the hub's SQLite (`sqlFiles`).
 *
 * Names are paths with forward slashes: `bugs/<id>.json`, `rooms.json`, `logs/<game>.json`. A name starting with
 * `logs/` lives in the log folder, everything else in the data folder.
 */
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { inTransaction, type Db } from './db';

export interface Files {
  read(name: string): string | null;
  /** Whole-file write, atomic (never half-written), done when it returns. */
  write(name: string, text: string): void;
  /** The same in the background where that matters (Node: big files written often); settles when stored. */
  writeLater(name: string, text: string): Promise<void>;
  remove(name: string): void;
  /** File names directly inside a folder (`bugs`), without the folder. */
  list(folder: string): string[];
  append(name: string, line: string): void;
  /** When it last changed (ms), or null if missing. */
  modified(name: string): number | null;
  /** Deletes the `.json` and `.log` files in a folder older than `keepDays`; returns how many went. */
  prune(folder: string, keepDays: number, now?: number): number;
}

export function nodeFiles(dataDir: string, logDir: string): Files {
  const path = (name: string) =>
    name.startsWith('logs/') ? join(logDir, name.slice(5)) : join(dataDir, name);
  const folder = (f: string) => (f === 'logs' ? logDir : join(dataDir, f));
  let tmp = 0;
  return {
    read(name) {
      try {
        return readFileSync(path(name), 'utf8');
      } catch {
        return null;
      }
    },
    write(name, text) {
      const p = path(name);
      mkdirSync(dirname(p), { recursive: true });
      const t = `${p}.${process.pid}.${tmp++}.tmp`;
      writeFileSync(t, text);
      renameSync(t, p);
    },
    async writeLater(name, text) {
      const p = path(name);
      mkdirSync(dirname(p), { recursive: true });
      const t = `${p}.${process.pid}.${tmp++}.tmp`;
      await writeFile(t, text);
      await rename(t, p);
    },
    remove(name) {
      rmSync(path(name), { force: true });
    },
    list(f) {
      try {
        return readdirSync(folder(f)).filter((n) => !n.endsWith('.tmp'));
      } catch {
        return [];
      }
    },
    append(name, line) {
      const p = path(name);
      mkdirSync(dirname(p), { recursive: true });
      appendFileSync(p, line + '\n');
    },
    modified(name) {
      try {
        return statSync(path(name)).mtimeMs;
      } catch {
        return null;
      }
    },
    prune(f, keepDays, now = Date.now()) {
      if (keepDays <= 0) return 0;
      let gone = 0;
      for (const n of this.list(f)) {
        if (!n.endsWith('.json') && !n.endsWith('.log')) continue; // game logs, bug reports, error logs (D249)
        const m = this.modified(`${f}/${n}`);
        if (m !== null && now - m > keepDays * 86_400_000) {
          this.remove(`${f}/${n}`);
          gone++;
        }
      }
      return gone;
    },
  };
}

/**
 * Most characters one stored row holds. Cloudflare refuses a row or string over 2 MB (D249), and a JS character is
 * at most 3 bytes of UTF-8 (a 4-byte one is two characters), so 400,000 characters is at most 1.2 MB.
 */
export const PART_CHARS = 400_000;

/** Splits text into parts of at most `size` characters, never between the two halves of a 4-byte character. */
export function splitParts(text: string, size = PART_CHARS): string[] {
  const out: string[] = [];
  let at = 0;
  while (at < text.length) {
    let end = Math.min(at + size, text.length);
    const c = text.charCodeAt(end - 1);
    if (end < text.length && c >= 0xd800 && c <= 0xdbff) end--;
    out.push(text.slice(at, end));
    at = end;
  }
  return out.length ? out : [''];
}

/**
 * Files as rows (Cloudflare's hub, and tests). A file's first part is in `files.body`; anything past
 * PART_CHARS goes to `file_parts` in order (D249), so saved tables and day logs can outgrow one row.
 */
export function sqlFiles(db: Db, now: () => number = Date.now): Files {
  db.exec(`CREATE TABLE IF NOT EXISTS files (
    name TEXT PRIMARY KEY,
    folder TEXT NOT NULL,
    body TEXT NOT NULL,
    modified INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS files_folder ON files(folder, modified);
  CREATE TABLE IF NOT EXISTS file_parts (
    name TEXT NOT NULL,
    n INTEGER NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY (name, n)
  );`);
  const folderOf = (name: string) => (name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '');
  const head = (name: string, body: string) =>
    db
      .prepare(
        `INSERT INTO files (name, folder, body, modified) VALUES (?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET body = excluded.body, modified = excluded.modified`,
      )
      .run(name, folderOf(name), body, now());
  const part = (name: string, n: number, body: string) =>
    db
      .prepare(
        `INSERT INTO file_parts (name, n, body) VALUES (?, ?, ?)
         ON CONFLICT(name, n) DO UPDATE SET body = excluded.body`,
      )
      .run(name, n, body);
  const dropParts = (name: string, from = 1) =>
    db.prepare('DELETE FROM file_parts WHERE name = ? AND n >= ?').run(name, from);
  const putParts = (name: string, text: string) => {
    const parts = splitParts(text);
    head(name, parts[0]!);
    parts.slice(1).forEach((b, i) => part(name, i + 1, b));
    dropParts(name, parts.length);
  };
  const put = (name: string, text: string) => inTransaction(db, () => putParts(name, text));
  const read = (name: string): string | null => {
    const f = db.prepare('SELECT body FROM files WHERE name = ?').get(name) as { body: string } | undefined;
    if (!f) return null;
    const rest = db.prepare('SELECT body FROM file_parts WHERE name = ? ORDER BY n').all(name) as {
      body: string;
    }[];
    return f.body + rest.map((r) => r.body).join('');
  };
  return {
    read,
    write: (name, text) => void put(name, text),
    writeLater: (name, text) => {
      put(name, text);
      return Promise.resolve();
    },
    remove: (name) =>
      void inTransaction(db, () => {
        dropParts(name);
        db.prepare('DELETE FROM files WHERE name = ?').run(name);
      }),
    list: (f) =>
      (db.prepare('SELECT name FROM files WHERE folder = ? ORDER BY name').all(f) as { name: string }[]).map(
        (r) => r.name.slice(f.length + 1),
      ),
    // only the last part is rewritten, so a day's log costs one small write per line however long it gets
    append: (name, line) =>
      void inTransaction(db, () => {
        const add = line + '\n';
        const f = db.prepare('SELECT body FROM files WHERE name = ?').get(name) as
          { body: string } | undefined;
        if (!f) return void putParts(name, add);
        const last = db
          .prepare('SELECT n, body FROM file_parts WHERE name = ? ORDER BY n DESC LIMIT 1')
          .get(name) as { n: number; body: string } | undefined;
        const [n, body] = last ? [Number(last.n), last.body] : [0, f.body];
        const parts = splitParts(body + add);
        if (n === 0) head(name, parts[0]!);
        else {
          part(name, n, parts[0]!);
          head(name, f.body); // touch: modified moves on
        }
        parts.slice(1).forEach((b, i) => part(name, n + i + 1, b));
      }),
    modified: (name) =>
      (db.prepare('SELECT modified FROM files WHERE name = ?').get(name) as { modified: number } | undefined)
        ?.modified ?? null,
    prune(f, keepDays, t = now()) {
      if (keepDays <= 0) return 0;
      const before = t - keepDays * 86_400_000;
      return inTransaction(db, () => {
        db.prepare(
          `DELETE FROM file_parts WHERE name IN
             (SELECT name FROM files WHERE folder = ? AND (name LIKE '%.json' OR name LIKE '%.log') AND modified < ?)`,
        ).run(f, before);
        const r = db
          .prepare(
            "DELETE FROM files WHERE folder = ? AND (name LIKE '%.json' OR name LIKE '%.log') AND modified < ?",
          )
          .run(f, before);
        return Number(r.changes);
      });
    },
  };
}
