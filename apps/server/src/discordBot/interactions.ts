/**
 * Slash commands over HTTP (D237): Discord POSTs each use of /bug, /status, /profile or /mark to
 * /api/discord/interactions, signed with the app's key. Anything not signed by Discord is refused, as Discord
 * requires (it sends forged requests to check). Answers are only visible to the person who asked.
 */
import { createPublicKey, verify, type KeyObject } from 'node:crypto';
import type { HttpReq, HttpRes } from '../http';
import type { Account } from '../accounts/store';
import { bugFrom, type BugReport } from '../bugReports';
import { PerKeyLimit } from '../rateLimit';

/** What each report status means, for /status (owner 2026-12-05: "fixed" read as if someone had checked it). */
export const STATUS_MEANING: Record<string, string> = {
  new: 'Waiting for us to look at it.',
  confirmed: 'We can see it happen, and a fix is being worked on.',
  fixed:
    'A fix is out in the latest update, but nobody has checked it yet. Please try it again and say in the report post whether it is gone.',
  verified: 'Checked again after the fix: it is gone.',
  closed: 'Closed.',
};

export const INTERACTIONS_PATH = '/api/discord/interactions';
const EPHEMERAL = 64;

/** Discord's public key (hex, from the Developer Portal) as a key Node can check signatures with. */
export function publicKeyFrom(hex: string): KeyObject | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) return null;
  return createPublicKey({
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(hex, 'hex')]),
    format: 'der',
    type: 'spki',
  });
}

export function signedByDiscord(
  key: KeyObject,
  signature: string,
  timestamp: string,
  body: Uint8Array,
): boolean {
  if (!/^[0-9a-f]{128}$/i.test(signature) || !timestamp) return false;
  try {
    return verify(null, Buffer.concat([Buffer.from(timestamp), body]), key, Buffer.from(signature, 'hex'));
  } catch {
    return false;
  }
}

export interface InteractionDeps {
  key: KeyObject;
  bugs: {
    get(id: string): BugReport | null;
    add(b: BugReport): void;
    setStatus(id: string, status: string): string | null;
  };
  accounts: { linkedAccount(discordId: string): Account | null };
  owners: Set<string>;
  teamRole: () => string | undefined;
  threadOf: (bugId: string) => { guild: string; thread: string } | null;
  profileOf: (account: Account) => string;
  /** /link: joins this Discord user to the account the code came from; the answer to show. */
  link: (discordId: string, code: string) => string;
}

interface Interaction {
  type: number;
  data?: {
    name?: string;
    custom_id?: string;
    options?: { name: string; value: string }[];
    components?: { components: { custom_id: string; value: string }[] }[];
  };
  member?: { user: { id: string; username: string }; roles?: string[] };
  user?: { id: string; username: string };
}

const say = (content: string) => ({
  type: 4,
  data: { content, flags: EPHEMERAL, allowed_mentions: { parse: [] } },
});

export class Interactions {
  private bugLimit = new PerKeyLimit(6, 60 * 60_000);
  constructor(private d: InteractionDeps) {}

  /** What to answer one interaction with (pure apart from the bug reports, so it's tested). */
  answer(i: Interaction): unknown {
    if (i.type === 1) return { type: 1 };
    const user = i.member?.user ?? i.user;
    if (!user) return say('Something went wrong.');
    const opt = (name: string) => i.data?.options?.find((o) => o.name === name)?.value?.trim() ?? '';
    const account = this.d.accounts.linkedAccount(user.id);
    if (i.type === 2) {
      switch (i.data?.name) {
        case 'bug':
          return {
            type: 9,
            data: {
              custom_id: 'bug',
              title: 'Report a bug',
              components: [
                {
                  type: 1,
                  components: [
                    {
                      type: 4,
                      custom_id: 'text',
                      label: 'What happened?',
                      style: 2,
                      min_length: 10,
                      max_length: 2000,
                      required: true,
                      placeholder: 'What you did, what you expected, and what happened instead.',
                    },
                  ],
                },
              ],
            },
          };
        case 'status': {
          const id = opt('report').toLowerCase();
          const b = this.d.bugs.get(id);
          if (!b)
            return say(
              `No report ${id || 'with that number'}. The number is in the reply you got when you sent it.`,
            );
          const t = this.d.threadOf(b.id);
          const link = t ? `\nhttps://discord.com/channels/${t.guild}/${t.thread}` : '';
          // say what the word means: "fixed" is "a fix is out, please check", not "checked and gone" (that is verified)
          return say(`Bug ${b.id}: **${b.status}**. ${STATUS_MEANING[b.status] ?? ''}${link}`);
        }
        case 'profile':
          return say(
            account
              ? this.d.profileOf(account)
              : 'Your Discord is not linked to a Webtan account yet. In the game: Profile > Account > Sign in with Discord (or just play it here as an Activity once), then try again.',
          );
        case 'link':
          return say(this.d.link(user.id, opt('code')));
        case 'mark': {
          const staff =
            (account && this.d.owners.has(account.friendCode)) ||
            (!!this.d.teamRole() && !!i.member?.roles?.includes(this.d.teamRole()!));
          if (!staff) return say('Only the team can do that.');
          const id = opt('report').toLowerCase();
          const why = this.d.bugs.setStatus(id, opt('status'));
          return say(why ?? `Bug ${id} is now **${opt('status')}**.`);
        }
      }
      return say('I do not know that command.');
    }
    if (i.type === 5 && i.data?.custom_id === 'bug') {
      const text = i.data.components?.[0]?.components[0]?.value ?? '';
      if (!this.bugLimit.take(user.id))
        return say("You've sent several reports this hour. Thank you! Try again later.");
      const b = bugFrom({ text, where: 'Discord /bug', platform: 'discord' }, '', account);
      if (!b) return say('Say what happened first.');
      b.discordUser = user.id;
      this.d.bugs.add(b);
      return say(
        `Thanks! That's report **${b.id}**. You'll get a message from me when it's fixed; \`/status ${b.id}\` shows how it's going.\nIf it happened in a game, Report a bug in the game's menu sends us the game's record too, which makes it much quicker to fix.`,
      );
    }
    return say('Something went wrong.');
  }

  /** POST /api/discord/interactions. False when the path isn't ours. */
  async handle(req: HttpReq, res: HttpRes): Promise<boolean> {
    if (new URL(req.url ?? '/', 'http://x').pathname !== INTERACTIONS_PATH) return false;
    const body = req.method === 'POST' ? await req.body(64 * 1024) : null;
    const ok =
      body &&
      signedByDiscord(
        this.d.key,
        String(req.headers['x-signature-ed25519'] ?? ''),
        String(req.headers['x-signature-timestamp'] ?? ''),
        body,
      );
    if (!ok) return (res.writeHead(401).end('invalid request signature'), true);
    let reply: unknown;
    try {
      reply = this.answer(JSON.parse(new TextDecoder().decode(body)) as Interaction);
    } catch (e) {
      console.error('Discord interaction failed:', e);
      reply = say('Something went wrong on our side. Try again in a moment.');
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(reply));
    return true;
  }
}
