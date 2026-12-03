/**
 * `pnpm reports` (docs/BETA.md section 4, D179): fetch new bug reports and crash logs from the live server.
 *
 *   pnpm reports                    new reports into bug-reports/, crash logs into bug-reports/crashes/
 *   pnpm reports status <id> <status>  mark a report new | confirmed | fixed | verified | closed on the server
 *
 * Uses the same SSH login as `pnpm server` (data/server.txt). Each report becomes
 * bug-reports/YYYY-MM-DD-bug-<id>.json; when it carries a game log, `pnpm replay` on that file reproduces it.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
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

const [cmd, id, status] = process.argv.slice(2);
if (cmd === 'status') {
  if (
    !/^[0-9a-f]{10}$/.test(id ?? '') ||
    !['new', 'confirmed', 'fixed', 'verified', 'closed'].includes(status ?? '')
  ) {
    console.log('Usage: pnpm reports status <id> <new|confirmed|fixed|verified|closed>');
    process.exit(1);
  }
  // reports are small JSON files; edit the status field in place on the server
  ssh(
    `f=${REMOTE}/bugs/${id}.json; [ -f "$f" ] || { echo "no such report"; exit 1; }; ` +
      `sudo -n true 2>/dev/null && S=sudo || S=; $S sed -i 's/"status":"[a-z]*"/"status":"${status}"/' "$f" && echo ok`,
  );
  console.log(`Report ${id} is now ${status}.`);
  process.exit(0);
}

const out = join(root, 'bug-reports');
mkdirSync(join(out, 'crashes'), { recursive: true });
const seenFile = join(out, '.pulled.json');
const seen = new Set<string>(
  existsSync(seenFile) ? (JSON.parse(readFileSync(seenFile, 'utf8')) as string[]) : [],
);

const ids = ssh(`ls ${REMOTE}/bugs 2>/dev/null || true`)
  .split('\n')
  .map((f) => f.trim().replace(/\.json$/, ''))
  .filter((f) => /^[0-9a-f]{10}$/.test(f));
let fresh = 0;
for (const bid of ids) {
  if (seen.has(bid)) continue;
  const raw = ssh(`cat ${REMOTE}/bugs/${bid}.json`);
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

const logs = ssh(`ls ${REMOTE}/logs 2>/dev/null | grep '^client-errors-' || true`)
  .split('\n')
  .map((s) => s.trim())
  .filter(Boolean);
let crashes = 0;
for (const f of logs) {
  const text = ssh(`cat ${REMOTE}/logs/${f}`);
  writeFileSync(join(out, 'crashes', f), text);
  crashes += text.split('\n').filter(Boolean).length;
}
console.log(
  `\n${fresh} new report(s); ${crashes} crash line(s) in ${logs.length} day(s) of crash logs (bug-reports/crashes/).`,
);

// Anonymous play counts (apps/server/src/playCounts.ts): the last 14 days, and the crash-free rate
const COUNTS_JS = `
const { DatabaseSync } = require('node:sqlite');
const d = new DatabaseSync('/data/accounts.db', { readOnly: true });
let rows = [];
try {
  rows = d.prepare("SELECT day, event, SUM(n) n FROM play_counts WHERE day >= date('now', '-14 day') GROUP BY day, event ORDER BY day").all();
} catch {}
console.log(JSON.stringify(rows));
`;
try {
  const raw = execFileSync(
    'ssh',
    [
      '-o',
      'BatchMode=yes',
      login,
      'docker exec -i webtan-webtan-1 node - || sudo -n docker exec -i webtan-webtan-1 node -',
    ],
    { input: COUNTS_JS, encoding: 'utf8' },
  );
  const rows = JSON.parse(raw) as { day: string; event: string; n: number }[];
  const days = [...new Set(rows.map((r) => r.day))];
  const get = (day: string, e: string) => rows.find((r) => r.day === day && r.event === e)?.n ?? 0;
  console.log(
    '\nPlay counts (anonymous): day, visits, visits with an error, games started, finished, crash-free',
  );
  for (const day of days) {
    const v = get(day, 'session');
    const err = get(day, 'sessionError');
    const free = v ? `${(100 * (1 - err / v)).toFixed(1)}%` : '-';
    console.log(`  ${day}  ${v}  ${err}  ${get(day, 'gameStart')}  ${get(day, 'gameFinish')}  ${free}`);
  }
  if (!days.length) console.log('  none yet');
} catch {
  console.log('\n(Play counts: could not read them from the server.)');
}
