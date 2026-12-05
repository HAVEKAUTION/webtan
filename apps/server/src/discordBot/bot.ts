/**
 * The Webtan bot at work (BETA.md 4b, D237), inside the game server: no extra process.
 * - Each bug report gets its own post in the #bug-reports forum; when the team moves it along (`pnpm reports status`,
 *   the owner's panel or /mark) the post gets a reply and the matching tag, and the reporter a direct message when
 *   it's fixed.
 * - Roles follow the game: Founding Tester and Bug Hunter for linked accounts that hold those rewards, Team for the
 *   makers, Owner for the server's owner. Checked every ten minutes and after each fix.
 * - New entries from the game's patch notes are posted in #patch-notes once.
 * Rewards stay decided by the game server (BETA.md 4b): the bot only mirrors them in Discord.
 * Where things are comes from data/discord-server.json, written by `pnpm discord-setup`; until that exists the bot
 * stays quiet.
 */
import { nodeFiles, type Files } from '../files';
import { join } from 'node:path';
import { SUPPRESS_EMBEDS, quotePlain, type BugReport } from '../bugReports';
import { COMMANDS } from './commands';
import type { PatchNote } from './patchNotes';
import type { RoleKey } from './plan';
import type { Rest } from './rest';
import type { Channel, ServerIds } from './setup';

export interface BotAccounts {
  discordIdOf(accountId: string): string | null;
  discordRoleHolders(friendCodes: Set<string>): { discordId: string; grants: string[]; owner: boolean }[];
}

interface BotState {
  /** bug id -> forum post (thread) id */
  threads: Record<string, string>;
  /** patch notes already posted (date + title) */
  notes: string[];
  /** "discordId:role" already given */
  given: string[];
  /** The slash commands last registered (as JSON), and when the regular check last ran (ms). On Cloudflare the
   * server sleeps and wakes often (D245): neither is repeated on each wake. */
  commands?: string;
  checked?: number;
}

const STATUS_TAGS = ['new', 'confirmed', 'fixed', 'verified', 'closed'];
const GRANT_ROLES: Record<string, RoleKey> = { founder: 'founding', bugHunter: 'bugHunter' };

export const STATUS_LINES: Record<string, string> = {
  confirmed: 'Confirmed: we can see it happen, and a fix is on the way.',
  fixed:
    'Fixed: a fix is out in the latest update, not checked yet. Please try it again and say here whether it is gone.',
  verified: 'Verified: checked again after the fix and it is gone. Thank you!',
  closed: 'Closed.',
};

/** Written by `pnpm discord-setup` (setupMain.ts); the bot's own memory of threads, notes and roles given. */
export const SERVER_FILE = 'discord-server.json';
const STATE_FILE = 'discord-bot.json';

export class WebtanBot {
  private files: Files;
  private cache: { mtime: number; ids: ServerIds } | null = null;
  private state: BotState;
  private tags = new Map<string, { id: string; name: string }[]>();

  constructor(
    private rest: Rest,
    /** The data folder (tests) or the server's files (D245). */
    dataDir: string | Files,
    private accounts: BotAccounts,
    private owners: Set<string>,
    private log: (line: string) => void = (l) => console.log(`[bot] ${l}`),
    private appId?: string,
  ) {
    this.files = typeof dataDir === 'string' ? nodeFiles(dataDir, join(dataDir, 'logs')) : dataDir;
    let st: Partial<BotState> = {};
    try {
      st = JSON.parse(this.files.read(STATE_FILE) ?? '{}') as Partial<BotState>;
    } catch {
      /* first run */
    }
    this.state = {
      threads: st.threads ?? {},
      notes: st.notes ?? [],
      given: st.given ?? [],
      ...(st.commands ? { commands: st.commands } : {}),
      ...(st.checked ? { checked: st.checked } : {}),
    };
  }

  /** The server's layout, re-read when `pnpm discord-setup` rewrites it. */
  ids(): ServerIds | null {
    const mtime = this.files.modified(SERVER_FILE);
    if (mtime === null) return null;
    if (this.cache?.mtime !== mtime)
      this.cache = { mtime, ids: JSON.parse(this.files.read(SERVER_FILE) ?? 'null') as ServerIds };
    return this.cache.ids;
  }

  private save() {
    this.files.write(STATE_FILE, JSON.stringify(this.state));
  }

  private safely(what: string, run: () => Promise<void>): Promise<void> {
    return run().catch((e: Error) => this.log(`${what} failed: ${e.message.slice(0, 200)}`));
  }

  private async tagIds(forum: string, names: string[]): Promise<string[]> {
    if (!this.tags.has(forum))
      this.tags.set(forum, (await this.rest.get<Channel>(`/channels/${forum}`)).available_tags ?? []);
    const all = this.tags.get(forum)!;
    return names.map((n) => all.find((t) => t.name === n)?.id).filter((x): x is string => !!x);
  }

  /** A new report: its own forum post, tagged with where it came from. */
  bugAdded(b: BugReport): Promise<void> {
    return this.safely(`posting bug ${b.id}`, async () => {
      const forum = this.ids()?.channels.bugReports;
      if (!forum) return;
      const who = b.contact && b.account ? ` from ${b.account.name}` : '';
      const where = [b.platform === 'discord' ? 'Discord' : 'browser', b.phone ? 'phone' : 'PC', b.browser]
        .filter(Boolean)
        .join(', ');
      const first = b.text.split('\n')[0]!.slice(0, 70);
      const thread = await this.rest.send<{ id: string }>('POST', `/channels/${forum}/threads`, {
        name: `${first}${b.text.length > 70 ? '...' : ''} (${b.id})`.slice(0, 100),
        applied_tags: await this.tagIds(forum, [
          'new',
          b.phone ? 'phone' : 'PC',
          ...(b.platform === 'discord' ? ['Discord'] : []),
          ...(b.log ? ['from the game'] : []),
        ]),
        message: {
          content: `**Bug ${b.id}**${who}\n${where}, ${b.version || 'unknown version'}${b.log ? ', game record attached (the team replays it)' : ''}\n\n${quotePlain(b.text, 1200)}\n\nTrack it with \`/status ${b.id}\`.`,
          allowed_mentions: { parse: [] },
          flags: SUPPRESS_EMBEDS,
        },
      });
      this.state.threads[b.id] = thread.id;
      this.save();
    });
  }

  /** A report moved along: reply and retag its post, tell the reporter when it's fixed, give Bug Hunter. */
  bugStatus(b: BugReport): Promise<void> {
    return this.safely(`updating bug ${b.id}`, async () => {
      const ids = this.ids();
      const thread = this.state.threads[b.id];
      const forum = ids?.channels.bugReports;
      if (thread && forum) {
        await this.rest.send('POST', `/channels/${thread}/messages`, {
          content: STATUS_LINES[b.status] ?? b.status,
          allowed_mentions: { parse: [] },
        });
        const now = await this.rest.get<{ applied_tags?: string[] }>(`/channels/${thread}`);
        const statusIds = await this.tagIds(forum, STATUS_TAGS);
        const keep = (now.applied_tags ?? []).filter((t) => !statusIds.includes(t));
        await this.rest.send('PATCH', `/channels/${thread}`, {
          applied_tags: [...keep, ...(await this.tagIds(forum, [b.status]))].slice(0, 5),
          ...(b.status === 'closed' || b.status === 'verified' ? { archived: true } : {}),
        });
      }
      if (b.status === 'fixed') {
        const to = b.discordUser ?? (b.account ? this.accounts.discordIdOf(b.account.id) : null);
        if (to)
          await this.dm(
            to,
            `Good news: the bug you reported (${b.id}) is fixed in the latest update. Please try it again.${b.account ? ' Your Bug Hunter card is unlocked in Profile.' : ''} Thank you for helping make Webtan better!`,
          );
        await this.syncRoles();
      }
    });
  }

  /** Where a report's forum post is, for /status. */
  threadOf(bugId: string): { guild: string; thread: string } | null {
    const ids = this.ids();
    const thread = this.state.threads[bugId];
    return ids && thread ? { guild: ids.guildId, thread } : null;
  }

  async dm(user: string, content: string) {
    const ch = await this.rest.send<{ id: string }>('POST', '/users/@me/channels', { recipient_id: user });
    await this.rest.send('POST', `/channels/${ch.id}/messages`, { content, allowed_mentions: { parse: [] } });
  }

  /** Discord roles that follow game rewards. Each is given once; people not in the server are tried again later. */
  syncRoles(guildOwner?: string): Promise<void> {
    return this.safely('syncing roles', async () => {
      const ids = this.ids();
      if (!ids) return;
      const want: [string, RoleKey][] = [];
      if (guildOwner) want.push([guildOwner, 'owner']);
      for (const h of this.accounts.discordRoleHolders(this.owners)) {
        if (h.owner) want.push([h.discordId, 'team']);
        for (const g of h.grants) if (GRANT_ROLES[g]) want.push([h.discordId, GRANT_ROLES[g]]);
      }
      for (const [user, key] of want) {
        const role = ids.roles[key];
        const done = `${user}:${key}`;
        if (!role || this.state.given.includes(done)) continue;
        const ok = await this.rest
          .send(
            'PUT',
            `/guilds/${ids.guildId}/members/${user}/roles/${role}`,
            undefined,
            undefined,
            'Webtan reward',
          )
          .then(() => true)
          .catch(() => false); // not in the server (yet)
        if (ok) this.state.given.push(done);
      }
      this.save();
    });
  }

  /** Every ten minutes (and at start): roles, the Owner role for the server's owner, and any new patch notes. */
  start(notes: PatchNote[]): void {
    const EVERY = 10 * 60_000;
    const run = () =>
      void this.safely('regular check', async () => {
        const ids = this.ids();
        if (!ids || Date.now() - (this.state.checked ?? 0) < EVERY - 5_000) return;
        this.state.checked = Date.now();
        this.save();
        const g = await this.rest.get<{ owner_id: string }>(`/guilds/${ids.guildId}`);
        await this.syncRoles(g.owner_id);
        await this.postPatchNotes(notes);
      });
    run();
    const t = setInterval(run, EVERY) as unknown as { unref?: () => void };
    t.unref?.();
    // the slash commands as this version has them, so a new command needs no setup run (D243)
    void this.safely('registering commands', async () => {
      const ids = this.ids();
      const want = JSON.stringify(COMMANDS);
      if (!ids || !this.appId || this.state.commands === want) return;
      await this.rest.send('PUT', `/applications/${this.appId}/guilds/${ids.guildId}/commands`, COMMANDS);
      this.state.commands = want;
      this.save();
    });
  }

  /** Patch notes not posted yet go to #patch-notes, oldest first. The first time, only the newest. */
  postPatchNotes(notes: PatchNote[]): Promise<void> {
    return this.safely('posting patch notes', async () => {
      const channel = this.ids()?.channels.patchNotes;
      if (!channel) return;
      const key = (n: PatchNote) => `${n.date} ${n.title}`;
      const fresh = this.state.notes.length
        ? notes.filter((n) => !this.state.notes.includes(key(n)))
        : notes.slice(0, 1);
      if (!this.state.notes.length) this.state.notes = notes.slice(1).map(key);
      for (const n of [...fresh].reverse()) {
        await this.rest.send('POST', `/channels/${channel}/messages`, {
          content: `## ${n.title}\n*${n.date}*\n${n.items.map((i) => `- ${i}`).join('\n')}`.slice(0, 2000),
          allowed_mentions: { parse: [] },
        });
        this.state.notes.push(key(n));
        this.save();
      }
    });
  }
}
