/**
 * The owner's tools on a server they can't ssh into (Cloudflare, D245): `pnpm reports` reads bug reports and
 * browser-error logs here, marks reports, and `pnpm cloud-move` copies the home server's data in. Only with the
 * ADMIN_TOKEN secret (made by `pnpm cloud-move`, kept in the owner's data/cloud.env and as a Cloudflare secret);
 * with no token set, none of this exists (404).
 */
import { timingSafeEqual } from 'node:crypto';
import type { BugReports } from './bugReports';
import { inTransaction, type Db, type SqlValue } from './db';
import type { Files } from './files';
import type { HttpReq, HttpRes } from './http';

export interface AdminDeps {
  token: string | undefined;
  files: Files;
  bugs: BugReports;
  db: Db;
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

export async function handleAdmin(
  req: HttpReq,
  res: HttpRes,
  d: AdminDeps,
  json: (max: number) => Promise<Record<string, unknown> | null>,
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://x');
  if (!url.pathname.startsWith('/api/admin/')) return false;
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
    // anonymous counts (playCounts.ts), the last 14 days, for the crash-free rate
    const since = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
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
  return reply(404, { error: 'Not found.' });
}
