/**
 * pnpm discord-setup: builds the Webtan Discord server and switches the bot on (D237, docs/DISCORD_SERVER.md
 * section 9). Run from this PC after `pnpm server` has put the latest Webtan on the home server. It:
 *  1. asks for the bot's token on the server itself, the first time (deploy/bot-token.sh);
 *  2. runs the setup inside the game (apps/server/src/discordBot/setupMain.ts), which uses that token;
 *  3. when the bot isn't in the server yet, or the server isn't a Community server yet, says what to click and
 *     waits for Enter, then carries on.
 * Safe to run again at any time: it updates what exists and makes what's missing.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const say = (s: string) => process.stdout.write(`\n[discord] ${s}\n`);
const saved = join(process.cwd(), 'data', 'server.txt');
if (!existsSync(saved)) {
  say('Run "pnpm server" first: it sets up the home server this uses.');
  process.exit(1);
}
const login = readFileSync(saved, 'utf8').trim();
const remote = (cmd: string, tty = false) =>
  spawnSync('ssh', [...(tty ? ['-t'] : []), login, cmd], {
    stdio: tty ? 'inherit' : 'pipe',
    encoding: 'utf8',
  });
const compose =
  'cd ~/webtan && if docker info >/dev/null 2>&1; then D=docker; else D="sudo docker"; fi && $D compose';

const hasToken = remote('grep -q "^DISCORD_BOT_TOKEN=." ~/webtan/data/discord.env');
if (hasToken.status !== 0) {
  const r = remote('cd ~/webtan && sh deploy/bot-token.sh', true);
  if (r.status !== 0) process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
for (let round = 0; round < 6; round++) {
  const r = remote(`${compose} exec -T webtan /app/node_modules/.bin/tsx src/discordBot/setupMain.ts`, true);
  if (r.status === 0) break;
  if (r.status === 3) {
    say(
      'Open the link above in your browser, choose the Webtan server, press Authorize. Then come back here.',
    );
    await rl.question('Press Enter when the bot is in the server... ');
  } else if (r.status === 4) {
    say(
      'In Discord: right-click the server > Server Settings > Enable Community > Get Started. Tick the safety boxes, ' +
        'let it "Create one for me" for both the rules and the updates channel, and Finish.',
    );
    await rl.question('Press Enter when that is done... ');
  } else if (r.status === 5) {
    await rl.question('Do what it says above, then press Enter... ');
  } else {
    say('Something went wrong (above). Copy it and send it to Claude.');
    process.exit(1);
  }
}
rl.close();
