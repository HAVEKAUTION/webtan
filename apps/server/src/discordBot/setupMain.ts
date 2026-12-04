/**
 * Builds the Webtan Discord server (D237). Run inside the game's container by `pnpm discord-setup` on the owner's
 * PC, where the bot token lives. Prints what it did and what is left to do by hand. Exit codes for the PC side:
 * 0 done, 2 no token, 3 the bot is not in a server yet, 4 the server is not a Community server yet, 5 something
 * else the owner has to sort out first (printed), 1 anything else.
 */
import { PUBLIC_SITE } from '../site';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { identifyOnce } from './gateway';
import { DiscordRest, inviteUrl } from './rest';
import { SetupStop, setupServer, type ServerIds } from './setup';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const dataDir = process.env.DATA_DIR ?? join(root, 'data');
const kitDir = join(root, 'launch-kit');
const say = (s: string) => process.stdout.write(`${s}\n`);

const token = process.env.DISCORD_BOT_TOKEN?.trim();
const appId = process.env.DISCORD_CLIENT_ID?.trim();
if (!token || !appId) {
  say('The bot has no token on this server yet.');
  process.exit(2);
}
const rest = new DiscordRest(token);
const file = join(dataDir, 'discord-server.json');
const previous = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as ServerIds) : null;

const guilds = await rest.get<unknown[]>('/users/@me/guilds');
if (!guilds.length) {
  say('The bot is not in your server yet. Open this link, pick the Webtan server, and press Authorize:');
  say('');
  say(`    ${inviteUrl(appId)}`);
  process.exit(3);
}

try {
  // once, so Discord lets the bot post (see gateway.ts)
  await identifyOnce(token);
  const ids = await setupServer({
    rest,
    appId,
    previous,
    log: say,
    kit: (p) => {
      const f = join(kitDir, p);
      return existsSync(f) ? new Uint8Array(readFileSync(f)) : null;
    },
  });
  writeFileSync(file, JSON.stringify(ids, null, 2));
  const site = process.env.PUBLIC_ORIGIN ?? PUBLIC_SITE;
  say('');
  say('The server is built. Left to do by hand (Discord does not let bots do these):');
  say(
    `  1. Developer Portal > your app > General Information > INTERACTIONS ENDPOINT URL: ${site}/api/discord/interactions  (Save). This turns on /bug, /status, /profile and /mark.`,
  );
  say(
    '  2. Server Settings > Community > Overview > Community Updates Channel: pick #mod-log (only people can set it).',
  );
  say('  3. Server Settings > Safety Setup: turn on "Require 2FA for moderator actions".');
  say('  4. Server Settings > Onboarding: have a look, and press Enable if it is not on yet.');
  say('  5. Developer Portal > App Testers: add each beta tester.');
  if (ids.invite) say(`\nThe server's invite link (never expires): ${ids.invite}`);
  process.exit(0);
} catch (e) {
  if (e instanceof SetupStop) {
    say(e.message);
    process.exit(/Community/.test(e.message) ? 4 : 5);
  }
  say(`Setup stopped: ${(e as Error).message}`);
  process.exit(1);
}
