/**
 * The Webtan bot's line to Discord (BETA.md 4b, D237): plain HTTPS calls to Discord's API with the bot token, no
 * library and no always-open connection. Slash commands come to us over HTTP instead (interactions.ts), so the bot
 * is just part of the game server. Waits and retries when Discord says "slow down" (429).
 */
import { PUBLIC_SITE } from '../site';
export const DISCORD_API = 'https://discord.com/api/v10';

export interface FilePart {
  name: string;
  type: string;
  data: Uint8Array;
}

/** What the bot needs from Discord; a fake one in the tests. */
export interface Rest {
  get<T = unknown>(path: string): Promise<T>;
  send<T = unknown>(
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
    files?: FilePart[],
    reason?: string,
  ): Promise<T>;
  /** A plain form upload (stickers take their fields this way). */
  form<T = unknown>(path: string, fields: Record<string, string>, file: FilePart): Promise<T>;
}

export class DiscordError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly body: string,
  ) {
    super(`Discord said ${status} to ${path}: ${body.slice(0, 300)}`);
  }
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export class DiscordRest implements Rest {
  constructor(
    private token: string,
    private fetcher: FetchLike = (url, init) => fetch(url, init),
    private wait = (ms: number) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  get<T>(path: string): Promise<T> {
    return this.call<T>('GET', path);
  }

  send<T>(
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    body?: unknown,
    files?: FilePart[],
    reason?: string,
  ): Promise<T> {
    return this.call<T>(method, path, body, files, reason);
  }

  form<T>(path: string, fields: Record<string, string>, file: FilePart): Promise<T> {
    return this.call<T>('POST', path, undefined, undefined, undefined, { fields, file });
  }

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
    files?: FilePart[],
    reason?: string,
    plain?: { fields: Record<string, string>; file: FilePart },
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const headers: Record<string, string> = {
        authorization: `Bot ${this.token}`,
        'user-agent': `DiscordBot (${PUBLIC_SITE}, 1)`,
      };
      if (reason) headers['x-audit-log-reason'] = encodeURIComponent(reason);
      let payload: FormData | string | undefined;
      if (plain) {
        const form = new FormData();
        for (const [k, v] of Object.entries(plain.fields)) form.append(k, v);
        const f = plain.file;
        form.append('file', new Blob([new Uint8Array(f.data)], { type: f.type }), f.name);
        payload = form;
      } else if (files?.length) {
        const form = new FormData();
        if (body !== undefined) form.append('payload_json', JSON.stringify(body));
        files.forEach((f, i) =>
          form.append(`files[${i}]`, new Blob([new Uint8Array(f.data)], { type: f.type }), f.name),
        );
        payload = form;
      } else if (body !== undefined) {
        headers['content-type'] = 'application/json';
        payload = JSON.stringify(body);
      }
      const res = await this.fetcher(`${DISCORD_API}${path}`, { method, headers, body: payload });
      if (res.status === 429 && attempt < 5) {
        const info = (await res.json().catch(() => ({}))) as { retry_after?: number };
        await this.wait(Math.ceil((info.retry_after ?? 1) * 1000) + 100);
        continue;
      }
      const text = await res.text();
      if (!res.ok) throw new DiscordError(res.status, path, text);
      return (text ? JSON.parse(text) : null) as T;
    }
  }
}

/** Permission bits we use (Discord's numbers). */
export const P = {
  INVITE: 1n << 0n,
  VIEW: 1n << 10n,
  SEND: 1n << 11n,
  REACT: 1n << 6n,
  MANAGE_CHANNELS: 1n << 4n,
  MANAGE_GUILD: 1n << 5n,
  MANAGE_MESSAGES: 1n << 13n,
  EMBED: 1n << 14n,
  ATTACH: 1n << 15n,
  HISTORY: 1n << 16n,
  CONNECT: 1n << 20n,
  SPEAK: 1n << 21n,
  MANAGE_ROLES: 1n << 28n,
  MANAGE_EXPRESSIONS: 1n << 30n,
  MANAGE_THREADS: 1n << 34n,
  PUBLIC_THREADS: 1n << 35n,
  PRIVATE_THREADS: 1n << 36n,
  THREAD_SEND: 1n << 38n,
  MODERATE: 1n << 40n,
  CREATE_EXPRESSIONS: 1n << 43n,
};

/** Everything the bot asks for when invited: enough to build the server and run it, never Administrator. */
export const BOT_PERMISSIONS =
  P.INVITE |
  P.VIEW |
  P.SEND |
  P.REACT |
  P.MANAGE_CHANNELS |
  P.MANAGE_GUILD |
  P.MANAGE_MESSAGES |
  P.EMBED |
  P.ATTACH |
  P.HISTORY |
  P.CONNECT |
  P.MANAGE_ROLES |
  P.MANAGE_EXPRESSIONS |
  P.MANAGE_THREADS |
  P.PUBLIC_THREADS |
  P.THREAD_SEND |
  P.MODERATE |
  P.CREATE_EXPRESSIONS;

export const inviteUrl = (clientId: string) =>
  `https://discord.com/oauth2/authorize?client_id=${clientId}&scope=bot%20applications.commands&permissions=${BOT_PERMISSIONS}`;
