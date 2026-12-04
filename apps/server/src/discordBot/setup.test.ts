import { describe, expect, it } from 'vitest';
import { FakeDiscord } from './fakeDiscord';
import { CATEGORIES, ROLES } from './plan';
import { P } from './rest';
import { SetupStop, permissionOverwrites, setupServer, type ServerIds } from './setup';

const kit = () => new Uint8Array([1, 2, 3]);
const run = (fake: FakeDiscord, previous: ServerIds | null = null, log: string[] = []) =>
  setupServer({ rest: fake, appId: 'app', kit, log: (l) => log.push(l), previous });

describe('Discord server setup (DISCORD_SERVER.md, D237)', () => {
  it('waits for the owner to switch on Community', async () => {
    const fake = new FakeDiscord([]);
    await expect(run(fake)).rejects.toBeInstanceOf(SetupStop);
    expect(fake.creates()).toBe(0);
  });

  it('builds every role, category and channel, and uses the channels Community made', async () => {
    const fake = new FakeDiscord();
    const ids = await run(fake);
    for (const r of ROLES) expect(fake.roles.find((x) => x.id === ids.roles[r.key])?.name).toBe(r.name);
    for (const cat of CATEGORIES) {
      expect(fake.channels.find((c) => c.id === ids.categories[cat.name])?.type).toBe(4);
      for (const ch of cat.channels)
        expect(fake.channels.find((c) => c.id === ids.channels[ch.key])?.name).toBe(ch.name);
    }
    expect(ids.channels.rules).toBe('c-rules');
    expect(ids.channels.modLog).toBe('c-mods');
    expect(fake.channels.find((c) => c.id === 'c-mods')?.name).toBe('mod-log');
    const forum = fake.channels.find((c) => c.id === ids.channels.bugReports)!;
    expect(forum.type).toBe(15);
    expect((forum.available_tags as { name: string }[]).map((t) => t.name)).toContain('fixed');
    expect(fake.guild).toMatchObject({ verification_level: 2, explicit_content_filter: 2 });
    expect(fake.guild.icon).toMatch(/^data:image\/png;base64,/);
    expect(fake.guild.banner).toBeNull(); // no Boosts: no banner
    expect(fake.emojis).toHaveLength(36);
    expect(fake.stickers).toHaveLength(5);
    expect(fake.automod).toHaveLength(4);
    expect(ids.invite).toBe('https://discord.gg/abcDEF');
    // the welcome post links real channels, and carries the banner picture
    const welcome = fake.messages.find((m) => m.id === ids.posts.welcome)!;
    expect(welcome.content).toContain(`<#${ids.channels.rules}>`);
    expect(welcome.files).toEqual(['server-banner-960x540.jpg']);
    expect(
      fake.calls.some((c) => c.method === 'PUT' && c.path === '/applications/app/guilds/g1/commands'),
    ).toBe(true);
  });

  it('onboarding: the question and each answer carry an id in Discord format (owner run 3, D241)', async () => {
    const fake = new FakeDiscord();
    await run(fake);
    const put = fake.calls.find((c) => c.method === 'PUT' && c.path.endsWith('/onboarding'))!;
    const prompt = (put.body as { prompts: { id: string; options: { id: string }[] }[] }).prompts[0]!;
    const all = [prompt.id, ...prompt.options.map((o) => o.id)];
    for (const id of all) expect(id).toMatch(/^\d{17,20}$/);
    expect(new Set(all).size).toBe(all.length);
  });

  it('can run again: updates in place and makes nothing twice', async () => {
    const fake = new FakeDiscord();
    const first = await run(fake);
    const counts = () =>
      [fake.roles, fake.channels, fake.emojis, fake.stickers, fake.automod, fake.messages].map(
        (l) => l.length,
      );
    const before = counts();
    const second = await run(fake, first);
    expect(counts()).toEqual(before);
    expect(second.channels).toEqual(first.channels);
    expect(second.posts).toEqual(first.posts);
  });

  it('a server that refuses gallery channels gets a text channel instead, also on later runs', async () => {
    const fake = new FakeDiscord();
    const make = fake.send.bind(fake);
    fake.send = ((method: string, path: string, body?: unknown, files?: never) =>
      method === 'POST' && (body as { type?: number })?.type === 16
        ? Promise.reject(new Error('400 Cannot execute action on this channel type'))
        : make(method as never, path, body, files)) as typeof fake.send;
    const ids = await run(fake);
    const clips = fake.channels.find((c) => c.id === ids.channels.clips)!;
    expect(clips).toMatchObject({ name: 'clips-and-screenshots', type: 0 });
    expect(ids.channels.general).toBeTruthy(); // the rest carried on
    const count = fake.channels.length;
    await run(fake); // even without the saved ids, it finds the text channel rather than making another
    expect(fake.channels.length).toBe(count);
  });

  it('server settings Discord refuses are named and skipped, the rest still happens', async () => {
    const fake = new FakeDiscord();
    fake.failing = [/^\/guilds\/g1$/];
    const log: string[] = [];
    const ids = await run(fake, null, log);
    expect(log.some((l) => l.includes('server icon: skipped'))).toBe(true);
    expect(fake.emojis).toHaveLength(36);
    expect(ids.posts.welcome).toBeTruthy();
  });

  it('only ever builds the server called Webtan (the bot is public, others could add it)', async () => {
    const fake = new FakeDiscord();
    fake.guild.name = 'Someone else';
    await expect(run(fake)).rejects.toThrow(/not in a server called Webtan/);
    expect(fake.creates()).toBe(0);
  });

  it('a step Discord refuses is skipped, the rest still happens', async () => {
    const fake = new FakeDiscord();
    fake.failing = [/onboarding/];
    const log: string[] = [];
    const ids = await run(fake, null, log);
    expect(log.some((l) => l.includes('onboarding: skipped'))).toBe(true);
    expect(ids.posts.rules).toBeTruthy();
  });

  it('locked and read-only places: only the right roles see or post, and the bot keeps its way in', () => {
    const roles = { team: 'T', moderator: 'M', beta: 'B' };
    const studio = permissionOverwrites(
      'G',
      roles,
      'BOT',
      CATEGORIES.find((c) => c.name === 'STUDIO')!,
    );
    const everyone = studio.find((o) => o.id === 'G')!;
    expect(BigInt(everyone.deny) & P.VIEW).toBe(P.VIEW);
    expect(BigInt(studio.find((o) => o.id === 'T')!.allow) & P.VIEW).toBe(P.VIEW);
    expect(BigInt(studio.find((o) => o.id === 'BOT')!.allow) & P.VIEW).toBe(P.VIEW);
    expect(studio.find((o) => o.id === 'B')).toBeUndefined();
    const news = CATEGORIES.find((c) => c.name === 'NEWS')!;
    const ro = permissionOverwrites('G', roles, 'BOT', news, news.channels[0]);
    expect(BigInt(ro.find((o) => o.id === 'G')!.deny) & P.SEND).toBe(P.SEND);
    expect(BigInt(ro.find((o) => o.id === 'T')!.allow) & P.SEND).toBe(P.SEND);
    const play = CATEGORIES.find((c) => c.name === 'PLAY')!;
    expect(permissionOverwrites('G', roles, 'BOT', play, play.channels[1])).toEqual([]);
  });
});
