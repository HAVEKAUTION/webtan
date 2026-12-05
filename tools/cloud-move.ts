/**
 * `pnpm cloud-move` (D245, docs/CLOUDFLARE_MOVE.md steps 8-9): puts Webtan on Cloudflare and moves the home
 * server's data there. Safe to run again; each part says what it did.
 *
 *   pnpm cloud-move            deploy, copy the secrets, import accounts and bug reports (first time)
 *   pnpm cloud-move deploy     deploy the current code only (later updates)
 *   pnpm cloud-move rollback   put the previous version back (an update went wrong; D273). Game files and server
 *                              code go back together; players' data is kept as it is (it is not part of a version)
 *
 * The secrets (bot token, client secret, webhook) go from the home server straight to Cloudflare through this PC's
 * memory: never printed, never written to this PC's disk. The admin token it makes is kept in data/cloud.env
 * (git-ignored), for `pnpm reports`.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DUMP_JS } from './cloud-dump';

const root = process.cwd();
const cloudDir = join(root, 'apps', 'cloud');
const cloudEnv = join(root, 'data', 'cloud.env');
const say = (s: string) => process.stdout.write(`\n[cloud] ${s}\n`);
const stop = (s: string): never => {
  say(s);
  process.exit(1);
};

function wrangler(args: string[], input?: string) {
  return spawnSync(`pnpm exec wrangler ${args.join(' ')}`, {
    cwd: cloudDir,
    shell: true,
    encoding: 'utf8',
    ...(input !== undefined ? { input } : {}),
  });
}

function readEnvText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line.trim());
    if (m && m[2]) out[m[1]!] = m[2];
  }
  return out;
}

/** Builds the web app and deploys; returns the site's address. Shows wrangler's output as it goes. */
async function deploy(): Promise<string> {
  say('Building the web app...');
  execFileSync('pnpm --filter @webtan/web build', { stdio: 'inherit', shell: true });
  say('Sending it to Cloudflare...');
  return new Promise((resolve, reject) => {
    let seen = '';
    const child = spawn('pnpm exec wrangler deploy', {
      cwd: cloudDir,
      shell: true,
      stdio: ['inherit', 'pipe', 'inherit'],
    });
    child.stdout.on('data', (d: Buffer) => {
      const s = d.toString();
      seen += s;
      process.stdout.write(s);
    });
    child.on('close', (code) => {
      const url = /https:\/\/[\w.-]+\.workers\.dev/.exec(seen)?.[0];
      if (code === 0 && url) resolve(url);
      else if (/register a workers\.dev subdomain/i.test(seen))
        reject(
          new Error(
            'Cloudflare needs a name for your free workers.dev address first (once only). Open the onboarding ' +
              'link printed just above, choose a name (for example webtan), confirm, then run pnpm cloud-move again.',
          ),
        );
      else
        reject(
          new Error(code === 0 ? 'Deployed, but no workers.dev address in the output.' : 'Deploy failed.'),
        );
    });
  });
}

// 1. signed in to Cloudflare?
const who = wrangler(['whoami']);
if (who.status !== 0 || /not authenticated|You are not/i.test(who.stdout + who.stderr))
  stop(
    'This PC is not signed in to Cloudflare yet. Run this, sign in to your free Cloudflare account in the browser ' +
      'window it opens, press Allow, then run pnpm cloud-move again:\n\n    pnpm cloud-login',
  );

// rollback: the previous version back, then wait for the hub (it keeps old code for up to 5 minutes)
if (process.argv[2] === 'rollback') {
  say('Putting the previous version back...');
  const r = spawnSync('pnpm exec wrangler rollback --yes --message "pnpm cloud-move rollback"', {
    cwd: cloudDir,
    shell: true,
    stdio: 'inherit',
  });
  if (r.status !== 0) stop('The rollback did not go through (see above). Nothing was changed.');
  say(
    'Done. Cloudflare switches within a few minutes (games in progress carry on). Tell Claude what went wrong; ' +
      'the next pnpm cloud-move deploy sends the fixed code.',
  );
  process.exit(0);
}

const url = await deploy().catch((e: Error) => stop(e.message));
say(`Webtan is on Cloudflare at ${url}`);
// A brand-new workers.dev address needs a few minutes for its certificate (HTTPS fails until then): wait for it.
async function alive(): Promise<boolean> {
  for (let i = 0; i < 40; i++) {
    const ok = await fetch(`${url}/healthz`)
      .then((r) => r.json() as Promise<{ ok?: boolean }>)
      .then((h) => h.ok === true)
      .catch(() => false);
    if (ok) return true;
    if (i === 0) say('Waiting for the new address to come alive (a new one can take up to 20 minutes)...');
    await new Promise((r) => setTimeout(r, 30_000));
  }
  return false;
}
if (!(await alive()))
  stop(
    'The address still does not answer after 20 minutes. Run pnpm cloud-move again a bit later; nothing is lost.',
  );
say('The address answers.');
if (process.argv[2] === 'deploy') process.exit(0);

// 2. secrets: from the home server's env files to Cloudflare, plus our own address and an admin token
const loginFile = join(root, 'data', 'server.txt');
if (!existsSync(loginFile)) stop('No home server login (data/server.txt): run `pnpm server` once first.');
const login = readFileSync(loginFile, 'utf8').trim();
const ssh = (cmd: string, input?: string) =>
  execFileSync('ssh', ['-o', 'BatchMode=yes', login, cmd], {
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    ...(input !== undefined ? { input } : {}),
  });
say('Copying the secrets from the home server to Cloudflare (they are not shown)...');
const home = readEnvText(ssh('cat ~/webtan/data/discord.env ~/webtan/data/webtan.env 2>/dev/null || true'));
const keep = Object.fromEntries(
  Object.entries(home).filter(
    ([k]) => !['PUBLIC_ORIGIN', 'TRUST_PROXY', 'PUBLIC'].includes(k) && !k.startsWith('TS_'),
  ),
);
const old = existsSync(cloudEnv) ? readEnvText(readFileSync(cloudEnv, 'utf8')) : {};
const adminToken = old.ADMIN_TOKEN ?? randomBytes(32).toString('base64url');
const secrets = { ...keep, PUBLIC_ORIGIN: url, ADMIN_TOKEN: adminToken };
const put = wrangler(['secret', 'bulk'], JSON.stringify(secrets));
if (put.status !== 0) stop(`Could not store the secrets: ${put.stderr.slice(0, 400)}`);
writeFileSync(cloudEnv, `CLOUD_URL=${url}\nADMIN_TOKEN=${adminToken}\n`, { mode: 0o600 });
say(`Stored ${Object.keys(secrets).length} settings: ${Object.keys(secrets).join(', ')}.`);

// 3. data: accounts and everything in their database, the bot's files and bug reports
say('Reading the accounts and bug reports from the home server...');
const dump = ssh(
  'docker exec -i webtan-webtan-1 node - || sudo -n docker exec -i webtan-webtan-1 node -',
  DUMP_JS,
);
const body = JSON.parse(dump) as {
  tables: { name: string; rows: unknown[] }[];
  files: Record<string, string>;
};
say(
  `Found ${body.tables.map((t) => `${t.rows.length} ${t.name}`).join(', ')}; ${Object.keys(body.files).length} files.`,
);
const r = await fetch(`${url}/api/admin/import`, {
  method: 'POST',
  headers: { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const answer = (await r.json().catch(() => ({}))) as { error?: string };
if (!r.ok) say(`The import did not go in: ${answer.error ?? r.status}`);
else say('Accounts, ratings, cups, maps, the bot files and bug reports are on Cloudflare.');

say(`Done. Left to do by hand, in the Discord Developer Portal (your Webtan app):
  1. General Information > INTERACTIONS ENDPOINT URL:  ${url}/api/discord/interactions   (Save)
  2. OAuth2 > Redirects: add  ${url}/api/discord/callback   (Save)
  3. Activities > URL Mappings: change the root mapping (/) to  ${url.replace('https://', '')}   (Save)
  4. General Information: Terms of Service URL  ${url}/terms   and Privacy Policy URL  ${url}/privacy   (Save)
Then open ${url} in a browser and sign in, and launch the Activity in a voice channel.`);
