/**
 * The owner's tools on a server they can't ssh into (Cloudflare, D245): `pnpm reports` reads bug reports and
 * browser-error logs here, marks reports, and `pnpm cloud-move` copies the home server's data in. Only with the
 * ADMIN_TOKEN secret (made by `pnpm cloud-move`, kept in the owner's data/cloud.env and as a Cloudflare secret);
 * with no token set, none of this exists (404).
 */
import { timingSafeEqual } from 'node:crypto';
import { mergeProgress, type Progress } from '@webtan/protocol/progress';
import type { AccountStore } from './accounts/store';
import { freshStart, planFreshStart } from './accounts/freshStart';
import type { BugReports } from './bugReports';
import { inTransaction, type Db, type SqlValue } from './db';
import type { Files } from './files';
import type { HttpReq, HttpRes } from './http';

export interface AdminDeps {
  token: string | undefined;
  files: Files;
  bugs: BugReports;
  db: Db;
  /** For finding and moving accounts (D266); absent in tests that don't need it. */
  accounts?: AccountStore;
}

/** A row value as JSON: blobs travel as {"$b64": "..."}. */
export type JsonCell = string | number | null | { $b64: string };
export interface ImportBody {
  /** Tables in an order that keeps references valid (parents first), each a list of rows. */
  tables: { name: string; rows: Record<string, JsonCell>[] }[];
  files: Record<string, string>;
}

const NAME = /^[a-z_][a-z0-9_]*$/;
/** Files the owner may read: reports, logs, and the bot's and tables' own files. Never anything else. */
const READABLE = /^(bugs\/[0-9a-f]{10}\.json|logs\/[\w.-]+\.(json|log)|[\w-]+\.json)$/;

function allowed(req: HttpReq, token: string): boolean {
  const got = /^Bearer (\S+)$/.exec(String(req.headers.authorization ?? ''))?.[1] ?? '';
  const a = new TextEncoder().encode(got);
  const b = new TextEncoder().encode(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

const cell = (v: JsonCell): SqlValue =>
  v !== null && typeof v === 'object' ? Uint8Array.from(atob(v.$b64), (c) => c.charCodeAt(0)) : v;

/** Writes the home server's rows and files into this server. Refuses if accounts already exist here. */
export function importData(db: Db, files: Files, body: ImportBody): string | null {
  const has = db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = ?");
  const count = (db.prepare('SELECT COUNT(*) AS n FROM accounts').get() as { n: number }).n;
  if (count > 0) return 'This server already has accounts; the import only goes into an empty one.';
  for (const t of body.tables) {
    if (!NAME.test(t.name)) return `Bad table name ${t.name}.`;
    if (!(has.get(t.name) as { n: number }).n) return `This server has no table ${t.name}.`;
    for (const r of t.rows) if (!Object.keys(r).every((k) => NAME.test(k))) return `Bad column in ${t.name}.`;
  }
  for (const name of Object.keys(body.files)) if (!READABLE.test(name)) return `Bad file name ${name}.`;
  inTransaction(db, () => {
    for (const t of body.tables)
      for (const r of t.rows) {
        const cols = Object.keys(r);
        db.prepare(
          `INSERT OR REPLACE INTO ${t.name} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
        ).run(...cols.map((c) => cell(r[c]!)));
      }
  });
  for (const [name, text] of Object.entries(body.files)) files.write(name, text);
  return null;
}

/** The token tools' addresses, under /api/admin/. */
const TOOLS = [
  'list',
  'file',
  'play-counts',
  'bug-status',
  'import',
  'accounts',
  'move-account',
  'fresh-start',
];

export async function handleAdmin(
  req: HttpReq,
  res: HttpRes,
  d: AdminDeps,
  json: (max: number) => Promise<Record<string, unknown> | null>,
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://x');
  // only the token tools below; the owner's in-game panels (/api/admin/grants, bugs, reports, flags) are checked
  // by signed-in owner account elsewhere, and must fall through (they were swallowed here on Cloudflare, D266)
  if (!TOOLS.includes(url.pathname.slice('/api/admin/'.length))) return false;
  const reply = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
    return true;
  };
  if (!d.token || d.token.length < 32) return reply(404, { error: 'Not found.' });
  if (!allowed(req, d.token)) return reply(401, { error: 'Not allowed.' });
  const what = url.pathname.slice('/api/admin/'.length);
  if (req.method === 'GET' && what === 'list') {
    const folder = url.searchParams.get('folder') ?? '';
    if (!['bugs', 'logs'].includes(folder)) return reply(400, { error: 'Unknown folder.' });
    return reply(
      200,
      d.files.list(folder).map((name) => ({ name, modified: d.files.modified(`${folder}/${name}`) })),
    );
  }
  if (req.method === 'GET' && what === 'file') {
    const name = url.searchParams.get('name') ?? '';
    if (!READABLE.test(name)) return reply(400, { error: 'Not a file you can read.' });
    const text = d.files.read(name);
    return text === null ? reply(404, { error: 'No such file.' }) : reply(200, { name, text });
  }
  if (req.method === 'GET' && what === 'play-counts') {
    // anonymous counts (playCounts.ts): the last 45 days, for the crash-free rate and coming back (D273)
    const since = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
    return reply(
      200,
      d.db
        .prepare(
          'SELECT day, event, SUM(n) AS n FROM play_counts WHERE day >= ? GROUP BY day, event ORDER BY day',
        )
        .all(since),
    );
  }
  if (req.method === 'POST' && what === 'bug-status') {
    const b = await json(4096);
    const err = d.bugs.setStatus(String(b?.id ?? ''), String(b?.status ?? ''));
    return err ? reply(400, { error: err }) : reply(200, { ok: true });
  }
  if (req.method === 'POST' && what === 'import') {
    const b = (await json(64 * 1024 * 1024)) as ImportBody | null;
    if (!b || !Array.isArray(b.tables) || typeof b.files !== 'object')
      return reply(400, { error: 'Bad import.' });
    const err = importData(d.db, d.files, b);
    return err ? reply(409, { error: err }) : reply(200, { ok: true });
  }
  if (req.method === 'GET' && what === 'accounts' && d.accounts) {
    // find a player's accounts by name (D266: a tester's old passkey account and her new Discord one)
    const name = (url.searchParams.get('name') ?? '').trim();
    if (name.length < 2) return reply(400, { error: 'Give at least 2 letters of the name.' });
    const rows = d.db
      .prepare(
        `SELECT a.id, a.name, a.friend_code AS friendCode, a.created,
           (SELECT COUNT(*) FROM discord_links l WHERE l.account_id = a.id) AS discord,
           (SELECT COUNT(*) FROM passkeys p WHERE p.account_id = a.id) AS passkeys
         FROM accounts a WHERE a.name LIKE ? ORDER BY a.created LIMIT 20`,
      )
      .all(`%${name}%`) as { id: string }[];
    const store = d.accounts;
    return reply(
      200,
      rows.map(({ id, ...r }) => ({
        ...r,
        grants: store.grantsOf(id),
        xp: (store.serverProgress(id) as { xp?: number } | null)?.xp ?? 0,
      })),
    );
  }
  // the fresh start before launch (D274): GET shows what would go; POST with confirm "WIPE" does it, after
  // storing a full copy of the database as a file (importable into an empty server)
  if (what === 'fresh-start') {
    const keepParam = (url.searchParams.get('keep') ?? '').split(',').filter(Boolean);
    if (req.method === 'GET') return reply(200, planFreshStart(d.db, keepParam));
    if (req.method !== 'POST') return reply(405, { error: 'GET to look, POST to do it.' });
    const b = await json(4096);
    if (b?.confirm !== 'WIPE') return reply(400, { error: 'Send confirm: "WIPE" to do it.' });
    const keep = Array.isArray(b.keep) ? b.keep.map(String) : [];
    const r = freshStart(d.db, keep);
    if (!r.ok) return reply(400, { error: r.error });
    const file = `fresh-start-backup-${new Date().toISOString().slice(0, 10)}.json`;
    d.files.write(file, JSON.stringify(r.backup));
    return reply(200, {
      removed: r.plan.remove.length,
      kept: r.plan.keep,
      ranked: r.plan.ranked,
      backup: file,
    });
  }
  if (req.method === 'POST' && what === 'move-account' && d.accounts) {
    const b = await json(4096);
    const from = d.accounts.byFriendCode(String(b?.from ?? ''));
    const to = d.accounts.byFriendCode(String(b?.to ?? ''));
    if (!from || !to || from.id === to.id)
      return reply(400, { error: 'Two different friend codes, please.' });
    const moved = d.accounts.moveEarnings(from.id, to.id, (x, y) =>
      mergeProgress(x as Progress, y as Progress),
    );
    return reply(200, { ok: true, moved });
  }
  return reply(404, { error: 'Not found.' });
}
