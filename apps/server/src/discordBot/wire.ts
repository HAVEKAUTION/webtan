/**
 * Switches the Webtan bot on inside the game server when the owner has given it a token (D237):
 * DISCORD_BOT_TOKEN (secret, data/discord.env on the server only), DISCORD_PUBLIC_KEY (for slash commands) and the
 * app's DISCORD_CLIENT_ID. Without them nothing changes: bug reports still go to the webhook if one is set.
 */
import type { Files } from '../files';
import type { Account } from '../accounts/store';
import type { BugReport } from '../bugReports';
import { WebtanBot, type BotAccounts } from './bot';
import { Interactions, publicKeyFrom } from './interactions';
import { LinkCodes } from './linkCodes';
import { PATCH_NOTES } from './patchNotes';
import { DiscordRest } from './rest';

export interface BotWiring {
  /** The data folder (home server) or the server's files (Cloudflare, D245). */
  files: string | Files;
  accounts: BotAccounts & {
    linkedAccount(discordId: string): Account | null;
    linkDiscord(discordId: string, accountId: string): 'linked' | 'same' | 'taken' | 'already';
  };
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
): { bot: WebtanBot; interactions: Interactions | null; codes: LinkCodes } | null {
  const token = env.DISCORD_BOT_TOKEN?.trim();
  if (!token) return null;
  const bot = new WebtanBot(
    new DiscordRest(token),
    w.files,
    w.accounts,
    w.owners,
    undefined,
    env.DISCORD_CLIENT_ID?.trim(),
  );
  const codes = new LinkCodes();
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
        link: (discordId, code) => linkAnswer(w.accounts, codes, bot, discordId, code),
      })
    : null;
  console.log(
    `Discord bot on${interactions ? ', slash commands on' : ' (no DISCORD_PUBLIC_KEY: no slash commands)'}.`,
  );
  return { bot, interactions, codes };
}

/** What /link says (D243). */
export function linkAnswer(
  accounts: { linkDiscord(discordId: string, accountId: string): 'linked' | 'same' | 'taken' | 'already' },
  codes: LinkCodes,
  bot: { syncRoles(): Promise<void> } | null,
  discordId: string,
  code: string,
): string {
  const accountId = codes.take(code);
  if (!accountId)
    return 'That code is not right, or it is more than 10 minutes old. Get a new one in the game: Profile > Account > Link your Discord.';
  switch (accounts.linkDiscord(discordId, accountId)) {
    case 'linked':
      void bot?.syncRoles();
      return 'Linked! Your Discord and your Webtan account are one now: playing Webtan inside Discord uses this account, and your rewards give you their roles here (within a few minutes).';
    case 'same':
      return 'Already linked: this Discord is joined to that account.';
    case 'taken':
      return 'This Discord already has its own Webtan account (made when you played inside Discord or signed in with Discord). Use that one, or ask the team in #help to merge them.';
    default:
      return 'That Webtan account is already joined to another Discord account.';
  }
}
