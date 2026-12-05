/**
 * Bug reports from players (docs/BETA.md section 4, D179). "Report a bug" in the game sends what the player wrote
 * plus the game log (so `pnpm replay` reproduces it exactly), device and version. Stored one file per report in
 * `data/bugs/`; `pnpm bugs` pulls them to the developer's PC. If the owner set BUG_WEBHOOK_URL (data/webtan.env on
 * the server), a short summary is posted to the Discord #bug-reports channel. Nothing personal: the player's account
 * is kept only so a fix can earn them the Bug Hunter reward, and their name is shown only if they tick "contact me".
 */
import { randomBytes } from 'node:crypto';
import { nodeFiles, type Files } from './files';
import type { HttpReq, HttpRes } from './http';
import { join } from 'node:path';
import type { Account } from './accounts/store';
import { browserFamily } from './clientErrors';
import { PerKeyLimit } from './rateLimit';

export const BUG_STATUSES = ['new', 'confirmed', 'fixed', 'verified', 'closed'] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];
/** Biggest report accepted (a long game's log is ~100-300 KB). */
export const MAX_BUG_BYTES = 2 * 1024 * 1024;

export interface BugReport {
  id: string;
  created: number;
  status: BugStatus;
  text: string;
  where: string;
  version: string;
  platform: 'web' | 'discord';
  phone: boolean;
  screen: string;
  browser: string;
  /** Signed-in reporter (for the Bug Hunter reward); name and code only shown if `contact`. */
  account: { id: string; name: string; friendCode: string } | null;
  contact: boolean;
  /** The game log, if the report came from a game. */
  log: unknown;
  /** Sent with the bot's /bug command: who to tell when it's fixed (D237). */
  discordUser?: string;
}

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

/** A report from a request body; null if there's nothing to report. Pure, so it's tested. */
export function bugFrom(
  body: Record<string, unknown> | null,
  ua: string,
  me: Account | null,
  now = Date.now(),
  id = randomBytes(5).toString('hex'),
): BugReport | null {
  const text = clip(body?.text, 2000).trim();
  if (!text) return null;
  const log = body?.log && typeof body.log === 'object' && !Array.isArray(body.log) ? body.log : null;
  return {
    id,
    created: now,
    status: 'new',
    text,
    where: clip(body?.where, 60),
    version: clip(body?.version, 40),
    platform: body?.platform === 'discord' ? 'discord' : 'web',
    phone: body?.phone === true,
    screen: clip(body?.screen, 20),
    browser: browserFamily(ua),
    account: me ? { id: me.id, name: me.name, friendCode: me.friendCode } : null,
    contact: !!me && body?.contact === true,
    log,
  };
}

/**
 * A player's words as a Discord quote that shows exactly what they typed (security check D263). Every markdown
 * character is escaped, so a report can't dress itself up with headings or a link whose text says one place and
 * goes to another ("Official: claim your reward here"). Posts also go out with link previews off.
 */
export function quotePlain(text: string, max: number): string {
  const cut = text.length > max ? `${text.slice(0, max)}...` : text;
  const escaped = cut.replace(/[\\`*_~|<>#[\]()@:-]/g, '\\$&');
  return `> ${escaped.replace(/\n/g, '\n> ')}`;
}

/** Discord's "no link previews" message flag. */
export const SUPPRESS_EMBEDS = 1 << 2;

/** The Discord post for a new report: short, no pings, the name only if the player agreed. */
export function webhookText(b: BugReport): string {
  const who = b.contact && b.account ? ` from ${b.account.name}` : '';
  const dev = `${b.platform}${b.phone ? ', phone' : ''}, ${b.browser}`;
  const head = `**Bug ${b.id}**${who} (${dev}, ${b.version || 'unknown version'}${b.log ? ', game log attached' : ''})`;
  return `${head}\n${quotePlain(b.text, 300)}`;
}

export class BugReports {
  private limit = new PerKeyLimit(6, 60 * 60_000);
  private files: Files;

  constructor(
    /** The data folder (home server, tests) or the server's files (D245). */
    dataDir: string | Files,
    private webhook: string | null = null,
    private post: (url: string, body: unknown) => Promise<unknown> = (url, body) =>
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
  ) {
    this.files = typeof dataDir === 'string' ? nodeFiles(dataDir, join(dataDir, 'logs')) : dataDir;
    if (webhook && !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(webhook))
      this.webhook = null;
  }

  /** Called when a report is marked fixed or verified (main.ts grants Bug Hunter). */
  onFixed?: (b: BugReport) => void;
  /** The Discord bot, when it runs (D237): it posts and follows each report itself, in place of the webhook. */
  onAdded?: (b: BugReport) => boolean;
  onStatus?: (b: BugReport) => void;

  add(b: BugReport) {
    this.files.write(`bugs/${b.id}.json`, JSON.stringify(b));
    if (this.onAdded?.(b)) return;
    if (this.webhook)
      void this.post(this.webhook, {
        content: webhookText(b),
        allowed_mentions: { parse: [] },
        flags: SUPPRESS_EMBEDS,
      }).catch(() => {});
  }

  /** Summaries, newest first (no logs), for the owner. */
  list(): Omit<BugReport, 'log'>[] {
    return this.files
      .list('bugs')
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => {
        const text = this.files.read(`bugs/${f}`);
        if (!text) return [];
        const { log: _log, ...rest } = JSON.parse(text) as BugReport;
        return [rest];
      })
      .sort((a, b) => b.created - a.created);
  }

  /** One report (with its log), or null. */
  get(id: string): BugReport | null {
    if (!/^[0-9a-f]{10}$/.test(id)) return null;
    try {
      return JSON.parse(this.files.read(`bugs/${id}.json`) ?? 'null') as BugReport | null;
    } catch {
      return null;
    }
  }

  setStatus(id: string, status: string): string | null {
    if (!(BUG_STATUSES as readonly string[]).includes(status)) return 'Unknown status.';
    const b = this.get(id);
    if (!b) return 'No such report.';
    if (b.status === status) return null;
    b.status = status as BugStatus;
    this.files.write(`bugs/${id}.json`, JSON.stringify(b));
    // a report that led to a fix earns its signed-in reporter the Bug Hunter reward (BETA.md section 5, D185)
    if ((status === 'fixed' || status === 'verified') && b.account) this.onFixed?.(b);
    this.onStatus?.(b);
    return null;
  }

  /** POST /api/bug-report (anyone), GET /api/admin/bugs and POST /api/admin/bugs/<id> (owner). */
  async handle(
    req: HttpReq,
    res: HttpRes,
    ctx: {
      me: Account | null;
      ip: string;
      owners: Set<string>;
      body: (max: number) => Promise<Record<string, unknown> | null>;
    },
  ): Promise<boolean> {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path !== '/api/bug-report' && !path.startsWith('/api/admin/bugs')) return false;
    const send = (status: number, value: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    if (path === '/api/bug-report' && req.method === 'POST') {
      if (!this.limit.take(ctx.me ? `a:${ctx.me.id}` : `ip:${ctx.ip}`))
        return (
          send(429, { error: "You've sent several reports this hour. Thank you! Try again later." }),
          true
        );
      const b = bugFrom(await ctx.body(MAX_BUG_BYTES), String(req.headers['user-agent'] ?? ''), ctx.me);
      if (!b) return (send(400, { error: 'Say what happened first.' }), true);
      this.add(b);
      return (send(200, { ok: true, id: b.id }), true);
    }
    if (!ctx.me || !ctx.owners.has(ctx.me.friendCode)) return (send(404, { error: 'Not found.' }), true);
    if (path === '/api/admin/bugs' && req.method === 'GET') return (send(200, { bugs: this.list() }), true);
    const one = /^\/api\/admin\/bugs\/([0-9a-f]{10})$/.exec(path);
    if (one && req.method === 'POST') {
      const body = await ctx.body(4096);
      const why = this.setStatus(one[1]!, String(body?.status ?? ''));
      return (why ? send(400, { error: why }) : send(200, { bugs: this.list() }), true);
    }
    return (send(404, { error: 'Not found.' }), true);
  }
}
