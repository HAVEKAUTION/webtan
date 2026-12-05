/**
 * `pnpm reports` (docs/BETA.md section 4, D179): fetch new bug reports and crash logs from the live server.
 *
 *   pnpm reports                    new reports into bug-reports/, crash logs into bug-reports/crashes/
 *   pnpm reports status <id> <status>  mark a report new | confirmed | fixed | verified | closed on the server
 *
 * Where from: Cloudflare when data/cloud.env exists (CLOUD_URL and ADMIN_TOKEN, written by `pnpm cloud-move`,
 * D245), otherwise the home server over the same SSH login as `pnpm server` (data/server.txt). Each report becomes
 * bug-reports/YYYY-MM-DD-bug-<id>.json; when it carries a game log, `pnpm replay` on that file reproduces it.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

/** Where reports live: the same four questions, asked of Cloudflare or of the home server. */
interface Source {
  bugIds(): Promise<string[]>;
  bug(id: string): Promise<string>;
  crashLogs(): Promise<string[]>;
  crashLog(name: string): Promise<string>;
  setStatus(id: string, status: string): Promise<string | null>;
  playCounts(): Promise<{ day: string; event: string; n: number }[]>;
}

function readEnv(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]!] = m[2]!;
  }
  return out;
}

function cloudSource(url: string, token: string): Source {
  const get = async <T>(path: string): Promise<T> => {
    const r = await fetch(`${url}/api/admin/${path}`, { headers: { authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    return (await r.json()) as T;
  };
  return {
    bugIds: async () =>
      (await get<{ name: string }[]>('list?folder=bugs')).map((f) => f.name.replace(/\.json$/, '')),
    bug: async (id) => (await get<{ text: string }>(`file?name=bugs/${id}.json`)).text,
    crashLogs: async () =>
      (await get<{ name: string }[]>('list?folder=logs'))
        .map((f) => f.name)
        .filter((n) => n.startsWith('client-errors-') || n.startsWith('server-errors-')),
    crashLog: async (name) => (await get<{ text: string }>(`file?name=logs/${name}`)).text,
    async setStatus(id, status) {
      const r = await fetch(`${url}/api/admin/bug-status`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      return r.ok ? null : ((await r.json()) as { error: string }).error;
    },
    playCounts: () => get('play-counts'),
  };
}

function homeSource(): Source {
  const loginFile = join(root, 'data', 'server.txt');
  if (!existsSync(loginFile)) {
    console.log('No server yet: run `pnpm server` once first.');
    process.exit(1);
  }
  const login = readFileSync(loginFile, 'utf8').trim();
  const REMOTE = '~/webtan/data/webtan';
  const ssh = (cmd: string) =>
    execFileSync('ssh', ['-o', 'BatchMode=yes', login, cmd], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
  // Anonymous play counts (apps/server/src/playCounts.ts): the last 14 days
  const COUNTS_JS = `
const { DatabaseSync } = require('node:sqlite');
const d = new DatabaseSync('/data/accounts.db', { readOnly: true });
let rows = [];
try {
  rows = d.prepare("SELECT day, event, SUM(n) n FROM play_counts WHERE day >= date('now', '-45 day') GROUP BY day, event ORDER BY day").all();
} catch {}
console.log(JSON.stringify(rows));
`;
  return {
    bugIds: async () =>
      ssh(`ls ${REMOTE}/bugs 2>/dev/null || true`)
        .split('\n')
        .map((f) => f.trim().replace(/\.json$/, '')),
    bug: async (bid) => ssh(`cat ${REMOTE}/bugs/${bid}.json`),
    crashLogs: async () =>
      ssh(`ls ${REMOTE}/logs 2>/dev/null | grep '^client-errors-' || true`)
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    crashLog: async (f) => ssh(`cat ${REMOTE}/logs/${f}`),
    async setStatus(bid, st) {
      // reports are small JSON files; edit the status field in place on the server
      const out = ssh(
        `f=${REMOTE}/bugs/${bid}.json; [ -f "$f" ] || { echo "no such report"; exit 0; }; ` +
          `sudo -n true 2>/dev/null && S=sudo || S=; $S sed -i 's/"status":"[a-z]*"/"status":"${st}"/' "$f" && echo ok`,
      ).trim();
      return out === 'ok' ? null : out;
    },
    playCounts: async () =>
      JSON.parse(
        execFileSync(
          'ssh',
          [
            '-o',
            'BatchMode=yes',
            login,
            'docker exec -i webtan-webtan-1 node - || sudo -n docker exec -i webtan-webtan-1 node -',
          ],
          { input: COUNTS_JS, encoding: 'utf8' },
        ),
      ) as { day: string; event: string; n: number }[],
  };
}

const cloudEnv = join(root, 'data', 'cloud.env');
const env = existsSync(cloudEnv) ? readEnv(cloudEnv) : {};
const src: Source =
  env.CLOUD_URL && env.ADMIN_TOKEN
    ? cloudSource(env.CLOUD_URL.replace(/\/+$/, ''), env.ADMIN_TOKEN)
    : homeSource();

const [cmd, id, status] = process.argv.slice(2);
if (cmd === 'status') {
  if (
    !/^[0-9a-f]{10}$/.test(id ?? '') ||
    !['new', 'confirmed', 'fixed', 'verified', 'closed'].includes(status ?? '')
  ) {
    console.log('Usage: pnpm reports status <id> <new|confirmed|fixed|verified|closed>');
    process.exit(1);
  }
  const err = await src.setStatus(id!, status!);
  if (err) {
    console.log(err);
    process.exit(1);
  }
  console.log(`Report ${id} is now ${status}.`);
  process.exit(0);
}

const out = join(root, 'bug-reports');
mkdirSync(join(out, 'crashes'), { recursive: true });
const seenFile = join(out, '.pulled.json');
const seen = new Set<string>(
  existsSync(seenFile) ? (JSON.parse(readFileSync(seenFile, 'utf8')) as string[]) : [],
);

const ids = (await src.bugIds()).filter((f) => /^[0-9a-f]{10}$/.test(f));
let fresh = 0;
for (const bid of ids) {
  if (seen.has(bid)) continue;
  const raw = await src.bug(bid);
  const b = JSON.parse(raw) as {
    created: number;
    text: string;
    status: string;
    log: unknown;
    where: string;
    platform: string;
    phone: boolean;
  };
  const day = new Date(b.created).toISOString().slice(0, 10);
  writeFileSync(join(out, `${day}-bug-${bid}.json`), JSON.stringify(b, null, 1));
  console.log(
    `\n[${bid}] ${day} ${b.platform}${b.phone ? ' phone' : ''} ${b.where}${b.log ? ' (game log)' : ''}\n  ${b.text.replace(/\n/g, '\n  ')}`,
  );
  seen.add(bid);
  fresh++;
}
writeFileSync(seenFile, JSON.stringify([...seen]));

const logs = await src.crashLogs();
let crashes = 0;
for (const f of logs) {
  const text = await src.crashLog(f);
  writeFileSync(join(out, 'crashes', f), text);
  crashes += text.split('\n').filter(Boolean).length;
}
console.log(
  `\n${fresh} new report(s); ${crashes} crash line(s) in ${logs.length} day(s) of crash logs (bug-reports/crashes/).`,
);

try {
  const rows = await src.playCounts();
  const days = [...new Set(rows.map((r) => r.day))];
  const get = (day: string, e: string) => rows.find((r) => r.day === day && r.event === e)?.n ?? 0;
  console.log(
    '\nPlay counts (anonymous): day, visits, visits with an error, games started, finished, crash-free',
  );
  const recent = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  for (const day of days.filter((d) => d >= recent)) {
    const v = get(day, 'session');
    const err = get(day, 'sessionError');
    const free = v ? `${(100 * (1 - err / v)).toFixed(1)}%` : '-';
    console.log(`  ${day}  ${v}  ${err}  ${get(day, 'gameStart')}  ${get(day, 'gameFinish')}  ${free}`);
  }
  if (!days.length) console.log('  none yet');
  // coming back (D273): players grouped by the day they first came
  const starts = days.filter((d) => get(d, 'newPlayer') > 0);
  console.log(
    '\nComing back (anonymous; players grouped by their first day): new players, played a game, finished one,\n' +
      'played a second, came back 1+ days later, 7+ days later, 30+ days later',
  );
  const pct = (n: number, of: number) => (of ? `${n} (${Math.round((100 * n) / of)}%)` : '-');
  for (const day of starts) {
    const n = get(day, 'newPlayer');
    const cols = ['firstGame', 'firstFinish', 'secondGame', 'back1', 'back7', 'back30'].map((e) =>
      pct(get(day, e), n),
    );
    console.log(`  ${day}  ${n}  ${cols.join('  ')}`);
  }
  if (!starts.length) console.log('  none yet');
} catch {
  console.log('\n(Play counts: could not read them from the server.)');
}
