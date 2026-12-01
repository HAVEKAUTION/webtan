/**
 * pnpm share: put Webtan on the internet from this computer, for $0 (owner 2026-12-01: "I am wanting $0 cost!").
 *
 * Builds the game, starts the game server in internet mode, and opens it to the world through Tailscale Funnel
 * at https://<this-computer>.<tailnet>.ts.net (https, so passkey accounts work). Ctrl+C closes it again; nothing
 * stays open afterwards. Accounts are kept in ./data on this computer between runs.
 *
 * One-time setup (docs/DEPLOY.md): in the Tailscale admin page, turn on HTTPS certificates and allow Funnel.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = Number(process.env.PORT ?? 8787);
const say = (s: string) => process.stdout.write(`\n[share] ${s}\n`);

function tailscaleName(): string {
  let raw: string;
  try {
    raw = execFileSync('tailscale', ['status', '--json'], { encoding: 'utf8' });
  } catch {
    say('Tailscale is not installed or not running. Start Tailscale, then try again.');
    process.exit(1);
  }
  const name = (JSON.parse(raw) as { Self?: { DNSName?: string } }).Self?.DNSName?.replace(/\.$/, '');
  if (!name) {
    say('Tailscale has no name for this computer. Turn on MagicDNS in the Tailscale admin page.');
    process.exit(1);
  }
  return name;
}

const host = tailscaleName();
const origin = `https://${host}`;
say('Building the game (about a minute)...');
execFileSync('pnpm', ['--filter', '@webtan/web', 'build'], { stdio: 'inherit', shell: true });

const children: ChildProcess[] = [];
const stop = () => {
  for (const c of children) c.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

/**
 * Discord (docs/DISCORD.md): the app's id and secret live in data/discord.env on this computer only (data/ is never
 * committed), as two lines: DISCORD_CLIENT_ID=... and DISCORD_CLIENT_SECRET=...
 */
function discordEnv(): Record<string, string> {
  const file = join(process.cwd(), 'data', 'discord.env');
  if (!existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(DISCORD_CLIENT_ID|DISCORD_CLIENT_SECRET)\s*=\s*(\S+)\s*$/.exec(line);
    if (m) out[m[1]!] = m[2]!;
  }
  if (out.DISCORD_CLIENT_ID && out.DISCORD_CLIENT_SECRET) say('Discord is switched on (data/discord.env).');
  else say('data/discord.env needs both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET: Discord stays off.');
  return out;
}

const server = spawn('pnpm', ['--filter', '@webtan/server', 'start'], {
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    ...discordEnv(),
    PORT: String(PORT),
    PUBLIC: '1',
    TRUST_PROXY: '1',
    PUBLIC_ORIGIN: origin,
  },
});
children.push(server);
server.on('exit', (code) => {
  say(`The game server stopped (code ${code}).`);
  stop();
});

// wait for the server to answer before opening the door
for (let i = 0; i < 60; i++) {
  if (
    await fetch(`http://localhost:${PORT}/healthz`).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  await new Promise((r) => setTimeout(r, 500));
}

// foreground funnel (not --bg): it closes when this command does
const funnel = spawn('tailscale', ['funnel', String(PORT)], { stdio: 'inherit' });
children.push(funnel);
funnel.on('exit', (code) => {
  if (code)
    say(
      'Tailscale would not open the public address. In the Tailscale admin page turn on HTTPS and allow Funnel ' +
        '(docs/DEPLOY.md, "Free: from your own computer").',
    );
  stop();
});
say(`Webtan is live at ${origin}  (send this to friends; Ctrl+C here closes it)`);
