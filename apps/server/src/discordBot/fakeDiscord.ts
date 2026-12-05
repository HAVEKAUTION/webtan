/** A pretend Discord for the bot's tests (D237): just enough of the API, kept in memory, with every call recorded. */
import type { FilePart, Rest } from './rest';

interface Obj {
  id: string;
  [k: string]: unknown;
}

export class FakeDiscord implements Rest {
  calls: { method: string; path: string; body?: unknown }[] = [];
  private n = 1000;
  guild: Obj & { features: string[] };
  roles: Obj[];
  channels: Obj[] = [];
  emojis: Obj[] = [];
  stickers: Obj[] = [];
  automod: Obj[] = [];
  messages: (Obj & { channel: string })[] = [];
  members = new Set<string>();
  memberRoles: string[] = [];
  /** paths that answer with an error */
  failing: RegExp[] = [];

  constructor(features = ['COMMUNITY']) {
    this.guild = {
      id: 'g1',
      name: 'Webtan',
      owner_id: 'u-owner',
      features,
      icon: null,
      banner: null,
      splash: null,
      rules_channel_id: 'c-rules',
      public_updates_channel_id: 'c-mods',
    };
    this.roles = [
      { id: 'g1', name: '@everyone', position: 0, permissions: '0', color: 0, hoist: false, icon: null },
      {
        id: 'r-bot',
        name: 'Webtan',
        position: 1,
        permissions: '0',
        color: 0,
        hoist: false,
        icon: null,
        tags: { bot_id: 'app' },
      },
    ];
    this.channels = [
      { id: 'c-rules', name: 'rules', type: 0, parent_id: null },
      { id: 'c-mods', name: 'moderator-only', type: 0, parent_id: null },
    ];
  }

  private id() {
    return String(this.n++);
  }

  get<T>(path: string): Promise<T> {
    this.calls.push({ method: 'GET', path });
    const g = this.guild.id;
    const out: Record<string, unknown> = {
      '/users/@me/guilds': [{ id: g, name: this.guild.name }],
      [`/guilds/${g}`]: this.guild,
      [`/guilds/${g}/roles`]: this.roles,
      [`/guilds/${g}/channels`]: this.channels,
      [`/guilds/${g}/emojis`]: this.emojis,
      [`/guilds/${g}/stickers`]: this.stickers,
      [`/guilds/${g}/auto-moderation/rules`]: this.automod,
      [`/guilds/${g}/onboarding`]: { prompts: [] },
    };
    if (path in out) return Promise.resolve(structuredClone(out[path]) as T);
    const ch = /^\/channels\/(\w[\w-]*)$/.exec(path);
    const c = ch && this.channels.find((x) => x.id === ch[1]);
    if (c) return Promise.resolve(structuredClone(c) as T);
    return Promise.reject(new Error(`404 ${path}`));
  }

  form<T>(path: string, fields: Record<string, string>, file: FilePart): Promise<T> {
    this.calls.push({ method: 'FORM', path, body: { ...fields, file: file.name } });
    const s = { id: this.id(), ...fields };
    this.stickers.push(s);
    return Promise.resolve(s as T);
  }

  send<T>(method: string, path: string, body?: unknown, files?: FilePart[]): Promise<T> {
    this.calls.push({ method, path, body });
    if (this.failing.some((r) => r.test(path))) return Promise.reject(new Error(`400 ${path}`));
    const g = this.guild.id;
    // as Discord sees it: sent as JSON, so fields left undefined don't arrive
    const b = JSON.parse(JSON.stringify(body ?? {})) as Record<string, unknown>;
    const make = (list: Obj[], extra: Record<string, unknown> = {}) => {
      const o = { id: this.id(), ...b, ...extra };
      list.push(o);
      return Promise.resolve(o as unknown as T);
    };
    const patch = (list: Obj[], id: string) => {
      const o = list.find((x) => x.id === id);
      if (!o) return Promise.reject(new Error(`404 ${path}`));
      Object.assign(o, b);
      return Promise.resolve(o as unknown as T);
    };
    let m: RegExpExecArray | null;
    if (method === 'POST' && path === `/guilds/${g}/roles`) return make(this.roles, { position: 1 });
    if (method === 'PATCH' && (m = /^\/guilds\/\w+\/roles\/([\w-]+)$/.exec(path)))
      return patch(this.roles, m[1]!);
    if (method === 'PATCH' && (path === `/guilds/${g}/roles` || path === `/guilds/${g}/channels`))
      return Promise.resolve(null as T);
    if (method === 'POST' && path === `/guilds/${g}/channels`)
      return make(this.channels, {
        available_tags: ((b.available_tags as { name: string }[]) ?? []).map((t) => ({
          ...t,
          id: this.id(),
        })),
      });
    if (method === 'PATCH' && (m = /^\/channels\/([\w-]+)$/.exec(path))) {
      if (b.available_tags)
        b.available_tags = (b.available_tags as { id?: string; name: string }[]).map((t) => ({
          ...t,
          id: t.id ?? this.id(),
        }));
      return patch(this.channels, m[1]!);
    }
    if (method === 'DELETE' && (m = /^\/channels\/([\w-]+)$/.exec(path))) {
      this.channels = this.channels.filter((c) => c.id !== m![1]);
      return Promise.resolve(null as T);
    }
    if (method === 'PATCH' && path === `/guilds/${g}`)
      return (Object.assign(this.guild, b), Promise.resolve(this.guild as T));
    if (method === 'POST' && path === `/guilds/${g}/emojis`) return make(this.emojis);
    if (method === 'POST' && path === `/guilds/${g}/auto-moderation/rules`) return make(this.automod);
    if (method === 'PATCH' && (m = /auto-moderation\/rules\/([\w-]+)$/.exec(path)))
      return patch(this.automod, m[1]!);
    if (method === 'PUT' && path === `/guilds/${g}/onboarding`) return Promise.resolve(b as T);
    if (method === 'POST' && (m = /^\/channels\/([\w-]+)\/messages$/.exec(path)))
      return make(this.messages as Obj[], { channel: m[1], files: files?.map((f) => f.name) });
    if (method === 'PATCH' && (m = /^\/channels\/[\w-]+\/messages\/([\w-]+)$/.exec(path)))
      return patch(this.messages, m[1]!);
    if (method === 'POST' && (m = /^\/channels\/([\w-]+)\/threads$/.exec(path))) {
      const parent = this.channels.find((c) => c.id === m![1]);
      return make(this.channels, {
        type: 11,
        parent_id: m[1],
        applied_tags: b.applied_tags,
        tagsOf: parent?.id,
      });
    }
    if (method === 'POST' && path === '/users/@me/channels')
      return Promise.resolve({ id: `dm-${String(b.recipient_id)}` } as T);
    if (method === 'PUT' && (m = /^\/guilds\/\w+\/members\/(\w[\w-]*)\/roles\/([\w-]+)$/.exec(path))) {
      if (!this.members.has(m[1]!)) return Promise.reject(new Error('404 Unknown Member'));
      this.memberRoles.push(`${m[1]}:${m[2]}`);
      return Promise.resolve(null as T);
    }
    if (method === 'POST' && /\/invites$/.test(path)) return Promise.resolve({ code: 'abcDEF' } as T);
    if (method === 'PUT') return Promise.resolve(null as T);
    return Promise.reject(new Error(`fake Discord has no ${method} ${path}`));
  }

  creates() {
    return this.calls.filter((c) => c.method === 'POST' || c.method === 'FORM').length;
  }
}
