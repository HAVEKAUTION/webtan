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
import type { Db } from './db';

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
  /** Deletes the `.json` files in a folder older than `keepDays`; returns how many went. */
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
        if (!n.endsWith('.json')) continue;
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

/** Files as rows of one table (Cloudflare's hub, and tests). */
export function sqlFiles(db: Db, now: () => number = Date.now): Files {
  db.exec(`CREATE TABLE IF NOT EXISTS files (
    name TEXT PRIMARY KEY,
    folder TEXT NOT NULL,
    body TEXT NOT NULL,
    modified INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS files_folder ON files(folder, modified);`);
  const folderOf = (name: string) => (name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '');
  const put = (name: string, body: string) =>
    db
      .prepare(
        `INSERT INTO files (name, folder, body, modified) VALUES (?, ?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET body = excluded.body, modified = excluded.modified`,
      )
      .run(name, folderOf(name), body, now());
  return {
    read: (name) =>
      (db.prepare('SELECT body FROM files WHERE name = ?').get(name) as { body: string } | undefined)?.body ??
      null,
    write: (name, text) => void put(name, text),
    writeLater: (name, text) => {
      put(name, text);
      return Promise.resolve();
    },
    remove: (name) => void db.prepare('DELETE FROM files WHERE name = ?').run(name),
    list: (f) =>
      (db.prepare('SELECT name FROM files WHERE folder = ? ORDER BY name').all(f) as { name: string }[]).map(
        (r) => r.name.slice(f.length + 1),
      ),
    append(name, line) {
      const before = this.read(name);
      put(name, (before ?? '') + line + '\n');
    },
    modified: (name) =>
      (db.prepare('SELECT modified FROM files WHERE name = ?').get(name) as { modified: number } | undefined)
        ?.modified ?? null,
    prune(f, keepDays, t = now()) {
      if (keepDays <= 0) return 0;
      const r = db
        .prepare("DELETE FROM files WHERE folder = ? AND name LIKE '%.json' AND modified < ?")
        .run(f, t - keepDays * 86_400_000);
      return Number(r.changes);
    },
  };
}
