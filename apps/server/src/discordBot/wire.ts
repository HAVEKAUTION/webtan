/**
 * Switches the Webtan bot on inside the game server when the owner has given it a token (D237):
 * DISCORD_BOT_TOKEN (secret, data/discord.env on the server only), DISCORD_PUBLIC_KEY (for slash commands) and the
 * app's DISCORD_CLIENT_ID. Without them nothing changes: bug reports still go to the webhook if one is set.
 */
import type { Account } from '../accounts/store';
import type { BugReport } from '../bugReports';
import { WebtanBot, type BotAccounts } from './bot';
import { Interactions, publicKeyFrom } from './interactions';
import { PATCH_NOTES } from './patchNotes';
import { DiscordRest } from './rest';

export interface BotWiring {
  dataDir: string;
  accounts: BotAccounts & { linkedAccount(discordId: string): Account | null };
  owners: Set<string>;
  bugs: {
    onAdded?: (b: BugReport) => boolean;
    onStatus?: (b: BugReport) => void;
    get(id: string): BugReport | null;
    add(b: BugReport): void;
    setStatus(id: string, status: string): string | null;
  };
  profileOf: (account: Account) => string;
}

export function startDiscordBot(
  env: Record<string, string | undefined>,
  w: BotWiring,
): { bot: WebtanBot; interactions: Interactions | null } | null {
  const token = env.DISCORD_BOT_TOKEN?.trim();
  if (!token) return null;
  const bot = new WebtanBot(new DiscordRest(token), w.dataDir, w.accounts, w.owners);
  // the bot posts reports itself once the server is set up; until then the webhook (if any) still does
  w.bugs.onAdded = (b) => {
    if (!bot.ids()?.channels.bugReports) return false;
    void bot.bugAdded(b);
    return true;
  };
  w.bugs.onStatus = (b) => void bot.bugStatus(b);
  bot.start(PATCH_NOTES);
  const key = publicKeyFrom(env.DISCORD_PUBLIC_KEY?.trim() ?? '');
  const interactions = key
    ? new Interactions({
        key,
        bugs: w.bugs,
        accounts: w.accounts,
        owners: w.owners,
        teamRole: () => bot.ids()?.roles.team,
        threadOf: (id) => bot.threadOf(id),
        profileOf: w.profileOf,
      })
    : null;
  console.log(
    `Discord bot on${interactions ? ', slash commands on' : ' (no DISCORD_PUBLIC_KEY: no slash commands)'}.`,
  );
  return { bot, interactions };
}
